export const TAU = Math.PI * 2;

export const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

export const formatNum = (n: number): string => n.toLocaleString('zh-CN');

export function rgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean.slice(0, 6);
  const v = parseInt(full, 16) || 0;
  return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${alpha})`;
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const parse = (h: string) => {
    const c = h.replace('#', '');
    const v = parseInt(c.length === 3 ? c.split('').map(x => x + x).join('') : c.slice(0, 6), 16) || 0;
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  };
  const a = parse(hexA);
  const b = parse(hexB);
  const ch = (i: number) => Math.round(a[i] + (b[i] - a[i]) * t).toString(16).padStart(2, '0');
  return `#${ch(0)}${ch(1)}${ch(2)}`;
}

export const randomFor = (id: number, salt = 0): (() => number) => {
  const mixSeed = (seed: number) => {
    let x = Math.imul(seed ^ (seed >>> 16), 0x21f0aaad);
    x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
    return x ^ (x >>> 15);
  };
  const high = Math.floor(id / 4294967296);
  let a = mixSeed((id | 0) ^ salt);
  let b = mixSeed(high ^ salt ^ 0x85ebca6b);
  let c = mixSeed((id | 0) ^ 0x9e3779b9);
  let d = mixSeed(high ^ 0x6d2b79f5);
  return () => {
    const value = (a + b + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (((c << 21) | (c >>> 11)) + value) | 0;
    return (value >>> 0) / 4294967296;
  };
};

export function hashText(text: string): [number, number] {
  let a = 0x811c9dc5;
  let b = 0x9e3779b1;
  for (const ch of text.trim().normalize('NFKC')) {
    const code = ch.codePointAt(0) ?? 0;
    a = Math.imul(a ^ code, 0x01000193) >>> 0;
    b = Math.imul((b + code) ^ (b >>> 15), 0x85ebca6b) >>> 0;
  }
  a = Math.imul(a ^ (a >>> 16), 0xc2b2ae35) >>> 0;
  b = Math.imul(b ^ (b >>> 13), 0x27d4eb2f) >>> 0;
  return [a, b];
}

export function pickItem<T>(items: readonly T[], rng: () => number = Math.random): T {
  return items[Math.floor(rng() * items.length)];
}

export function weightedPick<T>(items: readonly (readonly [number, T])[], rng: () => number = Math.random): T {
  const total = items.reduce((sum, item) => sum + item[0], 0);
  if (total <= 0) return items[0][1];
  let value = rng() * total;
  for (const [weight, item] of items) {
    value -= weight;
    if (value < 0) return item;
  }
  return items[items.length - 1][1];
}

export function cryptoFloat(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 4294967296;
}
