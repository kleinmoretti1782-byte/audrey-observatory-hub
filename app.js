/**
 * Audrey Winter Observatory Hub — Dual-Mode Portal Logic
 * Auto-detects Local Bridge Mode (/api/health) vs Online GitHub Pages Exhibition Mode.
 */
(function (global) {
  'use strict';

  const THEME_STORAGE_KEY = 'audrey_observatory_hub_theme_v1';
  // Target 2027-01-01 00:00:00 UTC+8
  const TARGET_2027_MS = Date.parse('2027-01-01T00:00:00+08:00');

  const VECTOR_COVERS = {
    mixer: `
      <svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="gm1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0b1332"/>
            <stop offset="55%" stop-color="#1a1f4c"/>
            <stop offset="100%" stop-color="#2a1d48"/>
          </linearGradient>
          <linearGradient id="gm2" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#6ec6ff"/>
            <stop offset="50%" stop-color="#b794ff"/>
            <stop offset="100%" stop-color="#f5d08a"/>
          </linearGradient>
        </defs>
        <rect width="640" height="360" fill="url(#gm1)"/>
        <ellipse cx="320" cy="182" rx="240" ry="74" fill="none" stroke="rgba(183,148,255,0.22)" stroke-width="1.5" transform="rotate(-10 320 182)"/>
        <path d="M40 215 Q130 140 220 205 T400 185 T600 198" fill="none" stroke="url(#gm2)" stroke-width="4" stroke-linecap="round" opacity="0.9"/>
        <path d="M40 235 Q150 185 260 235 T480 215 T600 225" fill="none" stroke="#66d9ef" stroke-width="2" opacity="0.45"/>
        <g fill="#f7d688" opacity="0.88">
          <path d="M510 74 L514 86 L526 90 L514 94 L510 106 L506 94 L494 90 L506 86 Z"/>
          <circle cx="122" cy="84" r="3"/><circle cx="182" cy="112" r="2"/><circle cx="430" cy="108" r="2.5"/>
        </g>
        <g transform="translate(175 112)" stroke="rgba(255,255,255,0.28)" stroke-width="3" stroke-linecap="round">
          <line x1="0" y1="0" x2="0" y2="115"/><circle cx="0" cy="48" r="8" fill="#6ec6ff" stroke="#fff" stroke-width="2"/>
          <line x1="58" y1="0" x2="58" y2="115"/><circle cx="58" cy="30" r="8" fill="#ff9666" stroke="#fff" stroke-width="2"/>
          <line x1="116" y1="0" x2="116" y2="115"/><circle cx="116" cy="68" r="8" fill="#b794ff" stroke="#fff" stroke-width="2"/>
          <line x1="174" y1="0" x2="174" y2="115"/><circle cx="174" cy="42" r="8" fill="#f5d08a" stroke="#fff" stroke-width="2"/>
          <line x1="232" y1="0" x2="232" y2="115"/><circle cx="232" cy="60" r="8" fill="#80e5c8" stroke="#fff" stroke-width="2"/>
          <line x1="290" y1="0" x2="290" y2="115"/><circle cx="290" cy="36" r="8" fill="#66d9ef" stroke="#fff" stroke-width="2"/>
        </g>
      </svg>`,
    nebula: `
      <svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="gn1" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.9"/>
            <stop offset="28%" stop-color="#a855f7" stop-opacity="0.55"/>
            <stop offset="65%" stop-color="#1e1b4b" stop-opacity="0.9"/>
            <stop offset="100%" stop-color="#050714"/>
          </radialGradient>
        </defs>
        <rect width="640" height="360" fill="#050714"/>
        <rect width="640" height="360" fill="url(#gn1)"/>
        <ellipse cx="320" cy="180" rx="210" ry="62" fill="none" stroke="#f8d488" stroke-width="3" opacity="0.72" transform="rotate(-14 320 180)"/>
        <ellipse cx="320" cy="180" rx="165" ry="44" fill="none" stroke="#67e8f9" stroke-width="2" opacity="0.55" transform="rotate(-14 320 180)"/>
        <circle cx="320" cy="180" r="46" fill="#04050c" stroke="#fde68a" stroke-width="2.5"/>
        <g fill="#ffffff" opacity="0.85">
          <circle cx="110" cy="70" r="2.2"/><circle cx="520" cy="95" r="2.6"/><circle cx="485" cy="272" r="2"/><circle cx="164" cy="264" r="2.4"/><circle cx="240" cy="72" r="1.8"/><circle cx="412" cy="64" r="2"/>
        </g>
      </svg>`,
    synth: `
      <svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">
        <rect width="640" height="360" fill="#0c1029"/>
        <circle cx="320" cy="180" r="132" fill="none" stroke="rgba(167,139,250,0.34)" stroke-width="1.5"/>
        <circle cx="320" cy="180" r="92" fill="none" stroke="rgba(110,198,255,0.45)" stroke-width="2"/>
        <circle cx="320" cy="180" r="52" fill="none" stroke="rgba(247,214,136,0.55)" stroke-width="2"/>
        <circle cx="320" cy="180" r="12" fill="#f7d688"/>
        <circle cx="412" cy="180" r="8" fill="#6ec6ff"/><circle cx="255" cy="115" r="7" fill="#c084fc"/><circle cx="290" cy="270" r="8" fill="#80e5c8"/><circle cx="430" cy="108" r="6" fill="#f7d688"/>
        <line x1="320" y1="180" x2="412" y2="180" stroke="rgba(110,198,255,0.5)" stroke-width="1.5"/>
        <line x1="320" y1="180" x2="255" y2="115" stroke="rgba(192,132,252,0.5)" stroke-width="1.5"/>
      </svg>`,
    lab: `
      <svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">
        <rect width="640" height="360" fill="#09152b"/>
        <path d="M80 280 Q220 90 360 220 T570 110" fill="none" stroke="#66d9ef" stroke-width="3" stroke-dasharray="7 7" opacity="0.75"/>
        <circle cx="215" cy="166" r="24" fill="rgba(102,217,239,0.22)" stroke="#66d9ef" stroke-width="2.5"/>
        <circle cx="385" cy="212" r="32" fill="rgba(167,139,250,0.22)" stroke="#a78bfa" stroke-width="2.5"/>
        <circle cx="495" cy="136" r="18" fill="rgba(247,214,136,0.24)" stroke="#f7d688" stroke-width="2.5"/>
        <g stroke="rgba(255,255,255,0.12)" stroke-width="1">
          <line x1="0" y1="90" x2="640" y2="90"/><line x1="0" y1="180" x2="640" y2="180"/><line x1="0" y1="270" x2="640" y2="270"/>
        </g>
      </svg>`,
    gift: `
      <svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="gg1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#19163a"/>
            <stop offset="100%" stop-color="#3b1d45"/>
          </linearGradient>
        </defs>
        <rect width="640" height="360" fill="url(#gg1)"/>
        <rect x="242" y="142" width="156" height="126" rx="16" fill="rgba(244,114,182,0.25)" stroke="#f9a8d4" stroke-width="2.5"/>
        <rect x="230" y="118" width="180" height="34" rx="10" fill="rgba(247,214,136,0.28)" stroke="#f7d688" stroke-width="2.5"/>
        <line x1="320" y1="118" x2="320" y2="268" stroke="#f7d688" stroke-width="8"/>
        <path d="M320 118 C286 74 252 104 292 118 M320 118 C354 74 388 104 348 118" fill="none" stroke="#f7d688" stroke-width="4" stroke-linecap="round"/>
        <g fill="#fff" opacity="0.72">
          <circle cx="120" cy="76" r="4"/><circle cx="174" cy="188" r="3"/><circle cx="494" cy="96" r="4.5"/><circle cx="520" cy="224" r="3"/>
        </g>
      </svg>`,
    launch: `
      <svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg">
        <rect width="640" height="360" fill="#070d22"/>
        <ellipse cx="320" cy="240" rx="220" ry="42" fill="none" stroke="rgba(110,198,255,0.34)" stroke-width="2"/>
        <ellipse cx="320" cy="240" rx="135" ry="24" fill="none" stroke="rgba(247,214,136,0.48)" stroke-width="2"/>
        <path d="M320 62 L352 168 L320 150 L288 168 Z" fill="#eef4ff" stroke="#8ea5ff" stroke-width="2"/>
        <path d="M320 156 L338 242 L320 220 L302 242 Z" fill="#f7d688" opacity="0.88"/>
        <path d="M320 34 L324 44 L334 48 L324 52 L320 62 L316 52 L306 48 L316 44 Z" fill="#f7d688"/>
      </svg>`
  };

  function safeStorageGet(key) {
    try {
      return global.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      global.localStorage.setItem(key, val);
    } catch (_) {
      // Ignore privacy mode errors
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* =========================================================================
     Lightweight Winter Starfield & Four-Point Star Canvas
     ========================================================================= */
  class StarfieldBackdrop {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.theme = 'midnight';
      this.w = 1;
      this.h = 1;
      this.dpr = 1;
      this.rafId = null;
      this.lastTs = 0;
      this.time = 0;
      this.stars = [];
      this.crossStars = [];

      for (let i = 0; i < 82; i++) {
        this.stars.push({
          x: Math.random(),
          y: Math.random(),
          r: 0.6 + Math.random() * 1.4,
          phase: Math.random() * Math.PI * 2,
          speed: 0.5 + Math.random() * 1.2,
          driftY: 0.002 + Math.random() * 0.005
        });
      }
      for (let i = 0; i < 12; i++) {
        this.crossStars.push({
          x: 0.06 + Math.random() * 0.88,
          y: 0.06 + Math.random() * 0.72,
          size: 4 + Math.random() * 5.5,
          phase: Math.random() * Math.PI * 2,
          speed: 0.6 + Math.random() * 0.8
        });
      }

      global.addEventListener('resize', () => this.resize());
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.stop();
        else this.start();
      });
      this.resize();
    }

    setTheme(theme) {
      this.theme = theme === 'daylight' ? 'daylight' : 'midnight';
    }

    resize() {
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.w = Math.max(1, global.innerWidth);
      this.h = Math.max(1, global.innerHeight);
      this.canvas.width = Math.floor(this.w * this.dpr);
      this.canvas.height = Math.floor(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    start() {
      if (this.rafId) return;
      this.lastTs = performance.now();
      const tick = (ts) => {
        const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
        this.lastTs = ts;
        this.time += dt;
        this._draw(dt);
        this.rafId = global.requestAnimationFrame(tick);
      };
      this.rafId = global.requestAnimationFrame(tick);
    }

    stop() {
      if (this.rafId) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _draw(dt) {
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;
      const isDay = this.theme === 'daylight';

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      if (isDay) {
        bg.addColorStop(0, '#e5effb');
        bg.addColorStop(0.52, '#f5efe9');
        bg.addColorStop(1, '#fce9db');
      } else {
        bg.addColorStop(0, '#050816');
        bg.addColorStop(0.5, '#0c132d');
        bg.addColorStop(1, '#141736');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Soft celestial aurora veil
      const gx = w * (0.24 + Math.sin(this.time * 0.08) * 0.05);
      const gy = h * 0.2;
      const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.max(w, h) * 0.56);
      if (isDay) {
        grad.addColorStop(0, 'rgba(255, 224, 178, 0.44)');
        grad.addColorStop(0.5, 'rgba(176, 208, 250, 0.18)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else {
        grad.addColorStop(0, 'rgba(124, 112, 246, 0.20)');
        grad.addColorStop(0.45, 'rgba(64, 126, 226, 0.10)');
        grad.addColorStop(1, 'rgba(5, 8, 22, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle Observatory Astrolabe Arcs
      ctx.save();
      ctx.strokeStyle = isDay ? 'rgba(120, 142, 188, 0.13)' : 'rgba(182, 204, 255, 0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(w * 0.52, h * 0.36, Math.min(w, h) * 0.68, Math.min(w, h) * 0.23, -0.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(w * 0.52, h * 0.36, Math.min(w, h) * 0.44, Math.min(w, h) * 0.14, 0.14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Twinkling stardust & gentle winter snowlight
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        s.phase += dt * s.speed;
        s.y = (s.y + s.driftY * dt) % 1;
        const a = (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(s.phase))) * (isDay ? 0.30 : 0.62);
        ctx.fillStyle = isDay
          ? `rgba(255, 246, 224, ${a.toFixed(3)})`
          : `rgba(222, 234, 255, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Four-point star glints (✦)
      for (let i = 0; i < this.crossStars.length; i++) {
        const c = this.crossStars[i];
        c.phase += dt * c.speed;
        const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(c.phase));
        const cx = c.x * w;
        const cy = c.y * h;
        const r = c.size * (0.75 + pulse * 0.35);
        const alpha = pulse * (isDay ? 0.34 : 0.66);

        ctx.fillStyle = isDay
          ? `rgba(210, 146, 48, ${alpha.toFixed(3)})`
          : `rgba(247, 214, 136, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.quadraticCurveTo(cx, cy, cx + r, cy);
        ctx.quadraticCurveTo(cx, cy, cx, cy + r);
        ctx.quadraticCurveTo(cx, cy, cx - r, cy);
        ctx.quadraticCurveTo(cx, cy, cx, cy - r);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  /* =========================================================================
     Main Application Controller
     ========================================================================= */
  function initHub() {
    const { WORKS, ARTWORKS, REPO_URL, RELEASES_PAGE_URL, RELEASE_BASE } = global.AudreyHubCatalog;

    const state = {
      theme: safeStorageGet(THEME_STORAGE_KEY) === 'daylight' ? 'daylight' : 'midnight',
      category: 'all',
      query: '',
      localBridge: false,
      bridgeMeta: {
        launch_available: {},
        media_available: {},
        folder_available: {}
      },
      petStats: null,
      lightboxIndex: 0
    };

    const dom = {
      canvas: document.getElementById('starfieldCanvas'),
      audreyWhisper: document.getElementById('audreyWhisper'),
      modeBadge: document.getElementById('modeBadge'),
      modeBadgeText: document.getElementById('modeBadgeText'),
      nyCountdownLabel: document.getElementById('nyCountdownLabel'),
      nyCountdownValue: document.getElementById('nyCountdownValue'),
      themeToggleBtn: document.getElementById('themeToggleBtn'),
      themeToggleText: document.getElementById('themeToggleText'),
      themeMoonSvg: document.getElementById('themeMoonSvg'),
      themeSunSvg: document.getElementById('themeSunSvg'),

      companionStrip: document.getElementById('companionStrip'),
      categoryTabs: document.getElementById('categoryTabs'),
      searchInput: document.getElementById('searchInput'),
      clearSearchBtn: document.getElementById('clearSearchBtn'),

      worksSection: document.getElementById('worksSection'),
      worksSectionTitle: document.getElementById('worksSectionTitle'),
      worksResultHint: document.getElementById('worksResultHint'),
      worksGrid: document.getElementById('worksGrid'),
      gallerySection: document.getElementById('gallerySection'),
      galleryGrid: document.getElementById('galleryGrid'),
      emptyState: document.getElementById('emptyState'),
      resetFilterBtn: document.getElementById('resetFilterBtn'),

      footerGuideBtn: document.getElementById('footerGuideBtn'),
      footerRepoLink: document.getElementById('footerRepoLink'),
      footerReleaseLink: document.getElementById('footerReleaseLink'),

      videoModal: document.getElementById('videoModal'),
      videoModalTitle: document.getElementById('videoModalTitle'),
      videoSourceBadge: document.getElementById('videoSourceBadge'),
      videoFrameWrap: document.getElementById('videoFrameWrap'),
      modalVideoEl: document.getElementById('modalVideoEl'),
      videoModalDesc: document.getElementById('videoModalDesc'),
      videoDownloadLink: document.getElementById('videoDownloadLink'),
      closeVideoModalBtn: document.getElementById('closeVideoModalBtn'),

      lightboxModal: document.getElementById('lightboxModal'),
      lightboxTitle: document.getElementById('lightboxTitle'),
      lightboxCounter: document.getElementById('lightboxCounter'),
      lightboxImg: document.getElementById('lightboxImg'),
      lightboxSubtitle: document.getElementById('lightboxSubtitle'),
      lightboxCaption: document.getElementById('lightboxCaption'),
      lightboxDownloadLink: document.getElementById('lightboxDownloadLink'),
      lightboxPrevBtn: document.getElementById('lightboxPrevBtn'),
      lightboxNextBtn: document.getElementById('lightboxNextBtn'),
      closeLightboxBtn: document.getElementById('closeLightboxBtn'),

      guideModal: document.getElementById('guideModal'),
      guideReleaseBtn: document.getElementById('guideReleaseBtn'),
      closeGuideBtn: document.getElementById('closeGuideBtn'),
      toastContainer: document.getElementById('toastContainer')
    };

    dom.footerRepoLink.href = REPO_URL;
    dom.footerReleaseLink.href = RELEASES_PAGE_URL;
    dom.guideReleaseBtn.href = RELEASES_PAGE_URL;

    const starfield = new StarfieldBackdrop(dom.canvas);
    starfield.start();

    function showToast(msg) {
      const el = document.createElement('div');
      el.className = 'toast';
      el.textContent = msg;
      dom.toastContainer.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transition = 'opacity 260ms ease';
        setTimeout(() => el.remove(), 280);
      }, 2800);
    }

    function setWhisper(msg) {
      dom.audreyWhisper.textContent = msg;
    }

    /* =========================================================================
       Dual Theme
       ========================================================================= */
    function applyTheme(theme) {
      state.theme = theme === 'daylight' ? 'daylight' : 'midnight';
      document.documentElement.setAttribute('data-theme', state.theme);
      starfield.setTheme(state.theme);
      const isDay = state.theme === 'daylight';
      dom.themeToggleText.textContent = isDay ? '晨光白昼' : '午夜星空';
      dom.themeMoonSvg.classList.toggle('hidden', isDay);
      dom.themeSunSvg.classList.toggle('hidden', !isDay);
      safeStorageSet(THEME_STORAGE_KEY, state.theme);
    }

    /* =========================================================================
       Real-time 2027 New Year Countdown
       ========================================================================= */
    function updateCountdown() {
      const now = Date.now();
      const diff = TARGET_2027_MS - now;
      if (diff > 0) {
        const totalSec = Math.floor(diff / 1000);
        const days = Math.floor(totalSec / 86400);
        const hours = Math.floor((totalSec % 86400) / 3600);
        const mins = Math.floor((totalSec % 3600) / 60);
        const secs = totalSec % 60;
        const pad = (n) => String(n).padStart(2, '0');
        dom.nyCountdownLabel.textContent = '距 2027 跨年';
        dom.nyCountdownValue.textContent = days > 0
          ? `${days}天 ${pad(hours)}:${pad(mins)}:${pad(secs)}`
          : `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
      } else {
        const daysSince = Math.floor((now - TARGET_2027_MS) / 86400000) + 1;
        dom.nyCountdownLabel.textContent = '2027 新年快乐';
        dom.nyCountdownValue.textContent = `第 ${daysSince} 天 ✦`;
      }
    }

    /* =========================================================================
       Local Bridge Detection & API Actions
       ========================================================================= */
    async function probeLocalBridge() {
      if (global.location.protocol === 'file:') {
        state.localBridge = false;
        syncModeUI();
        return;
      }

      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 1400) : null;
      try {
        const res = await fetch('/api/health', {
          cache: 'no-store',
          signal: controller ? controller.signal : undefined
        });
        if (!res.ok) throw new Error('health_not_ok');
        const data = await res.json();
        if (data && data.ok && data.mode === 'local_bridge') {
          state.localBridge = true;
          state.bridgeMeta = {
            launch_available: data.launch_available || {},
            media_available: data.media_available || {},
            folder_available: data.folder_available || {}
          };
          await fetchSanitizedPetStats();
        }
      } catch (_) {
        state.localBridge = false;
      } finally {
        if (timer) clearTimeout(timer);
        syncModeUI();
        renderAll();
      }
    }

    async function fetchSanitizedPetStats() {
      try {
        const res = await fetch('/api/pet-stats', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.ok && data.available) {
          state.petStats = data;
        }
      } catch (_) {
        state.petStats = null;
      }
    }

    async function triggerLocalLaunch(id) {
      if (!state.localBridge) {
        openGuideModal();
        return;
      }
      try {
        const res = await fetch('/api/launch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id })
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          showToast('🚀 奥黛丽桌宠正在降临到你的桌面喵～');
          setWhisper('桌宠已经唤醒啦！快去桌面角落找奥黛丽玩吧 ✦');
        } else {
          showToast('未能启动本地桌宠，请确认目录存在或查看启动指南。');
        }
      } catch (_) {
        showToast('本地桥接连接异常，已为你打开启动指南。');
        openGuideModal();
      }
    }

    async function triggerOpenFolder(id, title) {
      if (!state.localBridge) return;
      try {
        const res = await fetch('/api/open-folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id })
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          showToast(`📂 已在资源管理器打开「${title || id}」目录`);
        } else {
          showToast('本地未找到对应作品文件夹。');
        }
      } catch (_) {
        showToast('打开本地目录失败，请确认本地桥接正在运行。');
      }
    }

    function syncModeUI() {
      dom.modeBadge.classList.toggle('mode-local', state.localBridge);
      dom.modeBadge.classList.toggle('mode-static', !state.localBridge);
      dom.modeBadgeText.textContent = state.localBridge ? '本地桥接模式' : '在线展厅模式';
      dom.modeBadge.title = state.localBridge
        ? '已连接 127.0.0.1 本地桥接：支持桌宠一键唤醒、脱敏状态、打开目录与本地视频直播'
        : '纯静态展厅模式：网页作品即开即玩，桌宠与大视频自动指向 GitHub Releases';

      renderCompanionStrip();
    }

    function renderCompanionStrip() {
      if (state.localBridge && state.petStats && state.petStats.available) {
        const p = state.petStats;
        const pct = Math.round((p.bond_progress || 0) * 100);
        const canLaunch = Boolean(state.bridgeMeta.launch_available && state.bridgeMeta.launch_available.pet_v5);
        dom.companionStrip.innerHTML = `
          <div class="companion-left">
            <span class="companion-tag">✦ 奥黛丽桌宠实时态（已脱敏）</span>
            <div class="stat-pills">
              <span class="stat-pill">当前穿着 <strong>${escapeHtml(p.outfit_name)}</strong></span>
              <span class="stat-pill">
                羁绊 <strong>Lv.${p.bond_level} · ${escapeHtml(p.bond_title)}</strong>
                <span class="bond-mini-bar" title="距下一级 ${pct}%"><span class="bond-mini-fill" style="width:${pct}%"></span></span>
              </span>
              <span class="stat-pill tabular-nums">好感度 <strong>${p.affinity}</strong></span>
              <span class="stat-pill tabular-nums">连陪 <strong>${p.streak_days} 天</strong></span>
              <span class="stat-pill tabular-nums">待办完成 <strong>${p.todos_completed} / ${p.todos_total}</strong></span>
            </div>
          </div>
          <div class="companion-actions">
            ${canLaunch ? '<button id="stripLaunchPetBtn" class="btn-primary" type="button">🚀 启动奥黛丽桌宠</button>' : ''}
            <button id="stripOpenPetFolderBtn" class="btn-secondary" type="button">📂 打开桌宠目录</button>
          </div>
        `;
        const launchBtn = document.getElementById('stripLaunchPetBtn');
        const folderBtn = document.getElementById('stripOpenPetFolderBtn');
        if (launchBtn) launchBtn.addEventListener('click', () => triggerLocalLaunch('pet_v5'));
        if (folderBtn) folderBtn.addEventListener('click', () => triggerOpenFolder('pet_v5', '奥黛丽桌宠 v5.1'));
      } else {
        const petShareHref = state.localBridge && state.bridgeMeta.media_available.pet_v5_share_zip
          ? '/api/media/pet_v5_share_zip'
          : `${RELEASE_BASE}/audrey_pet_v5_share.zip`;
        dom.companionStrip.innerHTML = `
          <div class="companion-left">
            <span class="companion-tag">✦ 冬夜天文台馆藏总览</span>
            <div class="stat-pills">
              <span class="stat-pill">桌面伴侣 <strong>1</strong></span>
              <span class="stat-pill">互动网页 <strong>${WORKS.filter((w) => w.category === 'web').length}</strong></span>
              <span class="stat-pill">珍藏视频 <strong>${WORKS.filter((w) => w.category === 'video').length}</strong></span>
              <span class="stat-pill">设定原画 <strong>${ARTWORKS.length}</strong></span>
            </div>
          </div>
          <div class="companion-actions">
            <a class="btn-primary" href="${escapeHtml(petShareHref)}" target="_blank" rel="noopener">📦 获取桌宠分享包</a>
            <button id="stripGuideBtn" class="btn-secondary" type="button">📖 查看本地启动命令</button>
          </div>
        `;
        const guideBtn = document.getElementById('stripGuideBtn');
        if (guideBtn) guideBtn.addEventListener('click', openGuideModal);
      }
    }

    /* =========================================================================
       Filtering & Rendering Cards + Gallery
       ========================================================================= */
    function matchesQuery(item, q) {
      if (!q) return true;
      const hay = [
        item.title,
        item.en,
        item.subtitle,
        item.description,
        item.caption,
        item.categoryLabel,
        item.badge,
        ...(item.tags || [])
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    }

    function updateTabCounts() {
      const q = state.query.trim().toLowerCase();
      const wMatches = WORKS.filter((w) => matchesQuery(w, q));
      const aMatches = ARTWORKS.filter((a) => matchesQuery(a, q));

      const counts = {
        all: wMatches.length + aMatches.length,
        pet: wMatches.filter((w) => w.category === 'pet').length,
        web: wMatches.filter((w) => w.category === 'web').length,
        video: wMatches.filter((w) => w.category === 'video').length,
        gallery: aMatches.length
      };
      Object.keys(counts).forEach((k) => {
        const el = dom.categoryTabs.querySelector(`[data-count-for="${k}"]`);
        if (el) el.textContent = String(counts[k]);
      });
    }

    function renderWorkCard(work) {
      const card = document.createElement('article');
      card.className = 'work-card';
      card.dataset.workId = work.id;

      // Cover
      let coverInner = '';
      if (work.coverType === 'vector') {
        coverInner = `<div class="vector-cover">${VECTOR_COVERS[work.coverTheme] || ''}</div>`;
      } else {
        const portraitCls = work.aspect === 'portrait' ? ' class="portrait-focus"' : '';
        coverInner = `<img src="${escapeHtml(work.coverSrc)}" alt="${escapeHtml(work.title)}" loading="lazy"${portraitCls}>`;
      }

      const playOverlay = work.category === 'video'
        ? `<button type="button" class="video-play-overlay" data-action="play-video" aria-label="播放 ${escapeHtml(work.title)}">
             <span class="video-play-circle">
               <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.02-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z"/></svg>
             </span>
           </button>`
        : '';

      // Mode-aware action buttons
      let actionsHtml = '';
      if (work.category === 'pet') {
        const canLaunch = state.localBridge && state.bridgeMeta.launch_available[work.launchId];
        const canOpenDir = state.localBridge && state.bridgeMeta.folder_available[work.folderId];
        if (canLaunch) {
          actionsHtml = `
            <button type="button" class="btn-primary" data-action="launch-pet">🚀 启动奥黛丽桌宠</button>
            ${canOpenDir ? '<button type="button" class="btn-secondary" data-action="open-folder">📂 打开目录</button>' : ''}
            <button type="button" class="btn-ghost" data-action="open-guide">📖 指南</button>
          `;
        } else {
          actionsHtml = `
            <a class="btn-primary" href="${escapeHtml(work.releaseDownloadUrl)}" target="_blank" rel="noopener">📦 下载分享包 (${escapeHtml(work.releaseSize)})</a>
            <button type="button" class="btn-secondary" data-action="open-guide">📖 查看启动命令</button>
          `;
        }
      } else if (work.category === 'web') {
        const canOpenDir = state.localBridge && work.folderId && state.bridgeMeta.folder_available[work.folderId];
        actionsHtml = `
          <a class="btn-primary" href="${escapeHtml(work.href)}" target="_blank" rel="noopener">✦ 新标签试玩</a>
          ${canOpenDir ? '<button type="button" class="btn-secondary" data-action="open-folder">📂 打开目录</button>' : ''}
        `;
      } else if (work.category === 'video') {
        const isLocalStream = state.localBridge && state.bridgeMeta.media_available[work.mediaId];
        const canOpenDir = state.localBridge && work.folderId && state.bridgeMeta.folder_available[work.folderId];
        const dlHref = isLocalStream ? `/api/media/${work.mediaId}` : work.downloadUrl;
        actionsHtml = `
          <button type="button" class="btn-primary" data-action="play-video">▶ 弹窗预览播放</button>
          <a class="btn-secondary" href="${escapeHtml(dlHref)}" target="_blank" rel="noopener">⬇ 原片</a>
          ${canOpenDir ? '<button type="button" class="btn-ghost" data-action="open-folder" title="打开视频所在文件夹">📂</button>' : ''}
        `;
      }

      const tagsHtml = (work.tags || [])
        .map((t) => `<span class="card-tag">${escapeHtml(t)}</span>`)
        .join('');

      card.innerHTML = `
        <div class="card-cover">
          ${coverInner}
          <div class="cover-top-badges">
            <span class="cover-pill">${escapeHtml(work.categoryLabel)}</span>
            <span class="cover-pill accent-star">${escapeHtml(work.badge)}</span>
          </div>
          ${playOverlay}
        </div>
        <div class="card-body">
          <div class="card-titles">
            <h3>${escapeHtml(work.title)}</h3>
            <span class="card-en">${escapeHtml(work.en)}</span>
          </div>
          <p class="card-desc">${escapeHtml(work.description)}</p>
          <div class="card-tags">${tagsHtml}</div>
          <div class="card-actions">${actionsHtml}</div>
        </div>
      `;

      card.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.dataset.action;
        if (action === 'launch-pet') {
          triggerLocalLaunch(work.launchId);
        } else if (action === 'open-folder') {
          triggerOpenFolder(work.folderId, work.title);
        } else if (action === 'open-guide') {
          openGuideModal();
        } else if (action === 'play-video') {
          openVideoModal(work);
        }
      });

      return card;
    }

    function renderGallery(artList) {
      dom.galleryGrid.innerHTML = '';
      const frag = document.createDocumentFragment();
      artList.forEach((art) => {
        const origIdx = ARTWORKS.findIndex((x) => x.id === art.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'art-card';
        btn.dataset.artId = art.id;
        btn.innerHTML = `
          <div class="art-thumb-wrap">
            <img src="${escapeHtml(art.thumb)}" alt="${escapeHtml(art.title)}" loading="lazy">
          </div>
          <div class="art-meta">
            <span class="art-title">${escapeHtml(art.title)}</span>
            <span class="art-sub">${escapeHtml(art.subtitle)}</span>
          </div>
        `;
        btn.addEventListener('click', () => openLightbox(origIdx >= 0 ? origIdx : 0));
        frag.appendChild(btn);
      });
      dom.galleryGrid.appendChild(frag);
    }

    function renderAll() {
      const q = state.query.trim().toLowerCase();
      updateTabCounts();

      const catTitleMap = {
        all: '星轨展柜 · 全部互动与影音作品',
        pet: '桌面伴侣 · 奥黛丽桌宠',
        web: '互动网页 · 零依赖在线试玩',
        video: '跨年与冬夜珍藏影片'
      };

      const showWorks = state.category !== 'gallery';
      const showGallery = state.category === 'all' || state.category === 'gallery';

      const filteredWorks = showWorks
        ? WORKS.filter((w) => (state.category === 'all' || w.category === state.category) && matchesQuery(w, q))
        : [];
      const filteredArt = showGallery
        ? ARTWORKS.filter((a) => matchesQuery(a, q))
        : [];

      // Works Grid
      if (filteredWorks.length > 0) {
        dom.worksSection.classList.remove('hidden');
        dom.worksSectionTitle.textContent = catTitleMap[state.category] || '星轨展柜';
        dom.worksGrid.innerHTML = '';
        const frag = document.createDocumentFragment();
        filteredWorks.forEach((w) => frag.appendChild(renderWorkCard(w)));
        dom.worksGrid.appendChild(frag);
      } else {
        dom.worksSection.classList.add('hidden');
      }

      // Gallery Grid
      if (filteredArt.length > 0) {
        dom.gallerySection.classList.remove('hidden');
        renderGallery(filteredArt);
      } else {
        dom.gallerySection.classList.add('hidden');
      }

      // Empty state
      const isEmpty = filteredWorks.length === 0 && filteredArt.length === 0;
      dom.emptyState.classList.toggle('hidden', !isEmpty);
    }

    /* =========================================================================
       Modals: Video Player, Lightbox Gallery, Guide
       ========================================================================= */
    function openVideoModal(work) {
      const hasLocalStream = state.localBridge && state.bridgeMeta.media_available[work.mediaId];
      const videoUrl = hasLocalStream ? `/api/media/${work.mediaId}` : work.staticVideoUrl;
      const dlUrl = hasLocalStream ? `/api/media/${work.mediaId}` : work.downloadUrl;

      let sourceLabel = '展厅内置视频';
      if (hasLocalStream && work.sourceKind === 'release') {
        sourceLabel = '本地高速直连播放';
      } else if (work.sourceKind === 'release') {
        sourceLabel = 'GitHub Releases 播放';
      }

      dom.videoModalTitle.textContent = work.title;
      dom.videoSourceBadge.textContent = sourceLabel;
      dom.videoModalDesc.textContent = work.description;
      dom.videoDownloadLink.href = dlUrl;
      dom.videoFrameWrap.classList.toggle('portrait', work.aspect === 'portrait');

      dom.modalVideoEl.pause();
      dom.modalVideoEl.poster = work.coverSrc || '';
      dom.modalVideoEl.src = videoUrl;

      dom.videoModal.classList.remove('hidden');
      setWhisper(`正在天文台放映厅播放「${work.title}」，拉起小板凳一起看吧 ✦`);
    }

    function closeVideoModal() {
      dom.modalVideoEl.pause();
      dom.modalVideoEl.removeAttribute('src');
      dom.modalVideoEl.load();
      dom.videoModal.classList.add('hidden');
    }

    function renderLightboxFrame() {
      const art = ARTWORKS[state.lightboxIndex];
      if (!art) return;
      dom.lightboxTitle.textContent = art.title;
      dom.lightboxCounter.textContent = `${state.lightboxIndex + 1} / ${ARTWORKS.length}`;
      dom.lightboxImg.src = art.full;
      dom.lightboxImg.alt = art.title;
      dom.lightboxSubtitle.textContent = art.subtitle;
      dom.lightboxCaption.textContent = art.caption;
      dom.lightboxDownloadLink.href = art.full;
    }

    function openLightbox(index) {
      state.lightboxIndex = (index + ARTWORKS.length) % ARTWORKS.length;
      renderLightboxFrame();
      dom.lightboxModal.classList.remove('hidden');
    }

    function stepLightbox(delta) {
      state.lightboxIndex = (state.lightboxIndex + delta + ARTWORKS.length) % ARTWORKS.length;
      renderLightboxFrame();
    }

    function closeLightbox() {
      dom.lightboxModal.classList.add('hidden');
    }

    function openGuideModal() {
      dom.guideModal.classList.remove('hidden');
    }

    function closeGuideModal() {
      dom.guideModal.classList.add('hidden');
    }

    /* =========================================================================
       Event Bindings
       ========================================================================= */
    dom.themeToggleBtn.addEventListener('click', () => {
      const next = state.theme === 'midnight' ? 'daylight' : 'midnight';
      applyTheme(next);
      setWhisper(
        next === 'daylight'
          ? '晨光白昼模式已点亮，冬日晴空的暖意照进天文台啦 ☀'
          : '切换回午夜星空，四芒星与星轨继续守护这一片宁静 ✦'
      );
    });

    dom.categoryTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.cat-tab[data-cat]');
      if (!tab) return;
      state.category = tab.dataset.cat;
      dom.categoryTabs.querySelectorAll('.cat-tab').forEach((b) => {
        const active = b.dataset.cat === state.category;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderAll();
    });

    dom.searchInput.addEventListener('input', () => {
      state.query = dom.searchInput.value;
      dom.clearSearchBtn.classList.toggle('hidden', !state.query);
      renderAll();
    });

    dom.clearSearchBtn.addEventListener('click', () => {
      state.query = '';
      dom.searchInput.value = '';
      dom.clearSearchBtn.classList.add('hidden');
      dom.searchInput.focus();
      renderAll();
    });

    dom.resetFilterBtn.addEventListener('click', () => {
      state.category = 'all';
      state.query = '';
      dom.searchInput.value = '';
      dom.clearSearchBtn.classList.add('hidden');
      dom.categoryTabs.querySelectorAll('.cat-tab').forEach((b) => {
        const active = b.dataset.cat === 'all';
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderAll();
    });

    dom.footerGuideBtn.addEventListener('click', openGuideModal);
    dom.closeVideoModalBtn.addEventListener('click', closeVideoModal);
    dom.closeLightboxBtn.addEventListener('click', closeLightbox);
    dom.lightboxPrevBtn.addEventListener('click', () => stepLightbox(-1));
    dom.lightboxNextBtn.addEventListener('click', () => stepLightbox(1));
    dom.closeGuideBtn.addEventListener('click', closeGuideModal);

    // Backdrop click-to-close
    [
      [dom.videoModal, closeVideoModal],
      [dom.lightboxModal, closeLightbox],
      [dom.guideModal, closeGuideModal]
    ].forEach(([backdrop, closer]) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closer();
      });
    });

    // Copy buttons inside Guide modal
    dom.guideModal.addEventListener('click', async (e) => {
      const btn = e.target.closest('.copy-btn[data-copy]');
      if (!btn) return;
      const text = btn.dataset.copy;
      try {
        await navigator.clipboard.writeText(text);
        showToast(`已复制命令：${text}`);
      } catch (_) {
        showToast('请手动选中上方命令复制哦～');
      }
    });

    // Keyboard shortcuts (ESC closes modals, ArrowLeft/Right for lightbox, '/' focuses search)
    document.addEventListener('keydown', (e) => {
      const inLightbox = !dom.lightboxModal.classList.contains('hidden');
      const inVideo = !dom.videoModal.classList.contains('hidden');
      const inGuide = !dom.guideModal.classList.contains('hidden');

      if (e.key === 'Escape') {
        if (inLightbox) closeLightbox();
        else if (inVideo) closeVideoModal();
        else if (inGuide) closeGuideModal();
        return;
      }

      if (inLightbox) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepLightbox(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          stepLightbox(1);
        }
        return;
      }

      if (e.key === '/' && document.activeElement !== dom.searchInput && !inVideo && !inGuide) {
        e.preventDefault();
        dom.searchInput.focus();
      }
    });

    // Boot
    applyTheme(state.theme);
    updateCountdown();
    setInterval(updateCountdown, 1000);
    syncModeUI();
    renderAll();
    probeLocalBridge();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHub);
  } else {
    initHub();
  }
})(window);
