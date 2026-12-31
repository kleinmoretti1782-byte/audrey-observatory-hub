/* NEBULA · 形态生成器：每个函数返回 N*4 的 Float32Array（xyz + 1） */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});
  const TAU = Math.PI * 2;
  const R = Math.random;

  function randn() {
    let u = 0;
    while (u === 0) u = R();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * R());
  }
  function sph() {
    const u = R() * 2 - 1;
    const t = R() * TAU;
    const s = Math.sqrt(1 - u * u);
    return [s * Math.cos(t), u, s * Math.sin(t)];
  }
  function put(a, i, x, y, z) {
    a[i * 4] = x;
    a[i * 4 + 1] = y;
    a[i * 4 + 2] = z;
    a[i * 4 + 3] = 1;
  }

  const S = {};

  /* 🌌 四旋臂螺旋星系 */
  S.galaxy = (N) => {
    const a = new Float32Array(N * 4);
    const arms = 4;
    for (let i = 0; i < N; i++) {
      const q = R();
      let x, y, z;
      if (q < 0.16) {
        // 核球
        const r = Math.abs(randn()) * 0.45;
        const d = sph();
        x = d[0] * r;
        y = d[1] * r * 0.55;
        z = d[2] * r;
      } else if (q < 0.22) {
        // 弥散星尘
        const d = sph();
        const r = 0.8 + R() * 5;
        x = d[0] * r;
        y = d[1] * r * 0.22;
        z = d[2] * r;
      } else {
        // 对数螺旋臂
        const t = Math.pow(R(), 0.65);
        const r = 0.35 + t * 4.3;
        const arm = ((i % arms) / arms) * TAU;
        const ang = arm + Math.log(r + 0.4) * 2.4 + randn() * 0.16;
        const spread = 0.12 + r * 0.06;
        x = Math.cos(ang) * r + randn() * spread;
        z = Math.sin(ang) * r + randn() * spread;
        y = randn() * (0.1 * (1 - t) + 0.03);
      }
      put(a, i, x, y, z);
    }
    return a;
  };

  /* ✍️ 任意文字：Canvas 栅格化后采样像素 */
  S.text = (N, str) => {
    str = String(str || '').trim() || 'NEBULA';
    const lines = str.split(/\n|\\n|\|/).map((s) => s.trim()).filter(Boolean).slice(0, 3);
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d', { willReadFrequently: true });
    let fs = 200;
    const fontOf = (s) => `900 ${s}px "Microsoft YaHei","PingFang SC","Noto Sans SC","Segoe UI",sans-serif`;
    ctx.font = fontOf(fs);
    let w = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (w > 3600) {
      fs = Math.max(40, Math.floor((fs * 3600) / w));
      ctx.font = fontOf(fs);
      w = Math.max(...lines.map((l) => ctx.measureText(l).width));
    }
    const lh = fs * 1.18;
    c.width = Math.ceil(w + fs * 0.4);
    c.height = Math.ceil(lh * lines.length + fs * 0.3);
    ctx.font = fontOf(fs);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * lh));

    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    const pts = [];
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        if (data[(y * c.width + x) * 4 + 3] > 128) pts.push(x, y);
      }
    }
    if (!pts.length) return S.galaxy(N);

    const scale = Math.min(8.2 / c.width, 4.6 / c.height);
    const cw = c.width / 2;
    const ch = c.height / 2;
    const count = pts.length / 2;
    const a = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      if (R() < 0.05) {
        // 文字周围漂浮的星尘
        put(a, i, (R() - 0.5) * 11, (R() - 0.5) * 6, randn() * 1.2);
        continue;
      }
      const k = ((R() * count) | 0) * 2;
      put(a, i, (pts[k] + R() - cw) * scale, -(pts[k + 1] + R() - ch) * scale, randn() * 0.06);
    }
    return a;
  };

  /* ❤ 3D 心形隐式曲面：(x²+9/4y²+z²−1)³ − x²z³ − 9/80·y²z³ = 0，径向二分求交 */
  S.heart = (N) => {
    const f = (x, y, z) => {
      const q = x * x + 2.25 * y * y + z * z - 1;
      return q * q * q - x * x * z * z * z - 0.1125 * y * y * z * z * z;
    };
    const a = new Float32Array(N * 4);
    const sc = 2.35;
    for (let i = 0; i < N; i++) {
      const d = sph();
      let lo = 0;
      let hi = 2;
      for (let k = 0; k < 18; k++) {
        const m = (lo + hi) / 2;
        if (f(d[0] * m, d[1] * m, d[2] * m) < 0) lo = m;
        else hi = m;
      }
      const r = lo * (R() < 0.86 ? 1 - Math.abs(randn()) * 0.022 : Math.cbrt(R()) * 0.95);
      // 隐式方程中 z 朝上，映射到世界坐标 y 朝上
      put(a, i, d[0] * r * sc, d[2] * r * sc + 0.25, d[1] * r * sc);
    }
    return a;
  };

  /* 🪐 带卡西尼缝的星环行星 */
  S.saturn = (N) => {
    const a = new Float32Array(N * 4);
    const tilt = 0.42;
    const c = Math.cos(tilt);
    const s = Math.sin(tilt);
    for (let i = 0; i < N; i++) {
      let x, y, z;
      if (R() < 0.48) {
        const d = sph();
        const r = 1.45 * (1 - Math.abs(randn()) * 0.012);
        x = d[0] * r;
        y = d[1] * r;
        z = d[2] * r;
      } else {
        let r;
        do {
          r = 2.0 + R() * 1.9;
        } while ((r > 2.62 && r < 2.78) || (r > 3.35 && r < 3.42) || (r < 2.3 && R() > 0.45));
        const t = R() * TAU;
        x = Math.cos(t) * r;
        z = Math.sin(t) * r;
        y = randn() * 0.015;
      }
      put(a, i, x, y * c - z * s, y * s + z * c);
    }
    return a;
  };

  /* 🧬 DNA 双螺旋 */
  S.dna = (N) => {
    const a = new Float32Array(N * 4);
    const L = 7.6;
    const turns = 2.6;
    const Rr = 1.05;
    const K = 44;
    const tilt = 0.5;
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    for (let i = 0; i < N; i++) {
      let x, y, z;
      if (R() < 0.72) {
        const t = (R() - 0.5) * L;
        const ph = (t / L) * turns * TAU + (R() < 0.5 ? 0 : Math.PI);
        const j = 0.06;
        x = Math.cos(ph) * Rr + randn() * j;
        z = Math.sin(ph) * Rr + randn() * j;
        y = t + randn() * j;
      } else {
        const k = (R() * K) | 0;
        const t = (k / (K - 1) - 0.5) * L;
        const ph = (t / L) * turns * TAU;
        const f = R() * 2 - 1;
        x = Math.cos(ph) * Rr * f + randn() * 0.025;
        z = Math.sin(ph) * Rr * f + randn() * 0.025;
        y = t + randn() * 0.025;
      }
      put(a, i, x * ct - y * st, x * st + y * ct, z);
    }
    return a;
  };

  /* 🦋 洛伦兹吸引子：σ=10, ρ=28, β=8/3 */
  S.lorenz = (N) => {
    const a = new Float32Array(N * 4);
    let x = 0.1;
    let y = 0;
    let z = 0;
    const dt = 0.005;
    const sg = 10;
    const rh = 28;
    const b = 8 / 3;
    const stepL = () => {
      const dx = sg * (y - x);
      const dy = x * (rh - z) - y;
      const dz = x * y - b * z;
      x += dx * dt;
      y += dy * dt;
      z += dz * dt;
    };
    for (let i = 0; i < 3000; i++) stepL();
    const sc = 0.135;
    const sub = Math.max(1, Math.round(262144 / N));
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < sub; k++) stepL();
      put(a, i, x * sc + randn() * 0.012, (z - 25) * sc + randn() * 0.012, y * sc + randn() * 0.012);
    }
    return a;
  };

  /* ➰ (2,3) 环面纽结（三叶结）管道 */
  S.knot = (N) => {
    const a = new Float32Array(N * 4);
    const p = 2;
    const q = 3;
    const tube = 0.42;
    const sc = 1.0;
    const C = (t) => {
      const r = Math.cos(q * t) + 2.2;
      return [r * Math.cos(p * t) * sc, r * Math.sin(p * t) * sc, -Math.sin(q * t) * sc * 1.2];
    };
    const v3 = NB.v3;
    for (let i = 0; i < N; i++) {
      const t = R() * TAU;
      const e = 1e-3;
      const c0 = C(t);
      const c1 = C(t + e);
      const cm = C(t - e);
      const T = v3.norm(v3.sub(c1, cm));
      const Nn = v3.norm(v3.sub(v3.add(c1, cm), v3.scale(c0, 2)));
      const B = v3.cross(T, Nn);
      const ang = R() * TAU;
      const rr = tube * (R() < 0.88 ? 1 - Math.abs(randn()) * 0.04 : Math.sqrt(R()));
      const ca = Math.cos(ang) * rr;
      const sa = Math.sin(ang) * rr;
      put(a, i, c0[0] + Nn[0] * ca + B[0] * sa, c0[1] + Nn[1] * ca + B[1] * sa, c0[2] + Nn[2] * ca + B[2] * sa);
    }
    return a;
  };

  /* 🕳 黑洞吸积盘：事件视界暗核 + 光子环 + 相对论引力透镜弧 + 极向喷流 */
  S.blackhole = (N) => {
    const a = new Float32Array(N * 4);
    const tx = 0.24;
    const tz = -0.15;
    const cx = Math.cos(tx), sx = Math.sin(tx);
    const cz = Math.cos(tz), sz = Math.sin(tz);
    const rot = (x, y, z) => {
      const y1 = y * cx - z * sx;
      const z1 = y * sx + z * cx;
      return [x * cz - y1 * sz, x * sz + y1 * cz, z1];
    };
    for (let i = 0; i < N; i++) {
      const q = R();
      let x, y, z;
      if (q < 0.17) {
        // 光子球环（包裹事件视界暗影的锐利亮圈，留出中心漆黑视界空洞）
        if (R() < 0.78) {
          const ang = R() * TAU;
          const r = 1.24 + Math.abs(randn()) * 0.04;
          x = Math.cos(ang) * r;
          y = Math.sin(ang) * r;
          z = randn() * 0.03;
        } else {
          const ang = R() * TAU;
          const r = 1.28 + Math.abs(randn()) * 0.05;
          x = Math.cos(ang) * r;
          z = Math.sin(ang) * r;
          y = randn() * 0.03;
        }
      } else if (q < 0.66) {
        // 开普勒吸积盘：内密外疏，带螺旋密度纹路
        const t = Math.pow(R(), 1.55);
        const r = 1.42 + t * 3.45;
        const arm = ((i % 3) / 3) * TAU;
        const ang = R() < 0.48 ? arm + Math.log(r) * 3.2 + randn() * 0.24 : R() * TAU;
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
        y = randn() * (0.03 + t * 0.09);
      } else if (q < 0.90) {
        // 引力透镜弯曲的上下爱因斯坦光环弧
        const top = R() < 0.54 ? 1 : -1;
        const t = Math.pow(R(), 1.5);
        const ang = Math.PI * (0.06 + R() * 0.88) * top;
        const r = 1.26 + t * (top > 0 ? 0.98 : 0.72);
        x = Math.cos(ang) * r;
        y = Math.sin(ang) * r * (top > 0 ? 1.05 : 0.92);
        z = (R() - 0.5) * 0.22 - Math.sin(Math.abs(ang)) * 0.18;
      } else {
        // 相对论双极喷流
        const dir = R() < 0.5 ? 1 : -1;
        const h = Math.pow(R(), 1.25) * 3.2;
        const y0 = 1.32 + h;
        const spread = 0.05 + h * 0.07;
        const ang = R() * TAU;
        const rr = Math.abs(randn()) * spread;
        x = Math.cos(ang) * rr;
        z = Math.sin(ang) * rr;
        y = dir * y0;
      }
      const p = rot(x, y, z);
      put(a, i, p[0], p[1], p[2]);
    }
    return a;
  };

  /* ∞ 莫比乌斯环：单侧扭转曲面 + 高亮边缘线 + 经纬网格 */
  S.mobius = (N) => {
    const a = new Float32Array(N * 4);
    const Rm = 2.65;
    const hw = 0.95;
    const tilt = 0.46;
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    for (let i = 0; i < N; i++) {
      const q = R();
      let u = R() * TAU;
      let v;
      if (q < 0.34) {
        // 强调唯一闭合边界
        v = (R() < 0.5 ? -1 : 1) * hw * (1 - Math.abs(randn()) * 0.035);
      } else if (q < 0.48) {
        // 周期横纹，突出半圈扭转立体感
        u = (Math.floor(R() * 48) / 48) * TAU + randn() * 0.008;
        v = (R() * 2 - 1) * hw;
      } else {
        v = (R() * 2 - 1) * hw;
      }
      const c2 = Math.cos(u * 0.5);
      const s2 = Math.sin(u * 0.5);
      const x = (Rm + v * c2) * Math.cos(u) + randn() * 0.016;
      const z = (Rm + v * c2) * Math.sin(u) + randn() * 0.016;
      const y = v * s2 + randn() * 0.016;
      put(a, i, x, y * ct - z * st, y * st + z * ct);
    }
    return a;
  };

  /* 🪼 发光水母：放射伞盖 + 内核生殖腺 + 飘逸口腕与触手 */
  S.jellyfish = (N) => {
    const a = new Float32Array(N * 4);
    const ribs = 16;
    const arms = 4;
    const tentacles = 12;
    for (let i = 0; i < N; i++) {
      const q = R();
      let x, y, z;
      if (q < 0.48) {
        // 半透明放射伞盖，沿 16 条肋纹轻微聚拢
        const u = Math.pow(R(), 0.72);
        let th = R() * TAU;
        if (R() < 0.42) {
          const rib = Math.floor(R() * ribs);
          th = (rib / ribs) * TAU + randn() * 0.045;
        }
        const scallop = 1 + 0.065 * Math.cos(th * ribs) * Math.pow(u, 3);
        const r = 2.02 * Math.sin(u * Math.PI * 0.62) * scallop + randn() * 0.025;
        y = 2.15 * Math.cos(u * Math.PI * 0.56) + 0.65 + randn() * 0.025;
        x = Math.cos(th) * r;
        z = Math.sin(th) * r;
      } else if (q < 0.60) {
        // 伞盖内发光核心与四瓣腺体
        const k = Math.floor(R() * 4);
        const base = (k / 4) * TAU;
        const t = R() * Math.PI;
        const r = 0.22 + Math.sin(t) * 0.58 + randn() * 0.05;
        const th = base + Math.sin(t * 2) * 0.35 + randn() * 0.14;
        x = Math.cos(th) * r;
        z = Math.sin(th) * r;
        y = 1.15 + Math.cos(t) * 0.58 + randn() * 0.05;
      } else if (q < 0.78) {
        // 4 条宽褶皱口腕
        const arm = Math.floor(R() * arms);
        const ang0 = (arm / arms) * TAU + 0.4;
        const t = R();
        const y0 = 1.05 - t * 3.75;
        const sway = Math.sin(t * 6.5 + arm * 1.6) * (0.15 + t * 0.36);
        const frill = Math.sin(t * 28 + arm) * 0.14 * (1 - t * 0.55);
        const baseR = 0.25 + t * 0.18 + sway;
        const wid = (R() - 0.5) * (0.34 * (1 - t * 0.65));
        const th = ang0 + frill * 0.4;
        x = Math.cos(th) * baseR - Math.sin(th) * wid + randn() * 0.02;
        z = Math.sin(th) * baseR + Math.cos(th) * wid + randn() * 0.02;
        y = y0 + randn() * 0.02;
      } else {
        // 12 条细长漂浮触手
        const k = Math.floor(R() * tentacles);
        const ang0 = (k / tentacles) * TAU;
        const t = R();
        const y0 = 0.42 - t * (3.2 + (k % 3) * 0.52);
        const rBase = 1.68 * (1 - t * 0.35) + Math.sin(t * 5.8 + k * 0.9) * (0.12 + t * 0.34);
        const tang = Math.cos(t * 4.7 + k * 1.3) * (0.1 + t * 0.28);
        x = Math.cos(ang0) * rBase - Math.sin(ang0) * tang + randn() * 0.02;
        z = Math.sin(ang0) * rBase + Math.cos(ang0) * tang + randn() * 0.02;
        y = y0 + randn() * 0.02;
      }
      // 垂直居中并略微收拢，给底部创作坞留出呼吸空间
      put(a, i, x * 0.82, (y + 0.52) * 0.82, z * 0.82);
    }
    return a;
  };

  /* ⚛ 原子轨道：致密原子核 + 三条倾斜电子轨道 + 3p 概率云 */
  S.atom = (N) => {
    const a = new Float32Array(N * 4);
    const rotAxis = (x, y, z, ax, az) => {
      const cx = Math.cos(ax), sx = Math.sin(ax);
      const cz = Math.cos(az), sz = Math.sin(az);
      const y1 = y * cx - z * sx;
      const z1 = y * sx + z * cx;
      return [x * cz - y1 * sz, x * sz + y1 * cz, z1];
    };
    const shells = [
      { ax: 0.32, az: 0.0, a: 3.35, b: 1.45, eAng: 0.8 },
      { ax: 0.32, az: (TAU / 3), a: 3.35, b: 1.45, eAng: 2.9 },
      { ax: 0.32, az: (TAU * 2 / 3), a: 3.35, b: 1.45, eAng: 5.0 },
    ];
    for (let i = 0; i < N; i++) {
      const q = R();
      let x, y, z;
      if (q < 0.18) {
        // 原子核：质子/中子微团簇
        const d = sph();
        const r = 0.44 * Math.cbrt(R());
        const cl = R() < 0.5 ? 0.08 : -0.08;
        x = d[0] * r + cl;
        y = d[1] * r - cl * 0.5;
        z = d[2] * r;
      } else if (q < 0.62) {
        // 3 条椭圆电子轨道 + 凝聚电子波包
        const sh = shells[i % 3];
        let ang;
        let jr = 0.035;
        if (R() < 0.14) {
          ang = sh.eAng + randn() * 0.11;
          jr = 0.14;
        } else {
          ang = R() * TAU;
        }
        const ex = Math.cos(ang) * sh.a + randn() * jr;
        const ey = Math.sin(ang) * sh.b + randn() * jr;
        const ez = randn() * jr;
        const p = rotAxis(ex, ey, ez, sh.ax, sh.az);
        x = p[0];
        y = p[1];
        z = p[2];
      } else {
        // 3D 氢原子 p 轨道概率云（沿 X/Y/Z 三轴的哑铃形电子云）
        const axis = i % 3;
        let d, w;
        do {
          d = sph();
          const comp = axis === 0 ? d[0] : axis === 1 ? d[1] : d[2];
          w = comp * comp;
        } while (R() > w);
        const r = 0.72 + Math.abs(randn()) * 1.15;
        x = d[0] * r;
        y = d[1] * r;
        z = d[2] * r;
      }
      put(a, i, x, y, z);
    }
    return a;
  };

  /* 🖼 任意图片：按亮度/透明度加权采样，亮度映射为浮雕深度 */
  S.image = (N, img) => {
    const maxS = 380;
    const k = Math.min(1, maxS / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * k));
    const h = Math.max(1, Math.round(img.height * k));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;

    let transparent = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 250) transparent++;
    const useAlpha = transparent / (w * h) > 0.05;

    const px = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const l = (0.299 * d[o] + 0.587 * d[o + 1] + 0.114 * d[o + 2]) / 255;
        const al = d[o + 3] / 255;
        const wt = useAlpha ? al * (0.35 + 0.65 * l) : l;
        if (wt > 0.08) px.push(x, y, l, wt);
      }
    }
    if (!px.length) return null;
    const cnt = px.length / 4;
    const scale = Math.min(7.6 / w, 5.0 / h);
    const a = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      let j = 0;
      for (let tries = 0; tries < 24; tries++) {
        j = ((R() * cnt) | 0) * 4;
        if (R() < px[j + 3]) break;
      }
      put(
        a,
        i,
        (px[j] + R() - w / 2) * scale,
        -(px[j + 1] + R() - h / 2) * scale,
        (px[j + 2] - 0.5) * 0.9 + randn() * 0.03
      );
    }
    return a;
  };

  NB.shapes = S;
})();
