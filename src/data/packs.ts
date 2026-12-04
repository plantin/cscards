import type { ProPlayerCardDef } from './proPlayers.ts';

export type ShelfCategory = 'normal' | 'blue' | 'purple' | 'gold';

export interface PackKindDef {
  id: string;
  name: string;
  subtitle: string;
  shelf: ShelfCategory;
  weights: [number, number, number, number, number]; // [N, R, SR, SSR, UR] relative base multipliers or fixed weights
  useFixedWeights?: boolean;
  emblem: 'cs2' | 'cis' | 'eu' | 'cn' | 'amer' | 'apac' | 'era16' | 'erago' | 'eracs2' | 'awp' | 'entry' | 'igl' | 'major' | 'top20' | 'soul' | 'unowned';
  palette: [string, string, string]; // [topBg, bottomBg, accent]
  foilTone?: 'blue' | 'purple' | 'gold' | 'red' | null;
  filter?: (card: ProPlayerCardDef) => boolean;
  interactiveSoul?: boolean;
  preferUnowned?: boolean;
}

export const BASE_LEVEL_START: [number, number, number, number, number] = [4200, 1400, 260, 35, 4];
export const BASE_LEVEL_REF: [number, number, number, number, number] = [900, 500, 140, 28, 5];

export const PACK_KINDS: Record<string, PackKindDef> = {
  base: {
    id: 'base',
    name: 'CS2 标准选手包',
    subtitle: '全时期全赛区职业选手卡池',
    shelf: 'normal',
    weights: [1, 1, 1, 1, 1],
    emblem: 'cs2',
    palette: ['#182442', '#0b1020', '#ffb020'],
    foilTone: null,
  },
  cis: {
    id: 'cis',
    name: '独联体猛男包',
    subtitle: 'Spirit / NaVi / VP 等 CIS 钢枪群星',
    shelf: 'normal',
    weights: [1, 1, 1, 1, 1],
    emblem: 'cis',
    palette: ['#2c2214', '#120f0c', '#ffd000'],
    foilTone: null,
    filter: c => c.region === 'CIS',
  },
  cisRare: {
    id: 'cisRare',
    name: '闪亮独联体胶囊',
    subtitle: '必出受限级(R)及以上独联体选手',
    shelf: 'blue',
    weights: [0, 500, 130, 22, 3],
    useFixedWeights: true,
    emblem: 'cis',
    palette: ['#1b3a7a', '#0c1a3e', '#68b5ff'],
    foilTone: 'blue',
    filter: c => c.region === 'CIS',
  },
  eu: {
    id: 'eu',
    name: '欧洲豪门战术包',
    subtitle: 'Vitality / FaZe / G2 / MOUZ / Astralis',
    shelf: 'normal',
    weights: [1, 1, 1, 1, 1],
    emblem: 'eu',
    palette: ['#16264c', '#0b1228', '#5c9dff'],
    foilTone: null,
    filter: c => c.region === 'EU',
  },
  euRare: {
    id: 'euRare',
    name: '闪亮欧洲豪门胶囊',
    subtitle: '必出受限级(R)及以上欧洲赛区选手',
    shelf: 'blue',
    weights: [0, 500, 130, 22, 3],
    useFixedWeights: true,
    emblem: 'eu',
    palette: ['#1e4294', '#0d1e4a', '#8ec5ff'],
    foilTone: 'blue',
    filter: c => c.region === 'EU',
  },
  cn: {
    id: 'cn',
    name: 'CNCS 东方赛区包',
    subtitle: 'wNv / TYLOO / LVG / RA 历代名将',
    shelf: 'normal',
    weights: [1, 1, 1, 1, 1],
    emblem: 'cn',
    palette: ['#4a121c', '#1e080c', '#f5c542'],
    foilTone: null,
    filter: c => c.region === 'CN' || c.country === 'CN' || c.country === 'HK',
  },
  cnRare: {
    id: 'cnRare',
    name: '闪亮 CNCS 纪念胶囊',
    subtitle: '必出受限级(R)及以上中国赛区代表卡',
    shelf: 'blue',
    weights: [0, 480, 150, 28, 3],
    useFixedWeights: true,
    emblem: 'cn',
    palette: ['#7a1828', '#2c0810', '#ffd86b'],
    foilTone: 'red',
    filter: c => c.region === 'CN' || c.country === 'CN' || c.country === 'HK',
  },
  amer: {
    id: 'amer',
    name: '美洲狂热赛区包',
    subtitle: 'Liquid / SK / FURIA / Cloud9 / MIBR',
    shelf: 'normal',
    weights: [1, 1, 1, 1, 1],
    emblem: 'amer',
    palette: ['#143828', '#091a12', '#38e08c'],
    foilTone: null,
    filter: c => c.region === 'AMER',
  },
  apac: {
    id: 'apac',
    name: '亚太铁骑挑战包',
    subtitle: 'The MongolZ / FlyQuest 及亚洲豪强',
    shelf: 'normal',
    weights: [1, 1, 1, 1, 1],
    emblem: 'apac',
    palette: ['#1c3458', '#0c182c', '#f5b83d'],
    foilTone: null,
    filter: c => c.region === 'APAC' || c.region === 'CN',
  },
  era16: {
    id: 'era16',
    name: '1.6 远古大神包',
    subtitle: '重返 2005–2012 拓荒传奇岁月',
    shelf: 'purple',
    weights: [0, 380, 180, 45, 8],
    useFixedWeights: true,
    emblem: 'era16',
    palette: ['#3d2a16', '#1a1108', '#f0c478'],
    foilTone: 'purple',
    filter: c => c.era === '1.6',
  },
  eraGolden: {
    id: 'eraGolden',
    name: 'CS:GO 黄金王朝包',
    subtitle: 'NIP / Fnatic / SK / Astralis 王朝岁月',
    shelf: 'normal',
    weights: [1, 1, 1, 1, 1],
    emblem: 'erago',
    palette: ['#2d1e4a', '#130c24', '#c99bff'],
    foilTone: null,
    filter: c => c.era === 'GO_GOLDEN' || c.era === 'GO_MODERN',
  },
  eraCs2: {
    id: 'eraCs2',
    name: 'CS2 新王登基包',
    subtitle: '2024 哥本哈根与上海 Major 新生代',
    shelf: 'normal',
    weights: [1, 1, 1, 1, 1],
    emblem: 'eracs2',
    palette: ['#2e2010', '#161008', '#ff9914'],
    foilTone: null,
    filter: c => c.era === 'CS2',
  },
  awp: {
    id: 'awp',
    name: '狙神专精胶囊',
    subtitle: '仅含一击必杀的主狙 AWPer 选手',
    shelf: 'blue',
    weights: [200, 450, 140, 26, 4],
    useFixedWeights: true,
    emblem: 'awp',
    palette: ['#163832', '#081a17', '#42f5c5'],
    foilTone: 'blue',
    filter: c => c.role === 'AWPer',
  },
  entry: {
    id: 'entry',
    name: '突破手狂暴包',
    subtitle: '仅含撕裂防线的 Entry / 锋线步枪手',
    shelf: 'normal',
    weights: [1, 1, 1, 1, 1],
    emblem: 'entry',
    palette: ['#481620', '#1e080d', '#ff5a6e'],
    foilTone: null,
    filter: c => c.role === 'Entry' || c.role === 'Rifler',
  },
  igl: {
    id: 'igl',
    name: '最强大脑指挥包',
    subtitle: '运筹帷幄的传奇战术指挥 IGL 专场',
    shelf: 'normal',
    weights: [1, 1, 1, 1, 1],
    emblem: 'igl',
    palette: ['#1c2842', '#0b101d', '#90b8ff'],
    foilTone: null,
    filter: c => c.role === 'IGL',
  },
  prodigy: {
    id: 'prodigy',
    name: 'U19 天才少年包',
    subtitle: '收录 19 岁及以下横空出世的少年天才',
    shelf: 'blue',
    weights: [180, 420, 160, 30, 5],
    useFixedWeights: true,
    emblem: 'eracs2',
    palette: ['#221c52', '#0e0b26', '#a88cff'],
    foilTone: 'blue',
    filter: c => c.age <= 19,
  },
  superRare: {
    id: 'superRare',
    name: '全息保密胶囊',
    subtitle: '保底保密级(SR)起，高概率出隐秘与金卡',
    shelf: 'purple',
    weights: [0, 0, 120, 22, 3],
    useFixedWeights: true,
    emblem: 'top20',
    palette: ['#4a1868', '#1d082c', '#f57aff'],
    foilTone: 'purple',
  },
  soul: {
    id: 'soul',
    name: '本命职业哥测试包',
    subtitle: '输入你的游戏 ID，测出灵魂绑定的职业选手',
    shelf: 'purple',
    weights: [180, 360, 180, 45, 6],
    useFixedWeights: true,
    emblem: 'soul',
    palette: ['#461638', '#1c0818', '#ff85c8'],
    foilTone: 'purple',
    interactiveSoul: true,
  },
  unowned: {
    id: 'unowned',
    name: '未收录定向补全包',
    subtitle: '优先开出你图鉴尚未拥有的职业选手卡',
    shelf: 'purple',
    weights: [260, 400, 150, 30, 4],
    useFixedWeights: true,
    emblem: 'unowned',
    palette: ['#143e48', '#081b20', '#58f0ff'],
    foilTone: 'purple',
    preferUnowned: true,
  },
  majorGold: {
    id: 'majorGold',
    name: 'Major 传奇金标胶囊',
    subtitle: '仅含 Major 冠军与殿堂巨星 (SSR / UR)',
    shelf: 'gold',
    weights: [0, 0, 0, 88, 12],
    useFixedWeights: true,
    emblem: 'major',
    palette: ['#6e480c', '#2b1a04', '#ffe27a'],
    foilTone: 'gold',
    filter: c => c.tier >= 3 || !!c.majorChamp,
  },
};

export function parsePackKey(packKey: string): { kindId: string; kind: PackKindDef; count: number } {
  const [rawKind, rawCount] = String(packKey || 'base:1').split(':');
  const kind = PACK_KINDS[rawKind] ?? PACK_KINDS.base;
  const count = Math.max(1, Math.min(10, Number(rawCount) || 1));
  return { kindId: kind.id, kind, count };
}

export function packAllowedTiers(packKey: string): number[] {
  const { kind } = parsePackKey(packKey);
  return kind.weights.flatMap((w, tier) => (w > 0 ? [tier] : []));
}
