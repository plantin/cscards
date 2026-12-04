import { TAU, rgba, randomFor } from './prng.ts';

export const RARITY_KEYS = ['N', 'R', 'SR', 'SSR', 'UR'] as const;

// CS2 Skin/Sticker Tier Palettes:
// 0: N (Mil-Spec Blue), 1: R (Restricted Purple), 2: SR (Classified Pink), 3: SSR (Covert Red), 4: UR (Major Gold / Holo)
export const TIER_COLORS: readonly (readonly string[])[] = [
  ['#4b69ff', '#7994ff', '#bcd0ff'],
  ['#8847ff', '#ae7eff', '#dfd0ff'],
  ['#d32ce6', '#f26bff', '#ffd4fb'],
  ['#eb4b4b', '#ff785a', '#ffc6bd', '#ff9f43'],
  ['#ffd700', '#ff9f0a', '#ff3d7f', '#22d39a', '#2f9bff', '#a855f7'],
];

export const MOUTH_COLORS = TIER_COLORS;

export const PACK_GLOW: readonly [number, number, number][] = [
  [0.32, 0.48, 1.0],
  [0.58, 0.32, 1.0],
  [0.88, 0.24, 0.95],
  [1.0, 0.30, 0.26],
  [1.0, 0.80, 0.22],
];

export const mobileRender =
  matchMedia('(pointer:coarse)').matches ||
  /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export const renderDpr = (): number =>
  Math.min(
    window.devicePixelRatio || 1,
    mobileRender ? 1.25 : 2,
    Math.sqrt((mobileRender ? 1100000 : 3500000) / Math.max(1, innerWidth * innerHeight))
  );

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  gravity: number;
  drag: number;
  color: string;
  spin: number;
  star: boolean;
  owner: unknown;
}

interface RingFx {
  x: number;
  y: number;
  color: string;
  radius: number;
  span: number;
  age: number;
  owner: unknown;
}

interface BubbleFx {
  x: number;
  y: number;
  r: number;
  vy: number;
  amp: number;
  freq: number;
  phase: number;
  age: number;
  life: number;
  color: string;
}

interface BandFx {
  colors: readonly string[];
  duration: number;
  thick: number;
  amp: number;
  alpha: number;
  age: number;
  phase: number;
}

let fxCanvas: HTMLCanvasElement;
let fxCtx: CanvasRenderingContext2D;
let flashEl: HTMLElement;
let fxDpr = 1;
let particles: Particle[] = [];
let rings: RingFx[] = [];
let bubbles: BubbleFx[] = [];
let bands: BandFx[] = [];
let fxRunning = false;
let fxLast = 0;
let fxRaf = 0;
let currentFxOwner: unknown = null;
export const fxHooks: ((dt: number) => boolean)[] = [];
let onFxHookError: (() => void) | null = null;

export function setFxHookErrorHandler(fn: () => void): void {
  onFxHookError = fn;
}

export function initFxElements(canvas: HTMLCanvasElement, flash: HTMLElement): void {
  fxCanvas = canvas;
  fxCtx = canvas.getContext('2d')!;
  flashEl = flash;
  sizeFx();
  fxCanvas.hidden = true;
}

export function withFxOwner<T>(owner: unknown, fn: () => T): T {
  const prev = currentFxOwner;
  currentFxOwner = owner;
  try {
    return fn();
  } finally {
    currentFxOwner = prev;
  }
}

export function clearOwnerFx(owner: unknown): void {
  particles = particles.filter(p => p.owner !== owner);
  rings = rings.filter(r => r.owner !== owner);
}

export function sizeFx(): void {
  if (!fxCanvas) return;
  fxDpr = renderDpr();
  const w = Math.max(1, Math.round(innerWidth * fxDpr));
  const h = Math.max(1, Math.round(innerHeight * fxDpr));
  if (fxCanvas.width !== w || fxCanvas.height !== h) {
    fxCanvas.width = w;
    fxCanvas.height = h;
  }
}

export function clearFxSurface(): void {
  if (!fxCtx || !fxCanvas) return;
  fxCtx.setTransform(1, 0, 0, 1, 0, 0);
  fxCtx.globalAlpha = 1;
  fxCtx.globalCompositeOperation = 'source-over';
  fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
}

export function clearTransientFx(): void {
  particles.length = 0;
  rings.length = 0;
  bubbles.length = 0;
  bands.length = 0;
  clearFxSurface();
  flashEl?.classList.remove('go');
  if (!fxHooks.length) {
    if (fxRaf) cancelAnimationFrame(fxRaf);
    fxRaf = 0;
    fxRunning = false;
    if (fxCanvas) fxCanvas.hidden = true;
  }
}

export function startFx(): void {
  if (!fxRunning && fxCanvas) {
    fxRunning = true;
    fxLast = performance.now();
    sizeFx();
    fxCanvas.hidden = false;
    fxRaf = requestAnimationFrame(fxLoop);
  }
}

export function emitParticles(
  x: number,
  y: number,
  count: number,
  opts: {
    colors: readonly string[];
    angle?: number;
    spread?: number;
    speed?: [number, number];
    life?: [number, number];
    size?: [number, number];
    gravity?: number;
    drag?: number;
    delay?: number;
    jitter?: number;
  }
): void {
  if (reducedMotion.matches || document.hidden) return;
  const {
    colors,
    angle = -Math.PI / 2,
    spread = Math.PI,
    speed = [80, 400],
    life = [0.5, 1.2],
    size = [1.5, 4],
    gravity = 420,
    drag = 2,
    delay = 0,
    jitter = 0,
  } = opts;
  const actualCount = mobileRender ? Math.ceil(count * 0.6) : count;
  for (let i = 0; i < actualCount; i++) {
    const a = angle + (Math.random() - 0.5) * spread;
    const v = speed[0] + Math.random() * (speed[1] - speed[0]);
    particles.push({
      x: x + (Math.random() - 0.5) * jitter,
      y: y + (Math.random() - 0.5) * jitter * 0.3,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      age: -delay - Math.random() * 0.08,
      life: life[0] + Math.random() * (life[1] - life[0]),
      size: size[0] + Math.random() * (size[1] - size[0]),
      gravity,
      drag,
      color: colors[Math.floor(Math.random() * colors.length)],
      spin: Math.random() * TAU,
      star: Math.random() < 0.24,
      owner: currentFxOwner,
    });
  }
  const cap = mobileRender ? 240 : 600;
  if (particles.length > cap) particles.splice(0, particles.length - cap);
  startFx();
}

export function ringFx(x: number, y: number, color: string, radius: number, span: number, delay = 0): void {
  if (reducedMotion.matches) return;
  rings.push({ x, y, color, radius, span, age: -delay, owner: currentFxOwner });
  if (rings.length > (mobileRender ? 12 : 32)) rings.shift();
  startFx();
}

export function ripplesFx(
  x: number,
  y: number,
  colors: readonly string[],
  count: number,
  radius: number,
  span = 1.6,
  gap = 0.28
): void {
  for (let i = 0; i < count; i++) {
    ringFx(x, y, colors[i % colors.length], radius * (1 - i * 0.07), span, i * gap);
  }
}

export function bubbleFx(
  x: number,
  y: number,
  count: number,
  opts: {
    colors: readonly string[];
    spreadX?: number;
    spreadY?: number;
    size?: [number, number];
    rise?: [number, number];
    life?: [number, number];
    window?: number;
  }
): void {
  if (reducedMotion.matches) return;
  const {
    colors,
    spreadX = 60,
    spreadY = 16,
    size = [3, 10],
    rise = [30, 90],
    life = [1.8, 3.2],
    window: win = 0.8,
  } = opts;
  for (let i = 0; i < count; i++) {
    bubbles.push({
      x: x + (Math.random() - 0.5) * 2 * spreadX,
      y: y + (Math.random() - 0.5) * 2 * spreadY,
      r: size[0] + Math.random() * (size[1] - size[0]),
      vy: -(rise[0] + Math.random() * (rise[1] - rise[0])),
      amp: 3 + Math.random() * 9,
      freq: 0.8 + Math.random() * 1.4,
      phase: Math.random() * TAU,
      age: -Math.random() * win,
      life: life[0] + Math.random() * (life[1] - life[0]),
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
  const cap = mobileRender ? 55 : 130;
  if (bubbles.length > cap) bubbles.splice(0, bubbles.length - cap);
  startFx();
}

export function bandFx(
  colors: readonly string[],
  opts: { duration?: number; thick?: number; amp?: number; alpha?: number; delay?: number } = {}
): void {
  if (reducedMotion.matches) return;
  const { duration = 1.4, thick = 0.5, amp = 16, alpha = 0.8, delay = 0 } = opts;
  bands.push({ colors, duration, thick, amp, alpha, age: -delay, phase: Math.random() * TAU });
  if (bands.length > (mobileRender ? 2 : 4)) bands.shift();
  startFx();
}

export function drawMote(x: number, y: number, r: number, color: string, alpha: number, star: boolean): void {
  if (!fxCtx || !Number.isFinite(x) || !Number.isFinite(y) || r <= 0 || alpha <= 0) return;
  fxCtx.globalAlpha = Math.min(1, alpha);
  fxCtx.fillStyle = color;
  fxCtx.beginPath();
  if (star) {
    const k = r * 2.2;
    fxCtx.moveTo(x, y - k);
    fxCtx.quadraticCurveTo(x, y, x + k, y);
    fxCtx.quadraticCurveTo(x, y, x, y + k);
    fxCtx.quadraticCurveTo(x, y, x - k, y);
    fxCtx.quadraticCurveTo(x, y, x, y - k);
  } else {
    fxCtx.arc(x, y, r, 0, TAU);
  }
  fxCtx.fill();
}

export const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

function fxLoop(now: number): void {
  fxRaf = 0;
  if (mobileRender && now - fxLast < 30 && !document.hidden) {
    fxRaf = requestAnimationFrame(fxLoop);
    return;
  }
  const ageDt = Math.max(0, (now - fxLast) / 1000);
  const dt = Math.min(0.05, ageDt);
  fxLast = now;
  const w = innerWidth;
  const h = innerHeight;
  const t = now / 1000;
  clearFxSurface();
  fxCtx.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);

  bands = bands.filter(b => (b.age += ageDt) < b.duration);
  for (const b of bands) {
    if (b.age < 0) continue;
    const u = easeInOutCubic(b.age / b.duration);
    const th = b.thick * h;
    const lead = h + b.amp * 2 - u * (h + th + b.amp * 4);
    const leadY = (x: number) =>
      lead + b.amp * Math.sin(x * 0.012 + t * 2.2 + b.phase) + b.amp * 0.45 * Math.sin(x * 0.031 - t * 3.1 + b.phase * 2);
    const trailY = (x: number) =>
      lead + th + b.amp * Math.sin(x * 0.014 - t * 2 + b.phase + 1.3) + b.amp * 0.4 * Math.sin(x * 0.027 + t * 2.6);
    const g = fxCtx.createLinearGradient(0, lead, 0, lead + th);
    g.addColorStop(0, rgba(b.colors[0], 0));
    b.colors.forEach((c, i) => g.addColorStop(0.2 + (0.6 * i) / Math.max(1, b.colors.length - 1), c));
    g.addColorStop(1, rgba(b.colors[b.colors.length - 1], 0));
    fxCtx.globalAlpha = b.alpha;
    fxCtx.fillStyle = g;
    fxCtx.beginPath();
    for (let x = 0; x <= w + 8; x += 8) fxCtx.lineTo(x, leadY(x));
    for (let x = Math.ceil((w + 8) / 8) * 8; x >= 0; x -= 8) fxCtx.lineTo(x, trailY(x));
    fxCtx.closePath();
    fxCtx.fill();
  }

  rings = rings.filter(r => (r.age += ageDt) < r.span);
  for (const r of rings) {
    if (r.age < 0) continue;
    const p = r.age / r.span;
    const e = 1 - Math.pow(1 - p, 4);
    const a = Math.pow(1 - p, 1.5);
    fxCtx.strokeStyle = r.color;
    fxCtx.globalAlpha = a * 0.55;
    fxCtx.lineWidth = 1.4;
    fxCtx.beginPath();
    fxCtx.arc(r.x, r.y, r.radius * e, 0, TAU);
    fxCtx.stroke();
  }

  bubbles = bubbles.filter(b => (b.age += ageDt) < b.life);
  for (const b of bubbles) {
    if (b.age < 0) continue;
    const q = b.age / b.life;
    const y = b.y + b.vy * b.age;
    const x = b.x + Math.sin(b.age * b.freq * Math.PI + b.phase) * b.amp;
    const pop = q > 0.86 ? (q - 0.86) / 0.14 : 0;
    const r = b.r * Math.min(1, b.age * 3) * (1 + pop * 0.45);
    const a = (q < 0.12 ? q / 0.12 : 1) * (1 - pop);
    if (r <= 0.2) continue;
    drawMote(x, y, Math.min(r, 4.2), b.color, a * 0.9, b.r > 7.5);
  }

  particles = particles.filter(p => (p.age += ageDt) < p.life);
  for (const p of particles) {
    if (p.age < 0) continue;
    const damp = Math.exp(-p.drag * dt);
    p.vx *= damp;
    p.vy = p.vy * damp + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const t2 = p.age / p.life;
    const fade = t2 < 0.15 ? t2 / 0.15 : Math.pow(1 - t2, 1.3);
    const flicker = 0.8 + 0.2 * Math.sin(p.age * 9 + p.spin);
    drawMote(p.x, p.y, p.size * (1.15 - 0.45 * t2), p.color, fade * flicker, p.star);
  }

  for (let i = fxHooks.length - 1; i >= 0; i--) {
    let keep = false;
    try {
      keep = fxHooks[i](dt) !== false;
    } catch {
      onFxHookError?.();
      keep = false;
    }
    if (!keep) fxHooks.splice(i, 1);
  }

  fxCtx.globalAlpha = 1;
  if (particles.length || rings.length || bubbles.length || bands.length || fxHooks.length) {
    fxRaf = requestAnimationFrame(fxLoop);
  } else {
    fxRunning = false;
    clearFxSurface();
    fxCanvas.hidden = true;
  }
}

export function floatDots(x: number, y: number, tier: number, count: number, spread: number): void {
  emitParticles(x, y, count, {
    colors: TIER_COLORS[tier],
    spread: TAU,
    speed: [20, 140],
    life: [1.4, 3],
    size: [1.4, 3.8],
    gravity: -34,
    drag: 1.4,
    jitter: spread,
  });
}

export function burstFx(rect: DOMRect, tier: number): void {
  const x = rect.x + rect.width * 0.5;
  const y = rect.y + rect.height * 0.14;
  if (flashEl) {
    flashEl.className = 'flash ' + RARITY_KEYS[tier];
    void flashEl.offsetWidth;
    flashEl.classList.add('go');
  }
  ripplesFx(x, y, TIER_COLORS[tier], 2 + Math.min(tier, 2), Math.max(innerWidth, innerHeight) * (0.3 + tier * 0.08), 1.4, 0.22);
  emitParticles(x, y, 30 + tier * 22, {
    colors: TIER_COLORS[tier],
    spread: 2.2,
    speed: [90, 420 + tier * 60],
    life: [0.8, 1.6 + tier * 0.2],
    size: [1.2, 3.4],
    gravity: -40,
    drag: 2.2,
    jitter: rect.width * 0.6,
  });
}

export function generateSurfaceNoise(strength: number): string {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(96, 96);
  const rng = randomFor(9012, 0x4353);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.round(128 + (rng() - 0.5) * 42 * strength);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v + 4;
    img.data[i + 3] = Math.round(14 * strength);
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}
