/* NEBULA · WebM 视频录制器（可选混入实时生成式音频） */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});

  class Recorder {
    constructor(canvas, audio) {
      this.canvas = canvas;
      this.audio = audio;
      this.mr = null;
      this.stream = null;
      this.chunks = [];
      this.recording = false;
      this.startedAt = 0;
      this.timer = 0;
      this.bytes = 0;
      this.onTick = null;
      this.onStop = null;
    }

    static isSupported() {
      return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
    }

    _pickMime(hasAudio) {
      const list = hasAudio
        ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
        : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
      if (typeof MediaRecorder.isTypeSupported !== 'function') return '';
      return list.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    }

    start({ fps = 60, bitrate = 8_000_000 } = {}) {
      if (this.recording) return true;
      if (!Recorder.isSupported()) return false;

      const vStream = this.canvas.captureStream(fps);
      const aStream = this.audio && this.audio.getStream ? this.audio.getStream() : null;
      const tracks = [...vStream.getVideoTracks()];
      let hasAudio = false;
      if (aStream && aStream.getAudioTracks().length) {
        tracks.push(aStream.getAudioTracks()[0].clone());
        hasAudio = true;
      }

      const combined = new MediaStream(tracks);
      let mime = this._pickMime(hasAudio);
      let mr;
      try {
        mr = new MediaRecorder(combined, mime ? { mimeType: mime, videoBitsPerSecond: bitrate } : { videoBitsPerSecond: bitrate });
      } catch {
        // 部分浏览器拒绝含音轨组合，回退为纯视频
        combined.getTracks().forEach((t) => t.stop());
        const vOnly = this.canvas.captureStream(fps);
        mime = this._pickMime(false);
        mr = new MediaRecorder(vOnly, mime ? { mimeType: mime, videoBitsPerSecond: bitrate } : undefined);
        this.stream = vOnly;
        hasAudio = false;
      }
      if (!this.stream) this.stream = combined;

      this.chunks = [];
      this.bytes = 0;
      this.startedAt = performance.now();
      this.recording = true;
      this.hasAudio = hasAudio;
      this.mr = mr;

      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          this.chunks.push(e.data);
          this.bytes += e.data.size;
        }
      };
      mr.onstop = () => {
        clearInterval(this.timer);
        const duration = performance.now() - this.startedAt;
        const type = mr.mimeType || 'video/webm';
        const blob = new Blob(this.chunks, { type });
        const ext = type.includes('mp4') ? 'mp4' : 'webm';
        const name = `nebula-${Date.now()}.${ext}`;
        if (this.stream) {
          this.stream.getTracks().forEach((t) => t.stop());
          this.stream = null;
        }
        this.chunks = [];
        this.recording = false;
        this.mr = null;
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
        }
        if (this.onStop) this.onStop({ blob, name, duration, hasAudio: this.hasAudio });
      };

      mr.start(250);
      if (this.onTick) this.onTick({ elapsed: 0, bytes: 0, hasAudio: this.hasAudio });
      this.timer = setInterval(() => {
        if (this.onTick && this.recording) {
          this.onTick({ elapsed: performance.now() - this.startedAt, bytes: this.bytes, hasAudio: this.hasAudio });
        }
      }, 200);
      return true;
    }

    stop() {
      if (!this.recording || !this.mr) return false;
      try {
        this.mr.stop();
      } catch {
        this.recording = false;
      }
      return true;
    }

    toggle(opts) {
      if (this.recording) {
        this.stop();
        return false;
      }
      return this.start(opts);
    }
  }

  NB.Recorder = Recorder;
})();
