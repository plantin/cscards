export interface PerkInfo {
  id: string;
  name: string;
  desc: string;
  scene: string;
}

export const PERKS: Record<string, PerkInfo> = {
  // UR Signature Legends
  donk_slide: {
    id: 'donk_slide',
    name: '滑步横拉',
    desc: 'CS2 标志性的超高速大拉急停爆头，破坏对手架点预瞄节奏，见面即秒杀。',
    scene: '卡托维兹 & 上海 Major 全场压制突破',
  },
  falling_awp: {
    id: 'falling_awp',
    name: '天降正义盲狙',
    desc: '在空中下落与极端劣势残局中完成不可思议的盲狙双杀，永久镌刻地图涂鸦。',
    scene: 'Cache B点天降盲狙 1v2 名场面',
  },
  jumping_awp: {
    id: 'jumping_awp',
    name: '跳狙双杀涂鸦',
    desc: '绝境孤守储藏室连跳盲狙四杀翻盘，直接改写 Major 决赛历史的奇迹之手。',
    scene: 'Mirage B小跳狙四杀天秀涂鸦',
  },
  magic_stick: {
    id: 'magic_stick',
    name: '未削冥狙统御',
    desc: '人狙合一的极限移动开镜帧率，把 AWP 打成近战霰弹枪的恐怖统治力。',
    scene: '2014 巅峰 Titan 移动炮台',
  },
  fire_defuse: {
    id: 'fire_defuse',
    name: '烈火强拆天使',
    desc: '无视燃烧弹烈焰直至生命最后一刻完成 0.1 秒极限拆包，收获官方地图涂鸦。',
    scene: 'Overpass B点燃烧的拆弹天使',
  },
  dynasty_igl: {
    id: 'dynasty_igl',
    name: '四冠王朝大脑',
    desc: '重新定义现代 CS 道具协同与默认控图体系，率队缔造前无古人的四座 Major 王朝。',
    scene: 'Astralis 红星王朝战术教科书',
  },
  goat_aura: {
    id: 'goat_aura',
    name: 'GOAT 绝对领域',
    desc: '步枪、大狙、手枪无死角拉满，顺风毁灭比赛、逆风一神带四眼的至臻统治感。',
    scene: '年度 HLTV Top 1 殿堂封神赛季',
  },
  ancient_god: {
    id: 'ancient_god',
    name: '1.6 远古图腾',
    desc: '跨越十余年版本更迭依然屹立巅峰的拓荒宗师，身法与枪感早已化入本能。',
    scene: 'CS 1.6 至 CS:GO 双修殿堂传奇',
  },
  clutch_minister: {
    id: 'clutch_minister',
    name: '残局大心脏之神',
    desc: '越到 1v3、1v4 绝境越冷静如冰，精准拆解所有对手站位完成史诗逆转。',
    scene: '大赛关键局残局胜率榜首',
  },

  // SSR / Elite Perks
  ak_onetap: {
    id: 'ak_onetap',
    name: 'AK 一颗子机器',
    desc: '准星永远吸附在敌人头线高度，第一发子弹定生死，爆头率常年冠绝赛场。',
    scene: '长距离对枪一发入魂',
  },
  deagle_god: {
    id: 'deagle_god',
    name: '沙鹰毁天灭地',
    desc: '700 块的沙漠之鹰打出 4750 块大狙的威慑力，强起局凭一己之力撕碎全甲防线。',
    scene: 'ECO 局沙鹰连爆五头翻盘',
  },
  awp_turret: {
    id: 'awp_turret',
    name: '狙击防线叹息墙',
    desc: '选位刁钻、从不空枪的体系型主狙，只要大狙在手就能锁死整条进攻走廊。',
    scene: '高胜率稳健架点与转点双杀',
  },
  major_mr: {
    id: 'major_mr',
    name: '大赛舞台大心脏',
    desc: '场馆欢呼越震耳、比分越焦灼，发挥越超神的决赛先生。',
    scene: 'Major 淘汰赛场馆舞台爆发',
  },
  lurk_master: {
    id: 'lurk_master',
    name: '教科书级断后摸排',
    desc: '精准捕捉对手回防空隙，悄无声息摸穿侧翼收割背身，令防守方风声鹤唳。',
    scene: '残局侧翼静音绕后奇袭',
  },
  pistol_king: {
    id: 'pistol_king',
    name: '手枪局定海神针',
    desc: 'USP / 格洛克颗秒连发如丝般顺滑，赢下手枪局就等于先拿三分开局优势。',
    scene: '上下半场手枪局多杀刷屏',
  },
  entry_beast: {
    id: 'entry_beast',
    name: '狂暴首杀破点',
    desc: '无惧交叉火力第一个拉出去撕开包点缺口，用极致定位为团队换取人数优势。',
    scene: '高首杀尝试率与破点成功率',
  },
  nade_wizard: {
    id: 'nade_wizard',
    name: '道具科研宗师',
    desc: '满配烟闪火雷精确到像素与半秒，用颗颗白光与致命燃烧弹窒息对手。',
    scene: '高闪光致盲助攻与道具伤害',
  },
  grand_slam: {
    id: 'grand_slam',
    name: '大满贯金条猎手',
    desc: '一年之内横扫各大顶级国际巡回赛奖杯，将英特尔大满贯金条收入囊中。',
    scene: 'Intel Grand Slam 冠军王朝',
  },
  smoke_criminal: {
    id: 'smoke_criminal',
    name: '混烟穿墙鬼才',
    desc: '对烟雾消散时机与掩体穿点烂熟于心，隔烟取敌首级宛如开启心灵透视。',
    scene: '烟雾边缘偷人与穿板击杀',
  },

  // SR / R / N Perks
  m4_laser: {
    id: 'm4_laser',
    name: 'M4 激光压枪',
    desc: '前十五发弹道稳如磐石，面对多人RUSH从容连杀换弹一气呵成。',
    scene: 'CT 防守端刷屏阻击',
  },
  banana_king: {
    id: 'banana_king',
    name: '香蕉道霸主',
    desc: '深谙炼狱小镇香蕉道火雷套餐与反清时机，单人劝退整支进攻车队。',
    scene: 'Inferno 香蕉道道具博弈',
  },
  site_anchor: {
    id: 'site_anchor',
    name: '孤岛死守铁闸',
    desc: '一人镇守小包点从不轻易白给，死前必换两人、拖足队友回防时间。',
    scene: 'B包点单人抗压多杀',
  },
  flash_assist: {
    id: 'flash_assist',
    name: '瞬爆闪艺术',
    desc: '随手一颗高抛背闪让对面全员白屏，为突破手铺平红地毯。',
    scene: '高效率团队闪光助攻',
  },
  mp9_demon: {
    id: 'mp9_demon',
    name: '吹风机跳拉恶魔',
    desc: '强起与半起局手持 MP9 空中跳拉扫射爆头，刷钱效率拉满。',
    scene: '近距离拐角跳拉反清',
  },
  saving_sage: {
    id: 'saving_sage',
    name: '战术保枪大师',
    desc: '精准衡量残局胜算与团队经济，留得大狙在，不怕下把没分拿。',
    scene: '劣势残局极限保狙运营',
  },
  hype_leader: {
    id: 'hype_leader',
    name: '赛场激情呐喊',
    desc: '每赢下关键分起身振臂怒吼点燃全场士气，把队友斗志瞬间拉满！',
    scene: '线下赛语音互动与士气鼓舞',
  },
  cncs_pride: {
    id: 'cncs_pride',
    name: '东方赛区锋芒',
    desc: '承载 CNCS 玩家期盼远征国际舞台，用凶悍枪法硬刚欧美强权。',
    scene: 'Major / 国际大赛中国战队高光',
  },
  flick_shot: {
    id: 'flick_shot',
    name: '神经反应甩狙',
    desc: '肌肉记忆驱动的大角度瞬间拉枪命中，连慢放回放都难以看清准星轨迹。',
    scene: '绝境大角度回头反杀',
  },
  trade_frag: {
    id: 'trade_frag',
    name: '光速同步补枪',
    desc: '紧贴突破手半个身位同步拉出，绝不让队友白白倒下。',
    scene: '高补枪效率推进',
  },
  ot_stamina: {
    id: 'ot_stamina',
    name: '加时赛铁人',
    desc: '打进双加时、三加时依然手稳心静，专注度毫不动摇。',
    scene: 'BO3 决胜图长局鏖战',
  },
  meme_legend: {
    id: 'meme_legend',
    name: '圣经名梗制造机',
    desc: '一句赛场语音火遍全网十年，实力与节目效果并存的社区活化石。',
    scene: 'CS 社区流传最广的经典语录',
  },
  young_prodigy: {
    id: 'young_prodigy',
    name: '天才少年锐气',
    desc: '初登顶级赛场毫无惧色，用超越年龄的反应速度冲击旧秩序。',
    scene: 'U19 新秀赛季惊艳首秀',
  },
  default_solid: {
    id: 'default_solid',
    name: '扎实默认架枪',
    desc: '严守战术纪律做好每一处默认控图与交叉火力补位。',
    scene: '职业赛场标准战术执行',
  },
};
