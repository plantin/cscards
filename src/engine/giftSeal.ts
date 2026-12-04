export interface SealedProCard {
  cardNumericId: number;
  floatBp: number; // 0..10000 representing 0.0000 .. 1.0000
  stars: number;   // 1..4 craft stars
}

export const giftSeal = (() => {
  const mul = Math.imul;
  const rot = (x: number, r: number) => ((x << r) | (x >>> (32 - r))) >>> 0;
  const seed = [
    (0x3c6ef372 ^ (84 * 0x01000193)) >>> 0,
    (0xa54ff53a + 44) >>> 0,
    0x43533250, // "CS2P"
    (0x510e527f ^ (6 << 19)) >>> 0,
    (0x9b05688c - 5 * 40503) >>> 0,
    0x1f83d9ab,
  ];
  const mix = (x: number, k: number) => {
    x = (x ^ k) >>> 0;
    x = mul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
    x = mul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
    return (x ^ (x >>> 16)) >>> 0;
  };
  const keys: number[] = [];
  {
    let a = seed[0];
    let b = seed[1];
    for (let i = 0; i < 40; i++) {
      a = mix((a + seed[i % 6]) >>> 0, b ^ Math.imul(i, 0x9e3779b9));
      b = rot(mix(b ^ seed[(i + 3) % 6], a), 7);
      keys.push((a ^ b) >>> 0);
    }
  }
  const round = (x: number, i: number) =>
    mix((mix(x, keys[i]) + rot(x, (i % 13) + 3)) >>> 0, keys[i + 16]);

  const crypt = (hi: number, lo: number, back: boolean): [number, number] => {
    for (let n = 0; n < 16; n++) {
      const i = back ? 15 - n : n;
      if (back) {
        const t = hi;
        hi = (lo ^ round(hi, i)) >>> 0;
        lo = t;
      } else {
        const t = lo;
        lo = (hi ^ round(lo, i)) >>> 0;
        hi = t;
      }
    }
    return [hi, lo];
  };

  const tag = (hi: number, lo: number): [number, number] => {
    let a = keys[32];
    let b = keys[33];
    let c = keys[34];
    for (let i = 0; i < 5; i++) {
      a = mix((a + hi) >>> 0, keys[35 + i]);
      b = mix(b ^ lo, a);
      c = mix((c + rot(a, 11)) >>> 0, b);
      hi = (rot(hi, 9) ^ c) >>> 0;
      lo = (lo + b) >>> 0;
    }
    return [(a ^ c) >>> 0, b >>> 0];
  };

  const mask = (t0: number, t1: number): [number, number] => [
    mix(t0, keys[20] ^ t1),
    mix(t1, (keys[21] + t0) >>> 0),
  ];

  const ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

  function encode(cardNumericId: number, floatBp: number, stars = 1): string {
    const safeId = Math.max(1, Math.min(1_000_000, Math.floor(cardNumericId)));
    const safeFloat = Math.max(0, Math.min(10000, Math.floor(floatBp)));
    const safeStars = Math.max(1, Math.min(4, Math.floor(stars)));
    const v =
      BigInt(safeId - 1) |
      (BigInt(safeFloat) << 24n) |
      (BigInt(safeStars) << 40n) |
      (6n << 61n);

    let [hi, lo] = crypt(Number(v >> 32n), Number(v & 0xffffffffn), false);
    let [t0, t1] = tag(hi, lo);
    t0 = (t0 & 0x1fffffff) >>> 0;
    const [m0, m1] = mask(t0, t1);
    hi = (hi ^ m0) >>> 0;
    lo = (lo ^ m1) >>> 0;
    let all = (BigInt(hi) << 93n) | (BigInt(lo) << 61n) | (BigInt(t0) << 32n) | BigInt(t1);
    let out = '';
    for (let i = 0; i < 25; i++) {
      out = ALPHA[Number(all & 31n)] + out;
      all >>= 5n;
    }
    return out.replace(/(.{5})(?=.)/g, '$1-');
  }

  function decode(text: string): SealedProCard | null {
    const clean = String(text)
      .toUpperCase()
      .replace(/O/g, '0')
      .replace(/[^0-9A-Z]/g, '')
      .replace(/0/g, 'Q')
      .replace(/1/g, 'J')
      .replace(/I/g, 'J');
    if (clean.length !== 25) return null;
    let all = 0n;
    for (const ch of clean) {
      const k = ALPHA.indexOf(ch);
      if (k < 0) return null;
      all = (all << 5n) | BigInt(k);
    }
    const t1 = Number(all & 0xffffffffn);
    const t0 = Number((all >> 32n) & 0x1fffffffn);
    let lo = Number((all >> 61n) & 0xffffffffn);
    let hi = Number((all >> 93n) & 0xffffffffn);
    const [m0, m1] = mask(t0, t1);
    hi = (hi ^ m0) >>> 0;
    lo = (lo ^ m1) >>> 0;
    const [c0, c1] = tag(hi, lo);
    if (((c0 & 0x1fffffff) >>> 0) !== t0 || c1 >>> 0 !== t1) return null;
    const [ph, pl] = crypt(hi, lo, true);
    const v = (BigInt(ph) << 32n) | BigInt(pl);
    if (v >> 61n !== 6n) return null;
    const cardNumericId = Number(v & ((1n << 24n) - 1n)) + 1;
    const floatBp = Number((v >> 24n) & 0xffffn);
    const stars = Number((v >> 40n) & 0x7n);
    if (floatBp > 10000 || stars < 1 || stars > 4) return null;
    return { cardNumericId, floatBp, stars };
  }

  const bits = (code: string): number[] => {
    let all = 0n;
    for (const ch of code.replace(/-/g, '')) {
      all = (all << 5n) | BigInt(ALPHA.indexOf(ch));
    }
    const out: number[] = [];
    for (let i = 124; i >= 0; i--) out.push(Number((all >> BigInt(i)) & 1n));
    return out;
  };

  const fromBits = (list: number[]): string => {
    let all = 0n;
    for (const b of list) all = (all << 1n) | BigInt(b);
    let out = '';
    for (let i = 0; i < 25; i++) {
      out = ALPHA[Number(all & 31n)] + out;
      all >>= 5n;
    }
    return out;
  };

  return { encode, decode, bits, fromBits };
})();

export function scanGiftPictureCode(image: HTMLImageElement): string | null {
  const w0 = image.naturalWidth || image.width;
  const h0 = image.naturalHeight || image.height;
  if (!w0 || !h0) return null;
  for (const limit of [1400, 2400, 800]) {
    const k = Math.min(1, limit / Math.max(w0, h0));
    const w = Math.round(w0 * k);
    const h = Math.round(h0 * k);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(image, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data;
    const lum = new Uint8Array(w * h);
    const seen = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      lum[i] = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11;
    }
    const stack = new Int32Array(w * h);
    for (let start = 0; start < w * h; start++) {
      if (seen[start] || lum[start] >= 70) continue;
      let top = 0;
      let x0 = w, x1 = 0, y0 = h, y1 = 0, count = 0;
      stack[top++] = start;
      seen[start] = 1;
      while (top) {
        const p = stack[--top];
        const x = p % w;
        const y = (p - x) / w;
        count++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
        if (x > 0 && !seen[p - 1] && lum[p - 1] < 70) { seen[p - 1] = 1; stack[top++] = p - 1; }
        if (x < w - 1 && !seen[p + 1] && lum[p + 1] < 70) { seen[p + 1] = 1; stack[top++] = p + 1; }
        if (y > 0 && !seen[p - w] && lum[p - w] < 70) { seen[p - w] = 1; stack[top++] = p - w; }
        if (y < h - 1 && !seen[p + w] && lum[p + w] < 70) { seen[p + w] = 1; stack[top++] = p + w; }
      }
      const bw = x1 - x0 + 1;
      const bh = y1 - y0 + 1;
      if (bw < 56 || Math.abs(bw - bh) > bw * 0.06 || count < bw * bh * 0.2) continue;
      const cw = bw / 14;
      const ch = bh / 14;
      const at = (cx: number, cy: number) => {
        let s = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const X = Math.round(cx + dx * cw * 0.18);
            const Y = Math.round(cy + dy * ch * 0.18);
            if (X >= 0 && Y >= 0 && X < w && Y < h) { s += lum[Y * w + X]; n++; }
          }
        }
        return n ? s / n : 255;
      };
      let ring = 0;
      for (let i = 0; i < 14; i++) {
        ring += Number(at(x0 + (i + 0.5) * cw, y0 + ch / 2) < 110);
        ring += Number(at(x0 + (i + 0.5) * cw, y1 + 1 - ch / 2) < 110);
        ring += Number(at(x0 + cw / 2, y0 + (i + 0.5) * ch) < 110);
        ring += Number(at(x1 + 1 - cw / 2, y0 + (i + 0.5) * ch) < 110);
      }
      if (ring < 52) continue;
      const list: number[] = [];
      for (let i = 0; i < 125; i++) {
        list.push(at(x0 + (1.5 + (i % 12)) * cw, y0 + (1.5 + Math.floor(i / 12)) * ch) < 128 ? 1 : 0);
      }
      const code = giftSeal.fromBits(list);
      if (giftSeal.decode(code)) return code;
    }
  }
  return null;
}
