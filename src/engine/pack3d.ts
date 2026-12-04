import { TAU, rgba } from './prng.ts';
import { MOUTH_COLORS, PACK_GLOW, mobileRender, reducedMotion } from './fx.ts';

const PACK_VS = `
attribute vec3 aP;
uniform mat3 uM;uniform float uTear,uPass,uFly,uAspect,uKappa,uScale;
varying vec2 vUV;varying float vSide,vTheta;
const float HH=1.4423;const float V0=.118;
float pillow(vec2 uv){float x=abs(uv.x*2.-1.);float fu=pow(max(1.-x*x*x,0.),.7);float gv=smoothstep(.085,.22,uv.y)*smoothstep(.915,.78,uv.y);return .17*fu*gv+.004;}
void main(){
  vec2 uv=aP.xy;
  vec3 p=vec3(uv.x*2.-1.,(1.-2.*uv.y)*HH,aP.z*pillow(uv));
  float th=0.;
  if(uPass>.5){
    float px=uTear*2.-1.,yl=(1.-2.*V0)*HH,d=max(0.,px-p.x),k=max(uKappa,.001),h=p.y-yl;
    th=k*d;
    if(d>0.){p.xy=vec2(px,yl)+vec2(-sin(th)/k,(1.-cos(th))/k)+h*vec2(sin(th),cos(th));p.z+=d*.24;}
    p.xy+=uFly*vec2(1.5,2.4);p.z+=uFly*.9;
  }
  vTheta=th;vUV=uv;vSide=aP.z;
  vec3 q=uM*(p*uScale);
  float w=9.-q.z;
  gl_Position=vec4(q.x*4.333/uAspect,q.y*4.333,-q.z*.3,w);
}`;

const PACK_FS = `
precision highp float;
uniform sampler2D uTex,uTexB;uniform mat3 uM;uniform float uTear,uPass,uTime,uAlpha;uniform vec3 uGlow;
varying vec2 vUV;varying float vSide,vTheta;
const float HH=1.4423;const float V0=.118;
float tri(float x){return abs(fract(x)-.5)*2.;}
float pillow(vec2 uv){float x=abs(uv.x*2.-1.);float fu=pow(max(1.-x*x*x,0.),.7);float gv=smoothstep(.085,.22,uv.y)*smoothstep(.915,.78,uv.y);return .17*fu*gv+.004;}
float height(vec2 uv,float side){
  float h=pillow(uv);
  float seal=1.-smoothstep(.083,.092,uv.y)*smoothstep(.917,.908,uv.y);
  h+=seal*.0055*sin(uv.x*276.46);
  float dS=min(abs(uv.y-.09),abs(uv.y-.91));
  h+=(1.-seal)*.0024*sin(uv.x*58.+sin(uv.y*9.)*1.6)*exp(-dS*11.);
  h+=.0032*sin(uv.x*7.+uv.y*5.+sin(uv.y*11.)*2.);
  if(side>0.){
    vec2 em=(vec2(uv.x*2.-1.,(1.-2.*uv.y)*HH)-vec2(0.,.18))/.52;
    float r2=dot(em,em);
    if(r2<1.)h+=.042*(1.-r2);
  }
  return h;
}
void main(){
  vec2 uv=vUV;
  float zz=.011*tri(uv.x*26.);
  if(uv.y<zz||uv.y>1.-zz)discard;
  float jag=V0+.008*(tri(uv.x*23.7)-.5)+.005*(tri(uv.x*61.3+.3)-.5);
  bool strip=uv.y<jag;
  if(uPass<.5){if(strip&&uv.x<uTear)discard;}else{if(!strip||uv.x>uTear)discard;}
  float e=.0022;
  float hx=(height(uv+vec2(e,0.),vSide)-height(uv-vec2(e,0.),vSide))/(4.*e);
  float hy=-(height(uv+vec2(0.,e),vSide)-height(uv-vec2(0.,e),vSide))/(4.*e*HH);
  vec3 N=normalize(vec3(-hx,-hy,1.));
  if(uPass>.5){float c=cos(vTheta),s=sin(vTheta);N.xy=vec2(N.x*c+N.y*s,-N.x*s+N.y*c);}
  if(vSide<0.)N=-N;
  vec3 Nw=normalize(uM*N);
  bool inner=Nw.z<0.;
  if(inner)Nw=-Nw;
  vec3 alb=vSide>0.?texture2D(uTex,uv).rgb:texture2D(uTexB,vec2(1.-uv.x,uv.y)).rgb;
  vec3 L1=normalize(vec3(-.5,.75,.8)),L2=normalize(vec3(.75,.15,.5)),V=vec3(0.,0.,1.);
  float diff=.52+.48*max(dot(Nw,L1),0.)+.14*max(dot(Nw,L2),0.);
  float sp=pow(max(dot(Nw,normalize(L1+V)),0.),68.)*1.12+pow(max(dot(Nw,normalize(L2+V)),0.),22.)*.24;
  vec3 R=reflect(-V,Nw);
  float env=pow(.5+.5*sin(R.y*7.+R.x*3.5+1.2),7.)*.28+pow(.5+.5*sin(R.x*5.-R.y*2.+3.),10.)*.13;
  float fres=pow(1.-Nw.z,3.);
  vec3 col=alb*diff+(sp+env)*vec3(1.,.97,.92)+fres*vec3(.65,.74,1.)*.36;
  if(inner)col=vec3(.74,.76,.9)*(.3+.45*diff)+uGlow*.78+sp*.32;
  float edge=smoothstep(.0055,.0,abs(uv.y-jag))*step(uv.x,uTear+.004);
  col=mix(col,vec3(.96,.95,1.),edge*.85);
  gl_FragColor=vec4(col*uAlpha,uAlpha);
}`;

export type PackLabelPainter = (canvas: HTMLCanvasElement, back: boolean, flatMode: boolean, packKey: string) => void;

let labelPainter: PackLabelPainter = () => {};
let getActiveScreen: () => string = () => 'home';
let isGrippingOrOpening: () => boolean = () => false;
let getTearProgress: () => number = () => 0;
let getGlowTier: () => number = () => 0;
let stageEl: HTMLElement | null = null;
let pouchEl: HTMLElement | null = null;
let ribbonsCanvas: HTMLCanvasElement | null = null;

export function configurePack3dHooks(opts: {
  painter: PackLabelPainter;
  getScreen: () => string;
  isBusy: () => boolean;
  getProgress: () => number;
  getGlowTier: () => number;
  stage: HTMLElement;
  pouch: HTMLElement;
  ribbons: HTMLCanvasElement;
}): void {
  labelPainter = opts.painter;
  getActiveScreen = opts.getScreen;
  isGrippingOrOpening = opts.isBusy;
  getTearProgress = opts.getProgress;
  getGlowTier = opts.getGlowTier;
  stageEl = opts.stage;
  pouchEl = opts.pouch;
  ribbonsCanvas = opts.ribbons;
}

function lruPut<K, V>(map: Map<K, V>, key: K, value: V, limit: number, dispose?: (old: V) => void): V {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  while (map.size > limit) {
    const k = map.keys().next().value as K;
    const old = map.get(k)!;
    map.delete(k);
    dispose?.(old);
  }
  return value;
}

function lruGet<K, V>(map: Map<K, V>, key: K): V | undefined {
  if (!map.has(key)) return undefined;
  const v = map.get(key)!;
  map.delete(key);
  map.set(key, v);
  return v;
}

export const pack3d = {
  packKey: 'base:1',
  ok: false,
  gl: null as WebGLRenderingContext | null,
  canvas: null as HTMLCanvasElement | null,
  fallback: null as HTMLImageElement | null,
  u: {} as Record<string, WebGLUniformLocation | null>,
  tex: [] as WebGLTexture[],
  face: 0,
  spin: 1,
  fly: 0,
  flyStart: 0,
  glow: [0.32, 0.48, 1.0] as [number, number, number],
  last: 0,
  raf: 0,
  count: 0,
  active: 0,
  drawn: 0,
  mouthDirty: false,
};

const packLabels = new Map<string, [HTMLCanvasElement, HTMLCanvasElement]>();
const packThumbs = new Map<string, string>();

export function clearPackArtCaches(): void {
  packLabels.clear();
  packThumbs.clear();
  miniCache.clear();
  if (miniPack.gl) {
    for (const pair of miniPack.tex.values()) {
      for (const t of pair) miniPack.gl.deleteTexture(t);
    }
  }
  miniPack.tex.clear();
}

function paintLabelSquare(square: HTMLCanvasElement, back: boolean, key = pack3d.packKey): void {
  const label = document.createElement('canvas');
  label.width = Math.round(square.width * 0.8125);
  label.height = Math.round(square.width * 1.171875);
  labelPainter(label, back, false, key);
  square.getContext('2d')!.drawImage(label, 0, 0, square.width, square.height);
}

export function packLabelPair(key: string): [HTMLCanvasElement, HTMLCanvasElement] {
  let pair = lruGet(packLabels, key);
  if (!pair) {
    const front = document.createElement('canvas');
    const back = document.createElement('canvas');
    front.width = front.height = 1024;
    back.width = back.height = 1024;
    paintLabelSquare(front, false, key);
    paintLabelSquare(back, true, key);
    pair = [front, back];
    lruPut(packLabels, key, pair, mobileRender ? 5 : 8);
  }
  return pair;
}

export function packThumb(key: string): string {
  let url = lruGet(packThumbs, key);
  if (!url) {
    const c = document.createElement('canvas');
    c.width = 312;
    c.height = 450;
    labelPainter(c, false, true, key);
    url = c.toDataURL();
    lruPut(packThumbs, key, url, mobileRender ? 18 : 36);
  }
  return url;
}

export function uploadPackTexture(gl: WebGLRenderingContext, tex: WebGLTexture, source: TexImageSource): void {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

export function showPackFallback(): void {
  const c = pack3d.canvas;
  if (!c) return;
  if (!pack3d.fallback) {
    const img = document.createElement('img');
    img.className = 'pack-fallback';
    img.alt = '';
    c.insertAdjacentElement('afterend', img);
    pack3d.fallback = img;
  }
  pack3d.fallback.src = packThumb(pack3d.packKey);
  pack3d.fallback.hidden = false;
  c.style.visibility = 'hidden';
}

export function hidePackFallback(): void {
  if (pack3d.fallback) {
    pack3d.fallback.remove();
    pack3d.fallback = null;
  }
  if (pack3d.canvas) pack3d.canvas.style.visibility = '';
}

export function paintPackTextures(): void {
  if (!pack3d.ok || !pack3d.gl) {
    if (pack3d.fallback) showPackFallback();
    return;
  }
  const gl = pack3d.gl;
  const pair = packLabelPair(pack3d.packKey);
  pair.forEach((c, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    uploadPackTexture(gl, pack3d.tex[i], c);
  });
}

function buildMeshVerts(nu: number, nv: number): Float32Array {
  const verts: number[] = [];
  for (const side of [1, -1]) {
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const u0 = i / nu, u1 = (i + 1) / nu;
        const v0 = j / nv, v1 = (j + 1) / nv;
        verts.push(u0, v0, side, u1, v0, side, u1, v1, side, u0, v0, side, u1, v1, side, u0, v1, side);
      }
    }
  }
  return new Float32Array(verts);
}

function createFoilProgram(gl: WebGLRenderingContext): WebGLProgram {
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || 'Shader compile error');
    }
    return sh;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, PACK_VS));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, PACK_FS));
  gl.bindAttribLocation(prog, 0, 'aP');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || 'Program link error');
  }
  return prog;
}

const UNIFORM_NAMES = ['uM', 'uTear', 'uPass', 'uFly', 'uAspect', 'uKappa', 'uScale', 'uTime', 'uAlpha', 'uGlow', 'uTex', 'uTexB'];

export function initPack3d(canvas: HTMLCanvasElement): boolean {
  pack3d.canvas = canvas;
  try {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) return false;
    const prog = createFoilProgram(gl);
    gl.useProgram(prog);
    const verts = buildMeshVerts(44, 72);
    pack3d.count = verts.length / 3;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    pack3d.u = {};
    for (const name of UNIFORM_NAMES) pack3d.u[name] = gl.getUniformLocation(prog, name);
    pack3d.tex = [gl.createTexture()!, gl.createTexture()!];
    gl.uniform1i(pack3d.u.uTex, 0);
    gl.uniform1i(pack3d.u.uTexB, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    pack3d.gl = gl;
    pack3d.ok = true;
    paintPackTextures();
    if (!(canvas as unknown as { _recoverBound?: boolean })._recoverBound) {
      (canvas as unknown as { _recoverBound?: boolean })._recoverBound = true;
      canvas.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        pack3d.ok = false;
        showPackFallback();
      });
      canvas.addEventListener('webglcontextrestored', () => {
        if (initPack3d(canvas)) {
          hidePackFallback();
          wakePack();
        }
      });
    }
    return true;
  } catch {
    pack3d.ok = false;
    return false;
  }
}

function sizePack3d(): void {
  if (!pack3d.ok || !pack3d.canvas) return;
  const c = pack3d.canvas;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(c.clientWidth * dpr);
  const h = Math.round(c.clientHeight * dpr);
  if (w && h && (c.width !== w || c.height !== h)) {
    c.width = w;
    c.height = h;
  }
}

export function setPackGlowForTier(tier: number): void {
  pack3d.glow = PACK_GLOW[tier] ?? PACK_GLOW[0];
}

function drawPack3d(now: number): void {
  const gl = pack3d.gl;
  const u = pack3d.u;
  const c = pack3d.canvas;
  if (!gl || !c) return;
  sizePack3d();
  if (!c.width || !c.height) return;
  const progress = getTearProgress();
  const t = now / 1000;
  const dt = Math.min(0.05, Math.max(0, (now - pack3d.last) / 1000));
  pack3d.last = now;
  const still = reducedMotion.matches;
  const target = isGrippingOrOpening() || progress > 0 ? 1 : 0;
  pack3d.face += (target - pack3d.face) * (still ? 1 : 1 - Math.exp(-dt * 11));
  pack3d.spin *= still ? 0 : Math.exp(-dt * 3.4);
  if (pack3d.spin < 0.001) pack3d.spin = 0;
  const loose = 1 - pack3d.face;
  const yaw = (still ? 0 : 0.44 * Math.sin(t * 0.85)) * loose - 6.2 * pack3d.spin * pack3d.spin;
  const pitch = (still ? 0 : 0.09 * Math.sin(t * 0.6 + 1) - 0.05) * loose;
  const roll = -0.07 * loose;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cx = Math.cos(pitch), sx = Math.sin(pitch);
  const cz = Math.cos(roll), sz = Math.sin(roll);
  const m = [
    cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz,
    -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz,
    sy * cx, -sx, cy * cx,
  ];
  pack3d.fly = pack3d.flyStart ? Math.min(1, Math.pow((now - pack3d.flyStart) / 430, 1.4)) : 0;
  gl.viewport(0, 0, c.width, c.height);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(u.uM, false, m);
  gl.uniform1f(u.uAspect, c.width / c.height);
  gl.uniform1f(u.uTear, progress);
  gl.uniform1f(u.uKappa, 0.55 + 1.25 * progress);
  gl.uniform1f(u.uScale, 1 - 0.45 * pack3d.spin);
  gl.uniform1f(u.uTime, t);
  const shine = Math.min(1, progress * 3);
  gl.uniform3f(u.uGlow, pack3d.glow[0] * shine, pack3d.glow[1] * shine, pack3d.glow[2] * shine);
  gl.uniform1f(u.uPass, 0);
  gl.uniform1f(u.uFly, 0);
  gl.uniform1f(u.uAlpha, 1);
  gl.drawArrays(gl.TRIANGLES, 0, pack3d.count);
  if (progress > 0 && pack3d.fly < 1) {
    gl.uniform1f(u.uPass, 1);
    gl.uniform1f(u.uFly, pack3d.fly);
    gl.uniform1f(u.uAlpha, 1 - pack3d.fly);
    gl.drawArrays(gl.TRIANGLES, 0, pack3d.count);
  }
}

interface MouthMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: string;
  star: boolean;
}

let mouthMotes: MouthMote[] = [];
let moteLast = 0;
let moteBurst = 0;

export function clearMouthFx(): void {
  mouthMotes.length = 0;
  pack3d.mouthDirty = false;
  if (!ribbonsCanvas) return;
  const ctx = ribbonsCanvas.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, ribbonsCanvas.width, ribbonsCanvas.height);
  ribbonsCanvas.width = ribbonsCanvas.height = 1;
}

function drawMouthLight(now: number): void {
  if (!ribbonsCanvas || !pouchEl) return;
  const c = ribbonsCanvas;
  const ctx = c.getContext('2d')!;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(c.clientWidth * dpr);
  const h = Math.round(c.clientHeight * dpr);
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, c.clientWidth, c.clientHeight);
  const progress = getTearProgress();
  const dt = Math.min(0.05, Math.max(0, (now - moteLast) / 1000));
  moteLast = now;
  if (reducedMotion.matches || (progress <= 0 && !mouthMotes.length)) return;
  const box = c.getBoundingClientRect();
  const pr = pouchEl.getBoundingClientRect();
  const colors = MOUTH_COLORS[getGlowTier()] ?? MOUTH_COLORS[0];
  const burst = pack3d.flyStart ? Math.min(1, (now - pack3d.flyStart) / 420) : 0;
  const eb = 1 - Math.pow(1 - burst, 3);
  const x0 = pr.x - box.x + pr.width * 0.04;
  const x1 = pr.x - box.x + pr.width * Math.max(0.1, progress * 0.97);
  const y = pr.y - box.y + pr.height * 0.135;

  if (progress > 0) {
    const shine = Math.min(1, progress * 3) * (1 - burst * 0.5);
    const raysCount = 11;
    const span = x1 - x0;
    for (let i = 0; i < raysCount; i++) {
      const f = (i + 0.5) / raysCount;
      const bx = x0 + span * f;
      const color = colors[i % colors.length];
      const angle = -Math.PI / 2 + (f - 0.5) * (0.55 + eb * 1.5) + Math.sin(now * 0.0014 + i * 2.1) * 0.07;
      const length = pr.height * (0.3 + 0.55 * progress) * (1 + 0.25 * Math.sin(now * 0.003 + i * 1.7)) + eb * innerHeight * 0.9;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const near = (span / raysCount) * 0.6;
      const far = near + length * (0.07 + eb * 0.05);
      const g = ctx.createLinearGradient(bx, y, bx + dx * length, y + dy * length);
      g.addColorStop(0, rgba(color, 0.62 * shine));
      g.addColorStop(0.35, rgba(color, 0.3 * shine));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx + dy * near, y - dx * near);
      ctx.lineTo(bx + dx * length + dy * far, y + dy * length - dx * far);
      ctx.lineTo(bx + dx * length - dy * far, y + dy * length + dx * far);
      ctx.lineTo(bx - dy * near, y + dx * near);
      ctx.closePath();
      ctx.fill();
    }
    const cxm = (x0 + x1) / 2;
    const glow = ctx.createRadialGradient(cxm, y, 0, cxm, y, span * 0.7 + 20);
    glow.addColorStop(0, `rgba(255,255,255,${0.9 * shine})`);
    glow.addColorStop(0.3, rgba(colors[0], 0.5 * shine));
    glow.addColorStop(1, rgba(colors[0], 0));
    ctx.fillStyle = glow;
    ctx.fillRect(x0 - 60, y - 70, span + 120, 110);

    let spawn = dt * (30 + 90 * progress) * (isGrippingOrOpening() ? 1 : 0.4);
    if (pack3d.flyStart && moteBurst !== pack3d.flyStart) {
      moteBurst = pack3d.flyStart;
      spawn += 110;
    }
    for (let n = Math.floor(spawn) + (Math.random() < spawn % 1 ? 1 : 0); n > 0; n--) {
      const fast = !!pack3d.flyStart;
      const a = -Math.PI / 2 + (Math.random() - 0.5) * (fast ? 2.2 : 1);
      const v = (fast ? 260 : 70) + Math.random() * (fast ? 620 : 170);
      mouthMotes.push({
        x: x0 + Math.random() * span,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        age: 0,
        life: 0.5 + Math.random() * 0.9,
        size: 1.2 + Math.random() * 3.4,
        color: colors[Math.floor(Math.random() * colors.length)],
        star: Math.random() < 0.22,
      });
    }
  }

  mouthMotes = mouthMotes.filter(m => (m.age += dt) < m.life);
  const cap = mobileRender ? 110 : 230;
  if (mouthMotes.length > cap) mouthMotes.splice(0, mouthMotes.length - cap);
  for (const m of mouthMotes) {
    m.vx *= Math.exp(-1.6 * dt);
    m.vy = m.vy * Math.exp(-1.6 * dt) + 60 * dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    const t = m.age / m.life;
    const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
    const r = m.size * (1.2 - 0.5 * t);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = m.color;
    ctx.beginPath();
    if (m.star) {
      const k = r * 2.4;
      ctx.moveTo(m.x, m.y - k);
      ctx.quadraticCurveTo(m.x, m.y, m.x + k, m.y);
      ctx.quadraticCurveTo(m.x, m.y, m.x, m.y + k);
      ctx.quadraticCurveTo(m.x, m.y, m.x - k, m.y);
      ctx.quadraticCurveTo(m.x, m.y, m.x, m.y - k);
    } else {
      ctx.arc(m.x, m.y, r, 0, TAU);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function packFrame(now: number): void {
  pack3d.raf = 0;
  if (getActiveScreen() !== 'home' || document.hidden || !stageEl) return;
  const progress = getTearProgress();
  const idle =
    progress <= 0 &&
    !isGrippingOrOpening() &&
    !mouthMotes.length &&
    !stageEl.classList.contains('opening') &&
    !stageEl.classList.contains('swapping');
  if (!idle || !pack3d.active) pack3d.active = now;
  if (idle && now - (pack3d.drawn ?? 0) < 34) {
    pack3d.raf = requestAnimationFrame(packFrame);
    return;
  }
  pack3d.drawn = now;
  if (pack3d.ok && !stageEl.classList.contains('swapping')) drawPack3d(now);
  if (progress > 0 || mouthMotes.length || pack3d.mouthDirty) {
    drawMouthLight(now);
    pack3d.mouthDirty = progress > 0 || mouthMotes.length > 0;
  }
  if (!reducedMotion.matches || progress > 0 || mouthMotes.length || (pack3d.face > 0.01 && pack3d.face < 0.99)) {
    pack3d.raf = requestAnimationFrame(packFrame);
  }
}

export function wakePack(): void {
  pack3d.active = performance.now();
  stageEl?.classList.remove('resting');
  if (!pack3d.raf) pack3d.raf = requestAnimationFrame(packFrame);
}

/* ---------- Mini 3D Pack Renderer (Tray & Market Shelves) ---------- */
export interface MiniPackItem {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  key: string;
  phase: number;
  roll: number;
  drawnAt?: number | null;
  fallback?: boolean;
}

export const miniPack = {
  tried: false,
  ok: false,
  canvas: null as HTMLCanvasElement | null,
  gl: null as WebGLRenderingContext | null,
  u: {} as Record<string, WebGLUniformLocation | null>,
  count: 0,
  items: new Set<MiniPackItem>(),
  tex: new Map<string, [WebGLTexture, WebGLTexture]>(),
  raf: 0,
  retry: 0,
  W: 300,
  H: 400,
};

const miniCache = new Map<string, HTMLCanvasElement>();
const miniSeen = new WeakMap<Element, boolean>();
const miniWatch =
  'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        for (const e of entries) miniSeen.set(e.target, e.isIntersecting);
        kickMini();
      })
    : null;

function initMiniPack(): boolean {
  if (miniPack.tried) return miniPack.ok;
  miniPack.tried = true;
  try {
    const canvas = miniPack.canvas || document.createElement('canvas');
    canvas.width = miniPack.W;
    canvas.height = miniPack.H;
    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) return false;
    const prog = createFoilProgram(gl);
    gl.useProgram(prog);
    const verts = buildMeshVerts(30, 48);
    miniPack.count = verts.length / 3;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    miniPack.u = {};
    for (const name of UNIFORM_NAMES) miniPack.u[name] = gl.getUniformLocation(prog, name);
    gl.uniform1i(miniPack.u.uTex, 0);
    gl.uniform1i(miniPack.u.uTexB, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    miniPack.ok = true;
    miniPack.gl = gl;
    miniPack.canvas = canvas;
    return true;
  } catch {
    miniPack.ok = false;
    return false;
  }
}

function miniTextures(key: string): [WebGLTexture, WebGLTexture] {
  const cached = lruGet(miniPack.tex, key);
  if (cached) return cached;
  const gl = miniPack.gl!;
  const pair = ([false, true] as const).map(back => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    paintLabelSquare(c, back, key);
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    uploadPackTexture(gl, t, c);
    return t;
  }) as [WebGLTexture, WebGLTexture];
  lruPut(miniPack.tex, key, pair, mobileRender ? 8 : 16, old => old.forEach(t => gl.deleteTexture(t)));
  return pair;
}

function drawMini(item: MiniPackItem, now: number): void {
  const gl = miniPack.gl!;
  const u = miniPack.u;
  const t = now / 1000;
  const ph = item.phase;
  const still = reducedMotion.matches;
  const [front, back] = miniTextures(item.key);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, front);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, back);
  const yaw = still ? 0 : 0.38 * Math.sin(t * 0.8 + ph);
  const pitch = still ? 0 : 0.08 * Math.sin(t * 0.55 + ph * 1.7) - 0.05;
  const roll = item.roll;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cx = Math.cos(pitch), sx = Math.sin(pitch);
  const cz = Math.cos(roll), sz = Math.sin(roll);
  gl.viewport(0, 0, miniPack.W, miniPack.H);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(u.uM, false, [
    cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz,
    -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz,
    sy * cx, -sx, cy * cx,
  ]);
  gl.uniform1f(u.uAspect, miniPack.W / miniPack.H);
  gl.uniform1f(u.uTear, 0);
  gl.uniform1f(u.uKappa, 0.55);
  gl.uniform1f(u.uScale, 1.32);
  gl.uniform1f(u.uTime, t + ph * 3);
  gl.uniform3f(u.uGlow, 0, 0, 0);
  gl.uniform1f(u.uPass, 0);
  gl.uniform1f(u.uFly, 0);
  gl.uniform1f(u.uAlpha, 1);
  gl.drawArrays(gl.TRIANGLES, 0, miniPack.count);

  const c = item.canvas;
  const ctx = item.ctx;
  const cw = Math.max(1, Math.round(c.clientWidth * 2));
  const ch = Math.max(1, Math.round(c.clientHeight * 2));
  if (c.width !== cw || c.height !== ch) {
    c.width = cw;
    c.height = ch;
  }
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.drawImage(miniPack.canvas!, 0, 0, c.width, c.height);

  const keep = document.createElement('canvas');
  keep.width = c.width;
  keep.height = c.height;
  keep.getContext('2d')!.drawImage(c, 0, 0);
  lruPut(miniCache, `${item.key}|${item.phase}|${c.width}`, keep, mobileRender ? 24 : 48);
}

export function kickMini(): void {
  if (!miniPack.raf && miniPack.items.size && !document.hidden) {
    miniPack.raf = requestAnimationFrame(miniLoop);
  }
}

function miniLoop(): void {
  miniPack.raf = 0;
  let left = false;
  let rendered = 0;
  let more = false;
  for (const item of [...miniPack.items]) {
    if (!item.canvas.isConnected) {
      miniPack.items.delete(item);
      miniWatch?.unobserve(item.canvas);
      continue;
    }
    const c = item.canvas;
    if (c.closest('[hidden]')) continue;
    if (miniSeen.get(c) === false) {
      left = true;
      continue;
    }
    const w = Math.round(c.clientWidth * 2);
    if (item.drawnAt === w && w) continue;
    if (c.offsetParent === null || !w) {
      left = true;
      continue;
    }
    const kept = lruGet(miniCache, `${item.key}|${item.phase}|${w}`);
    if (kept) {
      if (c.width !== w) {
        c.width = w;
        c.height = Math.round(c.clientHeight * 2);
      }
      item.ctx.clearRect(0, 0, c.width, c.height);
      item.ctx.drawImage(kept, 0, 0);
      item.fallback = false;
    } else if (rendered >= (mobileRender ? 1 : 3)) {
      more = true;
      continue;
    } else {
      rendered++;
      if (!miniPack.tried) initMiniPack();
      if (miniPack.ok && miniPack.gl && !miniPack.gl.isContextLost()) {
        drawMini(item, (item.phase * 1.3 + 0.6) * 1000);
        item.fallback = false;
      } else {
        const img = new Image();
        const key = item.key;
        const h = Math.round(c.clientHeight * 2);
        item.fallback = true;
        img.onload = () => {
          if (c.isConnected && item.key === key && item.fallback) {
            c.width = w;
            c.height = h;
            item.ctx.clearRect(0, 0, w, h);
            item.ctx.drawImage(img, w * 0.1, h * 0.05, w * 0.8, h * 0.9);
          }
        };
        img.src = packThumb(key);
      }
    }
    item.drawnAt = w;
  }
  if (more) kickMini();
  if (left && !miniWatch && !document.hidden) {
    clearTimeout(miniPack.retry);
    miniPack.retry = window.setTimeout(kickMini, 400);
  }
}

export function unmountMiniPack(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  for (const item of miniPack.items) {
    if (item.canvas === canvas) {
      miniPack.items.delete(item);
      miniWatch?.unobserve(canvas);
      break;
    }
  }
}

export function mountMiniPack(canvas: HTMLCanvasElement, key: string, phase = 0, roll = 0): MiniPackItem {
  const entry: MiniPackItem = { canvas, ctx: canvas.getContext('2d')!, key, phase, roll };
  miniPack.items.add(entry);
  miniWatch?.observe(canvas);
  canvas.classList.add('mini-sway');
  canvas.style.setProperty('--ph', ((-phase * 1.7) % 5).toFixed(2) + 's');
  kickMini();
  return entry;
}

export function findMiniItem(canvas: HTMLCanvasElement): MiniPackItem | undefined {
  for (const item of miniPack.items) {
    if (item.canvas === canvas) return item;
  }
  return undefined;
}
