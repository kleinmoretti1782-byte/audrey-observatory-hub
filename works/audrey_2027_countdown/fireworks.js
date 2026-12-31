/**
 * 奥黛丽 · 2027 跨年互动烟花
 * 60fps 物理烟花与夜空海面氛围渲染引擎
 *
 * 特性：
 * - 精准同步 balcony.jpg (1344x756, object-position: 50% 35%) 的 cover 坐标映射
 * - 呼吸闪烁星空 + 暖金孔明灯 + 实时海面色彩倒影波纹（避让前景人物）
 * - 5 种物理烟花：金柳垂丝、双环牡丹、闪烁星屑、爱心/四芒星定制、终章瀑布金雨
 * - Additive Bloom (lighter) 离屏辉光贴图 + 天空径向闪光 + 轻柔震屏 + 盛典彩虹星尘
 */
(function (global) {
  'use strict';

  const IMG_W = 1344;
  const IMG_H = 756;
  const IMG_ASPECT = IMG_W / IMG_H;

  // 奢华午夜星海烟花色板
  const PALETTES = {
    willow: [
      { core: '#fff9df', mid: '#ffd778', tail: '#ff9636', rgb: [255, 206, 108] },
      { core: '#fffaf0', mid: '#ffe4a3', tail: '#f5a94c', rgb: [255, 220, 140] }
    ],
    doubleRing: [
      { outer: '#66d9ff', inner: '#ffe28a', rgb: [110, 212, 255] },
      { outer: '#ff74b7', inner: '#fff1c4', rgb: [255, 128, 190] },
      { outer: '#b882ff', inner: '#68f5e8', rgb: [184, 134, 255] },
      { outer: '#ff8a5c', inner: '#ffe994', rgb: [255, 152, 104] },
      { outer: '#6ef2c4', inner: '#ffd17a', rgb: [116, 240, 196] }
    ],
    sparkle: [
      { main: '#8ce6ff', accent: '#ffffff', rgb: [148, 232, 255] },
      { main: '#ffd978', accent: '#fff6da', rgb: [255, 218, 126] },
      { main: '#d29eff', accent: '#ffd6f2', rgb: [212, 162, 255] },
      { main: '#ff94c2', accent: '#fff3c9', rgb: [255, 152, 200] }
    ],
    heart: [
      { main: '#ff6ba9', inner: '#ffd4e6', rgb: [255, 114, 176] },
      { main: '#ff7e8f', inner: '#ffe6b8', rgb: [255, 134, 152] }
    ],
    star: [
      { main: '#ffe17d', inner: '#9beeff', rgb: [255, 224, 130] },
      { main: '#9beeff', inner: '#fff2be', rgb: [152, 236, 255] }
    ],
    waterfall: [
      { core: '#ffffff', mid: '#ffe6a6', tail: '#f5a942', rgb: [255, 226, 146] }
    ]
  };

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  class FireworksEngine {
    constructor(canvas, stageEl, audioEngine) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.stageEl = stageEl;
      this.audio = audioEngine;

      this.width = 1280;
      this.height = 720;
      this.dpr = 1;

      // 背景图 cover 布局缓存
      this.cover = {
        drawW: 1280,
        drawH: 720,
        offsetX: 0,
        offsetY: 0,
        posX: 0.5,
        posY: 0.35
      };

      // 动态实体池
      this.stars = [];
      this.lanterns = [];
      this.rockets = [];
      this.particles = [];
      this.skyFlashes = [];
      this.stardust = [];

      // 震屏状态
      this.shakePower = 0;

      // 自动烟花秀控制
      this.autoShow = true;
      this.celebrationMode = false;
      this._autoTimer = 1.1;

      // 离屏辉光贴图缓存（极大提升 Additive Bloom 帧率）
      this.glowSprites = {};
      this._buildGlowSprites();

      this._running = false;
      this._rafId = 0;
      this._lastTime = 0;
      this._elapsed = 0;

      this.resize();
      this._initStars();
      this._initLanterns();
    }

    _buildGlowSprites() {
      const swatches = {
        gold: [255, 218, 128],
        amber: [255, 160, 74],
        cyan: [122, 232, 255],
        rose: [255, 122, 186],
        violet: [194, 138, 255],
        mint: [122, 245, 206],
        white: [255, 252, 242]
      };

      Object.keys(swatches).forEach((key) => {
        const rgb = swatches[key];
        const size = 64;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const gctx = c.getContext('2d');
        const half = size / 2;
        const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
        grad.addColorStop(0, `rgba(255,255,255,1)`);
        grad.addColorStop(0.22, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.82)`);
        grad.addColorStop(0.55, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.24)`);
        grad.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
        gctx.fillStyle = grad;
        gctx.fillRect(0, 0, size, size);
        this.glowSprites[key] = c;
      });
    }

    _spriteForRgb(rgb) {
      if (!rgb) return this.glowSprites.gold;
      const [r, g, b] = rgb;
      if (r > 235 && g > 235 && b > 225) return this.glowSprites.white;
      if (b > 220 && g > 195 && r < 180) return this.glowSprites.cyan;
      if (g > 215 && b > 175 && r < 160) return this.glowSprites.mint;
      if (r > 220 && b > 165 && g < 165) return this.glowSprites.rose;
      if (b > 215 && r > 155) return this.glowSprites.violet;
      if (r > 230 && g < 175) return this.glowSprites.amber;
      return this.glowSprites.gold;
    }

    resize() {
      this.width = global.innerWidth;
      this.height = global.innerHeight;
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // 与 CSS object-fit: cover; object-position: 50% 35%（窄屏 50% 28%）保持像素级一致
      const posX = 0.5;
      const posY = this.width <= 480 ? 0.28 : 0.35;
      const viewAspect = this.width / Math.max(1, this.height);

      let drawW;
      let drawH;
      let offsetX;
      let offsetY;
      if (viewAspect > IMG_ASPECT) {
        drawW = this.width;
        drawH = this.width / IMG_ASPECT;
        offsetX = 0;
        offsetY = (this.height - drawH) * posY;
      } else {
        drawH = this.height;
        drawW = this.height * IMG_ASPECT;
        offsetX = (this.width - drawW) * posX;
        offsetY = 0;
      }

      this.cover = { drawW, drawH, offsetX, offsetY, posX, posY };
    }

    /**
     * 背景图归一化坐标 -> 屏幕像素坐标
     */
    normToScreen(nx, ny) {
      return {
        x: this.cover.offsetX + nx * this.cover.drawW,
        y: this.cover.offsetY + ny * this.cover.drawH
      };
    }

    screenToNorm(sx, sy) {
      return {
        nx: (sx - this.cover.offsetX) / this.cover.drawW,
        ny: (sy - this.cover.offsetY) / this.cover.drawH
      };
    }

    _isInAudreyUpperBody(nx, ny) {
      // 柔和避开奥黛丽主体轮廓，避免星星闪烁在人物脸部
      return nx > 0.39 && nx < 0.60 && ny > 0.11 && ny < 0.62;
    }

    _initStars() {
      this.stars = [];
      const count = 88;
      let tries = 0;
      while (this.stars.length < count && tries < 600) {
        tries++;
        const nx = rand(0.03, 0.97);
        const ny = rand(0.02, 0.56);
        if (this._isInAudreyUpperBody(nx, ny)) continue;
        // 避开左右飞檐重阴影角
        if (nx < 0.14 && ny < 0.36) continue;
        if (nx > 0.84 && ny < 0.34) continue;

        const isCross = Math.random() < 0.18;
        this.stars.push({
          nx,
          ny,
          radius: isCross ? rand(1.6, 2.6) : rand(0.7, 1.8),
          baseAlpha: rand(0.28, 0.82),
          speed: rand(1.1, 3.2),
          phase: rand(0, Math.PI * 2),
          isCross,
          tint: Math.random() < 0.25 ? '#ffe7b3' : (Math.random() < 0.3 ? '#bdefff' : '#ffffff')
        });
      }
    }

    _initLanterns() {
      this.lanterns = [];
      const count = 13;
      for (let i = 0; i < count; i++) {
        this.lanterns.push(this._spawnLantern(true));
      }
    }

    _spawnLantern(randomHeight) {
      // 分布于奥黛丽左右两侧开阔海湾夜空，与底图原有远景孔明灯融为一体
      const onLeft = Math.random() < 0.5;
      const nx = onLeft ? rand(0.08, 0.36) : rand(0.64, 0.92);
      const ny = randomHeight ? rand(0.04, 0.56) : rand(0.54, 0.60);
      const depth = rand(0.55, 1.15);
      return {
        nx,
        ny,
        depth,
        speedY: rand(0.006, 0.014) * depth,
        driftPhase: rand(0, Math.PI * 2),
        driftSpeed: rand(0.45, 0.95),
        driftAmp: rand(0.004, 0.011),
        flickerPhase: rand(0, Math.PI * 2),
        alpha: randomHeight ? rand(0.55, 0.92) : 0
      };
    }

    start() {
      if (this._running) return;
      this._running = true;
      this._lastTime = performance.now();
      const tick = (now) => {
        if (!this._running) return;
        const dt = Math.min(0.045, Math.max(0.001, (now - this._lastTime) / 1000));
        this._lastTime = now;
        this._elapsed += dt;
        this._update(dt);
        this._render();
        this._rafId = requestAnimationFrame(tick);
      };
      this._rafId = requestAnimationFrame(tick);
    }

    stop() {
      this._running = false;
      if (this._rafId) cancelAnimationFrame(this._rafId);
    }

    setAutoShow(enabled) {
      this.autoShow = Boolean(enabled);
    }

    setCelebrationMode(enabled) {
      this.celebrationMode = Boolean(enabled);
      if (this.celebrationMode) {
        this._spawnStardustBurst(95);
      }
    }

    /**
     * 向指定屏幕坐标发射一枚物理烟花弹
     */
    launchTo(targetX, targetY, forcedType, options) {
      const opts = options || {};
      const clampedX = clamp(targetX, this.width * 0.06, this.width * 0.94);
      // 尽量让爆点落在夜空区域（若点到海面或底部，自动抬升至优美夜空高度）
      const horizonY = this.normToScreen(0.5, 0.56).y;
      const maxBurstY = Math.min(this.height * 0.62, horizonY - 18);
      const clampedY = clamp(targetY, this.height * 0.09, Math.max(this.height * 0.28, maxBurstY));

      const types = ['willow', 'doubleRing', 'sparkle', 'heart', 'star', 'waterfall'];
      let type = forcedType;
      if (!type) {
        const roll = Math.random();
        if (roll < 0.22) type = 'willow';
        else if (roll < 0.48) type = 'doubleRing';
        else if (roll < 0.70) type = 'sparkle';
        else if (roll < 0.80) type = 'heart';
        else if (roll < 0.90) type = 'star';
        else type = 'waterfall';
      } else if (type === 'custom') {
        type = Math.random() < 0.5 ? 'heart' : 'star';
      } else if (!types.includes(type)) {
        type = 'doubleRing';
      }

      // 发射起点在远方海平线下方或屏幕底部，形成修长抛物线升空尾迹
      const startY = Math.min(this.height + 12, this.normToScreen(0.5, 0.74).y);
      const startX = clampedX + rand(-this.width * 0.065, this.width * 0.065);
      const flightTime = opts.flightTime || rand(0.58, 0.88);
      const gravity = 280; // px/s^2

      const vx = (clampedX - startX) / flightTime;
      const vy = (clampedY - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;

      const palette = pick(PALETTES[type]);
      const pan = (clampedX / Math.max(1, this.width)) * 2 - 1;

      this.rockets.push({
        x: startX,
        y: startY,
        vx,
        vy,
        gravity,
        age: 0,
        flightTime,
        targetX: clampedX,
        targetY: clampedY,
        type,
        palette,
        scale: opts.scale || rand(0.92, 1.15),
        trail: [{ x: startX, y: startY }],
        pan
      });

      if (this.audio && !opts.silentLaunch) {
        this.audio.playLaunch(pan, opts.scale || 0.8);
      }
    }

    /**
     * 随机发射至开阔夜空（优先避开奥黛丽脸部正前方，凸显星夜构图）
     */
    launchRandom(forcedType, scale) {
      const sideRoll = Math.random();
      let nx;
      let ny;
      if (sideRoll < 0.42) {
        nx = rand(0.14, 0.38);
        ny = rand(0.13, 0.40);
      } else if (sideRoll < 0.84) {
        nx = rand(0.62, 0.86);
        ny = rand(0.13, 0.40);
      } else {
        // 高空皇冠位
        nx = rand(0.32, 0.68);
        ny = rand(0.08, 0.20);
      }
      const pt = this.normToScreen(nx, ny);
      this.launchTo(pt.x, pt.y, forcedType, { scale: scale || rand(0.95, 1.18) });
    }

    /**
     * 双击三连齐射
     */
    launchTripleVolley(x, y) {
      const spread = Math.min(180, this.width * 0.14);
      const pairTypes = pick([
        ['doubleRing', 'star', 'doubleRing'],
        ['willow', 'heart', 'willow'],
        ['sparkle', 'waterfall', 'sparkle']
      ]);
      this.launchTo(x, y - 16, pairTypes[1], { flightTime: 0.62, scale: 1.12 });
      setTimeout(() => {
        this.launchTo(x - spread, y + 22, pairTypes[0], { flightTime: 0.66, scale: 0.96 });
        this.launchTo(x + spread, y + 22, pairTypes[2], { flightTime: 0.68, scale: 0.96 });
      }, 95);
    }

    /**
     * 空格键随机礼花齐射
     */
    launchFestiveVolley(count) {
      const total = count || 4;
      const types = ['willow', 'doubleRing', 'sparkle', 'heart', 'star', 'waterfall'];
      for (let i = 0; i < total; i++) {
        const delay = i * 110 + rand(0, 60);
        setTimeout(() => {
          const nx = 0.16 + (i / Math.max(1, total - 1)) * 0.68 + rand(-0.04, 0.04);
          const ny = rand(0.12, 0.34);
          const pt = this.normToScreen(nx, ny);
          this.launchTo(pt.x, pt.y, types[Math.floor(Math.random() * types.length)], {
            flightTime: rand(0.56, 0.78),
            scale: rand(0.98, 1.18)
          });
        }, delay);
      }
    }

    /**
     * 归零瞬间 12 发连环高潮烟花瀑布 + 彩虹星尘
     */
    launchMidnightClimax() {
      this._spawnStardustBurst(130);
      this.addCameraShake(10);

      const choreography = [
        // 0ms: 左右双翼爱心 + 四芒星献给奥黛丽
        { t: 0, nx: 0.25, ny: 0.24, type: 'heart', scale: 1.24, ft: 0.52 },
        { t: 80, nx: 0.75, ny: 0.24, type: 'star', scale: 1.28, ft: 0.54 },
        // 480ms: 三连双环牡丹横贯星空
        { t: 480, nx: 0.18, ny: 0.29, type: 'doubleRing', scale: 1.15, ft: 0.58 },
        { t: 580, nx: 0.50, ny: 0.15, type: 'waterfall', scale: 1.32, ft: 0.60 },
        { t: 680, nx: 0.82, ny: 0.29, type: 'doubleRing', scale: 1.15, ft: 0.58 },
        // 1350ms: 闪烁星屑 + 金柳垂丝交响
        { t: 1350, nx: 0.31, ny: 0.20, type: 'willow', scale: 1.22, ft: 0.64 },
        { t: 1500, nx: 0.69, ny: 0.20, type: 'willow', scale: 1.22, ft: 0.64 },
        { t: 1750, nx: 0.20, ny: 0.35, type: 'sparkle', scale: 1.12, ft: 0.60 },
        { t: 1900, nx: 0.80, ny: 0.35, type: 'sparkle', scale: 1.12, ft: 0.60 },
        // 2700ms: 终章三连瀑布金雨覆盖满屏星海
        { t: 2700, nx: 0.26, ny: 0.18, type: 'waterfall', scale: 1.28, ft: 0.66 },
        { t: 2920, nx: 0.50, ny: 0.13, type: 'waterfall', scale: 1.36, ft: 0.68 },
        { t: 3140, nx: 0.74, ny: 0.18, type: 'waterfall', scale: 1.28, ft: 0.66 }
      ];

      choreography.forEach((shot) => {
        setTimeout(() => {
          const pt = this.normToScreen(shot.nx, shot.ny);
          this.launchTo(pt.x, pt.y, shot.type, {
            flightTime: shot.ft,
            scale: shot.scale
          });
        }, shot.t);
      });
    }

    addCameraShake(amount) {
      this.shakePower = Math.min(11, Math.max(this.shakePower, amount));
    }

    _spawnStardustBurst(count) {
      const rainbow = [
        [255, 224, 138],
        [152, 236, 255],
        [255, 162, 212],
        [204, 168, 255],
        [154, 248, 212]
      ];
      for (let i = 0; i < count; i++) {
        const rgb = pick(rainbow);
        this.stardust.push({
          x: rand(0, this.width),
          y: rand(-this.height * 0.18, this.height * 0.45),
          vx: rand(-26, 26),
          vy: rand(24, 68),
          size: rand(1.4, 3.6),
          alpha: rand(0.55, 1),
          life: 0,
          maxLife: rand(4.5, 8.5),
          phase: rand(0, Math.PI * 2),
          rgb,
          isStar: Math.random() < 0.35
        });
      }
    }

    _detonate(rocket) {
      const { x, y, type, palette, scale, pan } = rocket;
      const rgb = palette.rgb || [255, 220, 140];

      // 天空径向闪光
      this.skyFlashes.push({
        x,
        y,
        rgb,
        radius: Math.max(this.width, this.height) * (type === 'waterfall' ? 0.56 : 0.40) * scale,
        alpha: type === 'waterfall' ? 0.42 : 0.30,
        decay: type === 'waterfall' ? 1.15 : 1.75
      });

      // 轻微震屏
      this.addCameraShake(type === 'waterfall' ? 6.8 * scale : 3.6 * scale);

      // 空间立体声爆炸音效
      if (this.audio) {
        this.audio.playExplosion(pan, type, scale);
      }

      // 爆心炽白闪光粒
      this.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        drag: 0.9,
        gravity: 0,
        life: 0,
        maxLife: 0.18,
        size: 13 * scale,
        rgb: [255, 252, 240],
        sprite: this.glowSprites.white,
        trail: [],
        maxTrail: 0,
        isFlashCore: true
      });

      if (type === 'willow') {
        this._spawnWillow(x, y, palette, scale);
      } else if (type === 'doubleRing') {
        this._spawnDoubleRing(x, y, palette, scale);
      } else if (type === 'sparkle') {
        this._spawnSparkle(x, y, palette, scale);
      } else if (type === 'heart') {
        this._spawnHeart(x, y, palette, scale);
      } else if (type === 'star') {
        this._spawnStar(x, y, palette, scale);
      } else if (type === 'waterfall') {
        this._spawnWaterfall(x, y, palette, scale);
      }
    }

    _spawnWillow(x, y, palette, scale) {
      const count = Math.floor(82 * scale);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + rand(-0.08, 0.08);
        const speed = rand(95, 245) * scale;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 18,
          drag: 0.955,
          gravity: 96,
          life: 0,
          maxLife: rand(1.9, 2.7),
          size: rand(2.2, 3.4),
          color: palette.mid,
          tailColor: palette.tail,
          rgb: palette.rgb,
          sprite: this.glowSprites.gold,
          trail: [{ x, y }],
          maxTrail: 15,
          flicker: true,
          flickerSpeed: rand(10, 18),
          phase: rand(0, Math.PI * 2)
        });
      }
    }

    _spawnDoubleRing(x, y, palette, scale) {
      const tilt = rand(0.76, 1.0);
      const rot = rand(-0.35, 0.35);
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);

      const outerRgb = this._hexToRgb(palette.outer);
      const innerRgb = this._hexToRgb(palette.inner);
      const outerSprite = this._spriteForRgb(outerRgb);
      const innerSprite = this._spriteForRgb(innerRgb);

      // 外环牡丹
      const outerCount = 54;
      for (let i = 0; i < outerCount; i++) {
        const a = (Math.PI * 2 * i) / outerCount + rand(-0.03, 0.03);
        const spd = rand(210, 250) * scale;
        const lx = Math.cos(a) * spd;
        const ly = Math.sin(a) * spd * tilt;
        this.particles.push({
          x,
          y,
          vx: lx * cosR - ly * sinR,
          vy: lx * sinR + ly * cosR,
          drag: 0.962,
          gravity: 54,
          life: 0,
          maxLife: rand(1.35, 1.8),
          size: rand(2.5, 3.6),
          color: palette.outer,
          rgb: outerRgb,
          sprite: outerSprite,
          trail: [{ x, y }],
          maxTrail: 10,
          flicker: false
        });
      }

      // 内环花蕊
      const innerCount = 32;
      for (let i = 0; i < innerCount; i++) {
        const a = (Math.PI * 2 * i) / innerCount + rand(-0.05, 0.05);
        const spd = rand(105, 132) * scale;
        const lx = Math.cos(a) * spd;
        const ly = Math.sin(a) * spd * tilt;
        this.particles.push({
          x,
          y,
          vx: lx * cosR - ly * sinR,
          vy: lx * sinR + ly * cosR,
          drag: 0.958,
          gravity: 48,
          life: 0,
          maxLife: rand(1.15, 1.55),
          size: rand(2.2, 3.2),
          color: palette.inner,
          rgb: innerRgb,
          sprite: innerSprite,
          trail: [{ x, y }],
          maxTrail: 8,
          flicker: true,
          flickerSpeed: 18,
          phase: rand(0, Math.PI * 2)
        });
      }
    }

    _spawnSparkle(x, y, palette, scale) {
      const count = Math.floor(74 * scale);
      const sprite = this._spriteForRgb(palette.rgb);
      for (let i = 0; i < count; i++) {
        const a = rand(0, Math.PI * 2);
        const spd = rand(70, 260) * scale;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 0.958,
          gravity: 62,
          life: 0,
          maxLife: rand(1.2, 1.85),
          size: rand(2.2, 3.4),
          color: palette.main,
          rgb: palette.rgb,
          sprite,
          trail: [{ x, y }],
          maxTrail: 7,
          flicker: true,
          flickerSpeed: rand(24, 38),
          phase: rand(0, Math.PI * 2),
          canCrackle: Math.random() < 0.42,
          crackled: false
        });
      }
    }

    _spawnHeart(x, y, palette, scale) {
      const count = 64;
      const tilt = rand(-0.2, 0.2);
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      const spread = 12.2 * scale;
      const sprite = this._spriteForRgb(palette.rgb);

      for (let i = 0; i < count; i++) {
        const t = (Math.PI * 2 * i) / count;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        const vx = (hx * cosT - hy * sinT) * spread;
        const vy = (hx * sinT + hy * cosT) * spread;

        this.particles.push({
          x,
          y,
          vx,
          vy,
          drag: 0.952,
          gravity: 34,
          life: 0,
          maxLife: rand(1.55, 1.95),
          size: rand(2.6, 3.8),
          color: palette.main,
          rgb: palette.rgb,
          sprite,
          trail: [{ x, y }],
          maxTrail: 9,
          flicker: true,
          flickerSpeed: 15,
          phase: i * 0.25
        });
      }

      // 内心星芒微光点缀
      for (let i = 0; i < 18; i++) {
        const a = rand(0, Math.PI * 2);
        const spd = rand(35, 95) * scale;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 0.95,
          gravity: 28,
          life: 0,
          maxLife: rand(1.1, 1.5),
          size: rand(1.8, 2.8),
          color: palette.inner,
          rgb: [255, 240, 224],
          sprite: this.glowSprites.white,
          trail: [{ x, y }],
          maxTrail: 5,
          flicker: true,
          flickerSpeed: 22,
          phase: rand(0, Math.PI * 2)
        });
      }
    }

    _spawnStar(x, y, palette, scale) {
      // 奥黛丽标志性四芒星轮廓（8 顶点折线均匀采样）
      const outerR = 245 * scale;
      const innerR = 64 * scale;
      const rot = rand(-0.22, 0.22);
      const vertices = [];
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (Math.PI / 4) * i + rot;
        const r = i % 2 === 0 ? outerR : innerR;
        vertices.push({ vx: Math.cos(a) * r, vy: Math.sin(a) * r });
      }

      const samplesPerEdge = 8;
      const mainSprite = this._spriteForRgb(palette.rgb);
      const innerRgb = this._hexToRgb(palette.inner);
      const innerSprite = this._spriteForRgb(innerRgb);

      for (let e = 0; e < 8; e++) {
        const p1 = vertices[e];
        const p2 = vertices[(e + 1) % 8];
        for (let s = 0; s < samplesPerEdge; s++) {
          const u = s / samplesPerEdge;
          const vx = p1.vx + (p2.vx - p1.vx) * u + rand(-5, 5);
          const vy = p1.vy + (p2.vy - p1.vy) * u + rand(-5, 5);
          this.particles.push({
            x,
            y,
            vx,
            vy,
            drag: 0.952,
            gravity: 32,
            life: 0,
            maxLife: rand(1.55, 2.0),
            size: s === 0 && e % 2 === 0 ? 4.2 : rand(2.4, 3.3),
            color: palette.main,
            rgb: palette.rgb,
            sprite: mainSprite,
            trail: [{ x, y }],
            maxTrail: 10,
            flicker: true,
            flickerSpeed: 18,
            phase: (e * samplesPerEdge + s) * 0.2
          });
        }
      }

      // 中心星轨小环
      for (let i = 0; i < 20; i++) {
        const a = (Math.PI * 2 * i) / 20;
        const spd = 76 * scale;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd * 0.62,
          drag: 0.956,
          gravity: 30,
          life: 0,
          maxLife: rand(1.25, 1.65),
          size: rand(1.8, 2.8),
          color: palette.inner,
          rgb: innerRgb,
          sprite: innerSprite,
          trail: [{ x, y }],
          maxTrail: 6,
          flicker: true,
          flickerSpeed: 24,
          phase: i * 0.4
        });
      }
    }

    _spawnWaterfall(x, y, palette, scale) {
      // 终章瀑布金雨：宽幕扇形喷涌 + 绵长炽金垂坠帘幕
      const count = Math.floor(118 * scale);
      for (let i = 0; i < count; i++) {
        const spreadAngle = rand(-Math.PI * 0.92, -Math.PI * 0.08);
        const speed = rand(75, 285) * scale;
        const vx = Math.cos(spreadAngle) * speed * 1.18;
        const vy = Math.sin(spreadAngle) * speed * 0.62 - 22;

        this.particles.push({
          x: x + rand(-18, 18),
          y: y + rand(-8, 8),
          vx,
          vy,
          drag: 0.962,
          gravity: 112,
          life: 0,
          maxLife: rand(2.35, 3.35),
          size: rand(2.2, 3.8),
          color: i % 3 === 0 ? palette.core : palette.mid,
          tailColor: palette.tail,
          rgb: palette.rgb,
          sprite: i % 4 === 0 ? this.glowSprites.white : this.glowSprites.gold,
          trail: [{ x, y }],
          maxTrail: 16,
          flicker: true,
          flickerSpeed: rand(16, 28),
          phase: rand(0, Math.PI * 2),
          isWaterfall: true
        });
      }
    }

    _hexToRgb(hex) {
      const clean = hex.replace('#', '');
      const num = parseInt(clean, 16);
      return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
    }

    _update(dt) {
      // 自动烟花节奏
      if (this.autoShow) {
        this._autoTimer -= dt;
        if (this._autoTimer <= 0) {
          if (this.celebrationMode) {
            this.launchRandom(null, rand(1.0, 1.24));
            if (Math.random() < 0.45) {
              setTimeout(() => this.launchRandom(null, rand(0.95, 1.16)), 180);
            }
            this._autoTimer = rand(0.85, 1.55);
          } else {
            this.launchRandom(null, rand(0.9, 1.14));
            this._autoTimer = rand(1.65, 3.0);
          }
        }
      }

      // 更新缓缓上升的暖金孔明灯
      for (let i = 0; i < this.lanterns.length; i++) {
        const l = this.lanterns[i];
        l.ny -= l.speedY * dt;
        l.driftPhase += l.driftSpeed * dt;
        l.flickerPhase += 4.2 * dt;
        if (l.alpha < 0.9 && l.ny > 0.14) {
          l.alpha = Math.min(0.9, l.alpha + dt * 0.45);
        }
        if (l.ny < 0.12) {
          l.alpha = Math.max(0, l.alpha - dt * 0.55);
        }
        if (l.ny < -0.05) {
          this.lanterns[i] = this._spawnLantern(false);
        }
      }

      // 更新升空礼花弹
      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const r = this.rockets[i];
        r.age += dt;
        r.vy += r.gravity * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;

        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 12) r.trail.shift();

        if (r.age >= r.flightTime) {
          this._detonate(r);
          this.rockets.splice(i, 1);
        }
      }

      // 更新烟花粒子
      const frameDragPow = dt * 60;
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }

        if (!p.isFlashCore) {
          const dragFactor = Math.pow(p.drag, frameDragPow);
          p.vx *= dragFactor;
          p.vy *= dragFactor;
          p.vy += p.gravity * dt;
          if (p.isWaterfall) {
            // 瀑布金雨自带轻柔海风微摆
            p.vx += Math.sin(this._elapsed * 2.2 + p.phase) * 10 * dt;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > p.maxTrail) {
            p.trail.shift();
          }

          // 闪烁星屑末期二次噼啪裂变
          if (p.canCrackle && !p.crackled && p.life / p.maxLife > 0.64) {
            p.crackled = true;
            for (let k = 0; k < 3; k++) {
              const ca = rand(0, Math.PI * 2);
              const cspd = rand(28, 72);
              this.particles.push({
                x: p.x,
                y: p.y,
                vx: Math.cos(ca) * cspd,
                vy: Math.sin(ca) * cspd,
                drag: 0.92,
                gravity: 40,
                life: 0,
                maxLife: rand(0.18, 0.34),
                size: rand(1.4, 2.2),
                color: '#ffffff',
                rgb: [255, 250, 232],
                sprite: this.glowSprites.white,
                trail: [{ x: p.x, y: p.y }],
                maxTrail: 3,
                flicker: true,
                flickerSpeed: 42,
                phase: rand(0, Math.PI * 2)
              });
            }
          }
        }
      }

      // 性能保护上限
      if (this.particles.length > 1800) {
        this.particles.splice(0, this.particles.length - 1800);
      }

      // 更新天空径向闪光
      for (let i = this.skyFlashes.length - 1; i >= 0; i--) {
        const f = this.skyFlashes[i];
        f.alpha -= f.decay * dt * 0.45;
        if (f.alpha <= 0.005) {
          this.skyFlashes.splice(i, 1);
        }
      }

      // 更新盛典彩虹星尘
      if (this.celebrationMode && this.stardust.length < 72 && Math.random() < dt * 16) {
        this._spawnStardustBurst(3);
      }
      for (let i = this.stardust.length - 1; i >= 0; i--) {
        const s = this.stardust[i];
        s.life += dt;
        s.x += (s.vx + Math.sin(this._elapsed * 1.6 + s.phase) * 18) * dt;
        s.y += s.vy * dt;
        if (s.life >= s.maxLife || s.y > this.height + 24) {
          this.stardust.splice(i, 1);
        }
      }

      // Camera Shake 平滑阻尼衰减
      if (this.shakePower > 0.06) {
        const sx = (Math.random() - 0.5) * 2 * this.shakePower;
        const sy = (Math.random() - 0.5) * 2 * this.shakePower;
        this.stageEl.style.transform = `scale(1.018) translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0)`;
        this.shakePower *= Math.pow(0.84, frameDragPow);
      } else if (this.shakePower !== 0) {
        this.shakePower = 0;
        this.stageEl.style.transform = 'scale(1.018) translate3d(0, 0, 0)';
      }
    }

    _render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // 1. 天空径向闪光（与烟花爆点色相一致）
      this._renderSkyFlashes(ctx);

      // 2. 轻量呼吸星点 & 奥黛丽手心星辰微光
      this._renderStars(ctx);

      // 3. 缓缓上升的暖金孔明灯
      this._renderLanterns(ctx);

      // 4. 海面实时色彩倒影波纹（随上方烟花颜色与亮度动态闪烁）
      this._renderSeaReflections(ctx);

      // 5. 物理烟花升空弹与 Additive Bloom 粒子群
      this._renderRockets(ctx);
      this._renderParticles(ctx);

      // 6. 零点盛典彩虹星尘
      if (this.stardust.length > 0) {
        this._renderStardust(ctx);
      }
    }

    _renderSkyFlashes(ctx) {
      if (this.skyFlashes.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.skyFlashes.length; i++) {
        const f = this.skyFlashes[i];
        const [r, g, b] = f.rgb;
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
        grad.addColorStop(0, `rgba(${r},${g},${b},${(f.alpha * 0.85).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(${r},${g},${b},${(f.alpha * 0.28).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderStars(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const pt = this.normToScreen(s.nx, s.ny);
        if (pt.x < -10 || pt.x > this.width + 10 || pt.y < -10 || pt.y > this.height + 10) {
          continue;
        }
        const wave = 0.5 + 0.5 * Math.sin(this._elapsed * s.speed + s.phase);
        const alpha = s.baseAlpha * (0.3 + 0.7 * wave);

        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.tint;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, s.radius, 0, Math.PI * 2);
        ctx.fill();

        if (s.isCross && wave > 0.45) {
          const arm = s.radius * (2.6 + wave * 2.2);
          ctx.strokeStyle = s.tint;
          ctx.lineWidth = 0.9;
          ctx.globalAlpha = alpha * 0.7;
          ctx.beginPath();
          ctx.moveTo(pt.x - arm, pt.y);
          ctx.lineTo(pt.x + arm, pt.y);
          ctx.moveTo(pt.x, pt.y - arm);
          ctx.lineTo(pt.x, pt.y + arm);
          ctx.stroke();
        }
      }

      // 奥黛丽指尖悬浮星辰的温柔呼吸光晕 (0.663, 0.335)
      const starPt = this.normToScreen(0.663, 0.335);
      const pulse = 0.5 + 0.5 * Math.sin(this._elapsed * 2.6);
      const haloSize = (28 + pulse * 14) * (this.cover.drawW / IMG_W);
      ctx.globalAlpha = 0.24 + pulse * 0.22;
      ctx.drawImage(
        this.glowSprites.gold,
        starPt.x - haloSize,
        starPt.y - haloSize,
        haloSize * 2,
        haloSize * 2
      );

      ctx.restore();
    }

    _renderLanterns(ctx) {
      ctx.save();
      const unit = this.cover.drawW / IMG_W;

      for (let i = 0; i < this.lanterns.length; i++) {
        const l = this.lanterns[i];
        if (l.alpha <= 0.02) continue;

        const swayNx = l.nx + Math.sin(l.driftPhase) * l.driftAmp;
        const pt = this.normToScreen(swayNx, l.ny);
        const w = 9.5 * l.depth * unit;
        const h = 13.5 * l.depth * unit;
        const flicker = 0.86 + 0.14 * Math.sin(l.flickerPhase);

        // 外层暖光晕
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = l.alpha * 0.45 * flicker;
        const glowR = w * 2.8;
        ctx.drawImage(this.glowSprites.amber, pt.x - glowR, pt.y - glowR, glowR * 2, glowR * 2);

        // 灯笼半透明纸罩
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = l.alpha * 0.9;
        const bodyGrad = ctx.createLinearGradient(pt.x, pt.y - h * 0.55, pt.x, pt.y + h * 0.55);
        bodyGrad.addColorStop(0, '#ff8f3a');
        bodyGrad.addColorStop(0.65, '#ffd074');
        bodyGrad.addColorStop(1, '#fff6d1');
        ctx.fillStyle = bodyGrad;

        ctx.beginPath();
        ctx.moveTo(pt.x - w * 0.48, pt.y - h * 0.42);
        ctx.quadraticCurveTo(pt.x, pt.y - h * 0.68, pt.x + w * 0.48, pt.y - h * 0.42);
        ctx.lineTo(pt.x + w * 0.32, pt.y + h * 0.45);
        ctx.lineTo(pt.x - w * 0.32, pt.y + h * 0.45);
        ctx.closePath();
        ctx.fill();

        // 底部炽亮烛火
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = l.alpha * flicker;
        ctx.fillStyle = '#fff9df';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y + h * 0.25, w * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    /**
     * 海面实时色彩倒影波纹：
     * 精准锁定在底图海湾水面区域 ny ∈ [0.595, 0.80]，对左右开阔水面增强、人物前景区柔和遮罩避让
     */
    _renderSeaReflections(ctx) {
      // 收集实时光源（环境海岸灯火 + 活跃烟花闪光 + 粒子群主亮源）
      const emitters = [
        // 左右两侧阁楼红金灯笼与岸边灯火的常驻柔和倒影
        { nx: 0.13, rgb: [255, 168, 92], strength: 0.26, spread: 0.085 },
        { nx: 0.85, rgb: [255, 162, 88], strength: 0.26, spread: 0.085 },
        { nx: 0.26, rgb: [138, 198, 255], strength: 0.14, spread: 0.11 },
        { nx: 0.72, rgb: [148, 204, 255], strength: 0.14, spread: 0.11 }
      ];

      // 加入每次烟花爆点闪光
      for (let i = 0; i < this.skyFlashes.length; i++) {
        const f = this.skyFlashes[i];
        const norm = this.screenToNorm(f.x, f.y);
        emitters.push({
          nx: norm.nx,
          rgb: f.rgb,
          strength: clamp(f.alpha * 2.4, 0.1, 0.95),
          spread: 0.16
        });
      }

      // 采样活跃明亮粒子以保持倒影在烟花下落期间持续闪烁（尤其金柳、瀑布金雨！）
      const step = Math.max(1, Math.floor(this.particles.length / 26));
      for (let i = 0; i < this.particles.length; i += step) {
        const p = this.particles[i];
        const fade = 1 - p.life / p.maxLife;
        if (fade < 0.18 || p.isFlashCore) continue;
        const norm = this.screenToNorm(p.x, p.y);
        if (norm.ny > 0.61) continue;
        emitters.push({
          nx: norm.nx,
          rgb: p.rgb || [255, 220, 140],
          strength: fade * (p.isWaterfall ? 0.34 : 0.20),
          spread: p.isWaterfall ? 0.11 : 0.075
        });
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const rows = 15;
      const startNy = 0.598;
      const endNy = 0.785;
      const unitH = this.cover.drawH / IMG_H;

      for (let eIdx = 0; eIdx < emitters.length; eIdx++) {
        const em = emitters[eIdx];
        const [r, g, b] = em.rgb;

        for (let row = 0; row < rows; row++) {
          const depth = row / (rows - 1); // 0 远海地平线 -> 1 近岸栏杆前
          const ny = startNy + depth * (endNy - startNy);
          const waveShift = Math.sin(this._elapsed * (2.6 + depth * 1.4) + row * 1.45 + eIdx * 0.9) * (0.008 + depth * 0.016);
          const nx = em.nx + waveShift;

          // 水平前景人物避让权重：奥黛丽在 nx ∈ [0.39, 0.59] 前景站立，倒影在人物区柔化避免盖脏裙摆
          let bodyMask = 1.0;
          if (nx > 0.37 && nx < 0.61) {
            const distFromCenter = Math.abs(nx - 0.49) / 0.12;
            bodyMask = 0.08 + 0.92 * Math.pow(clamp(distFromCenter, 0, 1), 2.4);
          }

          // 左右边缘轻柔渐隐
          const edgeFade = clamp(Math.min(nx / 0.08, (1 - nx) / 0.08), 0, 1);
          const shimmer = 0.62 + 0.38 * Math.sin(this._elapsed * 5.2 + row * 2.1 + eIdx);
          const depthFade = Math.sin(depth * Math.PI * 0.88 + 0.12);
          const alpha = em.strength * bodyMask * edgeFade * shimmer * depthFade * 0.28;
          if (alpha < 0.01) continue;

          const centerPt = this.normToScreen(nx, ny);
          const barW = em.spread * this.cover.drawW * (0.55 + depth * 1.25);
          const barH = (1.6 + depth * 3.8) * unitH;

          const grad = ctx.createLinearGradient(centerPt.x - barW * 0.5, centerPt.y, centerPt.x + barW * 0.5, centerPt.y);
          grad.addColorStop(0, `rgba(${r},${g},${b},0)`);
          grad.addColorStop(0.5, `rgba(${r},${g},${b},${alpha.toFixed(3)})`);
          grad.addColorStop(1, `rgba(${r},${g},${b},0)`);

          ctx.fillStyle = grad;
          ctx.fillRect(centerPt.x - barW * 0.5, centerPt.y - barH * 0.5, barW, barH);
        }
      }

      ctx.restore();
    }

    _renderRockets(ctx) {
      if (this.rockets.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (let i = 0; i < this.rockets.length; i++) {
        const r = this.rockets[i];
        const len = r.trail.length;
        if (len > 1) {
          for (let j = 1; j < len; j++) {
            const p0 = r.trail[j - 1];
            const p1 = r.trail[j];
            const ratio = j / len;
            ctx.strokeStyle = `rgba(255, 226, 158, ${(ratio * 0.85).toFixed(3)})`;
            ctx.lineWidth = 1.1 + ratio * 2.1;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
        }
        // 弹头星火
        ctx.globalAlpha = 0.95;
        ctx.drawImage(this.glowSprites.gold, r.x - 14, r.y - 14, 28, 28);
      }
      ctx.restore();
    }

    _renderParticles(ctx) {
      if (this.particles.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const progress = p.life / p.maxLife;
        let alpha = Math.pow(1 - progress, 1.35);

        if (p.flicker) {
          const wave = 0.5 + 0.5 * Math.sin(this._elapsed * p.flickerSpeed + p.phase);
          alpha *= 0.36 + 0.64 * wave;
        }
        if (alpha <= 0.015) continue;

        if (p.isFlashCore) {
          const radius = p.size * (1.2 + progress * 2.6);
          ctx.globalAlpha = alpha * 0.85;
          ctx.drawImage(p.sprite, p.x - radius, p.y - radius, radius * 2, radius * 2);
          continue;
        }

        const [r, g, b] = p.rgb || [255, 220, 140];
        const trail = p.trail;
        const tLen = trail.length;

        // 流畅渐细拖尾丝线
        if (tLen > 1) {
          ctx.strokeStyle = `rgba(${r},${g},${b},${(alpha * 0.72).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.8, p.size * (1 - progress * 0.45) * 0.72);
          ctx.beginPath();
          ctx.moveTo(trail[0].x, trail[0].y);
          for (let j = 1; j < tLen; j++) {
            ctx.lineTo(trail[j].x, trail[j].y);
          }
          ctx.stroke();
        }

        // Additive Bloom 辉光贴图
        const bloomR = p.size * (2.35 + (1 - progress) * 1.05);
        ctx.globalAlpha = alpha * 0.84;
        ctx.drawImage(p.sprite, p.x - bloomR, p.y - bloomR, bloomR * 2, bloomR * 2);

        // 高光星芯
        ctx.globalAlpha = Math.min(1, alpha * 1.15);
        ctx.fillStyle = '#fffdf6';
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.8, p.size * 0.48 * (1 - progress * 0.35)), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _renderStardust(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < this.stardust.length; i++) {
        const s = this.stardust[i];
        const progress = s.life / s.maxLife;
        const fade = progress < 0.15 ? progress / 0.15 : Math.pow(1 - (progress - 0.15) / 0.85, 1.1);
        const twinkle = 0.55 + 0.45 * Math.sin(this._elapsed * 9 + s.phase);
        const alpha = s.alpha * fade * twinkle;
        if (alpha <= 0.02) continue;

        const sprite = this._spriteForRgb(s.rgb);
        const glowR = s.size * 3.4;
        ctx.globalAlpha = alpha * 0.85;
        ctx.drawImage(sprite, s.x - glowR, s.y - glowR, glowR * 2, glowR * 2);

        if (s.isStar) {
          const arm = s.size * 2.2;
          ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(s.x - arm, s.y);
          ctx.lineTo(s.x + arm, s.y);
          ctx.moveTo(s.x, s.y - arm);
          ctx.lineTo(s.x, s.y + arm);
          ctx.stroke();
        }
      }

      ctx.restore();
    }
  }

  global.FireworksEngine = FireworksEngine;
})(window);
