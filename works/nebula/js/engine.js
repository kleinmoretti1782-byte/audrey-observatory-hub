/* NEBULA · GPU 引擎：模拟（ping-pong 浮点纹理 + MRT）、拖尾缓冲与 HDR 渲染管线 */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});
  const G = NB.gl;

  class Engine {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', {
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: false,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      });
      if (!gl) throw new Error('NO_WEBGL2');
      if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('NO_FLOAT_RT');
      this.gl = gl;

      const S = NB.shaders;
      this.pSim = G.program(gl, S.quadVS, S.simFS);
      this.pRender = G.program(gl, S.particleVS, S.particleFS);
      this.pTrail = G.program(gl, S.quadVS, S.trailFS);
      this.pDown = G.program(gl, S.quadVS, S.downFS);
      this.pUp = G.program(gl, S.quadVS, S.upFS);
      this.pComp = G.program(gl, S.quadVS, S.compFS);
      this.vao = gl.createVertexArray();

      this.read = 0;
      this.trailIdx = 0;
      this.trailActive = false;
      this.levels = [];
      this.w = 0;
      this.h = 0;
    }

    /* ---------- 粒子模拟状态 ---------- */
    initSim(texW) {
      const gl = this.gl;
      this._disposeSim();
      this.texW = texW;
      this.count = texW * texW;
      const N = this.count;
      const pos = new Float32Array(N * 4);
      const vel = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) {
        // 初始：半径 7 的均匀球形星尘
        const u = Math.random() * 2 - 1;
        const t = Math.random() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        const r = 7 * Math.cbrt(Math.random());
        pos[i * 4] = s * Math.cos(t) * r;
        pos[i * 4 + 1] = u * r;
        pos[i * 4 + 2] = s * Math.sin(t) * r;
        pos[i * 4 + 3] = Math.random(); // 每粒子随机种子（常量）
      }
      const mk = (data) => G.texture(gl, texW, texW, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST, data);
      this.pos = [mk(pos), mk(pos)];
      this.vel = [mk(vel), mk(vel)];
      this.simFbo = [G.fbo(gl, [this.pos[0], this.vel[0]]), G.fbo(gl, [this.pos[1], this.vel[1]])];
      this.target = mk(pos);
      this.read = 0;
      this.clearTrail();
    }

    _disposeSim() {
      const gl = this.gl;
      if (!this.pos) return;
      [...this.pos, ...this.vel, this.target].forEach((t) => gl.deleteTexture(t));
      this.simFbo.forEach((f) => gl.deleteFramebuffer(f));
      this.pos = null;
    }

    setTarget(data) {
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.target);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.texW, this.texW, gl.RGBA, gl.FLOAT, data);
    }

    clearTrail() {
      if (!this.trailFbo) return;
      const gl = this.gl;
      this.trailFbo.forEach((f) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.viewport(0, 0, this.w, this.h);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.trailIdx = 0;
    }

    /* ---------- 渲染目标 ---------- */
    resize(w, h) {
      if (w === this.w && h === this.h) return;
      const gl = this.gl;
      this.w = w;
      this.h = h;
      this.canvas.width = w;
      this.canvas.height = h;

      if (this.scene) {
        gl.deleteTexture(this.scene);
        gl.deleteFramebuffer(this.sceneFbo);
        this.trail.forEach((t) => gl.deleteTexture(t));
        this.trailFbo.forEach((f) => gl.deleteFramebuffer(f));
        this.levels.forEach((l) => {
          gl.deleteTexture(l.t);
          gl.deleteFramebuffer(l.f);
        });
      }
      const mk = (lw, lh) => G.texture(gl, lw, lh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, null);
      this.scene = mk(w, h);
      this.sceneFbo = G.fbo(gl, [this.scene]);
      this.trail = [mk(w, h), mk(w, h)];
      this.trailFbo = [G.fbo(gl, [this.trail[0]]), G.fbo(gl, [this.trail[1]])];
      this.clearTrail();

      this.levels = [];
      let lw = w >> 1;
      let lh = h >> 1;
      for (let i = 0; i < 6 && lw >= 8 && lh >= 8; i++) {
        const t = mk(lw, lh);
        this.levels.push({ t, f: G.fbo(gl, [t]), w: lw, h: lh });
        lw >>= 1;
        lh >>= 1;
      }
    }

    _bindTex(unit, tex) {
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    }

    /* ---------- 物理步进（片元着色器 GPGPU） ---------- */
    step(p) {
      const gl = this.gl;
      const { p: prog, u } = this.pSim;
      const r = this.read;
      const w = 1 - r;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.simFbo[w]);
      gl.viewport(0, 0, this.texW, this.texW);
      gl.useProgram(prog);
      gl.bindVertexArray(this.vao);
      this._bindTex(0, this.pos[r]);
      this._bindTex(1, this.vel[r]);
      this._bindTex(2, this.target);
      gl.uniform1i(u.uPos, 0);
      gl.uniform1i(u.uVel, 1);
      gl.uniform1i(u.uTarget, 2);
      gl.uniform1f(u.uTime, p.time);
      gl.uniform1f(u.uDt, p.dt);
      gl.uniform1f(u.uSince, p.since);
      gl.uniform1f(u.uSpring, p.spring);
      gl.uniform1f(u.uTurb, p.turb);
      gl.uniform1f(u.uNoiseScale, p.noiseScale);
      gl.uniform1f(u.uDamping, p.damping);
      gl.uniform1f(u.uPulse, p.pulse);
      gl.uniform1f(u.uPulseAmp, p.pulseAmp);
      gl.uniform3fv(u.uRayO, p.rayO);
      gl.uniform3fv(u.uRayD, p.rayD);
      gl.uniform1f(u.uMouseForce, p.mouseForce);
      gl.uniform1f(u.uMouseRadius, p.mouseRadius);
      gl.uniform1f(u.uMouseSwirl, p.mouseSwirl);
      gl.uniform1i(u.uMouseMode, p.mouseMode | 0);
      gl.uniform1f(u.uImpulse, p.impulse);
      gl.uniform3fv(u.uImpulseO, p.impulseO);
      gl.uniform3fv(u.uImpulseD, p.impulseD);
      gl.uniform1f(u.uExplode, p.explode);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.read = w;
    }

    /* ---------- 渲染：粒子 → 可选拖尾残影 → 泛光 → 合成 ---------- */
    render(p) {
      const gl = this.gl;
      gl.bindVertexArray(this.vao);

      // 1) 粒子（HDR 加色混合）
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
      gl.viewport(0, 0, this.w, this.h);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      {
        const { p: prog, u } = this.pRender;
        gl.useProgram(prog);
        this._bindTex(0, this.pos[this.read]);
        this._bindTex(1, this.vel[this.read]);
        gl.uniform1i(u.uPos, 0);
        gl.uniform1i(u.uVel, 1);
        gl.uniformMatrix4fv(u.uProj, false, p.proj);
        gl.uniformMatrix4fv(u.uView, false, p.view);
        gl.uniform1i(u.uTexW, this.texW);
        gl.uniform1i(u.uStyle, p.style | 0);
        gl.uniform1f(u.uSize, p.size);
        gl.uniform1f(u.uDpr, p.dpr);
        gl.uniform1f(u.uPulse, p.pulse);
        gl.uniform1f(u.uTime, p.time);
        gl.uniform1f(u.uIntensity, p.intensity);
        gl.uniform1f(u.uFocusDist, p.focusDist);
        gl.uniform1f(u.uDof, p.dof);
        gl.uniform3fv(u.uColA, p.colA);
        gl.uniform3fv(u.uColB, p.colB);
        gl.uniform3fv(u.uColC, p.colC);
        gl.drawArrays(gl.POINTS, 0, this.count);
      }
      gl.disable(gl.BLEND);

      // 1.5) 运动拖尾残影
      let finalScene = this.scene;
      if (p.trail > 0.005) {
        if (!this.trailActive) {
          this.clearTrail();
          this.trailActive = true;
        }
        const r = this.trailIdx;
        const w = 1 - r;
        const { p: prog, u } = this.pTrail;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.trailFbo[w]);
        gl.viewport(0, 0, this.w, this.h);
        gl.useProgram(prog);
        this._bindTex(0, this.scene);
        this._bindTex(1, this.trail[r]);
        gl.uniform1i(u.uScene, 0);
        gl.uniform1i(u.uPrev, 1);
        // 按帧率归一化衰减系数（以 60fps 为基准），避免高刷屏拖尾过短
        const dtScale = Math.max(0.15, (p.dt || 1 / 60) * 60);
        gl.uniform1f(u.uDecay, Math.pow(Math.min(0.96, p.trail), dtScale));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        this.trailIdx = w;
        finalScene = this.trail[w];
      } else if (this.trailActive) {
        this.trailActive = false;
      }

      // 2) 泛光：逐级降采样
      {
        const { p: prog, u } = this.pDown;
        gl.useProgram(prog);
        gl.uniform1i(u.uTex, 0);
        let src = finalScene;
        let sw = this.w;
        let sh = this.h;
        for (const lv of this.levels) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, lv.f);
          gl.viewport(0, 0, lv.w, lv.h);
          this._bindTex(0, src);
          gl.uniform2f(u.uTexel, 1 / sw, 1 / sh);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          src = lv.t;
          sw = lv.w;
          sh = lv.h;
        }
      }
      // 3) 泛光：逐级升采样并累加
      {
        const { p: prog, u } = this.pUp;
        gl.useProgram(prog);
        gl.uniform1i(u.uTex, 0);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        for (let i = this.levels.length - 2; i >= 0; i--) {
          const dst = this.levels[i];
          const s = this.levels[i + 1];
          gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f);
          gl.viewport(0, 0, dst.w, dst.h);
          this._bindTex(0, s.t);
          gl.uniform2f(u.uTexel, 1 / s.w, 1 / s.h);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.disable(gl.BLEND);
      }

      // 4) 合成到屏幕
      {
        const { p: prog, u } = this.pComp;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.w, this.h);
        gl.useProgram(prog);
        this._bindTex(0, finalScene);
        this._bindTex(1, this.levels[0].t);
        gl.uniform1i(u.uScene, 0);
        gl.uniform1i(u.uBloom, 1);
        gl.uniform1f(u.uBloomStr, p.bloom);
        gl.uniform1f(u.uExposure, p.exposure);
        gl.uniform1f(u.uTime, p.time);
        gl.uniform1f(u.uChromatic, p.chromatic);
        gl.uniform1f(u.uNebula, p.nebula);
        gl.uniform2f(u.uRes, this.w, this.h);
        gl.uniform2fv(u.uCam, p.cam);
        gl.uniform3fv(u.uColA, p.colA);
        gl.uniform3fv(u.uColB, p.colB);
        gl.uniform3fv(u.uColC, p.colC);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }
  }

  NB.Engine = Engine;
})();
