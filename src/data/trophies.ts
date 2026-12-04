export interface TrophyStatsSnapshot {
  draws: number;
  uniqueCards: number;
  level: number;
  tiers: [number, number, number, number, number];
  holoOrBetter: number; // stars >= 3
  goldFoil: number;     // stars === 4
  lowFloatFn: number;   // floatBp <= 700 (Factory New <= 0.07)
  quadZeroFloat: number; // floatBp <= 50 (<= 0.0050)
  majorChamps: number;
  cncsCards: number;
  awpers: number;
  igls: number;
  teamsCount: number;
  erasMin: number;
  packKindsOpened: number;
  marketClaims: number;
  scrapBuys: number;
  shares: number;
  gifts: number;
  favorites: number;
  hotMax: number;
  dryMax: number;
  soulTests: number;
  totalReached: number;
}

export interface TrophyTrackDef {
  id: string;
  name: string;
  goal: (n: number) => string;
  steps: [number, number][]; // [target, cupGrade 0..4]
  value: (s: TrophyStatsSnapshot) => number;
}

const TW = 0, TB = 1, TP = 2, TO = 3, TX = 4;

export const TROPHY_GRADES: readonly [string, string][] = [
  ['#f6f8fb', '#8d98ac'],
  ['#6aa8ff', '#1d4fc0'],
  ['#d87aff', '#6b2ac0'],
  ['#ffb347', '#c95208'],
  ['#ffffff', '#7a3fe0'],
];

export const TROPHY_TRACKS: TrophyTrackDef[] = [
  { id: 'open', name: '开箱狂人', goal: n => `累计撕开 ${n} 包选手胶囊`, steps: [[15, TW], [60, TB], [180, TP], [500, TO], [1000, TX]], value: s => s.draws },
  { id: 'cards', name: '明星图鉴', goal: n => `解锁 ${n} 张不同职业选手卡`, steps: [[15, TW], [40, TB], [75, TP], [105, TO], [125, TX]], value: s => s.uniqueCards },
  { id: 'level', name: '经理等级', goal: n => `俱乐部升至 ${n} 级`, steps: [[5, TW], [15, TB], [35, TP], [65, TO], [100, TX]], value: s => s.level },
  { id: 'sr', name: '保密收藏', goal: n => `拥有 ${n} 张保密级 (SR) 选手卡`, steps: [[3, TW], [10, TB], [22, TP], [32, TO], [40, TX]], value: s => s.tiers[2] },
  { id: 'ssr', name: '隐秘殿堂', goal: n => `拥有 ${n} 张隐秘级 (SSR) 巨星卡`, steps: [[1, TB], [5, TP], [12, TO], [22, TX]], value: s => s.tiers[3] },
  { id: 'ur', name: 'GOAT 封神', goal: n => `拥有 ${n} 张非凡金 (UR) 传奇卡`, steps: [[1, TP], [4, TO], [10, TX]], value: s => s.tiers[4] },
  { id: 'holo', name: '全息合成师', goal: n => `将 ${n} 张卡突破至 ★3 全息及以上`, steps: [[1, TB], [6, TP], [18, TO], [35, TX]], value: s => s.holoOrBetter },
  { id: 'gold', name: '纯金满破王', goal: n => `将 ${n} 张卡满破至 ★4 冠军金标`, steps: [[1, TP], [5, TO], [15, TX]], value: s => s.goldFoil },
  { id: 'fn', name: '崭新出厂控', goal: n => `收集 ${n} 张崭新出厂 (磨损≤0.07) 卡`, steps: [[3, TW], [12, TB], [30, TP], [55, TO], [80, TX]], value: s => s.lowFloatFn },
  { id: 'float00', name: '极品低磨皇', goal: n => `刷出 ${n} 张磨损 ≤ 0.0050 的极品编号`, steps: [[1, TP], [3, TO], [6, TX]], value: s => s.quadZeroFloat },
  { id: 'major', name: 'Major 荣耀', goal: n => `收集 ${n} 张 Major 冠军成员卡`, steps: [[3, TW], [10, TB], [20, TP], [30, TO], [38, TX]], value: s => s.majorChamps },
  { id: 'cncs', name: 'CNCS 信仰', goal: n => `收集 ${n} 张中国赛区选手卡`, steps: [[3, TW], [8, TB], [14, TP], [18, TO], [22, TX]], value: s => s.cncsCards },
  { id: 'awp', name: '狙神俱乐部', goal: n => `收集 ${n} 张主狙 (AWPer) 选手卡`, steps: [[4, TW], [10, TB], [18, TP], [26, TO], [32, TX]], value: s => s.awpers },
  { id: 'igl', name: '战术研究室', goal: n => `收集 ${n} 张战术指挥 (IGL) 选手卡`, steps: [[3, TW], [8, TB], [14, TP], [18, TO]], value: s => s.igls },
  { id: 'teams', name: '豪门巡礼', goal: n => `点亮 ${n} 支不同战队的选手`, steps: [[6, TW], [14, TB], [22, TP], [28, TO], [32, TX]], value: s => s.teamsCount },
  { id: 'eras', name: '跨越版本', goal: n => `四个历史纪元各收集至少 ${n} 张卡`, steps: [[1, TW], [3, TB], [6, TP], [8, TO]], value: s => s.erasMin },
  { id: 'kinds', name: '胶囊品鉴家', goal: n => `开启过 ${n} 种不同主题胶囊`, steps: [[3, TW], [7, TB], [12, TP], [16, TO], [19, TX]], value: s => s.packKindsOpened },
  { id: 'hot', name: '连出红紫', goal: n => `连续 ${n} 包开出受限级 (R) 及以上`, steps: [[3, TW], [5, TB], [8, TP], [12, TO], [15, TX]], value: s => s.hotMax },
  { id: 'dry', name: '蓝天白云', goal: n => `连续 ${n} 包只出军规蓝 (N)`, steps: [[4, TB], [7, TP], [10, TO], [12, TX]], value: s => s.dryMax },
  { id: 'market', name: '转会常客', goal: n => `在市场领取或兑换 ${n} 次补给`, steps: [[5, TW], [20, TB], [50, TP], [120, TO]], value: s => s.marketClaims + s.scrapBuys },
  { id: 'soul', name: '灵魂羁绊', goal: n => `完成 ${n} 次本命职业哥 ID 匹配`, steps: [[1, TB], [3, TP], [8, TO]], value: s => s.soulTests },
  { id: 'fav', name: '梦之队首发', goal: n => `星标收藏 ${n} 张心仪选手卡`, steps: [[5, TW], [12, TB], [25, TP], [45, TO]], value: s => s.favorites },
  { id: 'shares', name: '晒卡达人', goal: n => `生成分享卡图 ${n} 次`, steps: [[1, TW], [5, TB], [15, TP]], value: s => s.shares },
  { id: 'total', name: '大满贯传奇', goal: n => `累计摘得 ${n} 座成就奖杯`, steps: [[10, TW], [25, TB], [45, TP], [65, TO], [85, TX]], value: s => s.totalReached },
];
