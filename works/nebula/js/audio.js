/* NEBULA · 生成式环境音乐（纯 Web Audio 合成，无任何音频文件）
 *  - 和弦铺底：失谐锯齿波 → 低通（LFO 调制）→ 卷积混响
 *  - 琶音：三角波拨弦 → 乒乓延迟 → 混响，随机生成，永不重复
 *  - 低音 + 柔和底鼓：驱动画面律动
 */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});

  const BPM = 76;
  const STEP = 60 / BPM / 2; // 八分音符
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // A 小调：Am9 → Fmaj9 → Cadd9 → G9
  const CHORDS = [
    { root: 45, notes: [57, 60, 64, 67, 71] },
    { root: 41, notes: [53, 57, 60, 64, 67] },
    { root: 48, notes: [55, 60, 64, 67, 74] },
    { root: 43, notes: [55, 59, 62, 65, 69] },
  ];

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.on = false;
      this.pos = 0;
      this.chord = -1;
      this.kicks = [];
      this.level = 0;
      this.forceChange = false;
    }

    static get BPM() {
      return BPM;
    }

    start() {
      if (!this.ctx && !this._build()) return false;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      this.on = true;
      const t = this.ctx.currentTime;
      const g = this.master.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0.8, t + 1.5);
      return true;
    }

    stop() {
      if (!this.ctx) return;
      this.on = false;
      const t = this.ctx.currentTime;
      const g = this.master.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0, t + 0.4);
      setTimeout(() => {
        if (!this.on) this.ctx.suspend();
      }, 500);
    }

    toggle() {
      if (this.on) {
        this.stop();
        return false;
      }
      return this.start();
    }

    _build() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      const ctx = (this.ctx = new AC());

      this.master = ctx.createGain();
      this.master.gain.value = 0;
      const comp = (this.comp = ctx.createDynamicsCompressor());
      comp.threshold.value = -16;
      comp.ratio.value = 3.5;
      comp.attack.value = 0.01;
      comp.release.value = 0.3;
      this.master.connect(comp);
      comp.connect(ctx.destination);
      this.mediaDest = null;

      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.75;
      comp.connect(this.analyser);
      this.freq = new Uint8Array(this.analyser.frequencyBinCount);

      // 混响
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = this._impulse(5.5, 2.6);
      const rev = ctx.createGain();
      rev.gain.value = 0.85;
      this.reverb.connect(rev);
      rev.connect(this.master);

      // 延迟（带低通反馈）
      this.delay = ctx.createDelay(2);
      this.delay.delayTime.value = STEP * 3;
      const fb = ctx.createGain();
      fb.gain.value = 0.4;
      const dlp = ctx.createBiquadFilter();
      dlp.type = 'lowpass';
      dlp.frequency.value = 2600;
      this.delay.connect(dlp);
      dlp.connect(fb);
      fb.connect(this.delay);
      const dOut = ctx.createGain();
      dOut.gain.value = 0.5;
      dlp.connect(dOut);
      dOut.connect(this.master);
      dOut.connect(this.reverb);

      // 铺底总线
      this.padBus = ctx.createGain();
      this.padBus.gain.value = 1;
      const padLP = ctx.createBiquadFilter();
      padLP.type = 'lowpass';
      padLP.frequency.value = 1100;
      padLP.Q.value = 0.8;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.06;
      const lfoG = ctx.createGain();
      lfoG.gain.value = 650;
      lfo.connect(lfoG);
      lfoG.connect(padLP.frequency);
      lfo.start();
      this.padBus.connect(padLP);
      const padDry = ctx.createGain();
      padDry.gain.value = 0.55;
      padLP.connect(padDry);
      padDry.connect(this.master);
      padLP.connect(this.reverb);

      // 琶音总线
      this.arpBus = ctx.createGain();
      this.arpBus.gain.value = 1;
      const arpDry = ctx.createGain();
      arpDry.gain.value = 0.55;
      this.arpBus.connect(arpDry);
      arpDry.connect(this.master);
      this.arpBus.connect(this.delay);
      this.arpBus.connect(this.reverb);

      // 噪声缓冲
      const len = ctx.sampleRate * 2;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const nd = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;

      this.nextTime = ctx.currentTime + 0.12;
      this.timer = setInterval(() => this._tick(), 25);
      return true;
    }

    _impulse(sec, decay) {
      const ctx = this.ctx;
      const len = Math.floor(ctx.sampleRate * sec);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
      return buf;
    }

    _tick() {
      if (!this.on) return;
      const ctx = this.ctx;
      if (this.nextTime < ctx.currentTime - 0.25) this.nextTime = ctx.currentTime + 0.05;
      while (this.nextTime < ctx.currentTime + 0.15) {
        this._schedule(this.nextTime);
        this.nextTime += STEP;
      }
    }

    _schedule(t) {
      if (this.forceChange && this.pos % 2 === 0) {
        this.forceChange = false;
        this.pos = 0;
      }
      const p = this.pos;
      const R = Math.random;
      if (p === 0) {
        this.chord = (this.chord + 1) % CHORDS.length;
        const c = CHORDS[this.chord];
        this._pad(c.notes, t, STEP * 16);
        this._bass(c.root, t, STEP * 16);
      }
      if (p % 4 === 0) {
        this._kick(t, p === 0 ? 1 : 0.7);
        this.kicks.push(t);
      }
      if (p % 4 === 2 && R() < 0.55) this._hat(t, 0.5 + R() * 0.5);
      const c = CHORDS[this.chord];
      if (R() < (p % 2 === 0 ? 0.6 : 0.33)) {
        const n = c.notes[(R() * c.notes.length) | 0] + 12 * ((R() * 2) | 0);
        this._pluck(n, t, 0.55 + R() * 0.45);
      }
      if (R() < 0.05) this._pluck(c.notes[(R() * c.notes.length) | 0] + 24, t, 0.35);
      this.pos = (this.pos + 1) % 16;
    }

    _pad(notes, t, dur) {
      const ctx = this.ctx;
      notes.forEach((m) => {
        const f = mtof(m);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.035, t + 2.0);
        g.gain.setValueAtTime(0.035, t + dur);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 3.5);
        g.connect(this.padBus);
        [-8, 8].forEach((det) => {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = f;
          o.detune.value = det + (Math.random() - 0.5) * 5;
          o.connect(g);
          o.start(t);
          o.stop(t + dur + 3.6);
        });
      });
    }

    _bass(m, t, dur) {
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = mtof(m);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.08);
      g.gain.setValueAtTime(0.16, t + dur - 0.2);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.2);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + dur + 1.3);
    }

    _kick(t, vel) {
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(115, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.22);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.45 * vel, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + 0.55);
    }

    _hat(t, vel) {
      const ctx = this.ctx;
      const s = ctx.createBufferSource();
      s.buffer = this.noise;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 7500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.03 * vel, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      s.connect(hp);
      hp.connect(g);
      g.connect(this.master);
      g.connect(this.reverb);
      s.start(t, Math.random() * 1.5);
      s.stop(t + 0.1);
    }

    _pluck(m, t, vel) {
      const ctx = this.ctx;
      const f = mtof(m);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.07 * vel, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = f * 2.002;
      const g2 = ctx.createGain();
      g2.gain.value = 0.35;
      o.connect(g);
      o2.connect(g2);
      g2.connect(g);
      g.connect(this.arpBus);
      o.start(t);
      o2.start(t);
      o.stop(t + 1.4);
      o2.stop(t + 1.4);
    }

    /* ---- 交互音效 ---- */
    whoosh() {
      if (!this.on) return;
      this.forceChange = true;
      const ctx = this.ctx;
      const t = ctx.currentTime + 0.01;
      const s = ctx.createBufferSource();
      s.buffer = this.noise;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.8;
      bp.frequency.setValueAtTime(180, t);
      bp.frequency.exponentialRampToValueAtTime(5200, t + 1.4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
      s.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      g.connect(this.reverb);
      s.start(t);
      s.stop(t + 2);
    }

    boom(strength = 1) {
      if (!this.on) return;
      const ctx = this.ctx;
      const t = ctx.currentTime + 0.005;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(28, t + 0.6);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5 * strength, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0 + strength * 0.6);
      o.connect(g);
      g.connect(this.master);
      g.connect(this.reverb);
      o.start(t);
      o.stop(t + 1.8);

      const s = ctx.createBufferSource();
      s.buffer = this.noise;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(4000, t);
      lp.frequency.exponentialRampToValueAtTime(200, t + 0.8);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.exponentialRampToValueAtTime(0.14 * strength, t + 0.01);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      s.connect(lp);
      lp.connect(ng);
      ng.connect(this.master);
      ng.connect(this.reverb);
      s.start(t);
      s.stop(t + 1);
    }

    /* 供录制导出使用的实时音频流（静音或不支持时返回 null） */
    getStream() {
      if (!this.ctx || !this.on || !this.comp || !this.ctx.createMediaStreamDestination) return null;
      if (!this.mediaDest) {
        this.mediaDest = this.ctx.createMediaStreamDestination();
        this.comp.connect(this.mediaDest);
      }
      return this.mediaDest.stream;
    }

    /* 供画面使用的律动值 0..1；静音时返回 null */
    pulse() {
      if (!this.ctx || !this.on) return null;
      const now = this.ctx.currentTime;
      while (this.kicks.length > 1 && this.kicks[1] <= now) this.kicks.shift();
      let env = 0;
      if (this.kicks.length && this.kicks[0] <= now) env = Math.exp(-(now - this.kicks[0]) * 4);
      this.analyser.getByteFrequencyData(this.freq);
      let s = 0;
      for (let i = 1; i < 10; i++) s += this.freq[i];
      this.level += (s / 9 / 255 - this.level) * 0.2;
      return Math.min(1, env * 0.75 + this.level * 0.35);
    }
  }

  NB.AudioEngine = AudioEngine;
})();
