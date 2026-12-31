/* NEBULA · GLSL ES 3.00 着色器
 *  - sim:      GPGPU 粒子物理（弹簧 + 无散度旋度噪声流场 + 四种鼠标力场 + 冲击波 + 爆炸）
 *  - particle: 从纹理读取位置，渲染星尘 / 星芒 / 棱镜粒子，并支持焦外景深散景
 *  - trail:    HDR 运动拖尾残影缓冲（max 合成避免静止粒子过曝）
 *  - down/up:  Dual-Kawase 多级泛光
 *  - comp:     可调色差 + 三色星云背景 + 视差星空 + ACES 色调映射 + 暗角 + 胶片颗粒
 */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});

  // 带解析梯度的 3D Simplex 噪声（基于 Ashima Arts / Stefan Gustavson, MIT）
  const NOISE = /* glsl */ `
vec3 mod289(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 mod289(vec4 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 permute(vec4 x){ return mod289(((x*34.0)+10.0)*x); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v, out vec3 gradient){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g  = step(x0.yzx, x0.xyz);
  vec3 l  = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j  = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x  = x_ * ns.x + ns.yyyy;
  vec4 y  = y_ * ns.x + ns.yyyy;
  vec4 h  = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m  = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  vec4 m2 = m * m;
  vec4 m4 = m2 * m2;
  vec4 pdotx = vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3));
  vec4 temp = m2 * m * pdotx;
  gradient = -8.0 * (temp.x * x0 + temp.y * x1 + temp.z * x2 + temp.w * x3);
  gradient += m4.x * p0 + m4.y * p1 + m4.z * p2 + m4.w * p3;
  gradient *= 42.0;
  return 42.0 * dot(m4, pdotx);
}

// 两个噪声梯度的叉积 —— 无散度流场（粒子不会聚团，像流体一样流动）
vec3 flowField(vec3 p){
  vec3 g1, g2;
  snoise(p, g1);
  snoise(p + vec3(31.416, -47.853, 12.793), g2);
  return cross(g1, g2);
}
`;

  const quadVS = /* glsl */ `#version 300 es
out vec2 vUv;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  const simFS = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D uPos;
uniform sampler2D uVel;
uniform sampler2D uTarget;

uniform float uTime, uDt, uSince;
uniform float uSpring, uTurb, uNoiseScale, uDamping, uPulse, uPulseAmp;
uniform vec3  uRayO, uRayD;
uniform float uMouseForce, uMouseRadius, uMouseSwirl;
uniform int   uMouseMode;
uniform float uImpulse;
uniform vec3  uImpulseO, uImpulseD;
uniform float uExplode;

layout(location = 0) out vec4 oPos;
layout(location = 1) out vec4 oVel;

${NOISE}

float hash11(float n){ return fract(sin(n) * 43758.5453123); }

void main(){
  ivec2 id = ivec2(gl_FragCoord.xy);
  vec4 P = texelFetch(uPos, id, 0);
  vec4 V = texelFetch(uVel, id, 0);
  vec4 T = texelFetch(uTarget, id, 0);

  vec3 p = P.xyz;
  vec3 v = V.xyz;
  float seed = P.w;

  // 目标随音乐律动"呼吸"
  vec3 target = T.xyz * (1.0 + uPulse * uPulseAmp);

  // 每个粒子错峰启动，形成流动的过渡
  float delay = seed * 0.9;
  float ramp = smoothstep(delay, delay + 0.9, uSince);

  vec3 toT = target - p;
  float d = length(toT);
  vec3 acc = toT * uSpring * (0.7 + 0.6 * seed) * ramp;

  // 流场：过渡期强烈，稳定后只留下微微的闪烁
  vec3 f = flowField(p * uNoiseScale + vec3(0.0, uTime * 0.05, uTime * 0.03));
  float chaos = mix(1.0, 0.012, ramp) + smoothstep(0.5, 3.0, d) * 0.5;
  acc += f * uTurb * chaos;

  // 鼠标射线力场：0 斥力旋涡 / 1 黑洞引力 / 2 涡旋龙卷 / 3 波纹震荡
  if (uMouseForce > 0.0001) {
    vec3 rel = p - uRayO;
    vec3 off = rel - uRayD * dot(rel, uRayD);
    float r = length(off);
    vec3 n = off / (r + 1e-4);
    vec3 tang = cross(uRayD, n);
    float r2 = r * r;
    float mr2 = max(0.04, uMouseRadius * uMouseRadius);

    if (uMouseMode == 1) {
      // 黑洞引力：向射线聚拢并绕轴旋转，核心处软缓冲避免坍缩成奇点
      float fallA = exp(-r2 / (mr2 * 3.8));
      float core = smoothstep(0.08, 0.45, r) - (1.0 - smoothstep(0.0, 0.22, r)) * 0.65;
      acc += -n * fallA * uMouseForce * 1.55 * core + tang * fallA * (uMouseSwirl * 1.4 + uMouseForce * 0.7);
    } else if (uMouseMode == 2) {
      // 涡旋龙卷：强烈切向缠绕 + 轻微向心约束
      float fallV = exp(-r2 / (mr2 * 3.0));
      acc += tang * fallV * uMouseForce * 2.1 - n * fallV * uMouseForce * 0.28 * smoothstep(0.28, 1.4, r);
    } else if (uMouseMode == 3) {
      // 波纹震荡：向外扩散的同心驻波推拉
      float fallW = exp(-r2 / (mr2 * 6.5));
      float wave = sin(r * 5.2 - uTime * 8.2);
      acc += n * fallW * wave * uMouseForce * 1.75 + tang * fallW * uMouseSwirl * 0.25;
    } else {
      // 斥力旋涡：经典推开 + 卷入旋涡
      float fall = exp(-r2 / mr2);
      acc += n * fall * uMouseForce + tang * fall * uMouseSwirl;
    }
  }

  // 点击冲击波（引力模式下改为向心脉冲）
  if (uImpulse > 0.0) {
    vec3 rel2 = p - uImpulseO;
    vec3 off2 = rel2 - uImpulseD * dot(rel2, uImpulseD);
    float r2 = length(off2);
    float dirSign = (uMouseMode == 1) ? -0.75 : 1.0;
    v += (off2 / (r2 + 1e-4)) * dirSign * uImpulse * exp(-r2 * r2 / 2.8) * (0.6 + 0.8 * seed);
  }

  // 全局爆炸
  if (uExplode > 0.0) {
    vec3 jitter = vec3(hash11(seed * 91.7), hash11(seed * 13.1), hash11(seed * 47.3)) - 0.5;
    vec3 dir = normalize(p + jitter * 0.6 + 1e-4);
    v += dir * uExplode * (0.4 + 1.2 * seed);
  }

  v += acc * uDt;
  v *= exp(-uDamping * uDt);
  p += v * uDt;

  oPos = vec4(p, seed);
  oVel = vec4(v, length(v));
}`;

  const particleVS = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D uPos;
uniform sampler2D uVel;
uniform mat4 uProj, uView;
uniform int uTexW, uStyle;
uniform float uSize, uDpr, uPulse, uTime, uIntensity;
uniform float uFocusDist, uDof;
uniform vec3 uColA, uColB, uColC;

out vec3 vColor;
out float vCoc;

vec3 prismHue(float t){
  return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
}

void main(){
  int id = gl_VertexID;
  ivec2 uv = ivec2(id % uTexW, id / uTexW);
  vec4 P = texelFetch(uPos, uv, 0);
  vec4 V = texelFetch(uVel, uv, 0);

  vec4 mv = uView * vec4(P.xyz, 1.0);
  gl_Position = uProj * mv;

  float seed = P.w;
  float depth = max(-mv.z, 0.15);
  float baseSz = uSize * uDpr * (0.45 + seed * seed * 1.6) * (1.0 + uPulse * 0.45) / depth;

  if (uStyle == 1) {
    // 星芒模式：亮星放大以呈现十字衍射光芒
    baseSz *= (seed > 0.965 ? 2.2 : 0.92);
  } else if (uStyle == 2) {
    // 棱镜模式：更锐利细密
    baseSz *= 0.88;
  }

  // 景深散景（Circle of Confusion）
  float coc = clamp(abs(depth - uFocusDist) * uDof * 0.22, 0.0, 1.0);
  vCoc = coc;
  float sz = baseSz * (1.0 + coc * 3.1);
  float ps = clamp(sz, 1.0, 64.0 * uDpr);
  gl_PointSize = ps;

  float speed = V.w;
  float k = fract(seed * 3.17 + P.y * 0.08 + uTime * 0.015);
  vec3 c = mix(uColA, uColB, smoothstep(0.15, 0.85, abs(k * 2.0 - 1.0)));
  // 从中心向外传播的色彩能量波
  float wave = 0.5 + 0.5 * sin(length(P.xyz) * 1.3 - uTime * 0.7 + seed * 0.8);
  c = mix(c, uColC, pow(wave, 3.0) * 0.45);
  c = mix(c, uColC, smoothstep(0.8, 5.0, speed));

  if (uStyle == 2) {
    // 棱镜虹彩：随空间坐标、速度与时间色散漂移
    vec3 irid = prismHue(length(P.xyz) * 0.14 + speed * 0.12 + seed * 0.35 + uTime * 0.04);
    c = mix(c, irid * 1.25, 0.52 + 0.25 * smoothstep(0.4, 3.5, speed));
  }

  // 少量"亮星"闪烁
  float sparkle = step(0.985, seed) * (0.6 + 0.4 * sin(uTime * 3.0 + seed * 500.0));
  c += sparkle * (uStyle == 1 ? 2.4 : 1.6);

  // 小于 1px 的粒子与焦外大光斑都做面积能量补偿，防止过曝或闪烁
  float fix = clamp(sz / ps, 0.0, 1.0);
  float bokehDim = 1.0 / (1.0 + coc * coc * 9.5);
  vColor = c * uIntensity * (0.7 + 0.6 * uPulse) * mix(0.25, 1.0, fix * fix) * bokehDim;
}`;

  const particleFS = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
uniform int uStyle;
in vec3 vColor;
in float vCoc;
out vec4 o;
void main(){
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float r = sqrt(r2);

  float aSharp;
  if (uStyle == 1) {
    // 星芒：锐利核 + 十字衍射光线
    float core = exp(-r2 * 10.0);
    float spX = exp(-abs(c.y) * 16.0 - abs(c.x) * 2.8);
    float spY = exp(-abs(c.x) * 16.0 - abs(c.y) * 2.8);
    aSharp = (core + (spX + spY) * 0.65) * smoothstep(1.0, 0.45, r);
  } else if (uStyle == 2) {
    // 棱镜：星钻感高对比亮点
    float core = max(exp(-r2 * 6.5) - 0.02, 0.0);
    float diamond = exp(-(abs(c.x) + abs(c.y)) * 5.2) * 0.35;
    aSharp = core + diamond;
  } else {
    // 星尘：柔和的高斯光点
    aSharp = max(exp(-r2 * 3.5) - 0.03, 0.0);
  }

  // 焦外光斑：带轻微亮边的圆润散景圈
  float disc = smoothstep(1.0, 0.72, r);
  float rim = 0.60 + 0.40 * smoothstep(0.42, 0.85, r);
  float aBokeh = disc * rim * 0.88;

  float a = mix(aSharp, aBokeh, smoothstep(0.0, 0.72, vCoc));
  o = vec4(vColor * a, 1.0);
}`;

  const trailFS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uScene;
uniform sampler2D uPrev;
uniform float uDecay;
void main(){
  vec3 cur = texture(uScene, vUv).rgb;
  // 微小底噪阈值保证衰减最终归零，不留浮点残影
  vec3 prev = max(texture(uPrev, vUv).rgb * uDecay - 0.0005, vec3(0.0));
  o = vec4(max(cur, prev), 1.0);
}`;

  const downFS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uTexel;
void main(){
  vec2 h = uTexel;
  vec3 s = texture(uTex, vUv).rgb * 4.0;
  s += texture(uTex, vUv + vec2(-h.x, -h.y)).rgb;
  s += texture(uTex, vUv + vec2( h.x, -h.y)).rgb;
  s += texture(uTex, vUv + vec2(-h.x,  h.y)).rgb;
  s += texture(uTex, vUv + vec2( h.x,  h.y)).rgb;
  o = vec4(min(s / 8.0, vec3(64.0)), 1.0);
}`;

  const upFS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uTexel;
void main(){
  vec2 h = uTexel;
  vec3 s = texture(uTex, vUv + vec2(-2.0*h.x, 0.0)).rgb
         + texture(uTex, vUv + vec2( 2.0*h.x, 0.0)).rgb
         + texture(uTex, vUv + vec2(0.0, -2.0*h.y)).rgb
         + texture(uTex, vUv + vec2(0.0,  2.0*h.y)).rgb;
  s += 2.0 * (texture(uTex, vUv + vec2(-h.x,  h.y)).rgb
            + texture(uTex, vUv + vec2( h.x,  h.y)).rgb
            + texture(uTex, vUv + vec2( h.x, -h.y)).rgb
            + texture(uTex, vUv + vec2(-h.x, -h.y)).rgb);
  o = vec4(s / 12.0, 1.0);
}`;

  const compFS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uBloomStr, uExposure, uTime, uChromatic, uNebula;
uniform vec2 uRes, uCam;
uniform vec3 uColA, uColB, uColC;

float hash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p){
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return s;
}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

void main(){
  vec2 uv = vUv;
  vec2 dc = uv - 0.5;

  // 可调径向色差
  float ca = dot(dc, dc) * 0.012 * uChromatic;
  vec3 col;
  col.r = texture(uScene, uv - dc * ca).r;
  col.g = texture(uScene, uv).g;
  col.b = texture(uScene, uv + dc * ca).b;

  col += texture(uBloom, uv).rgb * uBloomStr;

  // 三色星云背景（随相机视差缓慢移动）
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  if (uNebula > 0.001) {
    vec2 q = dc * asp * 1.6 + uCam * vec2(0.35, 0.25);
    float n  = fbm(q * 1.3 + vec2(uTime * 0.01, 0.0));
    float n2 = fbm(q * 2.1 - vec2(0.0, uTime * 0.012) + n);
    vec3 neb = mix(uColA, uColB, n2);
    neb = mix(neb, uColC, pow(max(n * n2, 0.0), 3.0) * 0.35);
    neb *= pow(max(n * n2, 0.0), 2.2) * 0.25 * uNebula;
    col += neb * (1.0 - smoothstep(0.15, 0.95, length(dc * asp * 0.8)));
  }

  // 双层视差星空（无周期哈希 + 随机格内偏移，避免规则点阵）
  vec3 stars = vec3(0.0);
  vec2 sp1 = gl_FragCoord.xy + uCam * uRes.y * 0.32;
  vec2 c1 = floor(sp1 / 4.0);
  vec2 r1 = hash22(c1);
  float h1 = hash(c1 + 19.7);
  vec2 f1 = fract(sp1 / 4.0) - 0.5 - (r1 - 0.5) * 0.5;
  float st1 = smoothstep(0.9965, 1.0, h1) * smoothstep(0.45, 0.0, length(f1));
  float tw1 = 0.55 + 0.45 * sin(uTime * (1.0 + h1 * 3.0) + h1 * 80.0);
  stars += mix(vec3(0.76, 0.85, 1.0), vec3(1.0, 0.92, 0.82), r1.x) * st1 * tw1 * 1.35;

  vec2 sp2 = gl_FragCoord.xy + uCam * uRes.y * 0.14 + vec2(317.0, 193.0);
  vec2 c2 = floor(sp2 / 7.0);
  vec2 r2 = hash22(c2 + 73.1);
  float h2 = hash(c2 + 101.3);
  vec2 f2 = fract(sp2 / 7.0) - 0.5 - (r2 - 0.5) * 0.6;
  float st2 = smoothstep(0.994, 1.0, h2) * smoothstep(0.32, 0.0, length(f2));
  float tw2 = 0.6 + 0.4 * sin(uTime * (0.7 + h2 * 2.2) + h2 * 53.0);
  stars += vec3(0.78, 0.84, 1.0) * st2 * tw2 * 0.65;
  col += stars;

  col = aces(col * uExposure);
  col *= 1.0 - dot(dc, dc) * 1.1;
  col = pow(col, vec3(1.0 / 2.2));
  col += (hash(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * (3.0 / 255.0);
  o = vec4(col, 1.0);
}`;

  NB.shaders = { quadVS, simFS, particleVS, particleFS, trailFS, downFS, upFS, compFS };
})();
