/**
 * Audrey Star-Orbit Ambient Mixer — Low-Overhead Canvas Atmosphere Visualizer
 * Dynamically renders rain streaks, warm embers, stardust, night train horizon lights,
 * ocean wave ribbons, cafe warm bokeh, keystroke glints, and wind chime ripples.
 */
(function (global) {
  'use strict';

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  class AtmosphereVisualizer {
    constructor(canvas, options) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.getLevels = (options && options.getLevels) || (() => ({}));
      this.getOceanPhase = (options && options.getOceanPhase) || (() => 0);

      this.theme = 'midnight';
      this.width = 1;
      this.height = 1;
      this.dpr = 1;
      this.rafId = null;
      this.lastTs = 0;
      this.time = 0;

      // Smoothed track intensity levels for buttery visual transitions
      this.smooth = {
        rain: 0,
        fireplace: 0,
        cosmic_wind: 0,
        night_train: 0,
        wind_chimes: 0,
        cafe: 0,
        soft_typing: 0,
        ocean_waves: 0
      };

      // Particle pools (bounded size for minimal GC & CPU load)
      this.stars = [];
      this.raindrops = [];
      this.embers = [];
      this.windStreaks = [];
      this.ripples = [];
      this.cafeOrbs = [];
      this.trainLights = [];
      this.typingSparks = [];

      this._initPools();
      this._handleResize = this.resize.bind(this);
      this._handleVisibility = this._onVisibilityChange.bind(this);
      global.addEventListener('resize', this._handleResize);
      document.addEventListener('visibilitychange', this._handleVisibility);
      this.resize();
    }

    _initPools() {
      for (let i = 0; i < 85; i++) {
        this.stars.push({
          x: Math.random(),
          y: Math.random() * 0.85,
          r: 0.6 + Math.random() * 1.5,
          phase: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 1.1,
          drift: (Math.random() - 0.5) * 0.004
        });
      }

      for (let i = 0; i < 110; i++) {
        this.raindrops.push({
          x: Math.random(),
          y: Math.random(),
          len: 14 + Math.random() * 24,
          speed: 0.55 + Math.random() * 0.55,
          alpha: 0.25 + Math.random() * 0.5
        });
      }

      for (let i = 0; i < 48; i++) {
        this.embers.push({
          x: 0.15 + Math.random() * 0.7,
          y: 0.78 + Math.random() * 0.28,
          vx: (Math.random() - 0.5) * 0.03,
          vy: -(0.04 + Math.random() * 0.10),
          r: 1.2 + Math.random() * 2.6,
          life: Math.random(),
          wobble: Math.random() * Math.PI * 2
        });
      }

      for (let i = 0; i < 24; i++) {
        this.windStreaks.push({
          x: Math.random(),
          y: 0.08 + Math.random() * 0.72,
          len: 90 + Math.random() * 160,
          speed: 0.06 + Math.random() * 0.12,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.16 + Math.random() * 0.28
        });
      }

      for (let i = 0; i < 18; i++) {
        this.cafeOrbs.push({
          x: Math.random(),
          y: 0.2 + Math.random() * 0.65,
          r: 22 + Math.random() * 48,
          phase: Math.random() * Math.PI * 2,
          vx: (Math.random() - 0.5) * 0.008,
          vy: (Math.random() - 0.5) * 0.006
        });
      }

      for (let i = 0; i < 14; i++) {
        this.trainLights.push({
          x: Math.random(),
          y: 0.68 + Math.random() * 0.14,
          r: 3 + Math.random() * 8,
          speed: 0.14 + Math.random() * 0.22,
          warm: Math.random() < 0.7
        });
      }
    }

    setTheme(theme) {
      this.theme = theme === 'daylight' ? 'daylight' : 'midnight';
    }

    pushAudioEvent(type, payload) {
      if (document.hidden) return;
      if (type === 'chime') {
        if (this.ripples.length > 16) this.ripples.shift();
        const x = payload && typeof payload.x === 'number' ? payload.x : 0.2 + Math.random() * 0.6;
        const y = payload && typeof payload.y === 'number' ? payload.y : 0.2 + Math.random() * 0.45;
        this.ripples.push({
          x,
          y,
          radius: 8,
          maxRadius: 110 + (payload && payload.intensity ? payload.intensity * 110 : 75),
          alpha: 0.85,
          hue: 38 + Math.random() * 195
        });
      } else if (type === 'crackle') {
        // Launch a bright ember spark near the bottom hearth
        const idx = Math.floor(Math.random() * this.embers.length);
        const e = this.embers[idx];
        e.x = 0.2 + Math.random() * 0.6;
        e.y = 0.98;
        e.vy = -(0.11 + Math.random() * 0.14);
        e.vx = (Math.random() - 0.5) * 0.07;
        e.life = 1.0;
        e.r = 2.0 + Math.random() * 2.5;
      } else if (type === 'keystroke') {
        if (this.typingSparks.length > 18) this.typingSparks.shift();
        this.typingSparks.push({
          x: 0.35 + Math.random() * 0.3,
          y: 0.72 + Math.random() * 0.12,
          vy: -(0.04 + Math.random() * 0.05),
          vx: (Math.random() - 0.5) * 0.025,
          life: 1.0,
          w: payload && payload.isSpacebar ? 22 : 8 + Math.random() * 8
        });
      }
    }

    resize() {
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.width = Math.max(1, global.innerWidth);
      this.height = Math.max(1, global.innerHeight);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    start() {
      if (this.rafId) return;
      this.lastTs = performance.now();
      const loop = (ts) => {
        const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
        this.lastTs = ts;
        this.time += dt;
        this._render(dt);
        this.rafId = global.requestAnimationFrame(loop);
      };
      this.rafId = global.requestAnimationFrame(loop);
    }

    stop() {
      if (this.rafId) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _onVisibilityChange() {
      if (document.hidden) {
        this.stop();
      } else {
        this.start();
      }
    }

    _render(dt) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const isDay = this.theme === 'daylight';

      // Smoothly interpolate active track intensities
      const raw = this.getLevels() || {};
      const rate = Math.min(1, dt * 3.5);
      Object.keys(this.smooth).forEach((k) => {
        this.smooth[k] = lerp(this.smooth[k], raw[k] || 0, rate);
      });

      // 1. Sky backdrop gradient
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      if (isDay) {
        bg.addColorStop(0, '#e6effa');
        bg.addColorStop(0.48, '#f6efe7');
        bg.addColorStop(1, '#fbe8da');
      } else {
        bg.addColorStop(0, '#070b1a');
        bg.addColorStop(0.5, '#0e1530');
        bg.addColorStop(1, '#151936');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 2. Subtle nebula / sunlight ambient glow
      const glowX = w * (0.28 + Math.sin(this.time * 0.08) * 0.05);
      const glowY = h * 0.24;
      const orb1 = ctx.createRadialGradient(glowX, glowY, 10, glowX, glowY, Math.max(w, h) * 0.55);
      if (isDay) {
        orb1.addColorStop(0, 'rgba(255, 224, 178, 0.42)');
        orb1.addColorStop(0.5, 'rgba(182, 212, 250, 0.16)');
        orb1.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else {
        orb1.addColorStop(0, 'rgba(124, 106, 245, 0.22)');
        orb1.addColorStop(0.48, 'rgba(65, 118, 218, 0.10)');
        orb1.addColorStop(1, 'rgba(7, 11, 26, 0)');
      }
      ctx.fillStyle = orb1;
      ctx.fillRect(0, 0, w, h);

      // Subtle decorative star-orbit arc
      ctx.save();
      ctx.strokeStyle = isDay ? 'rgba(130, 145, 185, 0.12)' : 'rgba(176, 198, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(w * 0.52, h * 0.44, Math.min(w, h) * 0.62, Math.min(w, h) * 0.24, -0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 3. Base starfield / floating morning dust motes
      this._drawStars(ctx, w, h, dt, isDay);

      // 4. Cafe warm bokeh
      if (this.smooth.cafe > 0.01) {
        this._drawCafeBokeh(ctx, w, h, dt, this.smooth.cafe, isDay);
      }

      // 5. Cosmic wind ribbons
      if (this.smooth.cosmic_wind > 0.01) {
        this._drawCosmicWind(ctx, w, h, dt, this.smooth.cosmic_wind, isDay);
      }

      // 6. Night train gliding horizon bokeh lights
      if (this.smooth.night_train > 0.01) {
        this._drawTrainLights(ctx, w, h, dt, this.smooth.night_train, isDay);
      }

      // 7. Ocean waves synced to Web Audio wave LFO phase
      if (this.smooth.ocean_waves > 0.01) {
        this._drawOceanWaves(ctx, w, h, this.smooth.ocean_waves, isDay);
      }

      // 8. Fireplace hearth glow & rising embers
      if (this.smooth.fireplace > 0.01) {
        this._drawFireplace(ctx, w, h, dt, this.smooth.fireplace, isDay);
      }

      // 9. Rain streaks
      if (this.smooth.rain > 0.01) {
        this._drawRain(ctx, w, h, dt, this.smooth.rain, isDay);
      }

      // 10. Soft typing subtle floating light ticks
      if (this.typingSparks.length > 0) {
        this._drawTypingSparks(ctx, w, h, dt, isDay);
      }

      // 11. Wind chime expanding star-orbit ripples
      if (this.ripples.length > 0) {
        this._drawRipples(ctx, w, h, dt, isDay);
      }
    }

    _drawStars(ctx, w, h, dt, isDay) {
      const windBoost = 1 + this.smooth.cosmic_wind * 2.5;
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        s.phase += dt * s.speed;
        s.x = (s.x + s.drift * dt * windBoost + 1) % 1;
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s.phase));
        const alpha = isDay ? twinkle * 0.28 : twinkle * (0.42 + this.smooth.cosmic_wind * 0.35);

        ctx.fillStyle = isDay
          ? `rgba(255, 248, 232, ${alpha.toFixed(3)})`
          : `rgba(220, 232, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r * (isDay ? 1.35 : 1), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawCafeBokeh(ctx, w, h, dt, level, isDay) {
      for (let i = 0; i < this.cafeOrbs.length; i++) {
        const o = this.cafeOrbs[i];
        o.phase += dt * 0.7;
        o.x = (o.x + o.vx * dt + 1) % 1;
        o.y = 0.18 + ((o.y - 0.18 + o.vy * dt + 0.68) % 0.68);
        const pulse = 0.6 + 0.4 * Math.sin(o.phase);
        const alpha = level * pulse * (isDay ? 0.16 : 0.14);
        const cx = o.x * w;
        const cy = o.y * h;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, o.r);
        grad.addColorStop(0, `rgba(255, 206, 138, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255, 206, 138, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, o.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawCosmicWind(ctx, w, h, dt, level, isDay) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.windStreaks.length; i++) {
        const s = this.windStreaks[i];
        s.x += s.speed * (0.6 + level * 1.1) * dt;
        if (s.x > 1.25) {
          s.x = -0.25;
          s.y = 0.08 + Math.random() * 0.74;
        }
        const x1 = s.x * w;
        const y1 = s.y * h + Math.sin(this.time * 0.9 + s.phase) * 18;
        const x0 = x1 - s.len;
        const y0 = y1 + Math.cos(this.time * 0.7 + s.phase) * 10;

        const grad = ctx.createLinearGradient(x0, y0, x1, y1);
        const alpha = s.alpha * level * (isDay ? 0.75 : 0.95);
        const color = isDay ? '132, 162, 232' : '186, 168, 255';
        grad.addColorStop(0, `rgba(${color}, 0)`);
        grad.addColorStop(0.5, `rgba(${color}, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, `rgba(${color}, 0)`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo((x0 + x1) * 0.5, y1 - 14, x1, y1);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawTrainLights(ctx, w, h, dt, level, isDay) {
      ctx.save();
      for (let i = 0; i < this.trainLights.length; i++) {
        const l = this.trainLights[i];
        l.x -= l.speed * (0.7 + level * 0.9) * dt;
        if (l.x < -0.1) {
          l.x = 1.1;
          l.y = 0.68 + Math.random() * 0.16;
        }
        const cx = l.x * w;
        const cy = l.y * h;
        const stretch = 28 + level * 36;
        const grad = ctx.createLinearGradient(cx - stretch * 0.5, cy, cx + stretch * 0.5, cy);
        const rgb = l.warm ? '255, 214, 146' : '152, 204, 255';
        const alpha = level * (isDay ? 0.25 : 0.42);
        grad.addColorStop(0, `rgba(${rgb}, 0)`);
        grad.addColorStop(0.5, `rgba(${rgb}, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = l.r * 0.7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - stretch * 0.5, cy);
        ctx.lineTo(cx + stretch * 0.5, cy);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawOceanWaves(ctx, w, h, level, isDay) {
      const phase = this.getOceanPhase() * Math.PI * 2;
      const swell = Math.sin(phase);
      ctx.save();

      for (let layer = 0; layer < 3; layer++) {
        const baseY = h * (0.79 + layer * 0.055) - swell * (14 + layer * 5) * level;
        const amp = (10 + layer * 6) * (0.55 + level * 0.75);
        const freq = 0.0042 + layer * 0.0014;
        const speed = this.time * (0.55 + layer * 0.22);

        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w + 24; x += 24) {
          const y = baseY
            + Math.sin(x * freq + speed + layer * 1.4) * amp
            + Math.cos(x * freq * 0.55 - speed * 0.6) * (amp * 0.45);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();

        const alpha = level * (0.14 - layer * 0.025);
        ctx.fillStyle = isDay
          ? `rgba(74, 152, 206, ${alpha.toFixed(3)})`
          : `rgba(88, 194, 232, ${alpha.toFixed(3)})`;
        ctx.fill();

        // Luminous wave crest line
        ctx.strokeStyle = isDay
          ? `rgba(110, 178, 224, ${(level * 0.32).toFixed(3)})`
          : `rgba(136, 228, 255, ${(level * 0.36).toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        for (let x = 0; x <= w + 24; x += 24) {
          const y = baseY
            + Math.sin(x * freq + speed + layer * 1.4) * amp
            + Math.cos(x * freq * 0.55 - speed * 0.6) * (amp * 0.45);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawFireplace(ctx, w, h, dt, level, isDay) {
      // Bottom warm hearth aura
      const flicker = 0.88 + 0.12 * Math.sin(this.time * 4.3) * Math.cos(this.time * 2.1);
      const glow = ctx.createRadialGradient(w * 0.5, h * 1.05, 10, w * 0.5, h * 1.05, h * 0.62);
      const a = level * flicker * (isDay ? 0.24 : 0.34);
      glow.addColorStop(0, `rgba(255, 134, 64, ${a.toFixed(3)})`);
      glow.addColorStop(0.55, `rgba(255, 92, 48, ${(a * 0.35).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(255, 92, 48, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, h * 0.35, w, h * 0.65);

      // Rising warm embers
      const count = Math.floor(this.embers.length * (0.35 + level * 0.65));
      for (let i = 0; i < count; i++) {
        const e = this.embers[i];
        e.wobble += dt * 3.1;
        e.x += (e.vx + Math.sin(e.wobble) * 0.015) * dt;
        e.y += e.vy * (0.65 + level * 0.65) * dt;
        e.life -= dt * 0.26;

        if (e.life <= 0 || e.y < 0.28) {
          e.x = 0.15 + Math.random() * 0.7;
          e.y = 1.02;
          e.vx = (Math.random() - 0.5) * 0.03;
          e.vy = -(0.05 + Math.random() * 0.11);
          e.life = 0.7 + Math.random() * 0.3;
          e.r = 1.2 + Math.random() * 2.4;
        }

        const alpha = Math.max(0, Math.min(1, e.life)) * level * (isDay ? 0.65 : 0.9);
        ctx.fillStyle = `rgba(255, ${Math.floor(145 + e.life * 85)}, 86, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(e.x * w, e.y * h, e.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawRain(ctx, w, h, dt, level, isDay) {
      const count = Math.floor(this.raindrops.length * (0.25 + level * 0.75));
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.15;

      const rgb = isDay ? '94, 138, 198' : '168, 214, 255';
      for (let i = 0; i < count; i++) {
        const d = this.raindrops[i];
        d.y += d.speed * (0.65 + level * 0.55) * dt;
        d.x -= d.speed * 0.12 * dt;
        if (d.y > 1.06 || d.x < -0.05) {
          d.y = -0.06;
          d.x = Math.random() * 1.12;
        }

        const x = d.x * w;
        const y = d.y * h;
        const alpha = d.alpha * level * (isDay ? 0.55 : 0.72);
        ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - d.len * 0.18, y + d.len);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawTypingSparks(ctx, w, h, dt, isDay) {
      ctx.save();
      for (let i = this.typingSparks.length - 1; i >= 0; i--) {
        const p = this.typingSparks[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt * 0.85;
        if (p.life <= 0) {
          this.typingSparks.splice(i, 1);
          continue;
        }
        const alpha = p.life * (isDay ? 0.45 : 0.58);
        ctx.fillStyle = isDay
          ? `rgba(48, 168, 146, ${alpha.toFixed(3)})`
          : `rgba(130, 238, 206, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(p.x * w, p.y * h, p.w, 2.4, 2);
        } else {
          ctx.rect(p.x * w, p.y * h, p.w, 2.4);
        }
        ctx.fill();
      }
      ctx.restore();
    }

    _drawRipples(ctx, w, h, dt, isDay) {
      ctx.save();
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.radius += dt * 44;
        const progress = rp.radius / rp.maxRadius;
        if (progress >= 1) {
          this.ripples.splice(i, 1);
          continue;
        }
        const fade = (1 - progress) * (1 - progress) * rp.alpha;
        const cx = rp.x * w;
        const cy = rp.y * h;
        const strokeColor = isDay
          ? `hsla(${rp.hue}, 62%, 48%, ${(fade * 0.55).toFixed(3)})`
          : `hsla(${rp.hue}, 82%, 78%, ${(fade * 0.72).toFixed(3)})`;

        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.6 * (1 - progress * 0.5);
        ctx.beginPath();
        ctx.arc(cx, cy, rp.radius, 0, Math.PI * 2);
        ctx.stroke();

        // Inner harmonic ring
        if (rp.radius > 16) {
          ctx.strokeStyle = isDay
            ? `hsla(${rp.hue}, 62%, 48%, ${(fade * 0.28).toFixed(3)})`
            : `hsla(${rp.hue}, 82%, 82%, ${(fade * 0.34).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, rp.radius * 0.62, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Tiny center star sparkle while young
        if (progress < 0.4) {
          const starAlpha = (1 - progress / 0.4) * 0.85;
          const r = 4 * (1 - progress);
          ctx.fillStyle = isDay
            ? `rgba(218, 152, 48, ${starAlpha.toFixed(3)})`
            : `rgba(255, 240, 196, ${starAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  global.AudreyVisuals = {
    AtmosphereVisualizer
  };
})(window);
