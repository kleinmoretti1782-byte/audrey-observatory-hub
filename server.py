#!/usr/bin/env python3
"""
Audrey Winter Observatory Hub — Local Bridge Server (Form B)
Pure Python standard library, strictly bound to 127.0.0.1, allowlist-only actions.
Zero hardcoded absolute paths; all sibling works are resolved relative to this file.
"""

from __future__ import annotations

import argparse
import json
import mimetypes
import os
import re
import shutil
import socket
import subprocess
import sys
import threading
import urllib.parse
import webbrowser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

HOST = "127.0.0.1"
DEFAULT_PORT = 8780
HUB_VERSION = "1.0.0"

HUB_DIR = Path(__file__).resolve().parent
WORKSPACE_ROOT = HUB_DIR.parent

# Strict allowlists — never accept arbitrary filesystem paths or command args.
OUTFIT_META: dict[str, tuple[str, str]] = {
    "starlight": ("星光轻礼服", "珍珠白短外套 · 星图裙"),
    "observatory": ("天文台礼服", "藏蓝金边星纹斗篷裙"),
    "pajama": ("冬日软萌睡衣", "针织开衫 · 猫爪口袋"),
    "hanfu": ("星纱新中式", "珠光盘扣袄 · 流苏星裙"),
}

BOND_LEVELS: list[tuple[int, int, str]] = [
    (1, 0, "星轨学徒"),
    (2, 30, "晨昏见习"),
    (3, 70, "观星搭档"),
    (4, 120, "星尘密友"),
    (5, 180, "月光伴读"),
    (6, 260, "星河守夜人"),
    (7, 360, "极光信使"),
    (8, 480, "天文台挚友"),
    (9, 620, "永恒星轨"),
    (10, 800, "星海共鸣者"),
]

LAUNCH_ALLOWLIST: dict[str, dict[str, Path]] = {
    "pet_v5": {
        "cwd": WORKSPACE_ROOT / "audrey_pet_v5",
        "script": WORKSPACE_ROOT / "audrey_pet_v5" / "audrey_desktop_pet_v5.py",
    }
}

FOLDER_ALLOWLIST: dict[str, Path] = {
    "pet_v5": WORKSPACE_ROOT / "audrey_pet_v5",
    "countdown_2027": WORKSPACE_ROOT / "audrey_2027_countdown",
    "ambient_mixer": WORKSPACE_ROOT / "audrey_ambient_mixer",
    "fireworks_video": WORKSPACE_ROOT / "audrey_session_archive" / "01_fireworks_2027_video",
    "observatory_video": WORKSPACE_ROOT / "audrey_session_archive" / "02_winter_observatory_video",
    "starlight_theme": WORKSPACE_ROOT / "audrey_session_archive" / "04_theme_plugin_audrey_starlight",
    "web_demos": WORKSPACE_ROOT / "audrey_session_archive" / "05_interactive_web_demos",
    "source_artwork": WORKSPACE_ROOT / "audrey_session_archive" / "06_source_artwork",
    "nebula": WORKSPACE_ROOT / "nebula",
    "hub_root": HUB_DIR,
}

MEDIA_ALLOWLIST: dict[str, tuple[Path, str]] = {
    "fireworks_v1": (
        WORKSPACE_ROOT / "audrey_session_archive" / "01_fireworks_2027_video" / "audrey_2027_newyear_fireworks.mp4",
        "video/mp4",
    ),
    "fireworks_v2": (
        WORKSPACE_ROOT / "audrey_session_archive" / "01_fireworks_2027_video" / "audrey_2027_newyear_fireworks_v2.mp4",
        "video/mp4",
    ),
    "fireworks_vertical": (
        WORKSPACE_ROOT / "audrey_session_archive" / "01_fireworks_2027_video" / "audrey_2027_newyear_fireworks_vertical.mp4",
        "video/mp4",
    ),
    "winter_observatory": (
        HUB_DIR / "media" / "audrey_winter_observatory.mp4",
        "video/mp4",
    ),
    "pet_v5_share_zip": (
        WORKSPACE_ROOT / "audrey_pet_v5_share.zip",
        "application/zip",
    ),
}

SAFE_ID_RE = re.compile(r"^[a-z0-9_]{1,40}$")
ALLOWED_ORIGIN_RE = re.compile(r"^https?://(127\.0\.0\.1|localhost)(:\d{1,5})?$")

# Register extra modern MIME types cleanly
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("video/mp4", ".mp4")


def compute_bond_info(affinity: int) -> tuple[int, str, float]:
    aff = max(0, int(affinity))
    cur_lv, cur_min, cur_title = BOND_LEVELS[0]
    next_min: int | None = None
    for idx, (lv, min_xp, title) in enumerate(BOND_LEVELS):
        if aff >= min_xp:
            cur_lv, cur_min, cur_title = lv, min_xp, title
            next_min = BOND_LEVELS[idx + 1][1] if idx + 1 < len(BOND_LEVELS) else None
        else:
            break
    if next_min is None or next_min <= cur_min:
        return cur_lv, cur_title, 1.0
    progress = max(0.0, min(1.0, (aff - cur_min) / float(next_min - cur_min)))
    return cur_lv, cur_title, round(progress, 3)


def read_sanitized_pet_stats() -> dict[str, Any]:
    """
    Read ONLY non-sensitive summary fields from audrey_state_v5.json.
    Never reads audrey_config.json, API keys, or raw todo text.
    """
    state_file = (WORKSPACE_ROOT / "audrey_pet_v5" / "audrey_state_v5.json").resolve()
    pet_root = (WORKSPACE_ROOT / "audrey_pet_v5").resolve()
    if pet_root not in state_file.parents or not state_file.is_file():
        return {"ok": True, "available": False}

    try:
        raw = json.loads(state_file.read_text(encoding="utf-8"))
        if not isinstance(raw, dict):
            return {"ok": True, "available": False}
    except Exception:
        return {"ok": True, "available": False}

    outfit_id = str(raw.get("outfit_id", "starlight"))
    if outfit_id not in OUTFIT_META:
        outfit_id = "starlight"
    outfit_name, outfit_sub = OUTFIT_META[outfit_id]

    try:
        affinity = max(0, int(raw.get("affinity", 0)))
    except Exception:
        affinity = 0

    try:
        streak_days = max(0, int(raw.get("streak_days", 0)))
    except Exception:
        streak_days = 0

    raw_todos = raw.get("todos", [])
    todos_total = 0
    todos_completed = 0
    if isinstance(raw_todos, list):
        for item in raw_todos:
            if isinstance(item, dict):
                todos_total += 1
                if bool(item.get("done", False)):
                    todos_completed += 1

    bond_level, bond_title, bond_progress = compute_bond_info(affinity)

    return {
        "ok": True,
        "available": True,
        "outfit_id": outfit_id,
        "outfit_name": outfit_name,
        "outfit_sub": outfit_sub,
        "bond_level": bond_level,
        "bond_title": bond_title,
        "bond_progress": bond_progress,
        "affinity": affinity,
        "streak_days": streak_days,
        "todos_completed": todos_completed,
        "todos_total": todos_total,
    }


def build_launch_spec(target_id: str) -> tuple[list[str], Path] | None:
    """Resolve an allowlisted launch command without shell=True."""
    if not isinstance(target_id, str) or not SAFE_ID_RE.match(target_id):
        return None
    entry = LAUNCH_ALLOWLIST.get(target_id)
    if not entry:
        return None
    script = entry["script"].resolve()
    cwd = entry["cwd"].resolve()
    if not script.is_file() or not cwd.is_dir():
        return None

    # Prefer pythonw on Windows so no extra console window pops up for GUI desktop pet
    exe = sys.executable
    if os.name == "nt":
        pythonw = shutil.which("pythonw")
        if pythonw:
            exe = pythonw
        else:
            candidate = Path(sys.executable).with_name("pythonw.exe")
            if candidate.is_file():
                exe = str(candidate)
    return [exe, str(script)], cwd


def is_valid_id(val: Any) -> bool:
    return isinstance(val, str) and bool(SAFE_ID_RE.match(val))


def resolve_safe_static_path(raw_url_path: str) -> tuple[Path | None, int]:
    """
    Safely map a URL path to a file strictly inside HUB_DIR.
    Blocks path traversal ('..', backslashes, URL-encoded dots, dotfiles).
    """
    # Strip query / fragment
    path_only = raw_url_path.split("?", 1)[0].split("#", 1)[0]

    # Reject raw traversal indicators before & after unquoting
    lowered_raw = path_only.lower()
    if "\\" in path_only or "%5c" in lowered_raw or "%2e" in lowered_raw or ".." in path_only:
        return None, HTTPStatus.FORBIDDEN

    decoded = urllib.parse.unquote(path_only)
    if "\\" in decoded or "\x00" in decoded or ".." in decoded:
        return None, HTTPStatus.FORBIDDEN

    rel = decoded.lstrip("/")
    if not rel:
        rel = "index.html"

    parts = [p for p in rel.split("/") if p]
    for seg in parts:
        if seg in (".", "..") or seg.startswith("."):
            return None, HTTPStatus.FORBIDDEN

    candidate = (HUB_DIR / Path(*parts)).resolve()
    try:
        candidate.relative_to(HUB_DIR)
    except ValueError:
        return None, HTTPStatus.FORBIDDEN

    if candidate.is_dir():
        candidate = (candidate / "index.html").resolve()
        try:
            candidate.relative_to(HUB_DIR)
        except ValueError:
            return None, HTTPStatus.FORBIDDEN

    if not candidate.is_file():
        return None, HTTPStatus.NOT_FOUND

    # Never serve server.py or launcher scripts as static web assets if undesired?
    # Keeping .py / .bat protected from accidental download over HTTP is good hygiene!
    if candidate.parent == HUB_DIR and candidate.suffix.lower() in (".py", ".bat"):
        return None, HTTPStatus.FORBIDDEN

    return candidate, HTTPStatus.OK


class ObservatoryRequestHandler(BaseHTTPRequestHandler):
    server_version = "AudreyObservatoryBridge/1.0"

    def log_message(self, format: str, *args: Any) -> None:
        # Concise clean log without dumping sensitive headers
        sys.stderr.write("[ObservatoryHub] %s\n" % (format % args))

    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def _check_local_origin(self) -> bool:
        origin = self.headers.get("Origin")
        if not origin:
            return True
        return bool(ALLOWED_ORIGIN_RE.match(origin.strip()))

    def _read_json_body(self) -> dict[str, Any] | None:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None
        if length <= 0 or length > 8192:
            return None
        raw = self.rfile.read(length)
        try:
            parsed = json.loads(raw.decode("utf-8"))
            return parsed if isinstance(parsed, dict) else None
        except Exception:
            return None

    def _serve_file_with_range(self, file_path: Path, content_type: str, download_name: str | None = None) -> None:
        try:
            file_size = file_path.stat().st_size
        except OSError:
            self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "file_not_found"})
            return

        range_header = self.headers.get("Range")
        start = 0
        end = file_size - 1
        status = HTTPStatus.OK

        if range_header and range_header.startswith("bytes="):
            spec = range_header[6:].strip().split(",")[0]
            if "-" in spec:
                lo_s, hi_s = spec.split("-", 1)
                try:
                    if lo_s == "":
                        suffix = int(hi_s)
                        start = max(0, file_size - suffix)
                    else:
                        start = int(lo_s)
                        if hi_s:
                            end = min(file_size - 1, int(hi_s))
                    if start < 0 or start > end or start >= file_size:
                        self.send_response(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                        self.send_header("Content-Range", f"bytes */{file_size}")
                        self.end_headers()
                        return
                    status = HTTPStatus.PARTIAL_CONTENT
                except ValueError:
                    start = 0
                    end = file_size - 1
                    status = HTTPStatus.OK

        chunk_len = (end - start) + 1
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(chunk_len))
        self.send_header("X-Content-Type-Options", "nosniff")
        if status == HTTPStatus.PARTIAL_CONTENT:
            self.send_header("Content-Range", f"bytes {start}-{end}/{file_size}")
        if download_name:
            self.send_header("Content-Disposition", f'attachment; filename="{download_name}"')
        self.end_headers()

        if self.command == "HEAD":
            return

        try:
            with file_path.open("rb") as fh:
                fh.seek(start)
                remaining = chunk_len
                while remaining > 0:
                    buf = fh.read(min(65536, remaining))
                    if not buf:
                        break
                    self.wfile.write(buf)
                    remaining -= len(buf)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def do_HEAD(self) -> None:
        self._handle_get_or_head()

    def do_GET(self) -> None:
        self._handle_get_or_head()

    def _handle_get_or_head(self) -> None:
        raw_path = self.path
        path_only = raw_path.split("?", 1)[0]

        if path_only == "/api/health":
            launch_avail = {
                k: (v["script"].is_file() and v["cwd"].is_dir())
                for k, v in LAUNCH_ALLOWLIST.items()
            }
            media_avail = {
                k: entry[0].is_file()
                for k, entry in MEDIA_ALLOWLIST.items()
            }
            folder_avail = {
                k: p.is_dir()
                for k, p in FOLDER_ALLOWLIST.items()
            }
            self._send_json(
                HTTPStatus.OK,
                {
                    "ok": True,
                    "mode": "local_bridge",
                    "hub_version": HUB_VERSION,
                    "launch_available": launch_avail,
                    "media_available": media_avail,
                    "folder_available": folder_avail,
                },
            )
            return

        if path_only == "/api/pet-stats":
            self._send_json(HTTPStatus.OK, read_sanitized_pet_stats())
            return

        if path_only.startswith("/api/media/"):
            media_id = path_only[len("/api/media/"):]
            if not is_valid_id(media_id) or media_id not in MEDIA_ALLOWLIST:
                self._send_json(HTTPStatus.FORBIDDEN, {"ok": False, "error": "media_not_allowlisted"})
                return
            media_path, mime = MEDIA_ALLOWLIST[media_id]
            resolved = media_path.resolve()
            if not resolved.is_file():
                self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "media_missing_locally"})
                return
            dl_name = resolved.name if mime == "application/zip" else None
            self._serve_file_with_range(resolved, mime, download_name=dl_name)
            return

        if path_only.startswith("/api/"):
            self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "unknown_api_endpoint"})
            return

        target, status = resolve_safe_static_path(raw_path)
        if target is None:
            self._send_json(status, {"ok": False, "error": "forbidden" if status == HTTPStatus.FORBIDDEN else "not_found"})
            return

        mime, _ = mimetypes.guess_type(str(target))
        if not mime:
            mime = "application/octet-stream"
        if mime.startswith("text/") or mime in ("application/javascript", "application/json", "image/svg+xml"):
            mime = f"{mime}; charset=utf-8"
        self._serve_file_with_range(target, mime)

    def do_POST(self) -> None:
        if not self._check_local_origin():
            self._send_json(HTTPStatus.FORBIDDEN, {"ok": False, "error": "origin_forbidden"})
            return

        path_only = self.path.split("?", 1)[0]
        payload = self._read_json_body()
        if payload is None:
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "invalid_json_body"})
            return

        target_id = payload.get("id")
        if not is_valid_id(target_id):
            self._send_json(HTTPStatus.FORBIDDEN, {"ok": False, "error": "invalid_or_disallowed_id"})
            return

        if path_only == "/api/launch":
            spec = build_launch_spec(target_id)
            if spec is None:
                code = HTTPStatus.FORBIDDEN if target_id not in LAUNCH_ALLOWLIST else HTTPStatus.NOT_FOUND
                self._send_json(code, {"ok": False, "error": "launch_target_unavailable"})
                return
            cmd, cwd = spec
            try:
                kwargs: dict[str, Any] = {
                    "cwd": str(cwd),
                    "shell": False,
                    "close_fds": True,
                }
                if os.name == "nt":
                    kwargs["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP
                subprocess.Popen(cmd, **kwargs)
                self._send_json(HTTPStatus.OK, {"ok": True, "launched": target_id})
            except OSError:
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": "launch_failed"})
            return

        if path_only == "/api/open-folder":
            folder = FOLDER_ALLOWLIST.get(target_id)
            if folder is None:
                self._send_json(HTTPStatus.FORBIDDEN, {"ok": False, "error": "folder_not_allowlisted"})
                return
            resolved = folder.resolve()
            if not resolved.is_dir():
                self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "folder_missing_locally"})
                return
            try:
                if os.name == "nt" and hasattr(os, "startfile"):
                    os.startfile(str(resolved))  # type: ignore[attr-defined]
                elif sys.platform == "darwin":
                    subprocess.Popen(["open", str(resolved)], shell=False)
                else:
                    subprocess.Popen(["xdg-open", str(resolved)], shell=False)
                self._send_json(HTTPStatus.OK, {"ok": True, "opened": target_id})
            except OSError:
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": "open_folder_failed"})
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "unknown_api_endpoint"})


def pick_port(preferred: int) -> int:
    for port in range(preferred, preferred + 20):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind((HOST, port))
                return port
            except OSError:
                continue
    return preferred


def main() -> None:
    parser = argparse.ArgumentParser(description="Audrey Winter Observatory Hub Local Bridge Server")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help="Local TCP port on 127.0.0.1")
    parser.add_argument("--no-browser", action="store_true", help="Do not auto-open the web browser")
    args = parser.parse_args()

    port = pick_port(args.port)
    httpd = ThreadingHTTPServer((HOST, port), ObservatoryRequestHandler)
    url = f"http://{HOST}:{port}/"

    print("============================================================")
    print("  奥黛丽 · 冬夜天文台总大厅 (本地桥接模式)")
    print(f"  访问地址: {url}")
    print("  安全绑定: 仅监听 127.0.0.1 · 白名单操作已启用")
    print("  按 Ctrl+C 可关闭本地服务")
    print("============================================================")

    if not args.no_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n正在安静关闭天文台本地桥接服务...")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
