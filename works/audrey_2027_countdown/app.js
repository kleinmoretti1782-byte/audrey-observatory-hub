/**
 * 奥黛丽 · 2027 跨年互动烟花
 * 倒计时状态机、10 秒彩排模式、许愿卡高清 Canvas 合成与手机长按保存、
 * 专属跨年邀请寄语（支持 URL 参数与离线单文件导出）、HUD 与快捷键控制器
 */
(function (global) {
  'use strict';

  // 本地时区 2027-01-01 00:00:00
  const TARGET_2027_MS = new Date(2027, 0, 1, 0, 0, 0, 0).getTime();

  function pad2(n) {
    return String(Math.max(0, Math.floor(n))).padStart(2, '0');
  }

  function formatDateStamp() {
    const now = new Date();
    const y = now.getFullYear();
    const m = pad2(now.getMonth() + 1);
    const d = pad2(now.getDate());
    return `${y}.${m}.${d}`;
  }

  function isWeChatOrIOS() {
    const ua = navigator.userAgent || '';
    const isWeChat = /MicroMessenger/i.test(ua);
    const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return isWeChat || isIOS;
  }

  function sanitizeText(value, maxLen) {
    return String(value || '').trim().slice(0, maxLen);
  }

  function parseInitialInvite() {
    const params = new URLSearchParams(global.location.search || '');
    const urlFrom = sanitizeText(params.get('from'), 20);
    const urlTo = sanitizeText(params.get('to'), 20);
    const urlMsg = sanitizeText(params.get('msg'), 80);

    if (urlFrom || urlTo || urlMsg) {
      return { from: urlFrom, to: urlTo, msg: urlMsg };
    }

    const preset = global.__AUDREY_INVITE__;
    if (preset && typeof preset === 'object') {
      const from = sanitizeText(preset.from, 20);
      const to = sanitizeText(preset.to, 20);
      const msg = sanitizeText(preset.msg, 80);
      if (from || to || msg) {
        return { from, to, msg };
      }
    }

    return null;
  }

  function initApp() {
    // 核心 DOM 元素
    const appEl = document.getElementById('app');
    const stageEl = document.getElementById('stage');
    const backdropImg = document.getElementById('backdrop-img');
    const fxCanvas = document.getElementById('fx-canvas');
    const flashOverlay = document.getElementById('flash-overlay');

    // 控制栏按钮
    const btnAuto = document.getElementById('btn-auto');
    const btnRehearsal = document.getElementById('btn-rehearsal');
    const btnWish = document.getElementById('btn-wish');
    const btnShare = document.getElementById('btn-share');
    const btnMusic = document.getElementById('btn-music');
    const btnSfx = document.getElementById('btn-sfx');
    const btnFullscreen = document.getElementById('btn-fullscreen');
    const btnPure = document.getElementById('btn-pure');
    const btnRestoreHud = document.getElementById('btn-restore-hud');

    // 若浏览器不支持全屏 API（如 iOS Safari），优雅隐藏全屏按钮
    if (!document.documentElement.requestFullscreen) {
      btnFullscreen.hidden = true;
    }

    // 专属邀请寄语笺
    const inviteBanner = document.getElementById('invite-banner');
    const inviteBannerTitle = document.getElementById('invite-banner-title');
    const inviteBannerMsg = document.getElementById('invite-banner-msg');
    const btnCloseInvite = document.getElementById('btn-close-invite');

    // 倒计时 HUD 与最后 10 秒脉冲舞台
    const countdownHud = document.getElementById('countdown-hud');
    const hudSubtitle = document.getElementById('hud-subtitle');
    const rehearsalBadge = document.getElementById('rehearsal-badge');
    const btnExitRehearsal = document.getElementById('btn-exit-rehearsal');
    const audioUnlockHint = document.getElementById('audio-unlock-hint');
    const cdDays = document.getElementById('cd-days');
    const cdHours = document.getElementById('cd-hours');
    const cdMinutes = document.getElementById('cd-minutes');
    const cdSeconds = document.getElementById('cd-seconds');

    const finalStage = document.getElementById('final-countdown-stage');
    const finalNumber = document.getElementById('final-countdown-number');
    const finalCaption = document.getElementById('final-countdown-caption');

    // 零点盛典横幅
    const celebrationBanner = document.getElementById('celebration-banner');
    const celebrationInviteNote = document.getElementById('celebration-invite-note');
    const btnEncore = document.getElementById('btn-encore');
    const btnBannerWish = document.getElementById('btn-banner-wish');
    const btnBannerShare = document.getElementById('btn-banner-share');
    const btnReturnCountdown = document.getElementById('btn-return-countdown');

    // 许愿卡弹窗与手机长按保存浮层
    const wishModal = document.getElementById('wish-modal');
    const btnCloseWish = document.getElementById('btn-close-wish');
    const wishPreviewFrame = document.getElementById('wish-preview-frame');
    const wishPreviewCanvas = document.getElementById('wish-preview-canvas');
    const btnOrientLandscape = document.getElementById('btn-orient-landscape');
    const btnOrientPortrait = document.getElementById('btn-orient-portrait');
    const btnRecapture = document.getElementById('btn-recapture');
    const wishAuthorInput = document.getElementById('wish-author');
    const wishTextInput = document.getElementById('wish-text');
    const wishCharCount = document.getElementById('wish-char-count');
    const wishFileNotice = document.getElementById('wish-file-notice');
    const btnDownloadWish = document.getElementById('btn-download-wish');
    const btnMobileSaveWish = document.getElementById('btn-mobile-save-wish');

    const wishExportSheet = document.getElementById('wish-export-sheet');
    const wishExportImg = document.getElementById('wish-export-img');
    const btnSheetDirectDl = document.getElementById('btn-sheet-direct-dl');
    const btnCloseExportSheet = document.getElementById('btn-close-export-sheet');

    // 分享 / 定制祝福弹窗
    const shareModal = document.getElementById('share-modal');
    const btnCloseShare = document.getElementById('btn-close-share');
    const shareFromInput = document.getElementById('share-from');
    const shareToInput = document.getElementById('share-to');
    const shareMsgInput = document.getElementById('share-msg');
    const shareCharCount = document.getElementById('share-char-count');
    const shareUrlBox = document.getElementById('share-url-box');
    const shareUrlPreview = document.getElementById('share-url-preview');
    const shareOfflineBox = document.getElementById('share-offline-box');
    const btnCopyShareLink = document.getElementById('btn-copy-share-link');
    const btnExportOfflineHtml = document.getElementById('btn-export-offline-html');
    const btnCopyShareText = document.getElementById('btn-copy-share-text');
    const btnPreviewInvite = document.getElementById('btn-preview-invite');

    const presetChips = document.querySelectorAll('.preset-chip');
    const toastContainer = document.getElementById('toast-container');

    // 初始化音频与烟花物理引擎
    const audio = new global.StarlightAudioEngine();
    const engine = new global.FireworksEngine(fxCanvas, stageEl, audio);
    engine.start();

    // 检测当前是否为「单文件内嵌 Data URI」离线分享版
    function isStandaloneDataUri() {
      const src = backdropImg.getAttribute('src') || '';
      return src.startsWith('data:image/');
    }

    function isLocalTaintedFileProtocol() {
      return global.location.protocol === 'file:' && !isStandaloneDataUri();
    }

    // 应用状态机
    const state = {
      mode: 'counting', // 'counting' | 'rehearsal' | 'celebrating'
      celebrationSource: 'real', // 'real' | 'rehearsal'
      rehearsalEndAt: 0,
      lastFinalSecond: null,
      pureMode: false,
      wishOpen: false,
      exportSheetOpen: false,
      shareOpen: false,
      wishOrientation: 'landscape', // 'landscape' | 'portrait'
      skySnapshot: null,
      invite: parseInitialInvite()
    };

    // 离屏抓拍缓冲（用于许愿卡瞬间定格）
    const snapshotCanvas = document.createElement('canvas');
    const snapshotCtx = snapshotCanvas.getContext('2d');

    function showToast(message) {
      const item = document.createElement('div');
      item.className = 'toast-item';
      item.textContent = message;
      toastContainer.appendChild(item);
      setTimeout(() => {
        if (item.parentNode) item.parentNode.removeChild(item);
      }, 2800);
    }

    function ensureAudioUnlocked() {
      if (!audio.isUnlocked) {
        audio.unlock();
        if (audioUnlockHint) {
          audioUnlockHint.hidden = true;
        }
      }
    }

    function syncAudioButtons() {
      btnMusic.classList.toggle('is-active', audio.bgmEnabled && !audio.isMuted);
      btnSfx.classList.toggle('is-active', audio.sfxEnabled && !audio.isMuted);
    }

    // -----------------------------
    // 专属跨年邀请寄语渲染
    // -----------------------------
    function applyInviteDisplay(inviteData) {
      state.invite = inviteData;
      if (!inviteData || (!inviteData.from && !inviteData.to && !inviteData.msg)) {
        inviteBanner.hidden = true;
        celebrationInviteNote.hidden = true;
        return;
      }

      const { from, to, msg } = inviteData;
      let titleText = '✦ 2027 跨年星光邀请';
      if (to && from) {
        titleText = `✦ 给 ${to} · 来自「${from}」的跨年邀请`;
      } else if (from) {
        titleText = `✦ 来自「${from}」的 2027 跨年邀请`;
      } else if (to) {
        titleText = `✦ 给 ${to} 的 2027 跨年邀请`;
      }

      const bodyText = msg || '邀你和奥黛丽一起点亮 2027 满天烟花，迎接璀璨新年！';
      inviteBannerTitle.textContent = titleText;
      inviteBannerMsg.textContent = `“${bodyText}”`;
      inviteBanner.hidden = false;

      // 同步零点盛典特别寄语栏
      const who = from ? `来自 ${from} 的特别祝福` : '专属跨年寄语';
      celebrationInviteNote.textContent = `✦ ${who}：“${bodyText}”`;
      celebrationInviteNote.hidden = false;

      // 如果有收到祝福对象名，贴心填入许愿卡默认署名（仅当用户尚未修改）
      if (to && wishAuthorInput.value === '星轨旅人') {
        wishAuthorInput.value = to;
      }
    }

    applyInviteDisplay(state.invite);

    btnCloseInvite.addEventListener('click', () => {
      inviteBanner.hidden = true;
    });

    // -----------------------------
    // 倒计时状态机与彩排 10 秒模式
    // -----------------------------
    function showFinalCountdownTick(sec) {
      finalStage.classList.add('is-visible');
      finalStage.setAttribute('aria-hidden', 'false');
      countdownHud.classList.add('is-final-ten');

      if (state.lastFinalSecond !== sec) {
        state.lastFinalSecond = sec;
        finalNumber.textContent = String(sec);
        finalCaption.textContent =
          sec <= 3
            ? '✦ 星轨齐鸣，2027 马上到来喵！✦'
            : '✦ 准备好和奥黛丽一起迎接 2027 了吗 ✦';

        finalStage.classList.remove('pulse-beat');
        void finalStage.offsetWidth;
        finalStage.classList.add('pulse-beat');

        audio.playCountdownBeat(sec);

        if (sec === 5 || sec === 3 || sec === 2 || sec === 1) {
          const leftPt = engine.normToScreen(0.22, 0.28);
          const rightPt = engine.normToScreen(0.78, 0.28);
          engine.launchTo(leftPt.x, leftPt.y, sec === 1 ? 'star' : 'sparkle', {
            flightTime: 0.62,
            scale: 0.92
          });
          if (sec <= 2) {
            engine.launchTo(rightPt.x, rightPt.y, sec === 1 ? 'heart' : 'willow', {
              flightTime: 0.64,
              scale: 0.96
            });
          }
        }
      }
    }

    function hideFinalCountdown() {
      finalStage.classList.remove('is-visible', 'pulse-beat');
      finalStage.setAttribute('aria-hidden', 'true');
      countdownHud.classList.remove('is-final-ten');
      state.lastFinalSecond = null;
    }

    function triggerPlatinumFlash() {
      flashOverlay.style.transition = 'opacity 0.08s ease-out';
      flashOverlay.style.opacity = '0.92';
      setTimeout(() => {
        flashOverlay.style.transition = 'opacity 1.15s cubic-bezier(0.22, 1, 0.36, 1)';
        flashOverlay.style.opacity = '0';
      }, 110);
    }

    function enterCelebratingMode(source, skipClimax) {
      state.mode = 'celebrating';
      state.celebrationSource = source || 'real';
      hideFinalCountdown();

      rehearsalBadge.hidden = true;
      btnExitRehearsal.hidden = true;
      countdownHud.hidden = true;

      celebrationBanner.hidden = false;
      celebrationBanner.classList.remove('is-bouncing');
      void celebrationBanner.offsetWidth;
      celebrationBanner.classList.add('is-bouncing');

      const isBeforeReal2027 = Date.now() < TARGET_2027_MS;
      btnReturnCountdown.hidden = !(source === 'rehearsal' && isBeforeReal2027);

      engine.setCelebrationMode(true);

      if (!skipClimax) {
        triggerPlatinumFlash();
        audio.playMidnightFanfare();
        engine.launchMidnightClimax();
      }
    }

    function startRehearsal10s() {
      ensureAudioUnlocked();
      state.mode = 'rehearsal';
      state.rehearsalEndAt = performance.now() + 10000;
      state.lastFinalSecond = null;

      engine.setCelebrationMode(false);
      celebrationBanner.hidden = true;
      countdownHud.hidden = false;

      hudSubtitle.textContent = '距离 2027 零点盛典还有';
      rehearsalBadge.hidden = false;
      btnExitRehearsal.hidden = false;

      showToast('✦ 彩排开始！模拟最后 10 秒倒数喵~');
      updateCountdownDisplay();
    }

    function exitToRealCountdown() {
      if (Date.now() >= TARGET_2027_MS) {
        enterCelebratingMode('real', true);
        return;
      }
      state.mode = 'counting';
      hideFinalCountdown();
      engine.setCelebrationMode(false);

      celebrationBanner.hidden = true;
      countdownHud.hidden = false;
      hudSubtitle.textContent = '距离 2027 年还有';
      rehearsalBadge.hidden = true;
      btnExitRehearsal.hidden = true;
      updateCountdownDisplay();
    }

    function updateCountdownDisplay() {
      if (state.mode === 'celebrating') return;

      let remainingMs = 0;
      if (state.mode === 'rehearsal') {
        remainingMs = state.rehearsalEndAt - performance.now();
        if (remainingMs <= 0) {
          cdDays.textContent = '00';
          cdHours.textContent = '00';
          cdMinutes.textContent = '00';
          cdSeconds.textContent = '00';
          enterCelebratingMode('rehearsal', false);
          return;
        }
      } else {
        remainingMs = TARGET_2027_MS - Date.now();
        if (remainingMs <= 0) {
          cdDays.textContent = '00';
          cdHours.textContent = '00';
          cdMinutes.textContent = '00';
          cdSeconds.textContent = '00';
          enterCelebratingMode('real', false);
          return;
        }
      }

      const totalSec = Math.ceil(remainingMs / 1000);
      const days = Math.floor(totalSec / 86400);
      const hours = Math.floor((totalSec % 86400) / 3600);
      const minutes = Math.floor((totalSec % 3600) / 60);
      const seconds = totalSec % 60;

      cdDays.textContent = pad2(days);
      cdHours.textContent = pad2(hours);
      cdMinutes.textContent = pad2(minutes);
      cdSeconds.textContent = pad2(seconds);

      if (totalSec <= 10 && totalSec >= 1) {
        showFinalCountdownTick(totalSec);
      } else if (state.lastFinalSecond !== null) {
        hideFinalCountdown();
      }
    }

    if (Date.now() >= TARGET_2027_MS) {
      enterCelebratingMode('real', true);
      setTimeout(() => engine.launchFestiveVolley(5), 400);
    } else {
      updateCountdownDisplay();
      setTimeout(() => {
        const p1 = engine.normToScreen(0.26, 0.25);
        const p2 = engine.normToScreen(0.76, 0.23);
        engine.launchTo(p1.x, p1.y, 'doubleRing', { flightTime: 0.72, scale: 1.04, silentLaunch: true });
        setTimeout(() => {
          engine.launchTo(p2.x, p2.y, 'willow', { flightTime: 0.76, scale: 1.06, silentLaunch: true });
        }, 280);
      }, 450);
    }

    setInterval(updateCountdownDisplay, 100);

    // -----------------------------
    // 舞台鼠标/触控交互：单击 / 拖拽连发 / 桌面双击与触屏双击三连齐射
    // -----------------------------
    let isPointerDown = false;
    let lastDragLaunchTime = 0;
    let lastDragX = 0;
    let lastDragY = 0;
    let lastTouchTapTime = 0;
    let lastTouchTapX = 0;
    let lastTouchTapY = 0;

    fxCanvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      ensureAudioUnlocked();

      const now = performance.now();
      isPointerDown = true;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      lastDragLaunchTime = now;

      // 移动端原生 touch-action: none 下不会派发 dblclick，手动识别双击三连齐射
      if (e.pointerType !== 'mouse') {
        const dx = e.clientX - lastTouchTapX;
        const dy = e.clientY - lastTouchTapY;
        if (now - lastTouchTapTime < 320 && dx * dx + dy * dy < 44 * 44) {
          lastTouchTapTime = 0;
          engine.launchTripleVolley(e.clientX, e.clientY);
          return;
        }
        lastTouchTapTime = now;
        lastTouchTapX = e.clientX;
        lastTouchTapY = e.clientY;
      }

      engine.launchTo(e.clientX, e.clientY);
    });

    fxCanvas.addEventListener('pointermove', (e) => {
      if (!isPointerDown) return;
      const now = performance.now();
      const dx = e.clientX - lastDragX;
      const dy = e.clientY - lastDragY;
      if (now - lastDragLaunchTime >= 120 && dx * dx + dy * dy >= 1000) {
        lastDragLaunchTime = now;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        engine.launchTo(e.clientX, e.clientY, null, { flightTime: 0.56, scale: 0.9 });
      }
    });

    function endPointerDrag() {
      isPointerDown = false;
    }

    global.addEventListener('pointerup', endPointerDrag);
    global.addEventListener('pointercancel', endPointerDrag);

    fxCanvas.addEventListener('dblclick', (e) => {
      ensureAudioUnlocked();
      engine.launchTripleVolley(e.clientX, e.clientY);
    });

    // -----------------------------
    // 工具栏按钮与快捷键
    // -----------------------------
    btnAuto.addEventListener('click', () => {
      ensureAudioUnlocked();
      const next = !engine.autoShow;
      engine.setAutoShow(next);
      btnAuto.classList.toggle('is-active', next);
      showToast(next ? '✦ 自动烟花秀已开启' : '自动烟花秀已暂停，点击夜空可自由燃放');
    });

    btnRehearsal.addEventListener('click', startRehearsal10s);

    btnExitRehearsal.addEventListener('click', () => {
      exitToRealCountdown();
      showToast('已切换回真实 2027 倒计时');
    });

    btnReturnCountdown.addEventListener('click', () => {
      exitToRealCountdown();
      showToast('已回到真实 2027 跨年倒计时喵~');
    });

    btnEncore.addEventListener('click', () => {
      ensureAudioUnlocked();
      triggerPlatinumFlash();
      audio.playMidnightFanfare();
      engine.launchMidnightClimax();
    });

    btnMusic.addEventListener('click', () => {
      ensureAudioUnlocked();
      const next = !audio.bgmEnabled;
      audio.setBgmEnabled(next);
      syncAudioButtons();
      showToast(next ? '✦ 星空五声八音盒已开启' : '背景音乐已暂停');
    });

    btnSfx.addEventListener('click', () => {
      ensureAudioUnlocked();
      const next = !audio.sfxEnabled;
      audio.setSfxEnabled(next);
      syncAudioButtons();
      showToast(next ? '✦ 立体声烟花音效已开启' : '烟花音效已静音');
    });

    function toggleFullscreen() {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {
            showToast('当前浏览器环境暂不支持自动全屏，可按 F11 体验喵~');
          });
        }
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }

    btnFullscreen.addEventListener('click', () => {
      ensureAudioUnlocked();
      toggleFullscreen();
    });

    document.addEventListener('fullscreenchange', () => {
      btnFullscreen.classList.toggle('is-active', Boolean(document.fullscreenElement));
    });

    function setPureMode(enabled) {
      state.pureMode = Boolean(enabled);
      appEl.classList.toggle('is-pure-mode', state.pureMode);
      btnPure.classList.toggle('is-active', state.pureMode);
    }

    btnPure.addEventListener('click', () => {
      ensureAudioUnlocked();
      setPureMode(!state.pureMode);
    });

    btnRestoreHud.addEventListener('click', () => {
      setPureMode(false);
    });

    // 键盘快捷键：Space 齐射 / H 纯享 / F 全屏 / M 静音 / R 彩排 10 秒 / Esc 关闭弹窗
    global.addEventListener('keydown', (e) => {
      const targetTag = (e.target && e.target.tagName) || '';
      const isTyping = targetTag === 'INPUT' || targetTag === 'TEXTAREA';

      if (e.key === 'Escape') {
        if (state.exportSheetOpen) {
          closeExportSheet();
          return;
        }
        if (state.wishOpen) {
          closeWishModal();
          return;
        }
        if (state.shareOpen) {
          closeShareModal();
          return;
        }
      }
      if (isTyping) return;

      ensureAudioUnlocked();

      if (e.code === 'Space') {
        e.preventDefault();
        engine.launchFestiveVolley(5);
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setPureMode(!state.pureMode);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        const muted = audio.toggleMute();
        syncAudioButtons();
        showToast(muted ? '已一键静音 (按 M 恢复)' : '✦ 已恢复星海立体声');
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        if (!state.wishOpen && !state.shareOpen) {
          startRehearsal10s();
        }
      }
    });

    global.addEventListener('resize', () => {
      engine.resize();
    });

    // -----------------------------
    // 2027 新年许愿卡 Canvas 实时合成、导出与手机长按保存
    // -----------------------------
    function captureLiveSkySnapshot() {
      snapshotCanvas.width = fxCanvas.width;
      snapshotCanvas.height = fxCanvas.height;
      snapshotCtx.clearRect(0, 0, snapshotCanvas.width, snapshotCanvas.height);
      snapshotCtx.drawImage(fxCanvas, 0, 0);
      state.skySnapshot = snapshotCanvas;
    }

    function drawCoverImage(ctx, img, targetX, targetY, targetW, targetH, posX, posY) {
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;
      if (!srcW || !srcH) return;

      const srcAspect = srcW / srcH;
      const dstAspect = targetW / targetH;

      let sx = 0;
      let sy = 0;
      let sw = srcW;
      let sh = srcH;

      if (dstAspect > srcAspect) {
        sh = srcW / dstAspect;
        sy = (srcH - sh) * posY;
      } else {
        sw = srcH * dstAspect;
        sx = (srcW - sw) * posX;
      }

      ctx.drawImage(img, sx, sy, sw, sh, targetX, targetY, targetW, targetH);
    }

    function drawFourPointStar(ctx, cx, cy, outerR, innerR, color) {
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const angle = -Math.PI / 2 + (Math.PI / 4) * i;
        const r = i % 2 === 0 ? outerR : innerR;
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function wrapMixedText(ctx, text, maxWidth, maxLines) {
      const paragraphs = (text || '').replace(/\r/g, '').split('\n');
      const lines = [];

      for (let p = 0; p < paragraphs.length; p++) {
        const chars = Array.from(paragraphs[p]);
        let current = '';
        for (let i = 0; i < chars.length; i++) {
          const next = current + chars[i];
          if (ctx.measureText(next).width > maxWidth && current.length > 0) {
            lines.push(current);
            current = chars[i];
            if (lines.length >= maxLines) return lines;
          } else {
            current = next;
          }
        }
        if (current || p < paragraphs.length - 1) {
          lines.push(current);
          if (lines.length >= maxLines) return lines;
        }
      }
      return lines;
    }

    function drawCardOrnamentFirework(ctx, cx, cy, radius, hueColor) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.15);
      glow.addColorStop(0, 'rgba(255,250,230,0.45)');
      glow.addColorStop(0.4, hueColor);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.15, 0, Math.PI * 2);
      ctx.fill();

      const rays = 26;
      ctx.strokeStyle = 'rgba(255, 240, 198, 0.58)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let i = 0; i < rays; i++) {
        const a = (Math.PI * 2 * i) / rays;
        const r0 = radius * 0.22;
        const r1 = radius * (0.72 + (i % 3) * 0.12);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();

        ctx.fillStyle = '#fff9e6';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function renderWishCard() {
      const isPortrait = state.wishOrientation === 'portrait';
      const W = isPortrait ? 900 : 1280;
      const H = isPortrait ? 1200 : 720;

      wishPreviewCanvas.width = W;
      wishPreviewCanvas.height = H;
      wishPreviewFrame.classList.toggle('is-landscape', !isPortrait);
      wishPreviewFrame.classList.toggle('is-portrait', isPortrait);

      const ctx = wishPreviewCanvas.getContext('2d');
      ctx.clearRect(0, 0, W, H);

      const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
      baseGrad.addColorStop(0, '#091028');
      baseGrad.addColorStop(1, '#050816');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, W, H);

      if (backdropImg.complete && backdropImg.naturalWidth > 0) {
        if (isPortrait) {
          drawCoverImage(ctx, backdropImg, 0, 0, W, Math.floor(H * 0.75), 0.5, 0.0);
        } else {
          drawCoverImage(ctx, backdropImg, 0, 0, W, H, 0.5, 0.30);
        }
      }

      if (state.skySnapshot && state.skySnapshot.width > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.94;
        if (isPortrait) {
          drawCoverImage(ctx, state.skySnapshot, 0, 0, W, Math.floor(H * 0.75), 0.5, 0.0);
        } else {
          drawCoverImage(ctx, state.skySnapshot, 0, 0, W, H, 0.5, 0.35);
        }
        ctx.restore();
      }

      if (isPortrait) {
        drawCardOrnamentFirework(ctx, W * 0.19, H * 0.17, 74, 'rgba(255, 214, 122, 0.28)');
        drawCardOrnamentFirework(ctx, W * 0.82, H * 0.19, 64, 'rgba(132, 226, 255, 0.25)');
      } else {
        drawCardOrnamentFirework(ctx, W * 0.18, H * 0.24, 82, 'rgba(255, 214, 122, 0.28)');
        drawCardOrnamentFirework(ctx, W * 0.83, H * 0.22, 74, 'rgba(132, 226, 255, 0.25)');
      }

      if (isPortrait) {
        const blend = ctx.createLinearGradient(0, H * 0.52, 0, H * 0.77);
        blend.addColorStop(0, 'rgba(7, 11, 28, 0)');
        blend.addColorStop(0.62, 'rgba(7, 11, 28, 0.86)');
        blend.addColorStop(1, 'rgba(7, 11, 28, 0.98)');
        ctx.fillStyle = blend;
        ctx.fillRect(0, H * 0.50, W, H * 0.50);

        const topScrim = ctx.createLinearGradient(0, 0, 0, 150);
        topScrim.addColorStop(0, 'rgba(5, 8, 22, 0.76)');
        topScrim.addColorStop(1, 'rgba(5, 8, 22, 0)');
        ctx.fillStyle = topScrim;
        ctx.fillRect(0, 0, W, 150);
      } else {
        const bottomScrim = ctx.createLinearGradient(0, H * 0.44, 0, H);
        bottomScrim.addColorStop(0, 'rgba(6, 10, 26, 0)');
        bottomScrim.addColorStop(0.55, 'rgba(6, 10, 26, 0.58)');
        bottomScrim.addColorStop(1, 'rgba(5, 9, 24, 0.90)');
        ctx.fillStyle = bottomScrim;
        ctx.fillRect(0, H * 0.44, W, H * 0.56);

        const topScrim = ctx.createLinearGradient(0, 0, 0, 120);
        topScrim.addColorStop(0, 'rgba(5, 8, 22, 0.62)');
        topScrim.addColorStop(1, 'rgba(5, 8, 22, 0)');
        ctx.fillStyle = topScrim;
        ctx.fillRect(0, 0, W, 120);
      }

      const goldGrad = ctx.createLinearGradient(0, 0, W, H);
      goldGrad.addColorStop(0, '#ffeec2');
      goldGrad.addColorStop(0.32, '#f0be67');
      goldGrad.addColorStop(0.68, '#fff2cb');
      goldGrad.addColorStop(1, '#cf8f36');

      const padOuter = isPortrait ? 26 : 24;
      const padInner = padOuter + 10;

      ctx.save();
      ctx.strokeStyle = goldGrad;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(padOuter, padOuter, W - padOuter * 2, H - padOuter * 2);

      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1;
      ctx.strokeRect(padInner, padInner, W - padInner * 2, H - padInner * 2);
      ctx.restore();

      const corners = [
        [padOuter + 24, padOuter + 24],
        [W - padOuter - 24, padOuter + 24],
        [padOuter + 24, H - padOuter - 24],
        [W - padOuter - 24, H - padOuter - 24]
      ];
      corners.forEach(([cx, cy]) => {
        drawFourPointStar(ctx, cx, cy, 11, 3.2, '#ffe7a8');
      });

      const author = (wishAuthorInput.value || '').trim() || '星轨旅人';
      const wish =
        (wishTextInput.value || '').trim() ||
        '愿 2027 年的每个夜晚都有温柔星光相伴，所念皆如愿，继续和奥黛丽一起看满天烟花！';

      ctx.save();
      ctx.fillStyle = '#f6d388';
      ctx.textBaseline = 'top';

      if (isPortrait) {
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(4, 8, 24, 0.92)';
        ctx.shadowBlur = 14;
        ctx.font = '600 17px "PingFang SC", "Microsoft YaHei UI", sans-serif';
        ctx.fillText('✦  2027  ·  AUDREY STARLIGHT WISH CARD  ✦', W / 2, 46);

        ctx.font = '700 32px "Songti SC", "STSong", "Microsoft YaHei UI", serif';
        ctx.fillStyle = '#fff6dc';
        ctx.fillText('奥黛丽 · 2027 跨年许愿卡', W / 2, 76);
        ctx.shadowBlur = 0;

        const panelY = H * 0.72;
        ctx.strokeStyle = 'rgba(246, 211, 136, 0.48)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(W * 0.16, panelY);
        ctx.lineTo(W * 0.44, panelY);
        ctx.moveTo(W * 0.56, panelY);
        ctx.lineTo(W * 0.84, panelY);
        ctx.stroke();
        drawFourPointStar(ctx, W / 2, panelY, 9, 2.8, '#ffe7a8');

        ctx.font = '500 28px "Songti SC", "STSong", "PingFang SC", "Microsoft YaHei UI", serif';
        ctx.fillStyle = '#fffaf0';
        ctx.shadowColor = 'rgba(4, 8, 22, 0.9)';
        ctx.shadowBlur = 12;
        const lines = wrapMixedText(ctx, `“${wish}”`, W - 156, 4);
        const lineHeight = 46;
        const textStartY = panelY + 38;
        lines.forEach((line, idx) => {
          ctx.fillText(line, W / 2, textStartY + idx * lineHeight);
        });

        ctx.shadowBlur = 0;
        ctx.font = '600 21px "PingFang SC", "Microsoft YaHei UI", sans-serif';
        ctx.fillStyle = '#f6d388';
        ctx.fillText(`—— ${author}   ·   2027.01.01`, W / 2, H - 122);

        ctx.font = '400 16px "PingFang SC", "Microsoft YaHei UI", sans-serif';
        ctx.fillStyle = 'rgba(222, 232, 255, 0.76)';
        ctx.fillText('新年快乐！2027 也要一直和奥黛丽一起看星星喵 ✦', W / 2, H - 82);
      } else {
        ctx.textAlign = 'left';
        ctx.font = '600 15px "PingFang SC", "Microsoft YaHei UI", sans-serif';
        ctx.fillStyle = '#f6d388';
        ctx.fillText('✦  2027  ·  NEW YEAR WISH CARD', 72, 54);

        ctx.font = '700 30px "Songti SC", "STSong", "Microsoft YaHei UI", serif';
        ctx.fillStyle = '#fff7e0';
        ctx.shadowColor = 'rgba(4, 8, 22, 0.85)';
        ctx.shadowBlur = 12;
        ctx.fillText('奥黛丽 · 2027 跨年许愿卡', 72, 80);

        ctx.textAlign = 'right';
        ctx.shadowBlur = 0;
        ctx.font = '600 16px "PingFang SC", "Microsoft YaHei UI", sans-serif';
        ctx.fillStyle = '#ffe8b0';
        ctx.fillText(`${formatDateStamp()}  ✦  星海纪念`, W - 72, 64);

        const boxX = 68;
        const boxW = W - 136;
        const boxH = 152;
        const boxY = H - 56 - boxH;

        ctx.fillStyle = 'rgba(10, 16, 38, 0.64)';
        ctx.strokeStyle = 'rgba(246, 211, 136, 0.44)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(boxX, boxY, boxW, boxH, 16);
        } else {
          ctx.rect(boxX, boxY, boxW, boxH);
        }
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.font = '500 25px "Songti SC", "STSong", "PingFang SC", "Microsoft YaHei UI", serif';
        ctx.fillStyle = '#fffbf2';
        ctx.shadowColor = 'rgba(4, 8, 22, 0.8)';
        ctx.shadowBlur = 8;

        const lines = wrapMixedText(ctx, `“${wish}”`, boxW - 68, 2);
        lines.forEach((line, idx) => {
          ctx.fillText(line, boxX + 34, boxY + 26 + idx * 38);
        });

        ctx.shadowBlur = 0;
        ctx.font = '400 15px "PingFang SC", "Microsoft YaHei UI", sans-serif';
        ctx.fillStyle = 'rgba(214, 228, 255, 0.78)';
        ctx.fillText('✦ 2027 也要一直和奥黛丽一起看星星喵！', boxX + 34, boxY + boxH - 36);

        ctx.textAlign = 'right';
        ctx.font = '600 19px "PingFang SC", "Microsoft YaHei UI", sans-serif';
        ctx.fillStyle = '#f8d68b';
        ctx.fillText(`—— ${author}   ·   2027.01.01`, boxX + boxW - 34, boxY + boxH - 38);
      }

      ctx.restore();
    }

    function updateWishCharCount() {
      const len = (wishTextInput.value || '').length;
      wishCharCount.textContent = `${len} / 90`;
    }

    function openWishModal() {
      ensureAudioUnlocked();
      captureLiveSkySnapshot();
      state.wishOpen = true;
      wishModal.hidden = false;
      wishFileNotice.hidden = !isLocalTaintedFileProtocol();
      updateWishCharCount();
      renderWishCard();
    }

    function closeWishModal() {
      state.wishOpen = false;
      wishModal.hidden = true;
    }

    function exportWishDataUrl() {
      renderWishCard();
      try {
        return wishPreviewCanvas.toDataURL('image/png');
      } catch (err) {
        wishFileNotice.hidden = false;
        showToast('请使用单文件分享版 HTML 或通过本地服务打开后导出高清 PNG 喵~');
        return null;
      }
    }

    function triggerDirectPngDownload(dataUrl) {
      const link = document.createElement('a');
      const orientTag = state.wishOrientation === 'portrait' ? '900x1200' : '1280x720';
      link.download = `audrey-2027-wish-card-${orientTag}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }

    function openExportSheet() {
      const dataUrl = exportWishDataUrl();
      if (!dataUrl) return;
      wishExportImg.src = dataUrl;
      state.exportSheetOpen = true;
      wishExportSheet.hidden = false;
    }

    function closeExportSheet() {
      state.exportSheetOpen = false;
      wishExportSheet.hidden = true;
    }

    btnWish.addEventListener('click', openWishModal);
    btnBannerWish.addEventListener('click', openWishModal);
    btnCloseWish.addEventListener('click', closeWishModal);

    wishModal.addEventListener('click', (e) => {
      if (e.target === wishModal) closeWishModal();
    });

    btnOrientLandscape.addEventListener('click', () => {
      state.wishOrientation = 'landscape';
      btnOrientLandscape.classList.add('is-active');
      btnOrientPortrait.classList.remove('is-active');
      renderWishCard();
    });

    btnOrientPortrait.addEventListener('click', () => {
      state.wishOrientation = 'portrait';
      btnOrientPortrait.classList.add('is-active');
      btnOrientLandscape.classList.remove('is-active');
      renderWishCard();
    });

    btnRecapture.addEventListener('click', () => {
      captureLiveSkySnapshot();
      renderWishCard();
      showToast('✦ 已重新定格此刻的烟花星空喵！');
    });

    wishAuthorInput.addEventListener('input', renderWishCard);
    wishTextInput.addEventListener('input', () => {
      updateWishCharCount();
      renderWishCard();
    });

    btnDownloadWish.addEventListener('click', () => {
      const dataUrl = exportWishDataUrl();
      if (!dataUrl) return;

      // 微信内置浏览器与 iOS Safari 常常不支持直接 download，自动打开高清大图长按保存浮层
      if (isWeChatOrIOS()) {
        wishExportImg.src = dataUrl;
        state.exportSheetOpen = true;
        wishExportSheet.hidden = false;
        showToast('✦ 已生成高清许愿卡，长按图片即可保存或转发给朋友喵！');
        return;
      }

      triggerDirectPngDownload(dataUrl);
      showToast('✦ 2027 高清许愿卡已保存到本地喵！');
    });

    btnMobileSaveWish.addEventListener('click', openExportSheet);
    btnCloseExportSheet.addEventListener('click', closeExportSheet);
    wishExportSheet.addEventListener('click', (e) => {
      if (e.target === wishExportSheet) closeExportSheet();
    });

    btnSheetDirectDl.addEventListener('click', () => {
      if (!wishExportImg.src) return;
      triggerDirectPngDownload(wishExportImg.src);
      showToast('✦ 已发起 PNG 下载喵~');
    });

    // -----------------------------
    // 定制祝福并发给朋友弹窗（在线 URL 参数 / 离线单文件定制导出）
    // -----------------------------
    function getShareDraft() {
      return {
        from: sanitizeText(shareFromInput.value, 20),
        to: sanitizeText(shareToInput.value, 20),
        msg: sanitizeText(shareMsgInput.value, 80)
      };
    }

    function buildShareUrl() {
      const draft = getShareDraft();
      const url = new URL(global.location.href);
      url.search = '';
      url.hash = '';
      if (draft.from) url.searchParams.set('from', draft.from);
      if (draft.to) url.searchParams.set('to', draft.to);
      if (draft.msg) url.searchParams.set('msg', draft.msg);
      return url.toString();
    }

    function buildShareCopyText() {
      const draft = getShareDraft();
      const who = draft.from ? `${draft.from} 邀你` : '邀你';
      const toPrefix = draft.to ? `${draft.to}，` : '';
      const wishPart = draft.msg ? `\n“${draft.msg}”` : '';
      const isOnline = global.location.protocol === 'http:' || global.location.protocol === 'https:';
      const linkPart = isOnline ? `\n点开星海阳台一起放烟花跨年：${buildShareUrl()}` : '\n双击收到的 HTML 文件，一起点亮 2027 满天烟花吧！';
      return `✦ ${toPrefix}${who}和奥黛丽一起迎接 2027 跨年零点烟花！${wishPart}${linkPart}`;
    }

    function syncShareModalUI() {
      shareCharCount.textContent = `${(shareMsgInput.value || '').length} / 80`;
      const isOnline = global.location.protocol === 'http:' || global.location.protocol === 'https:';
      const canExportOffline = isStandaloneDataUri();

      shareUrlBox.hidden = !isOnline;
      btnCopyShareLink.hidden = !isOnline;
      shareOfflineBox.hidden = isOnline || !canExportOffline;
      btnExportOfflineHtml.hidden = isOnline || !canExportOffline;

      if (isOnline) {
        shareUrlPreview.value = buildShareUrl();
      }
    }

    function openShareModal() {
      ensureAudioUnlocked();
      if (state.invite) {
        if (!shareFromInput.value && state.invite.from) shareFromInput.value = state.invite.from;
        if (!shareToInput.value && state.invite.to) shareToInput.value = state.invite.to;
        if (!shareMsgInput.value && state.invite.msg) shareMsgInput.value = state.invite.msg;
      }
      state.shareOpen = true;
      shareModal.hidden = false;
      syncShareModalUI();
    }

    function closeShareModal() {
      state.shareOpen = false;
      shareModal.hidden = true;
    }

    function copyTextToClipboard(text, successMsg) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => showToast(successMsg),
          () => fallbackCopyText(text, successMsg)
        );
      } else {
        fallbackCopyText(text, successMsg);
      }
    }

    function fallbackCopyText(text, successMsg) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try {
        document.execCommand('copy');
        showToast(successMsg);
      } catch (e) {
        showToast('请手动长按复制上方链接喵~');
      }
      document.body.removeChild(ta);
    }

    function exportPersonalizedOfflineHtml() {
      const draft = getShareDraft();
      const payload = draft.from || draft.to || draft.msg ? draft : null;

      // 克隆干净的文档结构并复位弹窗/临时状态，写入专属邀请配置
      const clone = document.documentElement.cloneNode(true);
      const cloneApp = clone.querySelector('#app');
      if (cloneApp) cloneApp.className = 'app-shell';

      const cloneStage = clone.querySelector('#stage');
      if (cloneStage) cloneStage.removeAttribute('style');

      ['#wish-modal', '#wish-export-sheet', '#share-modal', '#celebration-banner', '#invite-banner', '#celebration-invite-note', '#rehearsal-badge', '#btn-exit-rehearsal'].forEach((sel) => {
        const node = clone.querySelector(sel);
        if (node) node.setAttribute('hidden', '');
      });

      const cloneCountdown = clone.querySelector('#countdown-hud');
      if (cloneCountdown) {
        cloneCountdown.removeAttribute('hidden');
        cloneCountdown.classList.remove('is-final-ten');
      }

      const cloneFinal = clone.querySelector('#final-countdown-stage');
      if (cloneFinal) cloneFinal.className = 'final-countdown-stage';

      const cloneToast = clone.querySelector('#toast-container');
      if (cloneToast) cloneToast.innerHTML = '';

      const cloneUnlock = clone.querySelector('#audio-unlock-hint');
      if (cloneUnlock) cloneUnlock.removeAttribute('hidden');

      const configScript = clone.querySelector('#audrey-share-config');
      if (configScript) {
        const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
        configScript.textContent = `window.__AUDREY_INVITE__ = ${safeJson};`;
      }

      const fullHtml = '<!DOCTYPE html>\n' + clone.outerHTML;
      const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const suffix = draft.from ? `_来自${draft.from.replace(/[\\/:*?"<>|]/g, '')}` : '_专属祝福版';
      link.download = `奥黛丽2027跨年烟花${suffix}.html`;
      link.href = blobUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
      showToast('✦ 已生成带专属祝福的单文件 HTML，可直接发给朋友双击打开喵！');
    }

    btnShare.addEventListener('click', openShareModal);
    btnBannerShare.addEventListener('click', openShareModal);
    btnCloseShare.addEventListener('click', closeShareModal);
    shareModal.addEventListener('click', (e) => {
      if (e.target === shareModal) closeShareModal();
    });

    shareFromInput.addEventListener('input', syncShareModalUI);
    shareToInput.addEventListener('input', syncShareModalUI);
    shareMsgInput.addEventListener('input', syncShareModalUI);

    btnCopyShareLink.addEventListener('click', () => {
      copyTextToClipboard(buildShareUrl(), '✦ 专属邀请链接已复制，快发给朋友吧喵！');
    });

    btnCopyShareText.addEventListener('click', () => {
      copyTextToClipboard(buildShareCopyText(), '✦ 完整跨年邀请文案已复制喵！');
    });

    btnExportOfflineHtml.addEventListener('click', exportPersonalizedOfflineHtml);

    btnPreviewInvite.addEventListener('click', () => {
      const draft = getShareDraft();
      if (!draft.from && !draft.to && !draft.msg) {
        applyInviteDisplay({ from: '奥黛丽', to: '', msg: '新的一年愿你万事胜意，一起来星空阳台放烟花迎接 2027！' });
      } else {
        applyInviteDisplay(draft);
      }
      closeShareModal();
      showToast('✦ 已在页面展示对方看到的专属邀请笺效果喵~');
    });

    // 统一绑定许愿卡与分享弹窗的灵感短句按钮
    presetChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const target = chip.getAttribute('data-target');
        const text = chip.getAttribute('data-text') || '';
        if (target === 'share') {
          shareMsgInput.value = text;
          syncShareModalUI();
        } else {
          wishTextInput.value = text;
          updateWishCharCount();
          renderWishCard();
        }
      });
    });

    backdropImg.addEventListener('load', () => {
      if (state.wishOpen) renderWishCard();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(window);
