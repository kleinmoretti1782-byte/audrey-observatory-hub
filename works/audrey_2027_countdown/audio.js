/**
 * 奥黛丽 · 2027 跨年互动烟花
 * 纯 Web Audio 立体声空间音效 + 五声八音盒弦乐 Pad + 倒数心跳引擎
 * 零外部音频资源依赖
 */
(function (global) {
  'use strict';

  class StarlightAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.sfxGain = null;
      this.bgmGain = null;
      this.reverbNode = null;
      this.reverbSend = null;
      this.noiseBuffer = null;

      this.isUnlocked = false;
      this.isMuted = false;
      this.sfxEnabled = true;
      this.bgmEnabled = true;

      // BGM 调度器状态（D 大调五声八音盒 + 温暖弦乐 Pad）
      this._bgmTimer = null;
      this._nextStepTime = 0;
      this._stepIndex = 0;
      this._bgmActive = false;

      // 8 小节（32 拍 / 64 半拍）星空五声旋律（单位：MIDI 音高，null 表示休止）
      // D 大调五声音阶：D(62/74), E(64/76), F#(66/78), A(69/81), B(71/83)
      this._melodySteps = [
        74, null, 78, null, 81, null, 83, 81,
        78, null, 74, null, 76, null, null, null,
        74, null, 78, null, 81, null, 86, null,
        83, 81, 78, null, 76, null, null, null,
        71, null, 74, null, 78, null, 81, null,
        83, null, 81, 78, 76, null, 74, null,
        76, null, 78, null, 81, null, 83, 86,
        81, null, 78, null, 74, null, null, null
      ];

      // 伴奏低音八音盒点缀（每 4 个半拍轻柔拨动）
      this._arpSteps = [
        62, 69, 66, 69, 59, 66, 62, 66,
        55, 62, 59, 62, 57, 64, 61, 64
      ];

      // 4 个温暖弦乐 Pad 和弦（每 16 个半拍切换一次）
      this._padChords = [
        [50, 57, 66, 73], // Dmaj7
        [47, 54, 62, 69], // Bm7
        [43, 50, 59, 66], // Gmaj7
        [45, 52, 61, 69]  // A6
      ];
    }

    /**
     * 首次用户交互解锁 AudioContext
     */
    unlock() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) {
          return false;
        }
        this.ctx = new AudioCtx();
        this._buildGraph();
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }

      this.isUnlocked = true;
      this._syncGains();

      if (this.bgmEnabled && !this.isMuted && !this._bgmActive) {
        this._startBgmLoop();
      }
      return true;
    }

    _buildGraph() {
      const ctx = this.ctx;

      // 动态压缩防止高潮 12 连发爆音
      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.18;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 0.88;

      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.92 : 0.0001;

      this.bgmGain = ctx.createGain();
      this.bgmGain.gain.value = this.bgmEnabled ? 0.42 : 0.0001;

      // 夜空立体声脉冲混响（算法合成 2.1 秒平滑衰减立体声尾音）
      this.reverbNode = ctx.createConvolver();
      this.reverbNode.buffer = this._createReverbImpulse(2.1, 2.6);

      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 0.32;

      this.sfxGain.connect(this.masterGain);
      this.bgmGain.connect(this.masterGain);

      this.reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(this.masterGain);

      this.masterGain.connect(this.compressor);
      this.compressor.connect(ctx.destination);

      // 预生成 2.5 秒可复用白噪声缓冲
      this.noiseBuffer = this._createNoiseBuffer(2.5);
    }

    _createNoiseBuffer(durationSec) {
      const ctx = this.ctx;
      const sampleRate = ctx.sampleRate;
      const length = Math.floor(sampleRate * durationSec);
      const buffer = ctx.createBuffer(2, length, sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      return buffer;
    }

    _createReverbImpulse(durationSec, decay) {
      const ctx = this.ctx;
      const sampleRate = ctx.sampleRate;
      const length = Math.floor(sampleRate * durationSec);
      const impulse = ctx.createBuffer(2, length, sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < length; i++) {
          const n = i / length;
          const env = Math.pow(1 - n, decay);
          const white = Math.random() * 2 - 1;
          // 轻微低通滤波让夜空混响更柔和温暖
          lp = lp * 0.62 + white * 0.38;
          data[i] = lp * env;
        }
      }
      return impulse;
    }

    _createPanner(panValue) {
      const clamped = Math.max(-0.88, Math.min(0.88, panValue || 0));
      if (typeof this.ctx.createStereoPanner === 'function') {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = clamped;
        return panner;
      }
      return this.ctx.createGain();
    }

    _midiToFreq(midi) {
      return 440 * Math.pow(2, (midi - 69) / 12);
    }

    _syncGains() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const targetMaster = this.isMuted ? 0.0001 : 0.88;
      const targetSfx = this.sfxEnabled && !this.isMuted ? 0.92 : 0.0001;
      const targetBgm = this.bgmEnabled && !this.isMuted ? 0.44 : 0.0001;

      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.04);

      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.05);

      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(targetBgm, now, 0.14);
    }

    setSfxEnabled(enabled) {
      this.sfxEnabled = Boolean(enabled);
      if (this.sfxEnabled) this.isMuted = false;
      this._syncGains();
    }

    setBgmEnabled(enabled) {
      this.bgmEnabled = Boolean(enabled);
      if (this.bgmEnabled) {
        this.isMuted = false;
        if (this.isUnlocked && !this._bgmActive) {
          this._startBgmLoop();
        }
      } else {
        this._stopBgmLoop();
      }
      this._syncGains();
    }

    toggleMute() {
      this.isMuted = !this.isMuted;
      if (!this.isMuted && this.bgmEnabled && this.isUnlocked && !this._bgmActive) {
        this._startBgmLoop();
      }
      this._syncGains();
      return this.isMuted;
    }

    _canPlaySfx() {
      return this.isUnlocked && this.ctx && !this.isMuted && this.sfxEnabled;
    }

    /**
     * 升空哨音 + 推进气流声（带 StereoPannerNode 空间声像）
     */
    playLaunch(pan, intensity) {
      if (!this._canPlaySfx()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const level = Math.max(0.25, Math.min(1.0, intensity || 0.7));
      const panner = this._createPanner(pan);
      panner.connect(this.sfxGain);

      // 1. 推进空气呼啸（带通噪声扫频）
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 3.2;
      filter.frequency.setValueAtTime(520 + Math.random() * 200, now);
      filter.frequency.exponentialRampToValueAtTime(2150 + Math.random() * 450, now + 0.42);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.11 * level, now + 0.06);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(panner);
      noise.start(now, Math.random() * 1.2, 0.58);

      // 2. 细腻上升哨音（正弦滑音）
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const baseF = 760 + Math.random() * 340;
      osc.frequency.setValueAtTime(baseF, now);
      osc.frequency.exponentialRampToValueAtTime(baseF * 2.05, now + 0.28);
      osc.frequency.exponentialRampToValueAtTime(baseF * 1.45, now + 0.48);

      const oGain = ctx.createGain();
      oGain.gain.setValueAtTime(0.0001, now);
      oGain.gain.linearRampToValueAtTime(0.032 * level, now + 0.05);
      oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.49);

      osc.connect(oGain);
      oGain.connect(panner);
      oGain.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 0.52);
    }

    /**
     * 烟花绽放立体声低频轰鸣 + 高频噼啪碎裂声 + 星芒特效音
     */
    playExplosion(pan, type, size) {
      if (!this._canPlaySfx()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const scale = Math.max(0.4, Math.min(1.4, size || 1.0));

      const panner = this._createPanner(pan);
      panner.connect(this.sfxGain);

      // 1. 低频胸腔轰鸣（Sub-Bass Punch）
      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      const startFreq = type === 'waterfall' ? 112 : 132 + Math.random() * 24;
      subOsc.frequency.setValueAtTime(startFreq, now);
      subOsc.frequency.exponentialRampToValueAtTime(34, now + 0.42);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(0.38 * scale, now + 0.008);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

      subOsc.connect(subGain);
      subGain.connect(panner);
      subOsc.start(now);
      subOsc.stop(now + 0.52);

      // 2. 宽频爆裂气浪（低通滤波噪声）
      const blast = ctx.createBufferSource();
      blast.buffer = this.noiseBuffer;

      const blastFilter = ctx.createBiquadFilter();
      blastFilter.type = 'lowpass';
      blastFilter.Q.value = 0.8;
      blastFilter.frequency.setValueAtTime(type === 'sparkle' ? 2400 : 1550, now);
      blastFilter.frequency.exponentialRampToValueAtTime(190, now + (type === 'waterfall' ? 1.1 : 0.72));

      const blastGain = ctx.createGain();
      blastGain.gain.setValueAtTime(0.0001, now);
      blastGain.gain.linearRampToValueAtTime(0.34 * scale, now + 0.012);
      blastGain.gain.exponentialRampToValueAtTime(0.0001, now + (type === 'waterfall' ? 1.18 : 0.78));

      blast.connect(blastFilter);
      blastFilter.connect(blastGain);
      blastGain.connect(panner);
      blastGain.connect(this.reverbSend);
      blast.start(now, Math.random() * 0.9, 1.25);

      // 3. 类型专属质感声效
      if (type === 'doubleRing') {
        // 双环二次内爆回响
        this._scheduleSecondaryPop(now + 0.1, pan, 0.24 * scale);
      }

      if (type === 'sparkle' || type === 'willow' || type === 'waterfall') {
        const crackleCount = type === 'sparkle' ? 13 : (type === 'waterfall' ? 15 : 8);
        const spreadMs = type === 'waterfall' ? 0.95 : 0.62;
        this._scheduleCrackles(now + 0.14, pan, crackleCount, spreadMs, 0.17 * scale);
      }

      if (type === 'willow' || type === 'waterfall') {
        // 金丝/金雨垂落沙沙星火声
        const sizzle = ctx.createBufferSource();
        sizzle.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(4800, now + 0.12);
        hp.Q.value = 1.4;

        const sGain = ctx.createGain();
        const dur = type === 'waterfall' ? 1.65 : 1.05;
        sGain.gain.setValueAtTime(0.0001, now + 0.08);
        sGain.gain.linearRampToValueAtTime(0.085 * scale, now + 0.24);
        sGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        sizzle.connect(hp);
        hp.connect(sGain);
        sGain.connect(panner);
        sGain.connect(this.reverbSend);
        sizzle.start(now + 0.08, Math.random() * 0.6, dur);
      }

      if (type === 'heart' || type === 'star') {
        // 爱心 / 四芒星专属浪漫星铃微光
        const chimeNotes = type === 'star' ? [81, 86, 90] : [78, 81, 86];
        chimeNotes.forEach((midi, idx) => {
          this._playBellTone(now + 0.04 + idx * 0.065, midi, 0.065 * scale, pan, 1.15, true);
        });
      }
    }

    _scheduleSecondaryPop(startTime, pan, level) {
      const ctx = this.ctx;
      const panner = this._createPanner(pan);
      panner.connect(this.sfxGain);

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, startTime);
      osc.frequency.exponentialRampToValueAtTime(46, startTime + 0.22);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(level, startTime + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.25);

      osc.connect(g);
      g.connect(panner);
      osc.start(startTime);
      osc.stop(startTime + 0.27);
    }

    _scheduleCrackles(baseTime, basePan, count, spreadSec, level) {
      const ctx = this.ctx;
      for (let i = 0; i < count; i++) {
        const t = baseTime + Math.random() * spreadSec;
        const p = Math.max(-0.88, Math.min(0.88, basePan + (Math.random() - 0.5) * 0.34));
        const panner = this._createPanner(p);
        panner.connect(this.sfxGain);

        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2600 + Math.random() * 4400;
        bp.Q.value = 2.6;

        const g = ctx.createGain();
        const peak = level * (0.45 + Math.random() * 0.75);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.028 + Math.random() * 0.032);

        src.connect(bp);
        bp.connect(g);
        g.connect(panner);
        src.start(t, Math.random() * 1.8, 0.07);
      }
    }

    /**
     * 最后 10 秒心跳加速鼓点 + 清脆星钟倒数
     */
    playCountdownBeat(secondsLeft) {
      if (!this._canPlaySfx()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const urgency = Math.max(0, Math.min(1, (11 - secondsLeft) / 10)); // 0.1 -> 1.0
      const doubleGap = 0.21 - urgency * 0.075; // 心跳越近零点越紧促

      // 心跳第一拍（Lub）
      this._playHeartThump(now, 74 + urgency * 14, 0.34 + urgency * 0.22);
      // 心跳第二拍（Dub）
      this._playHeartThump(now + doubleGap, 62 + urgency * 10, 0.24 + urgency * 0.18);

      // 星钟提示音（最后 3 秒逐级升调营造期待感）
      const chimeMidi = secondsLeft <= 3 ? (81 + (4 - secondsLeft) * 2) : 74;
      this._playBellTone(now, chimeMidi, 0.08 + urgency * 0.05, 0, 0.65, true);
    }

    _playHeartThump(time, startHz, volume) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startHz, time);
      osc.frequency.exponentialRampToValueAtTime(34, time + 0.14);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(volume, time + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);

      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(time);
      osc.stop(time + 0.2);
    }

    /**
     * 归零瞬间盛典和弦 + 星辰竖琴滑音 + 礼炮齐鸣
     */
    playMidnightFanfare() {
      if (!this._canPlaySfx()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // 宏大温暖的 Dmaj9 礼赞和弦
      const chord = [50, 57, 62, 66, 69, 73, 76];
      chord.forEach((midi, idx) => {
        const pan = ((idx / (chord.length - 1)) * 2 - 1) * 0.65;
        this._playPadVoice(now, midi, 3.6, 0.068, pan, true);
      });

      // 璀璨上升星铃琶音
      const gliss = [74, 76, 78, 81, 83, 86, 88, 90, 93];
      gliss.forEach((midi, i) => {
        const pan = ((i / (gliss.length - 1)) * 2 - 1) * 0.72;
        this._playBellTone(now + i * 0.075, midi, 0.11, pan, 1.85, true);
      });

      // 礼炮双低音震撼齐鸣
      this.playExplosion(-0.45, 'waterfall', 1.25);
      setTimeout(() => this.playExplosion(0.45, 'waterfall', 1.25), 140);
    }

    /**
     * 柔和八音盒单音（用于 BGM 旋律与星芒特效）
     */
    _playBellTone(time, midi, volume, pan, duration, toSfx) {
      const ctx = this.ctx;
      const freq = this._midiToFreq(midi);
      const targetBus = toSfx ? this.sfxGain : this.bgmGain;
      const panner = this._createPanner(pan);
      panner.connect(targetBus);

      // 基频正弦 + 泛音亮色（八音盒金属弹片音色）
      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, time);

      const osc3 = ctx.createOscillator();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(freq * 3, time);

      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.0001, time);
      g1.gain.linearRampToValueAtTime(volume, time + 0.007);
      g1.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, time);
      g2.gain.linearRampToValueAtTime(volume * 0.24, time + 0.005);
      g2.gain.exponentialRampToValueAtTime(0.0001, time + duration * 0.45);

      const g3 = ctx.createGain();
      g3.gain.setValueAtTime(0.0001, time);
      g3.gain.linearRampToValueAtTime(volume * 0.08, time + 0.004);
      g3.gain.exponentialRampToValueAtTime(0.0001, time + duration * 0.22);

      osc1.connect(g1);
      osc2.connect(g2);
      osc3.connect(g3);

      g1.connect(panner);
      g2.connect(panner);
      g3.connect(panner);
      g1.connect(this.reverbSend);

      osc1.start(time);
      osc2.start(time);
      osc3.start(time);
      const stopAt = time + duration + 0.05;
      osc1.stop(stopAt);
      osc2.stop(stopAt);
      osc3.stop(stopAt);
    }

    /**
     * 温暖弦乐 Pad 单声部
     */
    _playPadVoice(time, midi, duration, volume, pan, toSfx) {
      const ctx = this.ctx;
      const freq = this._midiToFreq(midi);
      const targetBus = toSfx ? this.sfxGain : this.bgmGain;
      const panner = this._createPanner(pan);
      panner.connect(targetBus);

      const oscA = ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscA.frequency.setValueAtTime(freq, time);
      oscA.detune.value = -5.5;

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(freq, time);
      oscB.detune.value = 5.5;

      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(520, time);
      lpf.frequency.linearRampToValueAtTime(840, time + duration * 0.55);
      lpf.frequency.linearRampToValueAtTime(480, time + duration);
      lpf.Q.value = 0.7;

      const g = ctx.createGain();
      const attack = Math.min(1.15, duration * 0.35);
      const release = Math.min(1.3, duration * 0.4);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(volume, time + attack);
      g.gain.setValueAtTime(volume, time + Math.max(attack, duration - release));
      g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      oscA.connect(lpf);
      oscB.connect(lpf);
      lpf.connect(g);
      g.connect(panner);
      g.connect(this.reverbSend);

      oscA.start(time);
      oscB.start(time);
      oscA.stop(time + duration + 0.08);
      oscB.stop(time + duration + 0.08);
    }

    _startBgmLoop() {
      if (!this.ctx || this._bgmActive) return;
      this._bgmActive = true;
      this._nextStepTime = this.ctx.currentTime + 0.12;

      const stepDur = 60 / 76 / 2; // 76 BPM 八分音符步长 (~0.395s)
      const lookaheadSec = 0.22;

      this._bgmTimer = setInterval(() => {
        if (!this.ctx || !this.bgmEnabled || this.isMuted) return;
        while (this._nextStepTime < this.ctx.currentTime + lookaheadSec) {
          this._scheduleBgmStep(this._stepIndex, this._nextStepTime, stepDur);
          this._nextStepTime += stepDur;
          this._stepIndex = (this._stepIndex + 1) % this._melodySteps.length;
        }
      }, 80);
    }

    _stopBgmLoop() {
      this._bgmActive = false;
      if (this._bgmTimer) {
        clearInterval(this._bgmTimer);
        this._bgmTimer = null;
      }
    }

    _scheduleBgmStep(step, time, stepDur) {
      // 每 16 步（2 小节）铺陈一组温暖弦乐 Pad 和弦
      if (step % 16 === 0) {
        const chordIdx = Math.floor(step / 16) % this._padChords.length;
        const chord = this._padChords[chordIdx];
        const padDur = stepDur * 16.5;
        chord.forEach((midi, idx) => {
          const pan = ((idx / (chord.length - 1)) * 2 - 1) * 0.55;
          this._playPadVoice(time, midi, padDur, 0.048, pan, false);
        });
      }

      // 每 4 步轻拨低声部八音盒琶音
      if (step % 4 === 0) {
        const arpIdx = Math.floor(step / 4) % this._arpSteps.length;
        const arpMidi = this._arpSteps[arpIdx];
        const arpPan = (arpIdx % 2 === 0 ? -0.32 : 0.32);
        this._playBellTone(time, arpMidi, 0.072, arpPan, 1.45, false);
      }

      // 主旋律五声八音盒
      const note = this._melodySteps[step];
      if (note !== null) {
        const pan = Math.sin(step * 0.45) * 0.42;
        const vel = 0.115 + (step % 4 === 0 ? 0.025 : 0);
        this._playBellTone(time, note, vel, pan, 1.65, false);
      }
    }
  }

  global.StarlightAudioEngine = StarlightAudioEngine;
})(window);
