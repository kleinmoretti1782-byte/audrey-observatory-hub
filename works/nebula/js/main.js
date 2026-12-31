/* NEBULA · 应用层：相机、交互、创作控制台、录制、分享、预设与主循环 */
(function () {
  'use strict';
  const NB = window.NB;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const canvas = $('#gl');
  const params = new URLSearchParams(location.search);

  let engine;
  try {
    engine = new NB.Engine(canvas);
  } catch (err) {
    console.error(err);
    $('#fallback').hidden = false;
    $('#intro').remove();
    return;
  }

  /* ---------------- 常量与目录 ---------------- */
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || Math.min(screen.width, screen.height) < 600;
  const fmt = (n) => n.toLocaleString('en-US');

  const SHAPES = ['galaxy', 'text', 'heart', 'saturn', 'dna', 'lorenz', 'knot', 'blackhole', 'mobius', 'jellyfish', 'atom'];
  const INFO = {
    galaxy: ['星 系', () => `四条对数螺旋臂 · ${fmt(engine.count)} 颗恒星`],
    text: ['文 字', () => '你写下的每个字，都由星尘拼成'],
    heart: ['心', () => '(x² + 9/4·y² + z² − 1)³ = x²z³ + 9/80·y²z³'],
    saturn: ['星 环', () => '一颗行星，和它的卡西尼缝'],
    dna: ['双 螺 旋', () => '生命的源代码'],
    lorenz: ['洛伦兹吸引子', () => 'σ = 10 · ρ = 28 · β = 8/3 · 蝴蝶效应'],
    knot: ['三 叶 结', () => '(2, 3) 环面纽结'],
    blackhole: ['黑 洞 吸 积 盘', () => '事件视界 · 光子球环 · 引力透镜弧'],
    mobius: ['莫 比 乌 斯 环', () => '只有一个面与一条边界的拓扑奇迹'],
    jellyfish: ['发 光 水 母', () => '放射伞盖与浮游触手 · 深海生物光'],
    atom: ['原 子 轨 道', () => '致密原子核 · 椭圆能级 · 3p 概率云'],
    image: ['图 片', () => '你的图片，被拆成星尘重新拼起来'],
  };
  const LABEL = {
    galaxy: '星系',
    text: '文字',
    heart: '心',
    saturn: '星环',
    dna: 'DNA',
    lorenz: '洛伦兹',
    knot: '三叶结',
    blackhole: '黑洞',
    mobius: '莫比乌斯',
    jellyfish: '水母',
    atom: '原子',
    image: '图片',
  };
  const CAM_PHI = {
    galaxy: 0.62,
    text: 0.04,
    heart: 0.1,
    saturn: 0.3,
    dna: 0.08,
    lorenz: 0.12,
    knot: 0.3,
    blackhole: 0.18,
    mobius: 0.42,
    jellyfish: 0.06,
    atom: 0.24,
    image: 0.04,
  };

  const FORCE_MODES = [
    { name: '斥力', icon: '🌀', tip: '推开粒子并卷出旋涡' },
    { name: '引力', icon: '🕳️', tip: '黑洞吸积 · 向光标聚拢旋转' },
    { name: '涡旋', icon: '🌪️', tip: '龙卷风切向缠绕' },
    { name: '波纹', icon: '〰️', tip: '同心驻波扩散推拉' },
  ];

  const PALETTES = [
    { name: '极光', a: '#38e8ff', b: '#7a5cff', c: '#ff4fd8' },
    { name: '熔金', a: '#ffb347', b: '#ff3d6e', c: '#fff1a8' },
    { name: '玫瑰', a: '#ff6fae', b: '#ff2e63', c: '#ffd6ec' },
    { name: '冰川', a: '#a8f0ff', b: '#3b6cff', c: '#ffffff' },
    { name: '翡翠', a: '#3dffa8', b: '#00b3ff', c: '#f4ff7a' },
    { name: '黑洞', a: '#ff9c38', b: '#ff355e', c: '#fff2d6' },
    { name: '深海', a: '#00ffd5', b: '#1d4ed8', c: '#b8f2ff' },
    { name: '霓虹', a: '#ff2bd6', b: '#00f0ff', c: '#b8ff2c' },
    { name: '日落', a: '#ff8e53', b: '#6a3dff', c: '#ffd6ff' },
  ];

  const SHAPE_PAL = {
    galaxy: 0,
    text: 0,
    heart: 2,
    saturn: 1,
    dna: 4,
    lorenz: 3,
    knot: 8,
    blackhole: 5,
    mobius: 7,
    jellyfish: 6,
    atom: 0,
    image: 0,
  };

  const STYLE_NAME = ['星尘', '星芒', '棱镜'];

  const BUILTIN_PRESETS = [
    {
      name: '深空黑洞',
      desc: '引力 · 星芒 · 拖尾光弧',
      cfg: { shape: 'blackhole', palette: 5, style: 1, forceMode: 1, trail: 0.62, dof: 0.12, focus: 9.8, bloom: 0.78, exposure: 0.62, size: 0.78, chroma: 1.2, nebula: 0.75, rotSpeed: 0.12, autoTour: false, cam: [0.18, 0.16, 1.08] },
    },
    {
      name: '浮游水母',
      desc: '深海蓝绿 · 柔焦散景',
      cfg: { shape: 'jellyfish', palette: 6, style: 0, forceMode: 3, trail: 0.48, dof: 1.25, focus: 9.2, bloom: 1.2, exposure: 1.05, size: 1.25, nebula: 1.35, rotSpeed: 0.09, autoTour: false },
    },
    {
      name: '长曝光光轨',
      desc: '洛伦兹 · 棱镜 · 残影',
      cfg: { shape: 'lorenz', palette: 7, style: 2, forceMode: 2, trail: 0.88, dof: 0.2, focus: 9.6, bloom: 1.1, exposure: 0.95, chroma: 1.65, nebula: 0.65, rotSpeed: 0.28, autoTour: false },
    },
    {
      name: '量子原子',
      desc: '星芒核心 · 涡旋景深',
      cfg: { shape: 'atom', palette: 0, style: 1, forceMode: 2, trail: 0.55, dof: 0.85, focus: 9.6, bloom: 1.25, exposure: 1.08, chroma: 1.1, nebula: 1.1, rotSpeed: 0.2, autoTour: false },
    },
  ];

  const DEFAULTS = {
    texW: isMobile ? 256 : 512,
    shape: 'galaxy',
    text: '奥黛丽好笨',
    turb: 2.2,
    spring: 6,
    damping: 2.6,
    noiseScale: 0.35,
    mouse: 1,
    forceMode: 0,
    explodeStr: 7,
    style: 0,
    bloom: 1,
    exposure: 1,
    size: 1,
    trail: 0,
    dof: 0,
    focus: 9.6,
    chroma: 1,
    nebula: 1,
    palette: 0,
    rotSpeed: 0.08,
    pulseAmp: 0.045,
    tourHold: 9,
    autoPalette: true,
    autoTour: true,
    autoRotate: true,
  };

  const state = {
    ...DEFAULTS,
    time: 0,
    since: 0,
    tourTimer: 0,
    dpr: 1,
  };

  const hexToLin = (h) => {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.pow(v / 255, 2.2));
  };
  const colors = { a: hexToLin(PALETTES[0].a), b: hexToLin(PALETTES[0].b), c: hexToLin(PALETTES[0].c) };

  const audio = new NB.AudioEngine();
  const recorder = new NB.Recorder(canvas, audio);

  /* ---------------- 相机 ---------------- */
  const cam = { theta: 0.5, phi: 0.62, zoom: 1, thetaT: 0.5, phiT: 0.62, zoomT: 1, textBase: 0 };

  /* ---------------- URL 参数解析与分享 ---------------- */
  const NUM_KEYS = [
    ['turb', 'turb', 0, 6],
    ['spring', 'spring', 1, 16],
    ['damp', 'damping', 0.6, 6],
    ['ns', 'noiseScale', 0.1, 1],
    ['mouse', 'mouse', 0, 3],
    ['expS', 'explodeStr', 3, 14],
    ['bloom', 'bloom', 0, 2.5],
    ['exp', 'exposure', 0.2, 3],
    ['size', 'size', 0.3, 3],
    ['trail', 'trail', 0, 0.94],
    ['dof', 'dof', 0, 2.5],
    ['focus', 'focus', 3, 20],
    ['chroma', 'chroma', 0, 3],
    ['neb', 'nebula', 0, 2.5],
    ['rot', 'rotSpeed', 0, 0.6],
    ['pulse', 'pulseAmp', 0, 0.25],
    ['hold', 'tourHold', 4, 25],
  ];

  function hydrateFromUrl() {
    const p0 = parseInt(params.get('count'), 10);
    if ([256, 512, 1024].includes(p0)) state.texW = p0;
    if (params.has('text')) state.text = params.get('text').slice(0, 30) || DEFAULTS.text;
    const pal = parseInt(params.get('pal'), 10);
    if (pal >= 0 && pal < PALETTES.length) {
      state.palette = pal;
      state.autoPalette = false;
    }
    const st = parseInt(params.get('style'), 10);
    if (st >= 0 && st < 3) state.style = st;
    const md = parseInt(params.get('mode'), 10);
    if (md >= 0 && md < FORCE_MODES.length) state.forceMode = md;
    for (const [qp, key, lo, hi] of NUM_KEYS) {
      if (!params.has(qp)) continue;
      const v = parseFloat(params.get(qp));
      if (Number.isFinite(v)) state[key] = Math.min(hi, Math.max(lo, v));
    }
    if (params.has('tour')) state.autoTour = params.get('tour') === '1';
    if (params.has('apal')) state.autoPalette = params.get('apal') === '1';
    if (params.has('arot')) state.autoRotate = params.get('arot') === '1';
    if (params.has('cam')) {
      const parts = params.get('cam').split(',').map(Number);
      if (parts.length === 3 && parts.every(Number.isFinite)) {
        cam.theta = cam.thetaT = parts[0];
        cam.phi = cam.phiT = Math.min(1.35, Math.max(-1.35, parts[1]));
        cam.zoom = cam.zoomT = Math.min(2.6, Math.max(0.35, parts[2]));
      }
    }
  }
  hydrateFromUrl();
  // 初始化配色与 URL 指定的配色保持一致，避免首帧颜色跳变
  ['a', 'b', 'c'].forEach((k) => (colors[k] = hexToLin(PALETTES[state.palette][k])));

  function buildShareUrl() {
    const u = new URL(location.href);
    const q = new URLSearchParams();
    q.set('shape', state.shape === 'image' ? 'galaxy' : state.shape);
    if (state.shape === 'text') q.set('text', state.text);
    q.set('count', String(state.texW));
    q.set('pal', String(state.palette));
    q.set('style', String(state.style));
    q.set('mode', String(state.forceMode));
    for (const [qp, key] of NUM_KEYS) {
      q.set(qp, Number(state[key]).toFixed(key === 'pulseAmp' ? 3 : 2));
    }
    q.set('tour', state.autoTour ? '1' : '0');
    q.set('apal', state.autoPalette ? '1' : '0');
    q.set('arot', state.autoRotate ? '1' : '0');
    q.set('cam', `${cam.theta.toFixed(2)},${cam.phi.toFixed(2)},${cam.zoom.toFixed(2)}`);
    q.set('autostart', '1');
    u.search = q.toString();
    return u.toString();
  }

  async function copyShareUrl() {
    const url = buildShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      toast('已复制分享链接', '包含当前形态、光学参数、配色与视角');
    } catch {
      // file:// 或无剪贴板权限时的可靠回退
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        toast('已复制分享链接', '包含当前形态、光学参数、配色与视角');
      } catch {
        prompt('请手动复制此分享链接：', url);
      }
      ta.remove();
    }
  }

  /* ---------------- 视口 ---------------- */
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.dpr = dpr;
    engine.resize(Math.max(2, Math.round(innerWidth * dpr)), Math.max(2, Math.round(innerHeight * dpr)));
  }
  window.addEventListener('resize', resize);
  resize();

  /* ---------------- 形态 ---------------- */
  engine.initSim(state.texW);
  const cache = new Map();
  let imageData = null;

  function build(name) {
    const N = engine.count;
    if (name === 'image') return imageData;
    const key = `${name}|${N}|${name === 'text' ? state.text : ''}`;
    if (!cache.has(key)) {
      if (cache.size > 18) cache.clear();
      cache.set(key, NB.shapes[name](N, state.text));
    }
    return cache.get(key);
  }

  function setShape(name, { quiet = false, keepCam = false } = {}) {
    if (name !== 'image' && !SHAPES.includes(name)) return;
    const data = build(name);
    if (!data) return;
    state.shape = name;
    engine.setTarget(data);
    state.since = 0;
    state.tourTimer = 0;
    if (!keepCam) cam.phiT = CAM_PHI[name] ?? 0.2;
    if (state.autoPalette) setPalette(SHAPE_PAL[name] ?? 0);
    if (!keepCam && (name === 'text' || name === 'image')) {
      cam.textBase = Math.round(cam.theta / (Math.PI * 2)) * Math.PI * 2;
      cam.thetaT = cam.textBase;
    }
    $$('#dock [data-shape]').forEach((b) => b.classList.toggle('active', b.dataset.shape === name));
    $('#btnImage').classList.toggle('active', name === 'image');
    $('#statShape').textContent = LABEL[name];
    if (!quiet) {
      audio.whoosh();
      const [t, sub] = INFO[name];
      toast(name === 'text' ? `「${state.text}」` : t, sub());
    }
  }

  function stepShape(dir) {
    const i = SHAPES.indexOf(state.shape);
    const base = i === -1 ? 0 : i;
    setShape(SHAPES[(base + dir + SHAPES.length) % SHAPES.length]);
  }
  const nextShape = () => stepShape(1);

  function setCount(texW) {
    if (texW === engine.texW) return;
    state.texW = texW;
    engine.initSim(texW);
    if (state.shape === 'image') state.shape = 'galaxy';
    setShape(state.shape, { quiet: true, keepCam: true });
    $('#statCount').textContent = `${fmt(engine.count)} 粒子`;
    $$('#countSeg button').forEach((b) => b.classList.toggle('active', +b.dataset.count === texW));
    toast(`${fmt(engine.count)} 颗粒子`, texW === 1024 ? '一百万颗 · 请确认你的显卡够强' : '粒子数量已更新');
  }

  /* ---------------- Toast ---------------- */
  let toastTimer = 0;
  function toast(title, sub = '') {
    const el = $('#toast');
    el.querySelector('.t-title').textContent = title;
    el.querySelector('.t-sub').textContent = sub;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
  }

  /* ---------------- 指针交互 ---------------- */
  const pointer = { x: 0, y: 0, nx: 0, ny: 0, inside: false, down: false, dragging: false, sx: 0, sy: 0, lx: 0, ly: 0, speed: 0, lastNx: 0, lastNy: 0 };
  let impulse = 0;
  let explode = 0;
  const pinch = new Map();

  function toNdc(e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.nx = (e.clientX / innerWidth) * 2 - 1;
    pointer.ny = -((e.clientY / innerHeight) * 2 - 1);
  }

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
    toNdc(e);
    pointer.down = true;
    pointer.dragging = false;
    pointer.sx = pointer.lx = e.clientX;
    pointer.sy = pointer.ly = e.clientY;
    pointer.inside = true;
  });
  canvas.addEventListener('pointermove', (e) => {
    toNdc(e);
    pointer.inside = true;
    if (pinch.has(e.pointerId)) {
      if (pinch.size === 2) {
        const pts = [...pinch.values()];
        const d0 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const p2 = [...pinch.values()];
        const d1 = Math.hypot(p2[0].x - p2[1].x, p2[0].y - p2[1].y);
        if (d0 > 0) cam.zoomT = Math.min(2.6, Math.max(0.35, cam.zoomT * (d0 / d1)));
        pointer.dragging = true;
        return;
      }
      pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pointer.down) {
      if (!pointer.dragging && Math.hypot(e.clientX - pointer.sx, e.clientY - pointer.sy) > 6) {
        pointer.dragging = true;
        canvas.classList.add('dragging');
      }
      if (pointer.dragging) {
        cam.thetaT -= (e.clientX - pointer.lx) * 0.0055;
        cam.phiT = Math.max(-1.35, Math.min(1.35, cam.phiT + (e.clientY - pointer.ly) * 0.0045));
        if (state.shape === 'text' || state.shape === 'image') cam.textBase = cam.thetaT;
      }
      pointer.lx = e.clientX;
      pointer.ly = e.clientY;
    }
  });
  const endPointer = (e) => {
    pinch.delete(e.pointerId);
    if (pointer.down && !pointer.dragging && e.type === 'pointerup') {
      impulse = 9;
      audio.boom(0.55);
    }
    pointer.down = false;
    pointer.dragging = false;
    canvas.classList.remove('dragging');
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', () => (pointer.inside = false));
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      cam.zoomT = Math.min(2.6, Math.max(0.35, cam.zoomT * Math.exp(e.deltaY * 0.0012)));
    },
    { passive: false }
  );

  function doExplode() {
    explode = state.explodeStr;
    state.since = 0;
    audio.boom(Math.min(1.5, state.explodeStr / 6));
  }

  /* ---------------- 键盘 ---------------- */
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    if (!document.body.classList.contains('live')) return;
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '9') setShape(SHAPES[+k - 1]);
    else if (k === '0') setShape(SHAPES[9]);
    else if (k === '-') setShape(SHAPES[10]);
    else if (k === ' ') {
      e.preventDefault();
      doExplode();
    } else if (k === 'h') document.body.classList.toggle('hide-ui');
    else if (k === 'p') shotPending = true;
    else if (k === 'm') toggleSound();
    else if (k === 'f') setForceMode((state.forceMode + 1) % FORCE_MODES.length);
    else if (k === 'v') toggleRecord();
    else if (k === 'r') resetAll();
    else if (k === 't') {
      e.preventDefault();
      $('#textInput').focus();
    } else if (k === 'arrowright' || k === ']') stepShape(1);
    else if (k === 'arrowleft' || k === '[') stepShape(-1);
  });

  /* ---------------- 界面同步 ---------------- */
  function paintRange(inp) {
    const p = ((inp.value - inp.min) / (inp.max - inp.min)) * 100;
    inp.style.setProperty('--p', p + '%');
    const em = inp.parentElement.querySelector('em');
    const v = +inp.value;
    if (inp.dataset.k === 'tourHold') em.textContent = `${v.toFixed(0)}s`;
    else if (inp.dataset.k === 'pulseAmp') em.textContent = v.toFixed(3);
    else em.textContent = v.toFixed(inp.max > 10 ? 1 : 2);
  }

  function syncControlsFromState() {
    $$('input[type=range][data-k]').forEach((inp) => {
      inp.value = state[inp.dataset.k];
      paintRange(inp);
    });
    $$('.switch input[data-k]').forEach((inp) => {
      inp.checked = !!state[inp.dataset.k];
    });
    setPalette(state.palette);
    setForceMode(state.forceMode, true);
    setStyle(state.style, true);
    $$('#countSeg button').forEach((b) => b.classList.toggle('active', +b.dataset.count === engine.texW));
    syncTourBtn();
  }

  function syncTourBtn() {
    const b = $('#btnTour');
    b.textContent = state.autoTour ? '⏸' : '▶';
    b.classList.toggle('active', state.autoTour);
    b.title = state.autoTour ? '暂停自动巡游' : '开启自动巡游';
  }

  function setPalette(i) {
    state.palette = Math.max(0, Math.min(PALETTES.length - 1, i));
    $$('#palettes button').forEach((b, j) => b.classList.toggle('active', state.palette === j));
  }

  function setForceMode(mode, quiet = false) {
    state.forceMode = mode;
    const m = FORCE_MODES[mode];
    $$('#forceSeg button').forEach((b) => b.classList.toggle('active', +b.dataset.mode === mode));
    $('#statMode').textContent = m.name;
    $('#tbForceLabel').textContent = m.name;
    $('#tbForce b').textContent = m.icon;
    if (!quiet) toast(`${m.icon} ${m.name}模式`, m.tip);
  }

  function setStyle(style, quiet = false) {
    state.style = style;
    $$('#styleSeg button').forEach((b) => b.classList.toggle('active', +b.dataset.style === style));
    if (!quiet) toast(`渲染风格 · ${STYLE_NAME[style]}`, '');
  }

  /* ---------------- 界面绑定 ---------------- */
  $$('#dock [data-shape]').forEach((b) => b.addEventListener('click', () => setShape(b.dataset.shape)));
  $('#btnPrev').addEventListener('click', () => stepShape(-1));
  $('#btnNext').addEventListener('click', () => stepShape(1));
  $('#btnTour').addEventListener('click', () => {
    state.autoTour = !state.autoTour;
    state.tourTimer = 0;
    const sw = $('.switch input[data-k=autoTour]');
    if (sw) sw.checked = state.autoTour;
    syncTourBtn();
    toast(state.autoTour ? '自动巡游 · 开' : '自动巡游 · 关', '');
  });

  const textInput = $('#textInput');
  textInput.value = state.text;
  $('#textForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = textInput.value.trim();
    if (!v) return;
    state.text = v;
    setShape('text');
    textInput.blur();
  });

  // 图片
  async function loadImage(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imageData = NB.shapes.image(engine.count, img);
      URL.revokeObjectURL(url);
      if (!imageData) return toast('这张图太暗了', '换一张明亮些或背景透明的图片试试');
      setShape('image');
    };
    img.src = url;
  }
  $('#btnImage').addEventListener('click', () => $('#fileInput').click());
  $('#fileInput').addEventListener('change', (e) => loadImage(e.target.files[0]));
  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragDepth++;
    document.body.classList.add('dragover');
  });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('dragleave', () => {
    if (--dragDepth <= 0) {
      dragDepth = 0;
      document.body.classList.remove('dragover');
    }
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    document.body.classList.remove('dragover');
    loadImage(e.dataTransfer.files[0]);
  });

  // 滑杆 & 开关
  $$('input[type=range][data-k]').forEach((inp) => {
    inp.addEventListener('input', () => {
      state[inp.dataset.k] = +inp.value;
      paintRange(inp);
    });
  });
  $$('.switch input[data-k]').forEach((inp) => {
    inp.addEventListener('change', () => {
      state[inp.dataset.k] = inp.checked;
      state.tourTimer = 0;
      if (inp.dataset.k === 'autoTour') syncTourBtn();
    });
  });

  // 控制台分栏
  $$('.panel-tabs button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      $$('.panel-tabs button').forEach((b) => b.classList.toggle('active', b === btn));
      $$('.tab-pane').forEach((p) => p.classList.toggle('active', p.dataset.pane === tab));
    });
  });

  // 配色板
  const palWrap = $('#palettes');
  PALETTES.forEach((p, i) => {
    const b = document.createElement('button');
    b.style.background = `linear-gradient(135deg, ${p.a}, ${p.b} 60%, ${p.c})`;
    b.innerHTML = `<span>${p.name}</span>`;
    b.addEventListener('click', () => {
      setPalette(i);
      state.autoPalette = false;
      const sw = $('.switch input[data-k=autoPalette]');
      if (sw) sw.checked = false;
    });
    palWrap.appendChild(b);
  });

  // 力场模式 / 渲染风格 / 粒子数
  $$('#forceSeg button').forEach((b) => b.addEventListener('click', () => setForceMode(+b.dataset.mode)));
  $$('#styleSeg button').forEach((b) => b.addEventListener('click', () => setStyle(+b.dataset.style)));
  $$('#countSeg button').forEach((b) => b.addEventListener('click', () => setCount(+b.dataset.count)));

  // 声音
  const soundToggle = $('#soundToggle');
  const btnSound = $('#btnSound');
  function syncSoundUi() {
    soundToggle.checked = !!audio.on;
    btnSound.textContent = audio.on ? '🔊' : '🔇';
    btnSound.classList.toggle('active', !!audio.on);
  }
  function toggleSound() {
    const on = audio.toggle();
    syncSoundUi();
    toast(on ? '音乐 · 开' : '音乐 · 关', on ? '由代码实时合成，每次都不一样' : '');
  }
  soundToggle.addEventListener('change', () => {
    if (soundToggle.checked !== audio.on) toggleSound();
  });
  btnSound.addEventListener('click', toggleSound);

  // 录制
  const fmtClock = (ms) => {
    const s = Math.floor(ms / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };
  recorder.onTick = ({ elapsed, bytes }) => {
    const t = fmtClock(elapsed);
    $('#tbRecordLabel').textContent = t;
    $('#recTime').textContent = t;
    $('#recSize').textContent = `${(bytes / 1048576).toFixed(1)} MB`;
  };
  recorder.onStop = ({ name, duration, hasAudio }) => {
    $('#tbRecord').classList.remove('recording');
    $('#tbRecordLabel').textContent = '录制';
    $('#recBadge').hidden = true;
    toast('已导出视频', `${name} · ${fmtClock(duration)}${hasAudio ? ' · 含音频' : ''}`);
  };
  function toggleRecord() {
    if (!NB.Recorder.isSupported()) {
      return toast('当前浏览器不支持录制', '请使用新版 Chrome / Edge / Firefox');
    }
    if (recorder.recording) {
      recorder.stop();
    } else {
      const ok = recorder.start({ fps: 60, bitrate: 8_000_000 });
      if (ok) {
        $('#tbRecord').classList.add('recording');
        $('#recBadge').hidden = false;
        toast('开始录制 WebM', audio.on ? '已混入实时生成式音乐 · 按 V 停止' : '静音视频 · 按 V 停止');
      }
    }
  }

  // 视角归位 & 重置
  function resetCamera() {
    cam.thetaT = 0.5;
    cam.phiT = CAM_PHI[state.shape] ?? 0.2;
    cam.zoomT = 1;
    if (state.shape === 'text' || state.shape === 'image') cam.textBase = Math.round(cam.theta / (Math.PI * 2)) * Math.PI * 2;
    toast('视角已归位', '');
  }
  function resetAll() {
    const keepCount = state.texW;
    Object.assign(state, DEFAULTS, { texW: keepCount });
    textInput.value = state.text;
    engine.clearTrail();
    cam.thetaT = 0.5;
    cam.phiT = CAM_PHI[state.shape] ?? 0.62;
    cam.zoomT = 1;
    syncControlsFromState();
    setShape(state.shape, { quiet: true });
    toast('参数已重置', '所有物理与光学滑杆已恢复默认');
  }

  // 顶部操作栏
  const panel = $('#panel');
  const tbPanel = $('#tbPanel');
  function setPanelOpen(open) {
    panel.classList.toggle('collapsed', !open);
    tbPanel.classList.toggle('active', open);
  }
  setPanelOpen(innerWidth >= 1180);

  $('#tbExplode').addEventListener('click', doExplode);
  $('#tbForce').addEventListener('click', () => setForceMode((state.forceMode + 1) % FORCE_MODES.length));
  $('#tbRecord').addEventListener('click', toggleRecord);
  $('#tbShot').addEventListener('click', () => (shotPending = true));
  $('#tbShare').addEventListener('click', copyShareUrl);
  $('#tbReset').addEventListener('click', resetAll);
  $('#tbHide').addEventListener('click', () => {
    document.body.classList.toggle('hide-ui');
    if (document.body.classList.contains('hide-ui')) toast('沉浸放映模式', '按 H 键恢复界面');
  });
  tbPanel.addEventListener('click', () => setPanelOpen(panel.classList.contains('collapsed')));

  $('#btnResetCam').addEventListener('click', resetCamera);
  $('#btnClearTrail').addEventListener('click', () => {
    engine.clearTrail();
    toast('已清空残影', '');
  });
  $('#btnShareLink').addEventListener('click', copyShareUrl);
  $('#btnResetAll').addEventListener('click', resetAll);

  /* ---------------- 预设与本地快照 ---------------- */
  const STORAGE_KEY = 'nebula.userPresets.v1';
  const SNAP_KEYS = ['shape', 'text', 'palette', 'style', 'forceMode', 'turb', 'spring', 'damping', 'noiseScale', 'mouse', 'explodeStr', 'bloom', 'exposure', 'size', 'trail', 'dof', 'focus', 'chroma', 'nebula', 'rotSpeed', 'pulseAmp', 'tourHold', 'autoPalette', 'autoTour', 'autoRotate'];

  function snapshotCurrent() {
    const cfg = {};
    SNAP_KEYS.forEach((k) => (cfg[k] = state[k]));
    cfg.cam = [Number(cam.theta.toFixed(3)), Number(cam.phi.toFixed(3)), Number(cam.zoom.toFixed(3))];
    return cfg;
  }

  function applyPreset(cfg, label) {
    if (!cfg) return;
    if ('palette' in cfg && !('autoPalette' in cfg)) state.autoPalette = false;
    SNAP_KEYS.forEach((k) => {
      if (k in cfg && k !== 'shape') state[k] = cfg[k];
    });
    if (cfg.text) textInput.value = cfg.text;
    engine.clearTrail();
    const hasCam = Array.isArray(cfg.cam) && cfg.cam.length === 3;
    if (hasCam) {
      cam.thetaT = cfg.cam[0];
      cam.phiT = cfg.cam[1];
      cam.zoomT = cfg.cam[2];
    }
    syncControlsFromState();
    setShape(cfg.shape || state.shape, { quiet: true, keepCam: hasCam });
    if (label) toast(`已应用 · ${label}`, INFO[state.shape] ? INFO[state.shape][1]() : '');
  }

  const builtinWrap = $('#builtinPresets');
  BUILTIN_PRESETS.forEach((p) => {
    const b = document.createElement('button');
    b.className = 'preset-card';
    b.innerHTML = `<b>${p.name}</b><small>${p.desc}</small>`;
    b.addEventListener('click', () => applyPreset(p.cfg, p.name));
    builtinWrap.appendChild(b);
  });

  function loadUserPresets() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }
  function saveUserPresets(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      toast('保存失败', '浏览器本地存储不可用或已满');
    }
  }
  function renderUserPresets() {
    const wrap = $('#userPresets');
    const list = loadUserPresets();
    wrap.innerHTML = '';
    if (!list.length) {
      wrap.innerHTML = '<div class="empty-tip">暂无自定义快照，调好参数后点击上方「保存」。</div>';
      return;
    }
    list.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'user-preset-item';
      const loadBtn = document.createElement('button');
      loadBtn.className = 'load';
      loadBtn.textContent = item.name;
      loadBtn.title = `加载快照「${item.name}」`;
      loadBtn.addEventListener('click', () => applyPreset(item.cfg, item.name));
      const delBtn = document.createElement('button');
      delBtn.className = 'del';
      delBtn.textContent = '×';
      delBtn.title = '删除快照';
      delBtn.addEventListener('click', () => {
        const next = loadUserPresets().filter((_, i) => i !== idx);
        saveUserPresets(next);
        renderUserPresets();
      });
      row.append(loadBtn, delBtn);
      wrap.appendChild(row);
    });
  }
  $('#savePresetForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('#presetName');
    const name = inp.value.trim() || `${LABEL[state.shape]}快照`;
    const list = loadUserPresets();
    list.unshift({ name, cfg: snapshotCurrent() });
    saveUserPresets(list.slice(0, 16));
    inp.value = '';
    inp.blur();
    renderUserPresets();
    toast('已保存快照', name);
  });
  renderUserPresets();

  syncControlsFromState();
  $('#statCount').textContent = `${fmt(engine.count)} 粒子`;
  $('#introCount').textContent = fmt(engine.count);

  /* ---------------- 开场 ---------------- */
  function enter(withSound) {
    if (document.body.classList.contains('live')) return;
    if (withSound && audio.start()) syncSoundUi();
    $('#intro').classList.add('gone');
    document.body.classList.add('live');
    setTimeout(() => $('#intro').remove(), 1400);
    explode = 4;
    const first = params.get('shape');
    const hasCam = params.has('cam');
    setShape(SHAPES.includes(first) ? first : 'text', { keepCam: hasCam });
    setTimeout(() => $('#hint').classList.add('faded'), 12000);
  }
  $('#btnStart').addEventListener('click', () => enter(true));
  $('#btnSilent').addEventListener('click', () => enter(false));

  const initShape = params.get('shape');
  setShape(SHAPES.includes(initShape) ? initShape : 'galaxy', { quiet: true, keepCam: params.has('cam') });
  if (params.has('autostart')) enter(false);

  /* ---------------- 主循环 ---------------- */
  let last = performance.now();
  let fpsAcc = 0;
  let fpsFrames = 0;
  let shotPending = false;
  let simArgsCache = null;
  let warm = Math.min(2000, parseInt(params.get('warm'), 10) || 0);
  const BPM = NB.AudioEngine.BPM;

  function frame(now) {
    const rawDt = (now - last) / 1000;
    last = now;
    const dt = Math.min(Math.max(rawDt, 0.0001), 1 / 30);
    state.time += dt;
    state.since += dt;

    // FPS
    fpsAcc += rawDt;
    fpsFrames++;
    if (fpsAcc > 0.5) {
      $('#statFps').textContent = `${Math.round(fpsFrames / fpsAcc)} FPS`;
      fpsAcc = 0;
      fpsFrames = 0;
    }

    // 自动巡游
    const live = document.body.classList.contains('live');
    if (live && state.autoTour) {
      state.tourTimer += dt;
      const hold = state.shape === 'text' || state.shape === 'image' ? state.tourHold + 2 : state.tourHold;
      if (state.tourTimer > hold) nextShape();
    }

    // 相机
    const facing = state.shape === 'text' || state.shape === 'image';
    if (!pointer.dragging && state.autoRotate) {
      if (facing) cam.thetaT = cam.textBase + Math.sin(state.time * Math.max(0.1, state.rotSpeed * 4)) * 0.18;
      else cam.thetaT += dt * state.rotSpeed;
    }
    const kc = 1 - Math.exp(-dt * 3.5);
    cam.theta += (cam.thetaT - cam.theta) * kc;
    cam.phi += (cam.phiT - cam.phi) * kc;
    cam.zoom += (cam.zoomT - cam.zoom) * kc;

    const aspect = engine.w / engine.h;
    const radius = 9.6 * Math.max(1, 1.3 / aspect) * cam.zoom;
    const cp = Math.cos(cam.phi);
    const eye = [radius * cp * Math.sin(cam.theta), radius * Math.sin(cam.phi), radius * cp * Math.cos(cam.theta)];
    const view = NB.mat4.lookAt(eye, [0, 0, 0], [0, 1, 0]);
    const fov = (50 * Math.PI) / 180;
    const proj = NB.mat4.perspective(fov, aspect, 0.1, 200);

    // 鼠标射线
    const v3 = NB.v3;
    const fwd = v3.norm(v3.scale(eye, -1));
    const right = v3.norm(v3.cross(fwd, [0, 1, 0]));
    const up = v3.cross(right, fwd);
    const tanH = Math.tan(fov / 2);
    const rayD = v3.norm(v3.add(fwd, v3.add(v3.scale(right, pointer.nx * tanH * aspect), v3.scale(up, pointer.ny * tanH))));

    const dn = Math.hypot(pointer.nx - pointer.lastNx, pointer.ny - pointer.lastNy) / dt;
    pointer.lastNx = pointer.nx;
    pointer.lastNy = pointer.ny;
    pointer.speed += (Math.min(dn, 8) - pointer.speed) * (1 - Math.exp(-dt * 10));
    const hover = live && pointer.inside && !pointer.dragging;
    const mouseForce = hover ? state.mouse * (1.5 + pointer.speed * 3.2) : 0;

    // 律动：有声音时跟随音乐，否则跟随虚拟节拍器
    let pulse = audio.pulse();
    if (pulse === null) {
      const beat = ((state.time * BPM) / 60 / 2) % 1;
      pulse = Math.exp(-beat * (120 / BPM) * 4) * 0.45;
    }

    // 配色平滑过渡
    const pal = PALETTES[state.palette];
    const kp = 1 - Math.exp(-dt * 2.5);
    ['a', 'b', 'c'].forEach((k) => {
      const t = hexToLin(pal[k]);
      for (let i = 0; i < 3; i++) colors[k][i] += (t[i] - colors[k][i]) * kp;
    });

    const N = engine.count;
    engine.step(simArgsCache = {
      time: state.time,
      dt,
      since: state.since,
      spring: state.spring,
      turb: state.turb,
      noiseScale: state.noiseScale,
      damping: state.damping,
      pulse,
      pulseAmp: state.shape === 'heart' ? Math.max(state.pulseAmp, 0.11) : state.pulseAmp,
      rayO: eye,
      rayD,
      mouseForce,
      mouseRadius: 0.95 * cam.zoom,
      mouseSwirl: mouseForce * 0.8,
      mouseMode: state.forceMode,
      impulse,
      impulseO: eye,
      impulseD: rayD,
      explode,
    });
    impulse = 0;
    explode = 0;
    if (warm > 0) {
      for (let i = 0; i < warm; i++) {
        state.time += 1 / 60;
        state.since += 1 / 60;
        engine.step({ ...simArgsCache, time: state.time, since: state.since, dt: 1 / 60, impulse: 0, explode: 0, mouseForce: 0, mouseSwirl: 0 });
      }
      warm = 0;
    }

    engine.render({
      proj,
      view,
      dt,
      style: state.style,
      size: 21 * state.size * (N >= 1048576 ? 0.72 : N <= 65536 ? 1.45 : 1),
      dpr: state.dpr,
      pulse,
      time: state.time,
      intensity: 0.11 * Math.sqrt(262144 / N),
      focusDist: state.focus,
      dof: state.dof,
      trail: state.trail,
      chromatic: state.chroma,
      nebula: state.nebula,
      colA: colors.a,
      colB: colors.b,
      colC: colors.c,
      bloom: state.bloom * 0.16,
      exposure: state.exposure,
      cam: [cam.theta, cam.phi],
    });

    if (shotPending) {
      shotPending = false;
      canvas.toBlob((b) => {
        if (!b) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = `nebula-${Date.now()}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        toast('已保存截图', a.download);
      });
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // 调试入口
  window.nebula = {
    engine,
    state,
    cam,
    setShape,
    setCount,
    setForceMode,
    setStyle,
    setPalette,
    applyPreset,
    buildShareUrl,
    resetAll,
    audio,
    recorder,
  };
})();
