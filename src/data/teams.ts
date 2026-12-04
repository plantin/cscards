export type RegionCode = 'CIS' | 'EU' | 'CN' | 'AMER' | 'APAC';
export type EraCode = '1.6' | 'GO_GOLDEN' | 'GO_MODERN' | 'CS2';
export type RoleCode = 'AWPer' | 'Entry' | 'Rifler' | 'IGL' | 'Lurker' | 'Anchor';
export type MapSceneId = 'dust2' | 'mirage' | 'inferno' | 'nuke' | 'bootcamp' | 'major_stage';

export interface TeamInfo {
  id: string;
  name: string;
  short: string;
  region: RegionCode;
  jerseyMain: string;
  jerseySub: string;
  jerseyTrim: string;
  homeMap: MapSceneId;
}

export const ROLE_LABELS: Record<RoleCode, string> = {
  AWPer: '主狙 AWPer',
  Entry: '突破手 Entry',
  Rifler: '步枪核心 Rifler',
  IGL: '战术指挥 IGL',
  Lurker: '自由人 Lurker',
  Anchor: '主点防守 Anchor',
};

export const ERA_LABELS: Record<EraCode, string> = {
  '1.6': 'CS 1.6 远古纪元',
  GO_GOLDEN: 'CS:GO 黄金王朝',
  GO_MODERN: 'CS:GO 群雄时代',
  CS2: 'CS2 新纪元',
};

export const REGION_LABELS: Record<RegionCode, string> = {
  CIS: '独联体赛区',
  EU: '欧洲赛区',
  CN: '中国赛区',
  AMER: '美洲赛区',
  APAC: '亚太赛区',
};

export const COUNTRY_INFO: Record<string, { name: string; flag: string }> = {
  UA: { name: '乌克兰', flag: '🇺🇦' },
  RU: { name: '俄罗斯', flag: '🇷🇺' },
  KZ: { name: '哈萨克斯坦', flag: '🇰🇿' },
  BY: { name: '白俄罗斯', flag: '🇧🇾' },
  UZ: { name: '乌兹别克斯坦', flag: '🇺🇿' },
  FR: { name: '法国', flag: '🇫🇷' },
  DK: { name: '丹麦', flag: '🇩🇰' },
  SE: { name: '瑞典', flag: '🇸🇪' },
  NO: { name: '挪威', flag: '🇳🇴' },
  FI: { name: '芬兰', flag: '🇫🇮' },
  PL: { name: '波兰', flag: '🇵🇱' },
  DE: { name: '德国', flag: '🇩🇪' },
  BA: { name: '波黑', flag: '🇧🇦' },
  RS: { name: '塞尔维亚', flag: '🇷🇸' },
  ME: { name: '黑山', flag: '🇲🇪' },
  EE: { name: '爱沙尼亚', flag: '🇪🇪' },
  LV: { name: '拉脱维亚', flag: '🇱🇻' },
  LT: { name: '立陶宛', flag: '🇱🇹' },
  SK: { name: '斯洛伐克', flag: '🇸🇰' },
  CZ: { name: '捷克', flag: '🇨🇿' },
  HU: { name: '匈牙利', flag: '🇭🇺' },
  RO: { name: '罗马尼亚', flag: '🇷🇴' },
  NL: { name: '荷兰', flag: '🇳🇱' },
  BE: { name: '比利时', flag: '🇧🇪' },
  GB: { name: '英国', flag: '🇬🇧' },
  ES: { name: '西班牙', flag: '🇪🇸' },
  PT: { name: '葡萄牙', flag: '🇵🇹' },
  TR: { name: '土耳其', flag: '🇹🇷' },
  IL: { name: '以色列', flag: '🇮🇱' },
  CN: { name: '中国', flag: '🇨🇳' },
  HK: { name: '中国香港', flag: '🇭🇰' },
  MN: { name: '蒙古', flag: '🇲🇳' },
  ID: { name: '印度尼西亚', flag: '🇮🇩' },
  MY: { name: '马来西亚', flag: '🇲🇾' },
  AU: { name: '澳大利亚', flag: '🇦🇺' },
  NZ: { name: '新西兰', flag: '🇳🇿' },
  US: { name: '美国', flag: '🇺🇸' },
  CA: { name: '加拿大', flag: '🇨🇦' },
  BR: { name: '巴西', flag: '🇧🇷' },
  AR: { name: '阿根廷', flag: '🇦🇷' },
  UY: { name: '乌拉圭', flag: '🇺🇾' },
  GT: { name: '危地马拉', flag: '🇬🇹' },
  ZA: { name: '南非', flag: '🇿🇦' },
};

export const TEAMS: Record<string, TeamInfo> = {
  NaVi: { id: 'NaVi', name: 'Natus Vincere', short: 'NAVI', region: 'CIS', jerseyMain: '#f5d000', jerseySub: '#141418', jerseyTrim: '#ffffff', homeMap: 'mirage' },
  Spirit: { id: 'Spirit', name: 'Team Spirit', short: 'SPIRIT', region: 'CIS', jerseyMain: '#15171c', jerseySub: '#eef2f5', jerseyTrim: '#28d888', homeMap: 'dust2' },
  Vitality: { id: 'Vitality', name: 'Team Vitality', short: 'VIT', region: 'EU', jerseyMain: '#181822', jerseySub: '#ffd000', jerseyTrim: '#ffffff', homeMap: 'dust2' },
  G2: { id: 'G2', name: 'G2 Esports', short: 'G2', region: 'EU', jerseyMain: '#1c1d24', jerseySub: '#d8dde6', jerseyTrim: '#e52535', homeMap: 'inferno' },
  FaZe: { id: 'FaZe', name: 'FaZe Clan', short: 'FAZE', region: 'EU', jerseyMain: '#d92232', jerseySub: '#16161c', jerseyTrim: '#f5c242', homeMap: 'nuke' },
  MOUZ: { id: 'MOUZ', name: 'MOUZ', short: 'MOUZ', region: 'EU', jerseyMain: '#c81d2e', jerseySub: '#1b1820', jerseyTrim: '#ffffff', homeMap: 'mirage' },
  Astralis: { id: 'Astralis', name: 'Astralis', short: 'AST', region: 'EU', jerseyMain: '#141722', jerseySub: '#e22338', jerseyTrim: '#ffffff', homeMap: 'nuke' },
  Liquid: { id: 'Liquid', name: 'Team Liquid', short: 'TL', region: 'AMER', jerseyMain: '#142a5c', jerseySub: '#f0f4ff', jerseyTrim: '#d8a848', homeMap: 'mirage' },
  FURIA: { id: 'FURIA', name: 'FURIA Esports', short: 'FURIA', region: 'AMER', jerseyMain: '#141418', jerseySub: '#f2f2f2', jerseyTrim: '#c8a24a', homeMap: 'mirage' },
  MongolZ: { id: 'MongolZ', name: 'The MongolZ', short: 'MGLZ', region: 'APAC', jerseyMain: '#1c4294', jerseySub: '#f2b830', jerseyTrim: '#e63232', homeMap: 'inferno' },
  EF: { id: 'EF', name: 'Eternal Fire', short: 'EF', region: 'EU', jerseyMain: '#d8282f', jerseySub: '#f6f6f8', jerseyTrim: '#ffae2b', homeMap: 'dust2' },
  VP: { id: 'VP', name: 'Virtus.pro', short: 'VP', region: 'CIS', jerseyMain: '#f06418', jerseySub: '#18181e', jerseyTrim: '#ffffff', homeMap: 'inferno' },
  Gambit: { id: 'Gambit', name: 'Gambit Esports', short: 'GMB', region: 'CIS', jerseyMain: '#c81e32', jerseySub: '#f2f4f8', jerseyTrim: '#1c2334', homeMap: 'mirage' },
  Cloud9: { id: 'Cloud9', name: 'Cloud9', short: 'C9', region: 'AMER', jerseyMain: '#1d8cf8', jerseySub: '#f4f8ff', jerseyTrim: '#152238', homeMap: 'inferno' },
  Heroic: { id: 'Heroic', name: 'HEROIC', short: 'HERO', region: 'EU', jerseyMain: '#d92b3a', jerseySub: '#1d1f28', jerseyTrim: '#ffffff', homeMap: 'nuke' },
  NIP: { id: 'NIP', name: 'Ninjas in Pyjamas', short: 'NIP', region: 'EU', jerseyMain: '#1c1b18', jerseySub: '#c8ab62', jerseyTrim: '#a8ff35', homeMap: 'nuke' },
  Fnatic: { id: 'Fnatic', name: 'Fnatic', short: 'FNC', region: 'EU', jerseyMain: '#18181e', jerseySub: '#ff6b00', jerseyTrim: '#ffffff', homeMap: 'inferno' },
  SK: { id: 'SK', name: 'SK Gaming / LG', short: 'SK', region: 'AMER', jerseyMain: '#1a56b8', jerseySub: '#f4f6fa', jerseyTrim: '#28c76f', homeMap: 'mirage' },
  Titan: { id: 'Titan', name: 'Titan / EnVyUs', short: 'TITAN', region: 'EU', jerseyMain: '#14264c', jerseySub: '#58b4ff', jerseyTrim: '#ffffff', homeMap: 'dust2' },
  ENCE: { id: 'ENCE', name: 'ENCE', short: 'ENCE', region: 'EU', jerseyMain: '#182238', jerseySub: '#ff7a1a', jerseyTrim: '#ffffff', homeMap: 'nuke' },
  Complexity: { id: 'Complexity', name: 'Complexity', short: 'COL', region: 'AMER', jerseyMain: '#122858', jerseySub: '#e22638', jerseyTrim: '#ffffff', homeMap: 'nuke' },
  BIG: { id: 'BIG', name: 'BIG', short: 'BIG', region: 'EU', jerseyMain: '#16161a', jerseySub: '#f0f0f2', jerseyTrim: '#d8ab4e', homeMap: 'dust2' },
  SAW: { id: 'SAW', name: 'SAW', short: 'SAW', region: 'EU', jerseyMain: '#18161a', jerseySub: '#d92632', jerseyTrim: '#ffffff', homeMap: 'nuke' },
  GamerLegion: { id: 'GamerLegion', name: 'GamerLegion', short: 'GL', region: 'EU', jerseyMain: '#1d355e', jerseySub: '#48b2ff', jerseyTrim: '#ffffff', homeMap: 'mirage' },
  ThreeDMAX: { id: 'ThreeDMAX', name: '3DMAX', short: '3DMAX', region: 'EU', jerseyMain: '#c8202c', jerseySub: '#f5f5f7', jerseyTrim: '#1c1c22', homeMap: 'inferno' },
  MIBR: { id: 'MIBR', name: 'MIBR / Imperial', short: 'MIBR', region: 'AMER', jerseyMain: '#152e22', jerseySub: '#f5cc28', jerseyTrim: '#ffffff', homeMap: 'inferno' },
  paiN: { id: 'paiN', name: 'paiN Gaming', short: 'PAIN', region: 'AMER', jerseyMain: '#1b181c', jerseySub: '#e62438', jerseyTrim: '#ffffff', homeMap: 'nuke' },
  Monte: { id: 'Monte', name: 'Monte / B8', short: 'B8', region: 'CIS', jerseyMain: '#1a2c54', jerseySub: '#f5c822', jerseyTrim: '#ffffff', homeMap: 'mirage' },
  FlyQuest: { id: 'FlyQuest', name: 'FlyQuest', short: 'FLY', region: 'APAC', jerseyMain: '#164d38', jerseySub: '#ebd9b4', jerseyTrim: '#52d68a', homeMap: 'inferno' },
  TYLOO: { id: 'TYLOO', name: 'TYLOO 天禄', short: 'TYLOO', region: 'CN', jerseyMain: '#c81828', jerseySub: '#181416', jerseyTrim: '#f5c542', homeMap: 'mirage' },
  LVG: { id: 'LVG', name: 'Lynn Vision', short: 'LVG', region: 'CN', jerseyMain: '#1e2236', jerseySub: '#ff6fa8', jerseyTrim: '#5ac8ff', homeMap: 'nuke' },
  RA: { id: 'RA', name: 'Rare Atom', short: 'RA', region: 'CN', jerseyMain: '#281848', jerseySub: '#9b5cff', jerseyTrim: '#ffd24c', homeMap: 'inferno' },
  wNv: { id: 'wNv', name: 'wNv.gm 传奇', short: 'wNv', region: 'CN', jerseyMain: '#163a8c', jerseySub: '#f4f6fa', jerseyTrim: '#e62828', homeMap: 'dust2' },
  HR: { id: 'HR', name: 'HellRaisers', short: 'HR', region: 'CIS', jerseyMain: '#b82228', jerseySub: '#1c181a', jerseyTrim: '#ff8c28', homeMap: 'bootcamp' },
  Academy: { id: 'Academy', name: '青训营 Academy', short: 'ACAD', region: 'CIS', jerseyMain: '#283044', jerseySub: '#8ca0c8', jerseyTrim: '#38e090', homeMap: 'bootcamp' },
};
