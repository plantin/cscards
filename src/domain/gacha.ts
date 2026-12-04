import { BASE_LEVEL_REF, BASE_LEVEL_START, PACK_KINDS, parsePackKey, type ShelfCategory } from '../data/packs.ts';
import { PRO_CARD_BY_KEY, PRO_CARDS, PRO_CARDS_BY_TIER, type ProPlayerCardDef } from '../data/proPlayers.ts';
import { cryptoFloat, hashText, pickItem, randomFor, weightedPick } from '../engine/prng.ts';
import { type PendingCardDraw, save, storeSave } from '../engine/storage.ts';
import { computeStarsForCopies, CRAFT_STARS, formatWear, type WearInfo } from './cardModel.ts';

export const LEVEL_CELLS = 10;
export const LEVEL_CHARGE = [1, 2, 4, 8, 16] as const;
export const LEVEL_REFERENCE = 80;

export const DUPLICATE_SCRAPS = [10, 25, 75, 240, 800] as const;

export function levelWeights(lv: number): [number, number, number, number, number] {
  const k = 0.048;
  const clampedLv = Math.max(1, lv);
  const t = Math.min(1, (1 - Math.exp(-k * (clampedLv - 1))) / (1 - Math.exp(-k * (LEVEL_REFERENCE - 1))));
  const base = BASE_LEVEL_START.map((a, i) => Math.pow(a, 1 - t) * Math.pow(BASE_LEVEL_REF[i], t)) as [
    number, number, number, number, number
  ];
  if (clampedLv <= LEVEL_REFERENCE) return base;
  const extra = clampedLv - LEVEL_REFERENCE;
  const boost = 1 + Math.min(1.5, extra * 0.015);
  return [base[0], base[1], base[2] * boost, base[3] * boost * 1.08, base[4] * boost * 1.15];
}

export function oddsPercentText(weights: readonly number[], tierIndex: number): string {
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return '0.00%';
  const pct = (100 * weights[tierIndex]) / total;
  if (pct > 0 && pct < 0.01) return pct.toFixed(3) + '%';
  return pct.toFixed(2) + '%';
}

function applyNewbiePity(weights: readonly number[]): number[] {
  if (!weights[0]) return [...weights];
  const total = weights.reduce((a, b) => a + b, 0);
  const out = [...weights];
  for (const [p, tier] of [[save.pity, 1], [save.pitySR, 2]] as const) {
    if (!p || p.off || !p.boost) continue;
    const move = Math.min(out[0], total * p.boost);
    out[0] -= move;
    out[tier] += move;
  }
  return out;
}

function applyUrPity(weights: readonly number[], lv: number): number[] {
  if (lv < 30 || save.urPity <= 0) return [...weights];
  const total = weights.reduce((s, w) => s + w, 0);
  const ur = weights[4];
  const other = total - ur;
  if (other <= 0) return [...weights];
  const move = Math.min(other, (total * save.urPity) / 260);
  const scale = (other - move) / other;
  return weights.map((w, tier) => (tier === 4 ? ur + move : w * scale));
}

export function effectivePackWeights(packKey: string, lv = save.level.lv): number[] {
  const { kind } = parsePackKey(packKey);
  const baseLv = levelWeights(lv);
  const raw = kind.useFixedWeights
    ? [...kind.weights]
    : baseLv.map((w, i) => w * kind.weights[i]);
  return applyUrPity(applyNewbiePity(raw), lv);
}

export function rollFloatBp(rng: () => number = cryptoFloat): number {
  const u = rng();
  // Exciting CS2 float distribution:
  // 2.5% chance of Ultra-Low Gem (0.0001 - 0.0050)
  // 24% Factory New (0.0051 - 0.0700)
  // 32% Minimal Wear (0.0701 - 0.1500)
  // 28% Field-Tested (0.1501 - 0.3800)
  // 8% Well-Worn (0.3801 - 0.4500)
  // 5.5% Battle-Scarred (0.4501 - 0.9999, including 1% >=0.9900 Black Steel!)
  if (u < 0.025) return Math.max(1, Math.floor(rng() * 50));
  if (u < 0.265) return 51 + Math.floor(rng() * 649);
  if (u < 0.585) return 701 + Math.floor(rng() * 799);
  if (u < 0.865) return 1501 + Math.floor(rng() * 2299);
  if (u < 0.945) return 3801 + Math.floor(rng() * 699);
  if (u > 0.99) return 9900 + Math.floor(rng() * 99);
  return 4501 + Math.floor(rng() * 5398);
}

export function drawSoulMatch(inputName: string): PendingCardDraw {
  const clean = inputName.trim() || 'Player';
  // Exact match check: 8% Easter Egg chance to directly pull that exact pro if they typed a real pro's IGN!
  const norm = clean.toLowerCase();
  const exactMatches = PRO_CARDS.filter(c => c.ign.toLowerCase() === norm);
  const [seedA, seedB] = hashText(clean);
  const rng = randomFor(seedA, seedB);

  let chosen: ProPlayerCardDef;
  if (exactMatches.length && cryptoFloat() < 0.15) {
    chosen = pickItem(exactMatches, Math.random);
  } else {
    const weights = PACK_KINDS.soul.weights.map((w, tier) => [w, tier] as const);
    const tier = weightedPick(weights, rng);
    const pool = PRO_CARDS_BY_TIER[tier].length ? PRO_CARDS_BY_TIER[tier] : PRO_CARDS;
    chosen = pool[Math.floor(rng() * pool.length)];
  }
  const floatBp = rollFloatBp(rng);
  return {
    key: chosen.key,
    floatBp,
    tier: chosen.tier,
    soulName: clean,
  };
}

export function drawSingleCard(packKey: string, lv = save.level.lv, recentKeys: Set<string> = new Set()): PendingCardDraw {
  const { kind } = parsePackKey(packKey);
  const weights = effectivePackWeights(packKey, lv);

  // First ever pull for a brand new player: start with a crisp R or N pro card
  if (save.draws === 0 && save.keys.length === 0 && kind.id === 'base') {
    const pool = PRO_CARDS_BY_TIER[1];
    const picked = pickItem(pool, cryptoFloat);
    return { key: picked.key, floatBp: rollFloatBp(), tier: picked.tier };
  }

  const eligibleByTier = [0, 1, 2, 3, 4].map(tier => {
    const list = PRO_CARDS_BY_TIER[tier];
    return kind.filter ? list.filter(kind.filter) : list;
  });

  // Zero out weights for tiers that have no matching cards in this filtered pack
  const activeWeights = weights.map((w, tier) => (eligibleByTier[tier].length > 0 ? w : 0));
  const fallbackWeights = activeWeights.some(w => w > 0)
    ? activeWeights
    : eligibleByTier.map(list => (list.length > 0 ? 1 : 0));

  const tierPairs = fallbackWeights.map((w, t) => [w, t] as const);
  const rolledTier = weightedPick(tierPairs, cryptoFloat);
  let candidates = eligibleByTier[rolledTier];
  if (!candidates.length) candidates = PRO_CARDS;

  if (kind.preferUnowned) {
    const unowned = candidates.filter(c => !save.owned[c.key] && !recentKeys.has(c.key));
    if (unowned.length > 0) {
      const picked = pickItem(unowned, cryptoFloat);
      return { key: picked.key, floatBp: rollFloatBp(), tier: picked.tier };
    }
    // Check any unowned across nearby tiers
    const allUnowned = PRO_CARDS.filter(c => !save.owned[c.key] && (!kind.filter || kind.filter(c)));
    if (allUnowned.length > 0) {
      const picked = pickItem(allUnowned, cryptoFloat);
      return { key: picked.key, floatBp: rollFloatBp(), tier: picked.tier };
    }
  }

  // Soft anti-streak duplicate nudge: 35% chance to prefer an unowned card in that tier if available
  const freshInTier = candidates.filter(c => !save.owned[c.key] && !recentKeys.has(c.key));
  const nonRecent = candidates.filter(c => !recentKeys.has(c.key));
  let pool = nonRecent.length ? nonRecent : candidates;
  if (freshInTier.length && cryptoFloat() < 0.42) {
    pool = freshInTier;
  }

  const chosen = pickItem(pool, cryptoFloat);
  return {
    key: chosen.key,
    floatBp: rollFloatBp(),
    tier: chosen.tier,
  };
}

export interface PullCommitOutcome {
  draw: PendingCardDraw;
  isNew: boolean;
  copiesAfter: number;
  prevStars: 1 | 2 | 3 | 4;
  newStars: 1 | 2 | 3 | 4;
  starUpgraded: boolean;
  prevFloatBp: number | null;
  bestFloatBp: number;
  floatImproved: boolean;
  wearNow: WearInfo;
  scrapsGained: number;
}

export function commitPulledCard(draw: PendingCardDraw, gifted = false): PullCommitOutcome {
  const def = PRO_CARD_BY_KEY.get(draw.key) ?? PRO_CARDS[0];
  const existing = save.owned[def.key];
  const wearNow = formatWear(draw.floatBp);

  if (!existing) {
    save.keys.push(def.key);
    save.owned[def.key] = {
      copies: 1,
      bestFloatBp: draw.floatBp,
      gifted,
    };
    if (draw.soulName) {
      save.soulRecords[draw.soulName] = def.key;
    }
    if (def.tier === 4 && !gifted) save.urPity = -1;
    else if (save.level.lv >= 30 && save.urPity >= 0 && !gifted) save.urPity = Math.min(260, save.urPity + 1);

    return {
      draw,
      isNew: true,
      copiesAfter: 1,
      prevStars: 1,
      newStars: 1,
      starUpgraded: false,
      prevFloatBp: null,
      bestFloatBp: draw.floatBp,
      floatImproved: false,
      wearNow,
      scrapsGained: 0,
    };
  }

  const prevStars = computeStarsForCopies(def.tier, existing.copies);
  const prevFloatBp = existing.bestFloatBp;
  const wasMaxed = prevStars === 4;

  existing.copies += 1;
  const newStars = computeStarsForCopies(def.tier, existing.copies);
  const starUpgraded = newStars > prevStars;

  let floatImproved = false;
  if (draw.floatBp < existing.bestFloatBp) {
    existing.bestFloatBp = draw.floatBp;
    floatImproved = true;
  }

  const baseScrap = DUPLICATE_SCRAPS[def.tier] ?? 10;
  const scrapsGained = wasMaxed ? baseScrap * 2 : baseScrap;
  save.scraps += scrapsGained;

  if (draw.soulName) {
    save.soulRecords[draw.soulName] = def.key;
  }
  if (def.tier === 4 && !gifted) save.urPity = -1;
  else if (save.level.lv >= 30 && save.urPity >= 0 && !gifted) save.urPity = Math.min(260, save.urPity + 1);

  return {
    draw,
    isNew: false,
    copiesAfter: existing.copies,
    prevStars,
    newStars,
    starUpgraded,
    prevFloatBp,
    bestFloatBp: existing.bestFloatBp,
    floatImproved,
    wearNow,
    scrapsGained,
  };
}

export function updatePityAfterPack(tiers: number[]): void {
  const best = Math.max(...tiers);
  for (const [field, tier, step, cap] of [
    ['pity', 1, 0.2, 0.8],
    ['pitySR', 2, 0.04, 0.5],
  ] as const) {
    const p = save[field];
    if (!p || p.off) continue;
    if (best >= tier) {
      save[field] = { off: true, boost: 0 };
      continue;
    }
    if (save.draws >= 2) {
      p.boost = Math.min(cap, (p.boost ?? 0) + step);
    }
  }
}

export function gainCardExp(tier: number): void {
  const L = save.level;
  L.tints ??= [];
  const levelUp = () => {
    L.charge = 0;
    L.lv++;
    L.tints = [];
    save.chests = (save.chests ?? 0) + 1;
  };
  const units = LEVEL_CHARGE[tier] ?? 1;
  for (let n = units; n > 0; n--) {
    if (L.charge >= LEVEL_CELLS) levelUp();
    L.charge++;
    L.tints.push(tier);
  }
  if (L.charge >= LEVEL_CELLS) levelUp();
}

/* ---------- Market & Scrap Exchange Shop ---------- */
export const SHELF_INTERVAL_MS = 15 * 60 * 1000;
export const BASE_PACK_CD_MS = 5 * 60 * 1000;
export const BASE_GIFT_COUNT = 5;

const SHELF_WEIGHTS: [number, ShelfCategory][] = [
  [30, 'normal'],
  [14, 'blue'],
  [6, 'purple'],
  [2, 'gold'],
];

export function shelfKindsByCategory(cat: ShelfCategory): string[] {
  return Object.keys(PACK_KINDS).filter(k => PACK_KINDS[k].shelf === cat && k !== 'base');
}

export function rollChestPack(): string {
  const roll = cryptoFloat() * 100;
  if (roll < 48) return 'base:3';
  const cat: ShelfCategory = roll < 74 ? 'normal' : roll < 90 ? 'blue' : roll < 96 ? 'purple' : 'gold';
  const pool = shelfKindsByCategory(cat);
  const kind = pickItem(pool, cryptoFloat);
  const count = cat === 'normal' ? (cryptoFloat() < 0.5 ? 3 : 5) : cat === 'blue' ? 3 : 1;
  return `${kind}:${count}`;
}

export interface ScrapShopPackItem {
  id: string;
  packKey: string;
  cost: number;
  tag: string;
}

export const SCRAP_SHOP_PACKS: readonly ScrapShopPackItem[] = [
  { id: 'shop_unowned', packKey: 'unowned:1', cost: 120, tag: '图鉴补全首选' },
  { id: 'shop_cn', packKey: 'cnRare:3', cost: 150, tag: '3张必出R+中国卡' },
  { id: 'shop_sr', packKey: 'superRare:1', cost: 220, tag: '保底保密粉起' },
  { id: 'shop_major', packKey: 'majorGold:1', cost: 580, tag: '必出SSR/UR传奇' },
];

export const DIRECT_SIGN_COSTS = [40, 90, 240, 650, 1800] as const;

export function ensureMarketState(now = Date.now()) {
  const slotNum = Math.floor(now / SHELF_INTERVAL_MS);
  const slot = `15m#${slotNum}`;
  if (!save.market || save.market.slot !== slot || save.market.offers?.length !== 6) {
    const rng = randomFor(slotNum, 0x435332);
    const offers: string[] = [];
    const used = new Set<string>();
    for (let i = 0; i < 6; i++) {
      const cat = weightedPick(SHELF_WEIGHTS, rng);
      const pool = shelfKindsByCategory(cat);
      const unused = pool.filter(k => !used.has(k));
      const kind = pickItem(unused.length ? unused : pool, rng);
      used.add(kind);
      const count = cat === 'normal' ? (rng() < 0.5 ? 3 : 5) : cat === 'blue' ? 3 : 1;
      offers.push(`${kind}:${count}`);
    }
    // Roll 3 featured direct-signing pro cards (1 SR, 1 SSR, 1 UR/SSR)
    const srCard = pickItem(PRO_CARDS_BY_TIER[2], rng);
    const ssrCard = pickItem(PRO_CARDS_BY_TIER[3], rng);
    const marqueePool = rng() < 0.35 ? PRO_CARDS_BY_TIER[4] : PRO_CARDS_BY_TIER[3].filter(c => c.key !== ssrCard.key);
    const topCard = pickItem(marqueePool, rng);

    save.market = {
      slot,
      offers,
      claimed: [],
      goldClaimLevel: save.market?.goldClaimLevel ?? 0,
      baseAt: save.market?.baseAt ?? 0,
      featuredCards: [srCard.key, ssrCard.key, topCard.key],
      featuredBought: [],
    };
    storeSave();
  }
  return save.market;
}

export function craftStarSummary(tier: number, copies: number): string {
  const stars = computeStarsForCopies(tier, copies);
  return CRAFT_STARS[stars - 1].badge;
}
