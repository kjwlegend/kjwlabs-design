export interface PracticePrinciple {
  number: string;
  titleZh: string;
  titleEn: string;
  description: string;
}

export interface PracticeMetric {
  value: string;
  labelZh: string;
  labelEn: string;
}

export interface RecognitionRecord {
  year: string;
  honorZh: string;
  honorEn: string;
  work: string;
  institution: string;
}

export interface StudioOffice {
  cityZh: string;
  cityEn: string;
  roleZh: string;
  address: string;
  postal: string;
  phone: string;
  email: string;
  coordinates: string;
}

export const PRACTICE_IDENTITY = {
  brandEn: 'STUDIO LIMEN',
  brandZh: '阈间建筑事务所',
  established: 'EST. 2016',
  cities: '上海 / 苏黎世',
  manifestoZh: '建筑不是被观看的物体，而是光线与人相遇的门槛。',
  manifestoEn: 'Architecture is not an object, but a threshold where light meets human scale.',
  factStrip: 'EST. 2016 · 上海 / 苏黎世 · 28 座已建成作品 · 文化 / 更新 / 住宅 / 公共',
  gridPhilosophyNote: {
    index: 'LIMEN NOTE · 00',
    statementZh: '每一道门廊、屋檐或静水，都是一次关于尺度、气候与重力的校准。',
    statementEn:
      'Every threshold, deep soffit, or still water plane calibrates human scale against climate and gravity.',
    ctaLabel: '阅读实践方法论与建造年鉴 ↓',
  },
};

export const PRACTICE_METRICS: PracticeMetric[] = [
  { value: '28', labelZh: '已建成实景作品', labelEn: 'Built Works (2016–2026)' },
  { value: '2', labelZh: '驻地协作工作室', labelEn: 'Studios · Shanghai & Zürich' },
  { value: '14', labelZh: '国际建筑奖与双年展', labelEn: 'Awards & Biennales' },
  { value: '100%', labelZh: '全流程建造现场把控', labelEn: 'Detail-to-Site Supervision' },
];

export const PRACTICE_PRINCIPLES: PracticePrinciple[] = [
  {
    number: '01',
    titleZh: '气候与场地先于形态',
    titleEn: 'Climate & Topography Before Form',
    description:
      '不预先携带固定风格图纸进入基地。无论面对莫干山梅雨竹谷、平潭海峡九级季风，还是苏黎世的城市日照条例，我们始终让剖面采光、雨水路径与热工边界成为决定体量的第一推力。',
  },
  {
    number: '02',
    titleZh: '诚实的建造与构造',
    titleEn: 'Tectonic Clarity & Material Honesty',
    description:
      '结构即建筑，构造即装饰。我们避免用表皮去掩盖结构逻辑——杉木纹清水混凝土、干垒花岗岩与瑞士云杉胶合木肋格皆以真实受力形态呈现，经得起零距离触摸与五十年岁月风化。',
  },
  {
    number: '03',
    titleZh: '经得起时间检验的比例',
    titleEn: 'Enduring Proportion & Silence',
    description:
      '建筑应为城市与自然退让出呼吸余地。借助严密的模数轴网、节制的开口尺度以及有意识的过渡门槛，使人从进入场地的第一秒起，自然放慢脚步并感知光线的推移。',
  },
];

export const RECOGNITIONS: RecognitionRecord[] = [
  {
    year: '2025',
    honorZh: '上海城市更新与历史遗产再生金奖',
    honorEn: 'Shanghai Urban Heritage Reuse Gold Award',
    work: '04 · 苏州河红砖仓改造',
    institution: '上海市住建与城市规划学会',
  },
  {
    year: '2024',
    honorZh: '英国建筑评论 AR Emerging Awards 入围',
    honorEn: 'The Architectural Review Emerging Finalist',
    work: '01 · 临水美术馆 / 02 · 悬崖海岬礼堂',
    institution: 'London · The Architectural Review',
  },
  {
    year: '2024',
    honorZh: '亚洲建筑师协会 ARCASIA 金奖提名',
    honorEn: 'ARCASIA Gold Medal Shortlist (Hospitality)',
    work: '05 · 云谷茶舍与山居酒店',
    institution: 'Architects Regional Council Asia',
  },
  {
    year: '2023',
    honorZh: '第 18 届威尼斯建筑双年展平行展邀请作品',
    honorEn: '18th Venice Architecture Biennale — Collateral Pavilion',
    work: '02 · 悬崖海岬礼堂（1:20 剖面石膏模型）',
    institution: 'Venezia · Arsenale North',
  },
  {
    year: '2023',
    honorZh: '瑞士木构建筑创新奖（Holzbaupreis）入围',
    honorEn: 'Swiss Timber Architecture Award Nominee',
    work: '06 · 绿谷阶梯研发园区',
    institution: 'Zürich · Lignum Holzwirtschaft Schweiz',
  },
  {
    year: '2022',
    honorZh: '《EL CROQUIS》专刊特稿收录 · 亚洲新兴建筑实录',
    honorEn: 'Monograph Essay · Tectonics of Silence',
    work: '03 · 杉林庭院宅邸及 2016–2022 作品全集',
    institution: 'Madrid · El Croquis Press',
  },
];

export const STUDIO_OFFICES: StudioOffice[] = [
  {
    cityZh: '上海工作室',
    cityEn: 'SHANGHAI STUDIO',
    roleZh: '亚太文化、城市更新与山地酒店实践中心',
    address: '上海市徐汇区龙腾大道 2555 号西岸建筑集群 B 座 304 室',
    postal: '200232 Shanghai, China',
    phone: '+86 21 5402 8816',
    email: 'kjw@kjwlabs.com',
    coordinates: '31°10′N 121°27′E',
  },
  {
    cityZh: '苏黎世工作室',
    cityEn: 'ZÜRICH STUDIO',
    roleZh: '欧洲木构、公共园区与构造研发中心',
    address: 'Limmatquai 94, 4. OG, CH-8001 Zürich, Switzerland',
    postal: 'CH-8001 Zürich',
    phone: '+41 44 261 48 90',
    email: 'kjw@kjwlabs.com',
    coordinates: '47°22′N 08°32′E',
  },
];

export const COMMISSION_OPTIONS = {
  typologies: [
    '文化与公共建筑（美术馆 / 礼堂 / 图书馆）',
    '城市更新与历史工业建筑改造',
    '山地 / 海岸精品文旅与度假建筑',
    '企业总部与低碳研发园区',
    '定制私人住宅',
    '展陈空间 / 概念装置委托',
  ],
  scales: [
    '< 1,000 m² · 精微空间或私人宅邸',
    '1,000 – 5,000 m² · 中型文化馆或精品酒店',
    '5,000 – 20,000 m² · 公共综合体或研发园区',
    '> 20,000 m² · 城市区域整体更新设计',
  ],
};
