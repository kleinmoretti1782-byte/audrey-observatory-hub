# ✦ 奥黛丽 · 冬夜天文台总大厅（Audrey Winter Observatory Hub）

> **形态 B · 本地全能启动器 + GitHub Pages 在线展厅双模门户**  
> 纯原生 `HTML + CSS + JS` 零构建前端 + 纯 Python 标准库本地桥接服务，汇集奥黛丽桌面伴侣、2027 跨年互动烟花、星轨专注白噪音混音台、NEBULA 粒子星河创作台、跨年纪念影片与 11 幅原画设定典藏。

- **在线展厅（GitHub Pages）**：`https://kleinmoretti1782-byte.github.io/audrey-observatory-hub/`
- **大视频与桌宠分享包（GitHub Releases）**：[Releases v1.0.0](https://github.com/kleinmoretti1782-byte/audrey-observatory-hub/releases/tag/v1.0.0)

---

## ✨ 双模无缝架构

| 模式 | 触发方式 | 体验特色 |
| --- | --- | --- |
| **🟢 本地桥接模式** | 运行 `启动天文台总大厅.bat` 或 `python server.py` | 自动检测 `127.0.0.1` 本地桥接：实时展示桌宠**脱敏状态**（穿着、羁绊、好感度、连陪天数、待办完成数）、一键启动桌宠 v5.1、打开作品目录、本地高速 Range 流式播放全部 MP4 视频 |
| **☁️ 在线展厅模式** | 直接部署至 GitHub Pages 或静态托管 | 零依赖全静态运行：9 个互动网页新标签即开即玩、冬夜短片与 11 张原画灯箱直接浏览、大视频与桌宠 v5.1 分享包优雅切换至 GitHub Releases 链接与本地启动指南，绝不露失效按钮 |

---

## 🌌 馆藏作品清单

### 1. 桌面伴侣（1）
- **奥黛丽桌宠 v5.1 · 星轨活体伴侣**：四套星轨衣橱换装、10 级羁绊成长、轻盈待办小秘书与互动小玩具（[Releases 下载分享包](https://github.com/kleinmoretti1782-byte/audrey-observatory-hub/releases/tag/v1.0.0)）

### 2. 互动网页（9，零构建在线试玩）
- **2027 跨年互动烟花**（`works/audrey_2027_countdown/`）：露台烟花盛典、跨年倒计时与 Web Audio 礼炮音效
- **星轨专注白噪音混音台**（`works/audrey_ambient_mixer/`）：8 轨纯 Web Audio 实时合成白噪音、睡眠渐弱与专注番茄钟
- **NEBULA · 粒子星河创作台**（`works/nebula/`，特别联动展品）：WebGL2 百万级 GPGPU 3D 粒子星河与生成式音乐
- **Audrey Starlight v2.0 主题展厅**（`works/starlight_theme/`）：深浅双模式 8 套配色与 WCAG 2.1 实时对比度校验
- **星轨筑音师 · Orbital Synth**（`works/demos/orbital_synth.html`）
- **奥黛丽物理实验室**（`works/demos/audrey_lab.html`）
- **冬夜圣诞互动礼物盒**（`works/demos/christmas_gift.html`）
- **Antigravity 启动仪式动画**（`works/demos/antigravity_launch.html`）
- **奥黛丽桌宠 · 网页互动版**（`works/demos/audrey_pet_widget.html`）

### 3. 跨年与冬夜视频（4）
- **冬夜天文台 · 星轨印象短片**（16:9 · 4.8 MB，已内置于 `media/`）
- **2027 跨年烟花盛典 · 升级版 v2**（16:9 · 14.1 MB，本地直连 / Releases）
- **2027 跨年烟花盛典 · 经典版 v1**（16:9 · 14.3 MB，本地直连 / Releases）
- **2027 跨年烟花盛典 · 竖屏珍藏版**（9:16 · 12.0 MB，本地直连 / Releases）

### 4. 原画画廊（11 幅）
- 角色基准立绘、2027 跨年露台主视觉、午夜星空与晨光白昼壁纸、三套衣橱设定原画、三张桌宠动作表情设定表。
- 列表使用轻量缩略图（`gallery/thumbs/`）极速加载，点击进入高清原图灯箱（支持键盘 `←` / `→` 切图与 `ESC` 关闭）。

---

## 🖼️ 界面预览

> 午夜星空 & 晨光白昼双主题玻璃拟态门户（可替换为你的实机截图）：
>
> ![冬夜天文台主视觉预览](gallery/thumbs/audrey_home_dark_1798372397347.jpg)
>
> <!-- 预留实机截图占位：
> ![午夜星空总大厅](docs/screenshot_midnight.png)
> ![晨光白昼与原画灯箱](docs/screenshot_daylight.png)
> -->

---

## 🚀 本地形态 B 一键启动

1. 确保本机已安装 **Python 3.9+**（无需额外第三方依赖）。
2. 在 Windows 上直接双击根目录的 **`启动天文台总大厅.bat`**，或在终端运行：
   ```bash
   python server.py --port 8780
   ```
3. 浏览器会自动打开 `http://127.0.0.1:8780/`，顶部徽标显示 **🟢 本地桥接模式** 即表示就绪。

### 本地桥接安全设计
- **仅绑定 `127.0.0.1`**：绝不暴露至局域网或 `0.0.0.0`。
- **严格白名单（Allowlist）**：`POST /api/launch`、`POST /api/open-folder`、`GET /api/media/<id>` 仅接受预定义的固定项目 ID，禁止任意路径或命令参数，启动子进程禁用 `shell=True`。
- **隐私脱敏**：`GET /api/pet-stats` 仅返回穿着、羁绊等级、好感度、连续陪伴天数与待办完成计数，绝不读取或暴露 `audrey_config.json`、API Key 或待办原文。
- **路径穿越与来源防护**：拦截 `..` / `%2e` / 隐藏点文件访问，并校验 `POST` 请求的本地 `Origin`。

---

## ☁️ GitHub Pages 纯静态部署

本仓库根目录下即为完整纯静态站点（已内置 `.nojekyll`）：
1. 推送仓库至 GitHub；
2. 在仓库 **Settings → Pages** 中将 Source 设为 **Deploy from a branch**，分支选择 `main`、目录选择 `/ (root)`；
3. 等待片刻即可通过 `https://<username>.github.io/audrey-observatory-hub/` 在线访问。

---

## 📄 开源协议

本项目基于 [MIT License](LICENSE) 开源。
