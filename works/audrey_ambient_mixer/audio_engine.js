/**
 * Audrey Star-Orbit Ambient Mixer — Pure Web Audio 8-Track Synthesizer
 * Zero external audio assets, leak-free node lifecycle, anti-clipping master bus.
 */
(function (global) {
  'use strict';

  const TRACK_DEFS = [
    { id: 'rain', name: '冬夜细雨', en: 'Rain', defaultVolume: 0.58, defaultPan: -0.10, accent: '#6ec6ff' },
    { id: 'fireplace', name: '温暖壁炉', en: 'Fireplace', defaultVolume: 0.65, defaultPan: -0.25, accent: '#ff9666' },
    { id: 'cosmic_wind', name: '深空星风', en: 'Cosmic Wind', defaultVolume: 0.45, defaultPan: 0.00, accent: '#b794ff' },
    { id: 'night_train', name: '远方夜行列车', en: 'Night Train', defaultVolume: 0.64, defaultPan: -0.22, accent: '#7aa2f7' },
    { id: 'wind_chimes', name: '治愈星轨风铃', en: 'Wind Chimes', defaultVolume: 0.44, defaultPan: 0.30, accent: '#f5d08a' },
    { id: 'cafe', name: '咖啡馆低噪', en: 'Café', defaultVolume: 0.40, defaultPan: 0.18, accent: '#e0a97b' },
    { id: 'soft_typing', name: '机械键盘轻敲', en: 'Soft Typing', defaultVolume: 0.48, defaultPan: 0.32, accent: '#80e5c8' },
    { id: 'ocean_waves', name: '温柔海浪', en: 'Ocean Waves', defaultVolume: 0.68, defaultPan: 0.00, accent: '#66d9ef' }
  ];

  const PENTATONIC_CHIMES = [
    523.25, // C5
    587.33, // D5
    659.25, // E5
    783.99, // G5
    880.00, // A5
    1046.50, // C6
    1174.66, // D6
    1318.51, // E6
    1567.98 // G6
  ];

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function safeStop(node, time) {
    if (!node) return;
    try {
      if (typeof time === 'number') {
        node.stop(time);
      } else {
        node.stop();
      }
    } catch (_) {
      // Node may already be stopped
    }
  }

  function safeDisconnect(node) {
    if (!node) return;
    try {
      node.disconnect();
    } catch (_) {
      // Already disconnected
    }
  }

  function createStereoNoiseBuffer(ctx, type, durationSec) {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);

      if (type === 'white') {
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      } else if (type === 'pink') {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
          b6 = white * 0.115926;
        }
      } else if (type === 'brown') {
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 3.1;
        }
      }

      // Crossfade loop seam (last 2048 samples blended with first) to guarantee clickless looping
      const fadeLen = Math.min(2048, Math.floor(length / 8));
      for (let i = 0; i < fadeLen; i++) {
        const t = i / fadeLen;
        const tailIdx = length - fadeLen + i;
        data[tailIdx] = data[tailIdx] * (1 - t) + data[i] * t;
      }

      // Normalize softly so peaks stay well within [-0.92, 0.92]
      let maxAbs = 0.001;
      for (let i = 0; i < length; i++) {
        const a = Math.abs(data[i]);
        if (a > maxAbs) maxAbs = a;
      }
      const scale = 0.88 / maxAbs;
      for (let i = 0; i < length; i++) {
        data[i] *= scale;
      }
    }

    return buffer;
  }

  class AmbientAudioEngine {
    constructor(options) {
      this.onAudioEvent = (options && options.onAudioEvent) || function () {};
      this.ctx = null;
      this.buffers = null;
      this.isPlaying = false;
      this.masterVolume = 0.78;
      this.isMuted = false;
      this.sleepFadeFactor = 1.0;

      // Bus nodes
      this.mixBus = null;
      this.sleepFadeGain = null;
      this.muteGain = null;
      this.masterGain = null;
      this.notificationGain = null;
      this.compressor = null;
      this.masterTone = null;

      // Diagnostics for leak verification
      this.activeContinuousTracks = 0;
      this.activeTransientVoices = 0;
      this.totalTransientsCreated = 0;
      this.totalTransientsCleaned = 0;
      this.oceanStartTime = 0;

      // Per-track state & active synthesis controllers
      this.tracks = {};
      TRACK_DEFS.forEach((def) => {
        this.tracks[def.id] = {
          def,
          enabled: false,
          volume: def.defaultVolume,
          pan: def.defaultPan,
          runtime: null, // Active Web Audio graph for this track
          generation: 0,
          stopCleanupTimer: null,
          pendingCleanupRuntime: null
        };
      });
    }

    _ensureContext() {
      if (this.ctx) return this.ctx;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) {
        throw new Error('Web Audio API is not supported in this browser.');
      }

      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Pre-build shared noise buffers once
      this.buffers = {
        white: createStereoNoiseBuffer(ctx, 'white', 3.0),
        pink: createStereoNoiseBuffer(ctx, 'pink', 4.5),
        brown: createStereoNoiseBuffer(ctx, 'brown', 5.0)
      };

      // Master bus chain:
      // mixBus -> sleepFadeGain -> muteGain -> masterGain -> compressor -> masterTone -> destination
      this.mixBus = ctx.createGain();
      this.mixBus.gain.value = 1.0;

      this.sleepFadeGain = ctx.createGain();
      this.sleepFadeGain.gain.value = this.sleepFadeFactor;

      this.muteGain = ctx.createGain();
      this.muteGain.gain.value = this.isMuted ? 0.0 : 1.0;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;

      this.notificationGain = ctx.createGain();
      this.notificationGain.gain.value = this.isMuted ? 0.0 : 0.72;

      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-10, ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.005, ctx.currentTime);
      this.compressor.release.setValueAtTime(0.16, ctx.currentTime);

      this.masterTone = ctx.createBiquadFilter();
      this.masterTone.type = 'lowpass';
      this.masterTone.frequency.setValueAtTime(15500, ctx.currentTime);
      this.masterTone.Q.setValueAtTime(0.5, ctx.currentTime);

      this.mixBus.connect(this.sleepFadeGain);
      this.sleepFadeGain.connect(this.muteGain);
      this.muteGain.connect(this.masterGain);
      this.masterGain.connect(this.compressor);
      this.notificationGain.connect(this.compressor);
      this.compressor.connect(this.masterTone);
      this.masterTone.connect(ctx.destination);

      return ctx;
    }

    async play() {
      const ctx = this._ensureContext();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      this.isPlaying = true;
      // Ensure sleep fade gain is restored if resuming after a completed fade
      if (this.sleepFadeFactor < 0.05) {
        this.setSleepFadeFactor(1.0, 0.12);
      }

      TRACK_DEFS.forEach((def) => {
        const track = this.tracks[def.id];
        if (track.enabled && !track.runtime) {
          this._startTrackGraph(def.id);
        }
      });
      return true;
    }

    async pause() {
      this.isPlaying = false;
      TRACK_DEFS.forEach((def) => {
        this._stopTrackGraph(def.id, 0.12);
      });

      if (this.ctx && this.ctx.state === 'running') {
        const ctxRef = this.ctx;
        setTimeout(() => {
          if (!this.isPlaying && ctxRef.state === 'running') {
            ctxRef.suspend().catch(() => {});
          }
        }, 220);
      }
    }

    setMasterVolume(vol) {
      this.masterVolume = clamp(vol, 0, 1);
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.masterVolume, now, 0.03);
      }
    }

    setMuted(muted) {
      this.isMuted = Boolean(muted);
      if (this.ctx && this.muteGain) {
        const now = this.ctx.currentTime;
        this.muteGain.gain.cancelScheduledValues(now);
        this.muteGain.gain.setTargetAtTime(this.isMuted ? 0.0 : 1.0, now, 0.025);
        if (this.notificationGain) {
          this.notificationGain.gain.cancelScheduledValues(now);
          this.notificationGain.gain.setTargetAtTime(this.isMuted ? 0.0 : 0.72, now, 0.025);
        }
      }
    }

    setSleepFadeFactor(factor, rampSec) {
      this.sleepFadeFactor = clamp(factor, 0, 1);
      if (this.ctx && this.sleepFadeGain) {
        const now = this.ctx.currentTime;
        const target = Math.max(0.0001, this.sleepFadeFactor);
        this.sleepFadeGain.gain.cancelScheduledValues(now);
        this.sleepFadeGain.gain.setTargetAtTime(
          this.sleepFadeFactor === 0 ? 0.0 : target,
          now,
          Math.max(0.03, (rampSec || 0.25) / 3)
        );
      }
    }

    setTrackEnabled(id, enabled) {
      const track = this.tracks[id];
      if (!track) return;
      const next = Boolean(enabled);
      if (track.enabled === next) return;
      track.enabled = next;

      if (!this.isPlaying) return;
      if (next) {
        this._startTrackGraph(id);
      } else {
        this._stopTrackGraph(id, 0.14);
      }
    }

    setTrackVolume(id, vol) {
      const track = this.tracks[id];
      if (!track) return;
      track.volume = clamp(vol, 0, 1);
      if (track.runtime && this.ctx) {
        const now = this.ctx.currentTime;
        const curved = Math.pow(track.volume, 1.35);
        track.runtime.outGain.gain.cancelScheduledValues(now);
        track.runtime.outGain.gain.setTargetAtTime(curved, now, 0.035);
      }
    }

    setTrackPan(id, pan) {
      const track = this.tracks[id];
      if (!track) return;
      track.pan = clamp(pan, -0.8, 0.8);
      if (track.runtime && track.runtime.panner && this.ctx) {
        const now = this.ctx.currentTime;
        track.runtime.panner.pan.cancelScheduledValues(now);
        track.runtime.panner.pan.setTargetAtTime(track.pan, now, 0.035);
      }
    }

    applyTrackStates(stateMap) {
      TRACK_DEFS.forEach((def) => {
        const cfg = stateMap[def.id];
        if (!cfg) return;
        const track = this.tracks[def.id];
        track.volume = clamp(cfg.volume, 0, 1);
        track.pan = clamp(cfg.pan, -0.8, 0.8);
        const wantEnabled = Boolean(cfg.enabled);
        track.enabled = wantEnabled;

        if (this.isPlaying) {
          if (wantEnabled) {
            if (!track.runtime) {
              this._startTrackGraph(def.id);
            } else {
              this.setTrackVolume(def.id, track.volume);
              this.setTrackPan(def.id, track.pan);
            }
          } else if (track.runtime) {
            this._stopTrackGraph(def.id, 0.14);
          }
        }
      });
    }

    getEffectiveLevels() {
      const levels = {};
      const globalFactor = this.isPlaying && !this.isMuted ? this.masterVolume * this.sleepFadeFactor : 0;
      TRACK_DEFS.forEach((def) => {
        const t = this.tracks[def.id];
        levels[def.id] = t.enabled ? t.volume * globalFactor : 0;
      });
      return levels;
    }

    getOceanPhase() {
      if (!this.ctx || !this.tracks.ocean_waves.runtime) {
        return (performance.now() * 0.001 * 0.095) % 1;
      }
      const elapsed = Math.max(0, this.ctx.currentTime - this.oceanStartTime);
      return (elapsed * 0.095) % 1;
    }

    getDiagnostics() {
      return {
        contextState: this.ctx ? this.ctx.state : 'uninitialized',
        isPlaying: this.isPlaying,
        activeContinuousTracks: this.activeContinuousTracks,
        activeTransientVoices: this.activeTransientVoices,
        totalTransientsCreated: this.totalTransientsCreated,
        totalTransientsCleaned: this.totalTransientsCleaned
      };
    }

    async playNotificationChime() {
      try {
        const ctx = this._ensureContext();
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51];
        const pans = [-0.35, -0.18, 0.0, 0.18, 0.35];
        const now = ctx.currentTime + 0.03;

        notes.forEach((freq, idx) => {
          const start = now + idx * 0.16;
          this._spawnChimeVoice(this.notificationGain, freq, pans[idx], 0.22, start, 3.2, true);
        });

        // If ambient mixer is paused, gently suspend again after chime rings out
        if (!this.isPlaying) {
          setTimeout(() => {
            if (!this.isPlaying && this.ctx && this.ctx.state === 'running') {
              this.ctx.suspend().catch(() => {});
            }
          }, 4200);
        }
      } catch (_) {
        // Ignore if AudioContext is still blocked by autoplay policy
      }
    }

    _registerTransientVoice(sourceNode, nodesToDisconnect) {
      this.activeTransientVoices += 1;
      this.totalTransientsCreated += 1;
      let cleaned = false;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        this.activeTransientVoices = Math.max(0, this.activeTransientVoices - 1);
        this.totalTransientsCleaned += 1;
        nodesToDisconnect.forEach(safeDisconnect);
      };
      sourceNode.onended = cleanup;
    }

    _createNoiseSource(bufferType) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers[bufferType];
      src.loop = true;
      // Start at a random offset so multiple tracks never phase-lock
      src.loopStart = 0;
      src.loopEnd = src.buffer.duration;
      return src;
    }

    _startTrackGraph(id) {
      const track = this.tracks[id];
      if (!track || !this.ctx) return;

      // Immediately tear down any fading-out graph if rapidly re-toggled
      if (track.stopCleanupTimer) {
        clearTimeout(track.stopCleanupTimer);
        track.stopCleanupTimer = null;
      }
      if (track.pendingCleanupRuntime) {
        this._teardownRuntimeImmediate(track.pendingCleanupRuntime);
        track.pendingCleanupRuntime = null;
      }
      if (track.runtime) {
        this._teardownRuntimeImmediate(track.runtime);
        track.runtime = null;
        this.activeContinuousTracks = Math.max(0, this.activeContinuousTracks - 1);
      }

      const ctx = this.ctx;
      const now = ctx.currentTime;
      track.generation += 1;
      const gen = track.generation;

      const outGain = ctx.createGain();
      const targetVol = Math.pow(track.volume, 1.35);
      outGain.gain.setValueAtTime(0.0001, now);
      outGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, targetVol), now + 0.16);

      const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (panner) {
        panner.pan.setValueAtTime(track.pan, now);
        outGain.connect(panner);
        panner.connect(this.mixBus);
      } else {
        outGain.connect(this.mixBus);
      }

      const runtime = {
        id,
        generation: gen,
        outGain,
        panner,
        sources: [],
        nodes: panner ? [outGain, panner] : [outGain],
        timers: new Set(),
        alive: true
      };

      const addTimer = (fn, delayMs) => {
        const handle = setTimeout(() => {
          runtime.timers.delete(handle);
          if (!runtime.alive || track.generation !== gen || !this.isPlaying) return;
          fn();
        }, delayMs);
        runtime.timers.add(handle);
        return handle;
      };

      switch (id) {
        case 'rain':
          this._buildRainTrack(runtime, addTimer);
          break;
        case 'fireplace':
          this._buildFireplaceTrack(runtime, addTimer);
          break;
        case 'cosmic_wind':
          this._buildCosmicWindTrack(runtime);
          break;
        case 'night_train':
          this._buildNightTrainTrack(runtime, addTimer);
          break;
        case 'wind_chimes':
          this._buildWindChimesTrack(runtime, addTimer);
          break;
        case 'cafe':
          this._buildCafeTrack(runtime, addTimer);
          break;
        case 'soft_typing':
          this._buildSoftTypingTrack(runtime, addTimer);
          break;
        case 'ocean_waves':
          this._buildOceanWavesTrack(runtime);
          break;
      }

      track.runtime = runtime;
      this.activeContinuousTracks += 1;
    }

    _stopTrackGraph(id, fadeSec) {
      const track = this.tracks[id];
      if (!track || !track.runtime) return;

      const runtime = track.runtime;
      track.runtime = null;
      track.generation += 1;
      runtime.alive = false;

      // Stop all scheduled timers immediately so no new transients can spawn
      runtime.timers.forEach((t) => clearTimeout(t));
      runtime.timers.clear();

      const fade = typeof fadeSec === 'number' ? fadeSec : 0.14;
      if (this.ctx) {
        const now = this.ctx.currentTime;
        runtime.outGain.gain.cancelScheduledValues(now);
        runtime.outGain.gain.setTargetAtTime(0.0001, now, Math.max(0.02, fade / 3));
      }

      this.activeContinuousTracks = Math.max(0, this.activeContinuousTracks - 1);

      if (track.stopCleanupTimer) {
        clearTimeout(track.stopCleanupTimer);
        track.stopCleanupTimer = null;
      }
      if (track.pendingCleanupRuntime) {
        this._teardownRuntimeImmediate(track.pendingCleanupRuntime);
        track.pendingCleanupRuntime = null;
      }
      track.pendingCleanupRuntime = runtime;

      const timer = setTimeout(() => {
        if (track.stopCleanupTimer === timer) {
          track.stopCleanupTimer = null;
        }
        if (track.pendingCleanupRuntime === runtime) {
          track.pendingCleanupRuntime = null;
        }
        this._teardownRuntimeImmediate(runtime);
      }, Math.round(fade * 1000) + 70);

      track.stopCleanupTimer = timer;
    }

    _teardownRuntimeImmediate(runtime) {
      runtime.alive = false;
      runtime.timers.forEach((t) => clearTimeout(t));
      runtime.timers.clear();
      runtime.sources.forEach((s) => safeStop(s));
      runtime.nodes.forEach(safeDisconnect);
      runtime.sources.length = 0;
      runtime.nodes.length = 0;
    }

    /* =========================================================================
       1. 冬夜细雨 (Rain): Lowpass/bandpass pink noise + crisp raindrop droplets
       ========================================================================= */
    _buildRainTrack(rt, addTimer) {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Warm steady rain bed
      const bedSrc = this._createNoiseSource('pink');
      const bedHP = ctx.createBiquadFilter();
      bedHP.type = 'highpass';
      bedHP.frequency.setValueAtTime(240, now);

      const bedLP = ctx.createBiquadFilter();
      bedLP.type = 'lowpass';
      bedLP.frequency.setValueAtTime(2200, now);
      bedLP.Q.setValueAtTime(0.6, now);

      const bedLfo = ctx.createOscillator();
      bedLfo.type = 'sine';
      bedLfo.frequency.setValueAtTime(0.08, now);
      const bedLfoGain = ctx.createGain();
      bedLfoGain.gain.setValueAtTime(420, now);
      bedLfo.connect(bedLfoGain);
      bedLfoGain.connect(bedLP.frequency);

      const bedGain = ctx.createGain();
      bedGain.gain.setValueAtTime(0.42, now);

      bedSrc.connect(bedHP);
      bedHP.connect(bedLP);
      bedLP.connect(bedGain);
      bedGain.connect(rt.outGain);

      // Fine raindrop surface patter
      const patterSrc = this._createNoiseSource('pink');
      const patterBP = ctx.createBiquadFilter();
      patterBP.type = 'bandpass';
      patterBP.frequency.setValueAtTime(4200, now);
      patterBP.Q.setValueAtTime(0.85, now);

      const patterGain = ctx.createGain();
      patterGain.gain.setValueAtTime(0.11, now);

      patterSrc.connect(patterBP);
      patterBP.connect(patterGain);
      patterGain.connect(rt.outGain);

      bedSrc.start(now, Math.random() * 2.0);
      patterSrc.start(now, Math.random() * 2.5);
      bedLfo.start(now);

      rt.sources.push(bedSrc, patterSrc, bedLfo);
      rt.nodes.push(bedSrc, bedHP, bedLP, bedLfo, bedLfoGain, bedGain, patterSrc, patterBP, patterGain);

      const scheduleDroplet = () => {
        if (!rt.alive) return;
        if (this.activeTransientVoices < 28 && !document.hidden) {
          this._spawnRaindrop(rt.outGain);
        }
        const nextDelay = 120 + Math.random() * 380;
        addTimer(scheduleDroplet, nextDelay);
      };
      addTimer(scheduleDroplet, 200 + Math.random() * 300);
    }

    _spawnRaindrop(dest) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const isToneDrop = Math.random() < 0.42;

      if (isToneDrop) {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
        const baseFreq = 950 + Math.random() * 1400;
        const dur = 0.028 + Math.random() * 0.03;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * (1.28 + Math.random() * 0.25), now + dur);

        const peak = 0.032 + Math.random() * 0.04;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(peak, now + 0.004);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        const nodes = [osc, env];
        osc.connect(env);
        if (pan) {
          pan.pan.setValueAtTime((Math.random() - 0.5) * 1.1, now);
          env.connect(pan);
          pan.connect(dest);
          nodes.push(pan);
        } else {
          env.connect(dest);
        }

        this._registerTransientVoice(osc, nodes);
        osc.start(now);
        osc.stop(now + dur + 0.015);
      } else {
        const src = ctx.createBufferSource();
        src.buffer = this.buffers.white;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2800 + Math.random() * 2800, now);
        bp.Q.setValueAtTime(3.2, now);

        const env = ctx.createGain();
        const dur = 0.018 + Math.random() * 0.022;
        const peak = 0.055 + Math.random() * 0.06;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(peak, now + 0.003);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        src.connect(bp);
        bp.connect(env);
        env.connect(dest);

        this._registerTransientVoice(src, [src, bp, env]);
        src.start(now, Math.random() * 2.4, dur + 0.01);
      }

      if (Math.random() < 0.35) {
        this.onAudioEvent('raindrop', { x: Math.random() });
      }
    }

    /* =========================================================================
       2. 温暖壁炉 (Fireplace): Deep brown rumble + flickering flame + wood crackle
       ========================================================================= */
    _buildFireplaceTrack(rt, addTimer) {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const rumbleSrc = this._createNoiseSource('brown');
      const rumbleLP = ctx.createBiquadFilter();
      rumbleLP.type = 'lowpass';
      rumbleLP.frequency.setValueAtTime(195, now);
      rumbleLP.Q.setValueAtTime(0.7, now);

      const rumbleGain = ctx.createGain();
      rumbleGain.gain.setValueAtTime(0.62, now);

      // Slow organic flame modulation
      const lfo1 = ctx.createOscillator();
      lfo1.type = 'sine';
      lfo1.frequency.setValueAtTime(0.32, now);
      const lfo1Gain = ctx.createGain();
      lfo1Gain.gain.setValueAtTime(0.11, now);
      lfo1.connect(lfo1Gain);
      lfo1Gain.connect(rumbleGain.gain);

      const lfo2 = ctx.createOscillator();
      lfo2.type = 'sine';
      lfo2.frequency.setValueAtTime(0.79, now);
      const lfo2Gain = ctx.createGain();
      lfo2Gain.gain.setValueAtTime(42, now);
      lfo2.connect(lfo2Gain);
      lfo2Gain.connect(rumbleLP.frequency);

      rumbleSrc.connect(rumbleLP);
      rumbleLP.connect(rumbleGain);
      rumbleGain.connect(rt.outGain);

      // Soft warm hearth air hiss
      const emberSrc = this._createNoiseSource('pink');
      const emberBP = ctx.createBiquadFilter();
      emberBP.type = 'bandpass';
      emberBP.frequency.setValueAtTime(860, now);
      emberBP.Q.setValueAtTime(0.8, now);
      const emberGain = ctx.createGain();
      emberGain.gain.setValueAtTime(0.08, now);

      emberSrc.connect(emberBP);
      emberBP.connect(emberGain);
      emberGain.connect(rt.outGain);

      rumbleSrc.start(now, Math.random() * 2.5);
      emberSrc.start(now, Math.random() * 2.5);
      lfo1.start(now);
      lfo2.start(now);

      rt.sources.push(rumbleSrc, emberSrc, lfo1, lfo2);
      rt.nodes.push(
        rumbleSrc, rumbleLP, rumbleGain, lfo1, lfo1Gain, lfo2, lfo2Gain,
        emberSrc, emberBP, emberGain
      );

      const scheduleCrackle = () => {
        if (!rt.alive) return;
        if (this.activeTransientVoices < 28 && !document.hidden) {
          this._spawnCrackle(rt.outGain);
          // Occasional double crackle cluster
          if (Math.random() < 0.32) {
            addTimer(() => {
              if (rt.alive && this.activeTransientVoices < 28) {
                this._spawnCrackle(rt.outGain);
              }
            }, 35 + Math.random() * 75);
          }
        }
        const nextDelay = 190 + Math.random() * 780;
        addTimer(scheduleCrackle, nextDelay);
      };
      addTimer(scheduleCrackle, 260);
    }

    _spawnCrackle(dest) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.buffers.white;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1600, now);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2800 + Math.random() * 3400, now);
      bp.Q.setValueAtTime(1.8 + Math.random() * 2.2, now);

      const env = ctx.createGain();
      const dur = 0.009 + Math.random() * 0.022;
      const intensity = 0.12 + Math.random() * 0.24;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(intensity, now + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(hp);
      hp.connect(bp);
      bp.connect(env);
      env.connect(dest);

      this._registerTransientVoice(src, [src, hp, bp, env]);
      src.start(now, Math.random() * 2.5, dur + 0.01);

      this.onAudioEvent('crackle', { intensity });
    }

    /* =========================================================================
       3. 深空星风 (Cosmic Wind): Dual slow-LFO resonant filter sweeps + shimmer
       ========================================================================= */
    _buildCosmicWindTrack(rt) {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Primary ethereal wind sweep
      const src1 = this._createNoiseSource('pink');
      const bp1 = ctx.createBiquadFilter();
      bp1.type = 'bandpass';
      bp1.frequency.setValueAtTime(420, now);
      bp1.Q.setValueAtTime(4.2, now);

      const lfo1 = ctx.createOscillator();
      lfo1.type = 'sine';
      lfo1.frequency.setValueAtTime(0.055, now);
      const lfo1Gain = ctx.createGain();
      lfo1Gain.gain.setValueAtTime(210, now);
      lfo1.connect(lfo1Gain);
      lfo1Gain.connect(bp1.frequency);

      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.46, now);

      src1.connect(bp1);
      bp1.connect(g1);
      g1.connect(rt.outGain);

      // Secondary upper harmonic starlight breeze
      const src2 = this._createNoiseSource('pink');
      const bp2 = ctx.createBiquadFilter();
      bp2.type = 'bandpass';
      bp2.frequency.setValueAtTime(760, now);
      bp2.Q.setValueAtTime(3.6, now);

      const lfo2 = ctx.createOscillator();
      lfo2.type = 'sine';
      lfo2.frequency.setValueAtTime(0.037, now);
      const lfo2Gain = ctx.createGain();
      lfo2Gain.gain.setValueAtTime(290, now);
      lfo2.connect(lfo2Gain);
      lfo2Gain.connect(bp2.frequency);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.24, now);

      src2.connect(bp2);
      bp2.connect(g2);
      g2.connect(rt.outGain);

      // Ultra-soft celestial fifth drone (D3 & A3) breathing gently
      const pad1 = ctx.createOscillator();
      const pad2 = ctx.createOscillator();
      pad1.type = 'sine';
      pad2.type = 'sine';
      pad1.frequency.setValueAtTime(146.83, now); // D3
      pad2.frequency.setValueAtTime(220.00, now); // A3

      const padGain = ctx.createGain();
      padGain.gain.setValueAtTime(0.022, now);

      const padLfo = ctx.createOscillator();
      padLfo.type = 'sine';
      padLfo.frequency.setValueAtTime(0.06, now);
      const padLfoGain = ctx.createGain();
      padLfoGain.gain.setValueAtTime(0.012, now);
      padLfo.connect(padLfoGain);
      padLfoGain.connect(padGain.gain);

      pad1.connect(padGain);
      pad2.connect(padGain);
      padGain.connect(rt.outGain);

      src1.start(now, Math.random() * 2.0);
      src2.start(now, Math.random() * 2.5);
      lfo1.start(now);
      lfo2.start(now);
      pad1.start(now);
      pad2.start(now);
      padLfo.start(now);

      rt.sources.push(src1, src2, lfo1, lfo2, pad1, pad2, padLfo);
      rt.nodes.push(
        src1, bp1, lfo1, lfo1Gain, g1,
        src2, bp2, lfo2, lfo2Gain, g2,
        pad1, pad2, padGain, padLfo, padLfoGain
      );
    }

    /* =========================================================================
       4. 远方夜行列车 (Night Train): Cozy carriage hum + soft periodic rail clack
       ========================================================================= */
    _buildNightTrainTrack(rt, addTimer) {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Deep carriage resonance
      const humSrc = this._createNoiseSource('brown');
      const humLP = ctx.createBiquadFilter();
      humLP.type = 'lowpass';
      humLP.frequency.setValueAtTime(155, now);
      humLP.Q.setValueAtTime(1.1, now);

      const humGain = ctx.createGain();
      humGain.gain.setValueAtTime(0.56, now);

      humSrc.connect(humLP);
      humLP.connect(humGain);
      humGain.connect(rt.outGain);

      // Soft aerodynamic carriage air
      const airSrc = this._createNoiseSource('pink');
      const airLP = ctx.createBiquadFilter();
      airLP.type = 'lowpass';
      airLP.frequency.setValueAtTime(380, now);
      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.12, now);

      airSrc.connect(airLP);
      airLP.connect(airGain);
      airGain.connect(rt.outGain);

      humSrc.start(now, Math.random() * 3.0);
      airSrc.start(now, Math.random() * 2.5);

      rt.sources.push(humSrc, airSrc);
      rt.nodes.push(humSrc, humLP, humGain, airSrc, airLP, airGain);

      // Classic cozy sleeper-train cadence: da-dum ... da-dum ......
      const pattern = [
        { gap: 195, accent: 1.0 },
        { gap: 410, accent: 0.72 },
        { gap: 195, accent: 0.92 },
        { gap: 980, accent: 0.65 }
      ];
      let stepIdx = 0;

      const tickRail = () => {
        if (!rt.alive) return;
        const step = pattern[stepIdx];
        if (this.activeTransientVoices < 28) {
          this._spawnRailClack(rt.outGain, step.accent);
        }
        stepIdx = (stepIdx + 1) % pattern.length;
        const jitter = (Math.random() - 0.5) * 14;
        addTimer(tickRail, Math.max(90, step.gap + jitter));
      };
      addTimer(tickRail, 260);
    }

    _spawnRailClack(dest, accent) {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Muffled noise impact
      const src = ctx.createBufferSource();
      src.buffer = this.buffers.pink;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(380 + accent * 190, now);
      lp.Q.setValueAtTime(1.5, now);

      const env = ctx.createGain();
      const dur = 0.085;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.24 * accent, now + 0.009);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(lp);
      lp.connect(env);
      env.connect(dest);
      this._registerTransientVoice(src, [src, lp, env]);
      src.start(now, Math.random() * 2.5, dur + 0.015);

      // Soft wooden/rail low thud
      const thud = ctx.createOscillator();
      const thudEnv = ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(98 + accent * 22, now);
      thud.frequency.exponentialRampToValueAtTime(52, now + 0.07);

      thudEnv.gain.setValueAtTime(0.0001, now);
      thudEnv.gain.exponentialRampToValueAtTime(0.11 * accent, now + 0.006);
      thudEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

      thud.connect(thudEnv);
      thudEnv.connect(dest);
      this._registerTransientVoice(thud, [thud, thudEnv]);
      thud.start(now);
      thud.stop(now + 0.09);

      this.onAudioEvent('trainBeat', { accent });
    }

    /* =========================================================================
       5. 治愈星轨风铃 (Wind Chimes): Pentatonic harmonic bell synthesis + ripples
       ========================================================================= */
    _buildWindChimesTrack(rt, addTimer) {
      const scheduleChime = () => {
        if (!rt.alive) return;
        const clusterSize = Math.random() < 0.34 ? (Math.random() < 0.4 ? 3 : 2) : 1;
        let lastIndex = -1;

        for (let i = 0; i < clusterSize; i++) {
          const delay = i === 0 ? 0 : i * (160 + Math.random() * 210);
          addTimer(() => {
            if (!rt.alive || this.activeTransientVoices >= 28) return;
            let idx = Math.floor(Math.random() * PENTATONIC_CHIMES.length);
            if (idx === lastIndex) {
              idx = (idx + 2) % PENTATONIC_CHIMES.length;
            }
            lastIndex = idx;
            const freq = PENTATONIC_CHIMES[idx];
            const localPan = clamp((Math.random() - 0.5) * 1.1, -0.75, 0.75);
            const gain = 0.12 + Math.random() * 0.09;
            this._spawnChimeVoice(rt.outGain, freq, localPan, gain, this.ctx.currentTime, 3.6 + Math.random() * 1.2, true);
          }, delay);
        }

        const nextDelay = 1700 + Math.random() * 3400;
        addTimer(scheduleChime, nextDelay);
      };

      // Ring a welcoming first chime shortly after turning on
      addTimer(scheduleChime, 320);
    }

    _spawnChimeVoice(dest, freq, panOffset, peakGain, startTime, durationSec, emitEvent) {
      const ctx = this.ctx;
      const t0 = startTime || ctx.currentTime;
      const dur = durationSec || 3.6;

      // Fundamental sine
      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, t0);

      // Gentle bell inharmonic overtone (2.756x)
      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2.756, t0);

      // Subtle octave shimmer (2.0x)
      const osc3 = ctx.createOscillator();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(freq * 2.0, t0);

      const env1 = ctx.createGain();
      env1.gain.setValueAtTime(0.0001, t0);
      env1.gain.linearRampToValueAtTime(peakGain, t0 + 0.015);
      env1.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      const env2 = ctx.createGain();
      env2.gain.setValueAtTime(0.0001, t0);
      env2.gain.linearRampToValueAtTime(peakGain * 0.16, t0 + 0.01);
      env2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.38);

      const env3 = ctx.createGain();
      env3.gain.setValueAtTime(0.0001, t0);
      env3.gain.linearRampToValueAtTime(peakGain * 0.11, t0 + 0.02);
      env3.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.65);

      const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      const nodes = [osc1, osc2, osc3, env1, env2, env3];

      osc1.connect(env1);
      osc2.connect(env2);
      osc3.connect(env3);

      if (pan) {
        pan.pan.setValueAtTime(clamp(panOffset, -0.85, 0.85), t0);
        env1.connect(pan);
        env2.connect(pan);
        env3.connect(pan);
        pan.connect(dest);
        nodes.push(pan);
      } else {
        env1.connect(dest);
        env2.connect(dest);
        env3.connect(dest);
      }

      this._registerTransientVoice(osc1, nodes);
      osc1.start(t0);
      osc2.start(t0);
      osc3.start(t0);

      osc1.stop(t0 + dur + 0.04);
      osc2.stop(t0 + dur * 0.42);
      osc3.stop(t0 + dur * 0.7);

      if (emitEvent) {
        const trackPan = this.tracks.wind_chimes ? this.tracks.wind_chimes.pan : 0;
        const normX = clamp(0.5 + (panOffset * 0.35 + trackPan * 0.35), 0.12, 0.88);
        this.onAudioEvent('chime', {
          freq,
          x: normX,
          y: 0.18 + Math.random() * 0.44,
          intensity: clamp(peakGain / 0.22, 0.35, 1.0)
        });
      }
    }

    /* =========================================================================
       6. 咖啡馆低噪 (Café): Warm muffled indoor ambience + gentle wave undulations
       ========================================================================= */
    _buildCafeTrack(rt, addTimer) {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const roomSrc = this._createNoiseSource('pink');
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(140, now);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1450, now);
      lp.Q.setValueAtTime(0.6, now);

      const warmth = ctx.createBiquadFilter();
      warmth.type = 'peaking';
      warmth.frequency.setValueAtTime(520, now);
      warmth.Q.setValueAtTime(1.1, now);
      warmth.gain.setValueAtTime(4.5, now);

      const roomGain = ctx.createGain();
      roomGain.gain.setValueAtTime(0.42, now);

      // Slow conversational murmur undulation
      const murmurLfo = ctx.createOscillator();
      murmurLfo.type = 'sine';
      murmurLfo.frequency.setValueAtTime(0.14, now);
      const murmurLfoGain = ctx.createGain();
      murmurLfoGain.gain.setValueAtTime(0.08, now);
      murmurLfo.connect(murmurLfoGain);
      murmurLfoGain.connect(roomGain.gain);

      const filterLfo = ctx.createOscillator();
      filterLfo.type = 'sine';
      filterLfo.frequency.setValueAtTime(0.21, now);
      const filterLfoGain = ctx.createGain();
      filterLfoGain.gain.setValueAtTime(220, now);
      filterLfo.connect(filterLfoGain);
      filterLfoGain.connect(lp.frequency);

      roomSrc.connect(hp);
      hp.connect(warmth);
      warmth.connect(lp);
      lp.connect(roomGain);
      roomGain.connect(rt.outGain);

      roomSrc.start(now, Math.random() * 2.5);
      murmurLfo.start(now);
      filterLfo.start(now);

      rt.sources.push(roomSrc, murmurLfo, filterLfo);
      rt.nodes.push(roomSrc, hp, warmth, lp, roomGain, murmurLfo, murmurLfoGain, filterLfo, filterLfoGain);

      // Very gentle distant porcelain clink every few seconds
      const scheduleClink = () => {
        if (!rt.alive) return;
        if (this.activeTransientVoices < 28 && !document.hidden) {
          this._spawnCafeClink(rt.outGain);
        }
        addTimer(scheduleClink, 4200 + Math.random() * 6800);
      };
      addTimer(scheduleClink, 3000 + Math.random() * 3000);
    }

    _spawnCafeClink(dest) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const base = 2200 + Math.random() * 900;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(base, now);
      osc2.frequency.setValueAtTime(base * 1.62, now);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.022, now + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      osc1.connect(env);
      osc2.connect(env);
      env.connect(dest);

      this._registerTransientVoice(osc1, [osc1, osc2, env]);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.13);
      osc2.stop(now + 0.12);
    }

    /* =========================================================================
       7. 机械键盘轻敲 (Soft Typing): Cozy companion coding bursts & thocks
       ========================================================================= */
    _buildSoftTypingTrack(rt, addTimer) {
      let remainingInBurst = 5 + Math.floor(Math.random() * 8);

      const scheduleKey = () => {
        if (!rt.alive) return;
        if (this.activeTransientVoices < 28 && !document.hidden) {
          const isSpace = remainingInBurst === 1 && Math.random() < 0.55;
          this._spawnKeystroke(rt.outGain, isSpace);
        }

        remainingInBurst -= 1;
        if (remainingInBurst <= 0) {
          // Thoughtful coding pause between phrases
          remainingInBurst = 4 + Math.floor(Math.random() * 11);
          const pauseMs = 520 + Math.random() * 1650;
          addTimer(scheduleKey, pauseMs);
        } else {
          // Natural human typing cadence
          const tapMs = 95 + Math.random() * 105;
          addTimer(scheduleKey, tapMs);
        }
      };

      addTimer(scheduleKey, 280);
    }

    _spawnKeystroke(dest, isSpacebar) {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Creamy housing thock
      const thock = ctx.createOscillator();
      const thockEnv = ctx.createGain();
      thock.type = 'triangle';
      const startFreq = isSpacebar ? 175 + Math.random() * 25 : 235 + Math.random() * 75;
      thock.frequency.setValueAtTime(startFreq, now);
      thock.frequency.exponentialRampToValueAtTime(isSpacebar ? 68 : 96, now + 0.024);

      thockEnv.gain.setValueAtTime(0.0001, now);
      thockEnv.gain.exponentialRampToValueAtTime(isSpacebar ? 0.18 : 0.13, now + 0.003);
      thockEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

      thock.connect(thockEnv);
      thockEnv.connect(dest);
      this._registerTransientVoice(thock, [thock, thockEnv]);
      thock.start(now);
      thock.stop(now + 0.04);

      // Soft keycap tactile tap
      const clickSrc = ctx.createBufferSource();
      clickSrc.buffer = this.buffers.white;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isSpacebar ? 1450 : 2100 + Math.random() * 900, now);
      bp.Q.setValueAtTime(1.8, now);

      const clickEnv = ctx.createGain();
      clickEnv.gain.setValueAtTime(0.0001, now);
      clickEnv.gain.exponentialRampToValueAtTime(0.11 + Math.random() * 0.05, now + 0.002);
      clickEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);

      clickSrc.connect(bp);
      bp.connect(clickEnv);
      clickEnv.connect(dest);
      this._registerTransientVoice(clickSrc, [clickSrc, bp, clickEnv]);
      clickSrc.start(now, Math.random() * 2.5, 0.024);

      this.onAudioEvent('keystroke', { isSpacebar });
    }

    /* =========================================================================
       8. 温柔海浪 (Ocean Waves): Slow breathing LFO surf swell & deep undertow
       ========================================================================= */
    _buildOceanWavesTrack(rt) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      this.oceanStartTime = now;

      // Main surf wash
      const surfSrc = this._createNoiseSource('pink');
      const surfLP = ctx.createBiquadFilter();
      surfLP.type = 'lowpass';
      surfLP.frequency.setValueAtTime(880, now);
      surfLP.Q.setValueAtTime(0.55, now);

      const surfGain = ctx.createGain();
      surfGain.gain.setValueAtTime(0.32, now);

      // Deep rolling undertow
      const deepSrc = this._createNoiseSource('brown');
      const deepLP = ctx.createBiquadFilter();
      deepLP.type = 'lowpass';
      deepLP.frequency.setValueAtTime(175, now);
      const deepGain = ctx.createGain();
      deepGain.gain.setValueAtTime(0.34, now);

      // Slow breathing LFO (~10.5s ocean cycle)
      const waveLfo = ctx.createOscillator();
      waveLfo.type = 'sine';
      waveLfo.frequency.setValueAtTime(0.095, now);

      const lfoToSurfCutoff = ctx.createGain();
      lfoToSurfCutoff.gain.setValueAtTime(640, now);
      waveLfo.connect(lfoToSurfCutoff);
      lfoToSurfCutoff.connect(surfLP.frequency);

      const lfoToSurfGain = ctx.createGain();
      lfoToSurfGain.gain.setValueAtTime(0.22, now);
      waveLfo.connect(lfoToSurfGain);
      lfoToSurfGain.connect(surfGain.gain);

      const lfoToDeepGain = ctx.createGain();
      lfoToDeepGain.gain.setValueAtTime(0.14, now);
      waveLfo.connect(lfoToDeepGain);
      lfoToDeepGain.connect(deepGain.gain);

      surfSrc.connect(surfLP);
      surfLP.connect(surfGain);
      surfGain.connect(rt.outGain);

      deepSrc.connect(deepLP);
      deepLP.connect(deepGain);
      deepGain.connect(rt.outGain);

      surfSrc.start(now, Math.random() * 2.5);
      deepSrc.start(now, Math.random() * 3.0);
      waveLfo.start(now);

      rt.sources.push(surfSrc, deepSrc, waveLfo);
      rt.nodes.push(
        surfSrc, surfLP, surfGain,
        deepSrc, deepLP, deepGain,
        waveLfo, lfoToSurfCutoff, lfoToSurfGain, lfoToDeepGain
      );
    }
  }

  global.AudreyAudio = {
    TRACK_DEFS,
    AmbientAudioEngine
  };
})(window);
