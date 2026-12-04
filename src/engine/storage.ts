import { PACK_KINDS } from '../data/packs.ts';
import { PRO_CARD_BY_KEY } from '../data/proPlayers.ts';

export const SAVE_STORAGE_KEY = 'cs2-pro-cards-save-v1';

export interface CardOwnedRecord {
  copies: number;
  bestFloatBp: number; // 0..10000
  gifted?: boolean;
}

export interface PendingCardDraw {
  key: string;
  floatBp: number;
  tier: number;
  soulName?: string;
}

export interface PendingPackState {
  pack: string;
  first: PendingCardDraw;
  rest: PendingCardDraw[];
}

export interface MarketSaveState {
  slot: string;
  offers: string[];
  claimed: number[];
  goldClaimLevel: number;
  baseAt: number;
  featuredCards: string[];
  featuredBought: number[];
}

export interface TrophySaveState {
  seen: Record<string, number>;
  kinds: string[];
  marketClaims: number;
  scrapBuys: number;
  shares: number;
  gifts: number;
  hot: number;
  hotMax: number;
  dry: number;
  dryMax: number;
}

export interface GameSave {
  keys: string[];
  owned: Record<string, CardOwnedRecord>;
  favorites: string[];
  scraps: number;
  draws: number;
  sound: boolean;
  guideSeen: boolean;
  packs: Record<string, number>;
  currentPack: string;
  pending: PendingPackState | null;
  parked: Record<string, PendingPackState>;
  level: {
    lv: number;
    charge: number;
    tints: number[];
  };
  chests: number;
  pity: { off: boolean; boost: number };
  pitySR: { off: boolean; boost: number };
  urPity: number;
  market: MarketSaveState | null;
  soulRecords: Record<string, string>;
  giftDay: { day: string; count: number } | null;
  trophy: TrophySaveState;
}

export function validCardKey(key: unknown): key is string {
  return typeof key === 'string' && PRO_CARD_BY_KEY.has(key);
}

export function validPackKey(key: unknown): key is string {
  if (typeof key !== 'string') return false;
  const [kind, countStr] = key.split(':');
  const count = Number(countStr);
  return Object.prototype.hasOwnProperty.call(PACK_KINDS, kind) && [1, 3, 5, 10].includes(count);
}

export function createFreshSave(): GameSave {
  return {
    keys: [],
    owned: {},
    favorites: [],
    scraps: 60,
    draws: 0,
    sound: true,
    guideSeen: false,
    packs: {
      'base:1': 12,
      'eraCs2:3': 1,
      'cn:3': 1,
      'soul:1': 1,
    },
    currentPack: 'base:1',
    pending: null,
    parked: {},
    level: { lv: 1, charge: 0, tints: [] },
    chests: 0,
    pity: { off: false, boost: 0 },
    pitySR: { off: false, boost: 0 },
    urPity: 0,
    market: null,
    soulRecords: {},
    giftDay: null,
    trophy: {
      seen: {},
      kinds: [],
      marketClaims: 0,
      scrapBuys: 0,
      shares: 0,
      gifts: 0,
      hot: 0,
      hotMax: 0,
      dry: 0,
      dryMax: 0,
    },
  };
}

function sanitizePending(raw: unknown): PendingPackState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!validPackKey(r.pack)) return null;
  const parseDraw = (d: unknown): PendingCardDraw | null => {
    if (!d || typeof d !== 'object') return null;
    const o = d as Record<string, unknown>;
    if (!validCardKey(o.key)) return null;
    const def = PRO_CARD_BY_KEY.get(o.key)!;
    const floatBp = Math.max(0, Math.min(10000, Math.round(Number(o.floatBp) || 350)));
    return {
      key: o.key,
      floatBp,
      tier: def.tier,
      soulName: typeof o.soulName === 'string' ? o.soulName.slice(0, 24) : undefined,
    };
  };
  const first = parseDraw(r.first);
  if (!first) return null;
  const rest = Array.isArray(r.rest) ? r.rest.map(parseDraw).filter((x): x is PendingCardDraw => !!x) : [];
  return { pack: r.pack, first, rest };
}

export function loadGameSave(): GameSave {
  const fresh = createFreshSave();
  try {
    const rawStr = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!rawStr) return fresh;
    const raw = JSON.parse(rawStr);
    if (!raw || typeof raw !== 'object') return fresh;

    const keys = Array.isArray(raw.keys) ? [...new Set(raw.keys.filter(validCardKey))] : [];
    const owned: Record<string, CardOwnedRecord> = {};
    for (const key of keys) {
      const ro = raw.owned?.[key];
      owned[key] = {
        copies: Math.max(1, Math.floor(Number(ro?.copies) || 1)),
        bestFloatBp: Math.max(0, Math.min(10000, Math.round(Number(ro?.bestFloatBp ?? 500)))),
        gifted: !!ro?.gifted,
      };
    }
    const present = new Set(keys);
    const favorites = Array.isArray(raw.favorites)
      ? [...new Set(raw.favorites.filter((k: unknown): k is string => validCardKey(k) && present.has(k)))]
      : [];

    const packs: Record<string, number> = {};
    if (raw.packs && typeof raw.packs === 'object') {
      for (const [k, v] of Object.entries(raw.packs)) {
        const n = Math.floor(Number(v));
        if (validPackKey(k) && n > 0) packs[k] = n;
      }
    }
    const currentPack =
      validPackKey(raw.currentPack) && packs[raw.currentPack]
        ? raw.currentPack
        : Object.keys(packs)[0] ?? 'base:1';

    const lv = Math.max(1, Math.floor(Number(raw.level?.lv) || 1));
    const charge = Math.max(0, Math.min(9, Math.floor(Number(raw.level?.charge) || 0)));
    const tints = Array.isArray(raw.level?.tints)
      ? raw.level.tints.slice(0, charge).map((t: unknown) => Math.max(0, Math.min(4, Number(t) | 0)))
      : [];

    const parked: Record<string, PendingPackState> = {};
    if (raw.parked && typeof raw.parked === 'object') {
      for (const [pk, pv] of Object.entries(raw.parked)) {
        const parsed = sanitizePending(pv);
        if (validPackKey(pk) && parsed) parked[pk] = parsed;
      }
    }

    const rt = raw.trophy ?? {};
    const trophy: TrophySaveState = {
      seen: rt.seen && typeof rt.seen === 'object' ? { ...rt.seen } : {},
      kinds: Array.isArray(rt.kinds) ? rt.kinds.filter((x: unknown): x is string => typeof x === 'string') : [],
      marketClaims: Math.max(0, Number(rt.marketClaims) || 0),
      scrapBuys: Math.max(0, Number(rt.scrapBuys) || 0),
      shares: Math.max(0, Number(rt.shares) || 0),
      gifts: Math.max(0, Number(rt.gifts) || 0),
      hot: Math.max(0, Number(rt.hot) || 0),
      hotMax: Math.max(0, Number(rt.hotMax) || 0),
      dry: Math.max(0, Number(rt.dry) || 0),
      dryMax: Math.max(0, Number(rt.dryMax) || 0),
    };

    return {
      keys,
      owned,
      favorites,
      scraps: Math.max(0, Math.floor(Number(raw.scraps) || 0)),
      draws: Math.max(0, Math.floor(Number(raw.draws) || 0)),
      sound: raw.sound !== false,
      guideSeen: raw.guideSeen === true,
      packs,
      currentPack,
      pending: sanitizePending(raw.pending),
      parked,
      level: { lv, charge, tints },
      chests: Math.max(0, Math.floor(Number(raw.chests) || 0)),
      pity: {
        off: !!raw.pity?.off,
        boost: Math.max(0, Math.min(0.8, Number(raw.pity?.boost) || 0)),
      },
      pitySR: {
        off: !!raw.pitySR?.off,
        boost: Math.max(0, Math.min(0.5, Number(raw.pitySR?.boost) || 0)),
      },
      urPity: typeof raw.urPity === 'number' ? Math.max(-1, Math.min(500, Math.floor(raw.urPity))) : 0,
      market: raw.market && typeof raw.market === 'object' ? raw.market : null,
      soulRecords: raw.soulRecords && typeof raw.soulRecords === 'object' ? { ...raw.soulRecords } : {},
      giftDay: raw.giftDay && typeof raw.giftDay === 'object' ? raw.giftDay : null,
      trophy,
    };
  } catch {
    return fresh;
  }
}

export const save: GameSave = loadGameSave();

export function storeSave(): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}

export function exportSaveJson(): string {
  return JSON.stringify(save);
}

export function importSaveJson(jsonText: string): boolean {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.keys)) return false;
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(parsed));
    const reloaded = loadGameSave();
    Object.assign(save, reloaded);
    storeSave();
    return true;
  } catch {
    return false;
  }
}

export function resetAllSave(): void {
  const fresh = createFreshSave();
  Object.assign(save, fresh);
  storeSave();
}
