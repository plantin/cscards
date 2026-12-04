import { type ProPlayerCardDef, PRO_CARD_BY_KEY, PRO_CARDS } from '../data/proPlayers.ts';
import { type CardOwnedRecord, save } from '../engine/storage.ts';

export interface RarityMeta {
  key: 'N' | 'R' | 'SR' | 'SSR' | 'UR';
  label: string;
  cs2Grade: string;
  desc: string;
}

export const RARITIES: readonly RarityMeta[] = [
  { key: 'N', label: '军规级', cs2Grade: 'Mil-Spec 军规蓝', desc: '次级联赛主力 / 挑战者组拼图' },
  { key: 'R', label: '受限级', cs2Grade: 'Restricted 受限紫', desc: '二线劲旅核心 / 豪门战术绿叶' },
  { key: 'SR', label: '保密级', cs2Grade: 'Classified 保密粉', desc: '一线豪门主力 / 大赛高光名将' },
  { key: 'SSR', label: '隐秘级', cs2Grade: 'Covert 隐秘红', desc: 'HLTV Top 20 巨星 / Major 冠军核心' },
  { key: 'UR', label: '非凡金', cs2Grade: 'Major Legend 殿堂金', desc: 'Major MVP / 年度 Top 1 封神金卡' },
];

export const ATTRIBUTE_META = [
  { key: 'aim', name: '枪法', en: 'AIM', desc: '第一发定位、爆头率与长短枪控枪水准。' },
  { key: 'sense', name: '意识', en: 'SENSE', desc: '残局走位阅读、时机把握与战术道具理解。' },
  { key: 'mental', name: '心态', en: 'MENTAL', desc: '万人场馆抗压能力、逆风韧性与防红温定力。' },
  { key: 'fame', name: '荣誉', en: 'FAME', desc: '大赛奖杯分量、MVP 勋章与社区传奇影响力。' },
  { key: 'reflex', name: '反应', en: 'REFLEX', desc: '拉枪开镜帧率、急停衔接与极限神经反射。' },
  { key: 'clutch', name: '残局', en: 'CLUTCH', desc: '少打多 1vX 收割能力与关键局绝境翻盘气运。' },
] as const;

export interface CraftStarMeta {
  star: 1 | 2 | 3 | 4;
  name: string;
  short: string;
  attrBonus: number;
  ratingBonus: number;
  badge: string;
}

export const CRAFT_STARS: readonly CraftStarMeta[] = [
  { star: 1, name: '普通纸质', short: '纸质', attrBonus: 0, ratingBonus: 0, badge: '★1 纸质' },
  { star: 2, name: '闪亮星砂', short: '闪亮', attrBonus: 2, ratingBonus: 0.02, badge: '★★ 闪亮' },
  { star: 3, name: '全息镭射', short: '全息', attrBonus: 5, ratingBonus: 0.05, badge: '★★★ 全息' },
  { star: 4, name: '冠军金标', short: '金标', attrBonus: 9, ratingBonus: 0.09, badge: '★★★★ 金标' },
];

// Copies thresholds for [★1, ★2, ★3, ★4] by card rarity tier
export const STAR_COPY_THRESHOLDS: readonly [number, number, number, number][] = [
  [1, 3, 7, 14], // N
  [1, 3, 6, 12], // R
  [1, 2, 5, 9],  // SR
  [1, 2, 4, 7],  // SSR
  [1, 2, 3, 5],  // UR
];

export function computeStarsForCopies(tier: number, copies: number): 1 | 2 | 3 | 4 {
  const req = STAR_COPY_THRESHOLDS[tier] ?? STAR_COPY_THRESHOLDS[0];
  if (copies >= req[3]) return 4;
  if (copies >= req[2]) return 3;
  if (copies >= req[1]) return 2;
  return 1;
}

export function nextStarRequirement(tier: number, copies: number): number | null {
  const req = STAR_COPY_THRESHOLDS[tier] ?? STAR_COPY_THRESHOLDS[0];
  for (const r of req) {
    if (copies < r) return r;
  }
  return null;
}

export interface WearInfo {
  floatBp: number;
  floatStr: string;
  shortCode: 'FN' | 'MW' | 'FT' | 'WW' | 'BS';
  label: string;
  isUltraLow: boolean; // <= 0.0050
  isBlackSteel: boolean; // >= 0.9900
}

export function formatWear(floatBp: number): WearInfo {
  const clamped = Math.max(0, Math.min(10000, Math.round(floatBp)));
  const val = clamped / 10000;
  const floatStr = val === 1 ? '1.0000' : val.toFixed(4);
  const isUltraLow = clamped <= 50;
  const isBlackSteel = clamped >= 9900;
  if (clamped <= 700) {
    return { floatBp: clamped, floatStr, shortCode: 'FN', label: isUltraLow ? '极品崭新' : '崭新出厂', isUltraLow, isBlackSteel };
  }
  if (clamped <= 1500) {
    return { floatBp: clamped, floatStr, shortCode: 'MW', label: '略有磨损', isUltraLow, isBlackSteel };
  }
  if (clamped <= 3800) {
    return { floatBp: clamped, floatStr, shortCode: 'FT', label: '久经沙场', isUltraLow, isBlackSteel };
  }
  if (clamped <= 4500) {
    return { floatBp: clamped, floatStr, shortCode: 'WW', label: '破损不堪', isUltraLow, isBlackSteel };
  }
  return { floatBp: clamped, floatStr, shortCode: 'BS', label: isBlackSteel ? '极品黑牌' : '战痕累累', isUltraLow, isBlackSteel };
}

export function attrScoreTier(score: number): number {
  if (score >= 99) return 4;
  if (score >= 95) return 3;
  if (score >= 90) return 2;
  if (score >= 84) return 1;
  return 0;
}

export interface ResolvedAttribute {
  index: number;
  name: string;
  en: string;
  desc: string;
  score: number;
  tier: number;
}

export interface ResolvedProCard {
  def: ProPlayerCardDef;
  key: string;
  tier: number;
  copies: number;
  stars: 1 | 2 | 3 | 4;
  craft: CraftStarMeta;
  nextCopies: number | null;
  wear: WearInfo;
  rating: number;
  ratingStr: string;
  score: number;
  attributes: ResolvedAttribute[];
  gifted: boolean;
}

export function resolveProCard(
  keyOrDef: string | ProPlayerCardDef,
  overrideFloatBp?: number,
  overrideStars?: 1 | 2 | 3 | 4
): ResolvedProCard {
  const def = typeof keyOrDef === 'string' ? PRO_CARD_BY_KEY.get(keyOrDef) ?? PRO_CARDS[0] : keyOrDef;
  const rec: CardOwnedRecord | undefined = save.owned[def.key];
  const copies = rec?.copies ?? 1;
  const stars = overrideStars ?? computeStarsForCopies(def.tier, copies);
  const craft = CRAFT_STARS[stars - 1];
  const nextCopies = nextStarRequirement(def.tier, copies);
  const floatBp = overrideFloatBp ?? rec?.bestFloatBp ?? 350;
  const wear = formatWear(floatBp);

  const attributes: ResolvedAttribute[] = ATTRIBUTE_META.map((meta, idx) => {
    const raw = def.attrs[idx] ?? 80;
    const boosted = Math.min(109, raw + craft.attrBonus);
    return {
      index: idx,
      name: meta.name,
      en: meta.en,
      desc: meta.desc,
      score: boosted,
      tier: attrScoreTier(boosted),
    };
  });

  const rating = +(def.rating + craft.ratingBonus).toFixed(2);
  const avgAttr = attributes.reduce((sum, a) => sum + a.score, 0) / 6;
  const perkBonus = def.perks.reduce((sum, p) => sum + (p.tier + 1) * 2.2, 0);
  const tierBase = [0, 14, 28, 44, 62][def.tier] ?? 0;
  const score = Math.round(avgAttr + perkBonus + tierBase);

  return {
    def,
    key: def.key,
    tier: def.tier,
    copies,
    stars,
    craft,
    nextCopies,
    wear,
    rating,
    ratingStr: rating.toFixed(2),
    score,
    attributes,
    gifted: !!rec?.gifted,
  };
}
