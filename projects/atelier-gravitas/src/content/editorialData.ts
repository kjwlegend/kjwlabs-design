export interface NavItem {
  id: string;
  code: string;
  label: string;
}

export interface IntroColumn {
  code: string;
  titleZh: string;
  titleEn: string;
  body: string;
}

export interface StudioMetric {
  value: string;
  unit?: string;
  label: string;
  detail: string;
}

export interface ManifestoEssay {
  heading: string;
  body: string;
}

export interface MarginaliaNote {
  code: string;
  tone: 'vermilion' | 'cobalt';
  text: string;
}

export type CaseVisualKind = 'monolith' | 'koto' | 'sona' | 'gravitas-serif';

export interface CaseMetric {
  value: string;
  label: string;
}

export interface CaseSpecRow {
  key: string;
  value: string;
}

export interface CaseSwatch {
  name: string;
  hex: string;
}

export interface CaseStudy {
  index: number;
  code: string;
  roman: string;
  clientZh: string;
  clientEn: string;
  scope: string;
  year: string;
  summary: string;
  metrics: CaseMetric[];
  accent: 'lampblack' | 'vermilion' | 'cobalt';
  reverseStamp: string;
  reverseNote: string;
  visualKind: CaseVisualKind;
  visualCaption: string;
  narrative: {
    background: string;
    strategy: string;
    outcome: string;
  };
  specs: CaseSpecRow[];
  palette: CaseSwatch[];
  typePairing: string;
}

export interface CraftPreset {
  label: string;
  text: string;
  size: number;
  tracking: number;
  leading: number;
  voice: 'serif' | 'grotesk' | 'mono';
}

export interface CraftSubstrate {
  id: 'cotton' | 'ivory' | 'celadon';
  nameZh: string;
  nameEn: string;
  spec: string;
  bgHex: string;
  inkHex: string;
}

export interface ServiceItem {
  code: string;
  titleZh: string;
  titleEn: string;
  summary: string;
  deliverables: string[];
}

export interface ProcessStep {
  step: string;
  duration: string;
  titleZh: string;
  titleEn: string;
  description: string;
}

export interface ClientRosterItem {
  name: string;
  location: string;
  sector: string;
  year: string;
}

export interface EditorialData {
  brand: {
    nameEn: string;
    nameZh: string;
    issue: string;
    cities: string;
    tagline: string;
    chopText: string;
  };
  nav: NavItem[];
  hero: {
    kicker: string;
    headlineZh: string;
    sublineEn: string;
    gravityWord: string;
    gravityFootnote: string;
    introColumns: IntroColumn[];
    scrollCue: string;
  };
  manifesto: {
    code: string;
    titleEn: string;
    titleZh: string;
    pullQuote: string;
    metrics: StudioMetric[];
    essays: ManifestoEssay[];
    marginalia: MarginaliaNote[];
  };
  folios: {
    code: string;
    titleEn: string;
    titleZh: string;
    subtitle: string;
    cases: CaseStudy[];
  };
  craft: {
    code: string;
    titleEn: string;
    titleZh: string;
    subtitle: string;
    presets: CraftPreset[];
    substrates: CraftSubstrate[];
  };
  practice: {
    code: string;
    titleEn: string;
    titleZh: string;
    subtitle: string;
    services: ServiceItem[];
    processTitle: string;
    processSteps: ProcessStep[];
    clientsTitle: string;
    clients: ClientRosterItem[];
  };
  colophon: {
    availability: string;
    email: string;
    addresses: Array<{ city: string; line: string }>;
    specs: string[];
    copyright: string;
  };
}

export const EDITORIAL_DATA: EditorialData = {
  brand: {
    nameEn: 'ATELIER GRAVITAS',
    nameZh: '重力造物设计事务所',
    issue: 'ISSUE 09 · 2026',
    cities: '苏黎世 / 上海',
    tagline: '数字出版物 × 独立品牌与字体设计事务所专刊',
    chopText: '重力造物',
  },

  nav: [
    { id: 'cover', code: '00', label: '封面' },
    { id: 'thesis', code: '01', label: '问纸' },
    { id: 'archive', code: '02', label: '典藏' },
    { id: 'bench', code: '03', label: '墨台' },
    { id: 'colophon', code: '04', label: '钤印' },
  ],

  hero: {
    kicker: 'ISSUE 09 · 2026 交互式纸墨专刊 · 苏黎世 / 上海 · ZÜRICH & SHANGHAI',
    headlineZh: '信息本无重量，直至落墨成章。',
    sublineEn: 'GRAVITAS = GRAVITY × TYPE WEIGHT · AN ARCHIVAL MONOGRAPH OF PAPER, BOOK, PEN & INK',
    gravityWord: 'GRAVITAS',
    gravityFootnote: '✎ 边栏试笔（Broad-Nib）',
    introColumns: [
      {
        code: '01',
        titleZh: '字重即重力',
        titleEn: 'GRAVITY × WEIGHT',
        body: '移动指针穿过主标：目光驻留之处，字重由纤细 100 沉降为 900 典藏墨重。',
      },
      {
        code: '02',
        titleZh: '翻页而非下滑',
        titleEn: 'SPATIAL FOLIOS',
        body: '拖拽右下书角、拨动滚轮或使用键盘 ← →，像翻阅精装画册般切入五幕空间。',
      },
      {
        code: '03',
        titleZh: '亲手落墨与钤印',
        titleEn: 'PEN & ARCHIVAL SEAL',
        body: '边栏平头笔批注、物理书页卷动、纸墨校样与末页朱砂藏书印——每一步皆留真实印记。',
      },
    ],
    scrollCue: '翻开本刊 · FOLIO 01 →',
  },

  manifesto: {
    code: '01',
    titleEn: 'ON PAPER IN 2026',
    titleZh: '现在，什么人还会读纸质书？',
    pullQuote: '「屏幕早已赢下了速度；我们回到纸张，只为对抗无摩擦的遗忘。」',
    metrics: [
      {
        value: '0.0g',
        label: '无限信息流的失重感',
        detail: '没有边界与页码的瀑布流，让绝大多数数字阅读在 18 秒内滑过且不留痕迹',
      },
      {
        value: '600g',
        label: '棉纸与装帧的物理驻留',
        detail: '有克重、折痕与页码坐标的出版秩序，使深度阅读平均停留延长至 4 分钟以上',
      },
      {
        value: '1 枚',
        label: '不可撤回的人类落款',
        detail: '在算法每秒生成海量无主像素的时代，手钤朱砂印章代表人工校准与审美负责',
      },
    ],
    essays: [
      {
        heading: '一 · 屏幕没有坐标，书页拥有记忆',
        body: '没人为了检索效率去读纸质书——屏幕与算法早已赢了速度。但正因屏幕上的信息无限下滑、毫无阻力，大脑失去了空间锚点。只有在有边界的书页里，你会记得那句打动你的话落在左页上方、折过一角——纸不是怀旧，纸是对抗遗忘的坐标系统。',
      },
      {
        heading: '二 · GRAVITAS：是地心引力，也是字重',
        body: '拉丁词 Gravitas 同时指涉物理重力与言辞的分量；在排版里，它就是「字重」与「墨重」。平头蘸水笔的笔锋由细转粗、油墨渗入 600gsm 棉纸纤维的那一刻无法静默撤回——正是这份物理约束与郑重，让文字重新获得令人静心阅读的重量。',
      },
      {
        heading: '三 · 藏书印：AI 洪流时代的人类契约',
        body: '当模版化网页与自动生成内容让「看起来还不错」变得廉价，真正稀缺的是经过人类双手反复校样、敢于落下名章的作品。这本专刊拒绝普通服务介绍页的冗长说教——翻过下一页，亲手翻书、点墨、运笔，并在末页钤下属于你的藏书印。',
      },
    ],
    marginalia: [
      {
        code: '边注 01',
        tone: 'vermilion',
        text: '向左拖动下方「阅读重力」滑尺，实时对比无摩擦信息流与出版级网格的视觉停留质感。',
      },
      {
        code: '边注 02',
        tone: 'cobalt',
        text: '全刊采用五幕空间书页架构：可随时通过左侧缝线书脊、右下页角折耳或键盘 ← → 翻阅。',
      },
    ],
  },

  folios: {
    code: '02',
    titleEn: 'SELECTED FOLIOS',
    titleZh: '四件完整出版与视觉设计档案',
    subtitle: '点击任意印版条目，纯白棉纸将沿中缝折痕轻盈 3D 展开，呈现完整项目背景、设计策略、实时「书·纸·笔·墨」交互引擎与成果。',
    cases: [
      {
        index: 0,
        code: 'CASE 01 · BOOK & BINDING',
        roman: '01',
        clientZh: 'MONOLITH 建筑与时间典藏画册',
        clientEn: 'MONOLITH ARCHITECTURAL PRESS · ZÜRICH',
        scope: '瑞士独立建筑出版社限量手工线装画册与纸艺装帧系统',
        year: '2025',
        summary: '为苏黎世独立建筑出版社重构限量 400 册手工线装典藏画册与数字鉴赏书展，以真实纸页翻卷与跨页网格取代静态画廊。',
        metrics: [
          { value: '+64%', label: '典藏版首月订购转化率' },
          { value: '4m 18s', label: '单次平均深度翻阅' },
        ],
        accent: 'lampblack',
        reverseStamp: 'ARCHIVAL EDITION · ZÜRICH 2025',
        reverseNote: '手工裸脊线装校样：保留 150gsm 素面书纸天然折痕与纸脊缝线肌理，取消一切冗余装饰。',
        visualKind: 'monolith',
        visualCaption: '《MONOLITH》限量线装画册跨页版式与实时 3D 物理翻页引擎',
        narrative: {
          background:
            'Monolith 出版社每年仅推出两部建筑理论典藏专著，限量手工缝线装帧 400 册。然而此前线上书展仅以单调缩略图罗列书封，彻底抹去了开本尺度、纸张克重与跨页建筑图纸并置时应有的沉浸呼吸感。',
          strategy:
            '我们遵循 Villard de Honnecourt 古典手稿天头地脚比例，以 150gsm 纯白棉纸跨页结构重组全书体例；并在数字端以真实解析曲面物理引擎重现摊开的大开本画册，让读者能直接用手指卷起书角、透视背面版式并逐页翻阅建筑剖面跨页。',
          outcome:
            '新版数字书展上线首月内，400 册编号限量典藏版即售出 86%，线上订购转化率较上一年度提升 64%，单次平均深度翻阅时长达到 4 分 18 秒，并入围 2025 年「瑞士最美图书」提名。',
        },
        specs: [
          { key: 'PUBLISHER', value: 'Monolith Architectural Press (Zürich)' },
          { key: 'BINDING', value: 'Smyth-Sewn Exposed Linen Spine · 320 Pages' },
          { key: 'PAPER', value: '150gsm Munken Pure · 600gsm Cotton Cover' },
          { key: 'RECOGNITION', value: 'Swiss Most Beautiful Books Nominee 2025' },
        ],
        palette: [
          { name: 'COTTON WHITE', hex: '#FAF8F3' },
          { name: 'LINEN SPINE', hex: '#EAE4D6' },
          { name: 'MARGIN COBALT', hex: '#1A45B8' },
          { name: 'LAMPBLACK', hex: '#141311' },
        ],
        typePairing: 'Gravitas Grotesk · Bodoni Display · Songti SC',
      },
      {
        index: 1,
        code: 'CASE 02 · EXHIBITION',
        roman: '02',
        clientZh: 'KOTO 现代美术馆双年展',
        clientEn: 'KOTO BIENNALE OF CONTEMPORARY FORM',
        scope: '空间导视、画册出版与线上展厅系统',
        year: '2025',
        summary: '横跨美术馆空间导视、640 页线装展览画册与宣纸毛细墨韵数字档案库的一体化出版系统。',
        metrics: [
          { value: '12 万人次', label: '线下累计观展观众' },
          { value: 'Best of the Best', label: '2025 红点至尊奖' },
        ],
        accent: 'cobalt',
        reverseStamp: 'ARCHIVAL CATALOGUE · 640 PAGES',
        reverseNote: '展厅编号矩阵直接映射至线上折页索引，保证实体漫游与云端检索同源同构。',
        visualKind: 'koto',
        visualCaption: '√2 银比例折页网格与棉纸长纤维水墨毛细渗透模拟器',
        narrative: {
          background:
            '第八届 KOTO 双年展汇集了来自 19 个国家的 48 位建筑师与当代艺术家。组委会面临的最大挑战是如何让巨型混凝土旧厂房内的空间指示、厚达 640 页的双语画册与移动端数字图录保持统一而清晰的视觉语言。',
          strategy:
            '团队提取传统折纸与日本建筑中的 √2 银比例作为唯一几何母题，设计了一套无需图标即可直觉识别的坐标索引编码（A1–D4）。线上展厅以纯白长纤维手工棉纸为底，将炭墨与朱砂印泥的毛细渗透肌理融入双折页卡片。',
          outcome:
            '双年展 16 周展期内共吸引 12 万名线下观展人次，线上双语数字图录累计独立访客突破 38 万；整套视觉与出版物系统荣获 2025 年红点品牌与传播设计 Best of the Best 至尊奖。',
        },
        specs: [
          { key: 'CLIENT', value: 'KOTO Museum of Modern Art' },
          { key: 'TIMELINE', value: '20 Weeks · Spatial, Print & Digital' },
          { key: 'DELIVERABLES', value: '空间导视 · 640 页画册 · 线上数字展厅' },
          { key: 'RECOGNITION', value: 'Red Dot: Best of the Best 2025' },
        ],
        palette: [
          { name: 'XUAN COTTON', hex: '#FAF8F3' },
          { name: 'COBALT GUIDE', hex: '#1A45B8' },
          { name: 'CINNABAR SEAL', hex: '#D9381E' },
          { name: 'SUMI INK', hex: '#141311' },
        ],
        typePairing: 'Songti SC · Neue Haas Grotesk · Grid Code Mono',
      },
      {
        index: 2,
        code: 'CASE 03 · RISOGRAPH PRINT',
        roman: '03',
        clientZh: 'SONA 声学实验室',
        clientEn: 'SONA ACOUSTIC INSTRUMENTS · MUNICH',
        scope: '实验记录纸谱、孔版画册包装与叙事发布页',
        year: '2024',
        summary: '为慕尼黑声学研究机构建立实验室坐标记录纸视觉、瓦楞纸函套出版物与三色孔版印刷谱系。',
        metrics: [
          { value: '首周售罄', label: '1,500 册首发珍藏套装' },
          { value: 'Awwwards SOTD', label: '年度佳作与开发奖' },
        ],
        accent: 'vermilion',
        reverseStamp: 'CALIBRATED SPECIMEN · REF-01',
        reverseNote: '全站声学波形与频响记录均以 15°/75°/45° 三色大豆油墨半调网屏实时印制呈现。',
        visualKind: 'sona',
        visualCaption: 'Reference-01 声学记录表 · WebGL2 三色 Risograph 孔版网屏着色器',
        narrative: {
          background:
            'SONA 历时五年研发的 Reference-01 声学装置在消声室实测表现卓越，但此前工程团队制作的页面充斥着密集参数表格与沉重暗黑背景，难以向建筑师与艺术空间传达其澄澈精密的声学美学。',
          strategy:
            '我们果断摒弃沉闷暗黑科技风，借用德式声学实验室坐标记录纸与经典孔版印刷（Risograph）的清澈秩序：在纯白棉纸上以 15° 朱红、75° 钴蓝与 45° 墨黑大豆油墨分色叠印频响与驻波图谱，并延伸至未漂白模压纸箱与随箱手工证书上。',
          outcome:
            '发布首周内，1,500 套附带独立编号孔版证书的首批配额全数售罄，专业期刊主动引用网站实验图谱超过 40 次，并获 Awwwards Site of the Day 与 Developer Award 认可。',
        },
        specs: [
          { key: 'CLIENT', value: 'SONA Acoustic Instruments GmbH' },
          { key: 'TIMELINE', value: '12 Weeks · Print & Digital Monograph' },
          { key: 'DELIVERABLES', value: '实验记录纸谱 · 孔版印刷证书 · 叙事官网' },
          { key: 'RECOGNITION', value: 'Awwwards SOTD · Developer Award' },
        ],
        palette: [
          { name: 'SOY VERMILION', hex: '#D9381E' },
          { name: 'SOY COBALT', hex: '#1A45B8' },
          { name: 'NATURAL PULP', hex: '#EFECE3' },
          { name: 'CARBON INK', hex: '#141311' },
        ],
        typePairing: 'JetBrains Mono · Helvetica Neue · PingFang SC',
      },
      {
        index: 3,
        code: 'CASE 04 · TYPE & CALLIGRAPHY',
        roman: '04',
        clientZh: 'GRAVITAS SERIF 定制字体',
        clientEn: 'GRAVITAS SERIF · BILINGUAL TYPE FAMILY',
        scope: '源自平头钢笔运笔法则的双语衬线家族',
        year: '2026',
        summary: '历时 18 个月打磨的中英西文同源衬线字族，将 30° 平头蘸水笔的运笔粗细律动转化为 600dpi 纸媒与高分屏的清晰灰度。',
        metrics: [
          { value: '6 字重', label: 'Light 至 Black 连续插值' },
          { value: '9,200+ 字符', label: '覆盖繁简中文与扩展拉丁' },
        ],
        accent: 'lampblack',
        reverseStamp: 'FOUNDRY MASTER · v2.4 RELEASE',
        reverseNote: '中宫收紧 3.5%，笔画粗细过渡严格遵循 30° 平头笔尖自然书写角度与 0.8% 视觉越线。',
        visualKind: 'gravitas-serif',
        visualCaption: '「G / a / 永」贝塞尔矢量骨架、0.8% 视觉越线与 30° 平头钢笔实时运笔解剖器',
        narrative: {
          background:
            '国际美术馆专刊与大型学术出版长期面临「拉丁衬线优雅、中文宋体散乱」的双语混排割裂难题。现有通用字库在双语并置时常出现笔意源流不同、基准重心偏高、字面灰度不均的问题，削弱了长篇阅读的静气与权威感。',
          strategy:
            'Atelier Gravitas 字体实验团队回归手写书法的本质——以 30° 平头蘸水钢笔在纯白棉纸上的运笔轨迹为统一起点，重建拉丁楔形衬线与中文宋体横尾顿挫的共享笔势语法，并针对纸媒正文与展墙大标题构建独立光学补偿与曲率连续轴。',
          outcome:
            '完整字族收录超过 9,200 个字符与 6 档精密字重，现已独家或半定制授权予 7 家欧洲艺术出版社及亚洲文化机构，成为其全媒介出版物系统的核心字库支柱。',
        },
        specs: [
          { key: 'FOUNDRY', value: 'Atelier Gravitas Type Lab' },
          { key: 'TIMELINE', value: '18 Months · Drawing & Hinting' },
          { key: 'CHARACTER SET', value: '9,240 Glyphs · GB2312 + Extended Latin' },
          { key: 'WEIGHTS', value: '6 Weights (300–800) + Optical Sizes' },
        ],
        palette: [
          { name: 'INK WASH', hex: '#5A554E' },
          { name: 'PROOF CRIMSON', hex: '#D9381E' },
          { name: 'NIB COBALT', hex: '#1A45B8' },
          { name: 'LAMPBLACK', hex: '#141311' },
        ],
        typePairing: 'Gravitas Serif · Gravitas Song · Tabular Figures',
      },
    ],
  },

  craft: {
    code: '03',
    titleEn: 'PAPER & INK BENCH',
    titleZh: '纸与墨工艺实测台',
    subtitle:
      '好的版式不仅在概念里成立，更要经得起放大镜下的字距、纸纹与墨韵检验。在下方实时校样台中输入任意文字，自由切换「棉纸压印」「孔版套印」与「宣纸毛细墨韵」三种出版印刷工艺，于三款典藏纸张上检验压印深度、网屏套准与纤维吸墨。',
    presets: [
      {
        label: '专刊主标',
        text: '信息的重量\nGRAVITAS',
        size: 68,
        tracking: 0.04,
        leading: 1.15,
        voice: 'serif',
      },
      {
        label: '建筑典藏',
        text: 'MONOLITH\nZÜRICH · 2025',
        size: 60,
        tracking: 0.08,
        leading: 1.18,
        voice: 'grotesk',
      },
      {
        label: '克制宣言',
        text: '少即是多\nLESS BUT BETTER',
        size: 56,
        tracking: 0.06,
        leading: 1.24,
        voice: 'serif',
      },
      {
        label: '千字文校样',
        text: '天地玄黄\n宇宙洪荒',
        size: 74,
        tracking: 0.14,
        leading: 1.28,
        voice: 'serif',
      },
    ],
    substrates: [
      {
        id: 'cotton',
        nameZh: '典藏纯白棉纸',
        nameEn: '600 GSM COTTON WHITE',
        spec: '100% 长绒无酸纯白棉纸 · 高明度清透受墨',
        bgHex: '#FAF7F0',
        inkHex: '#141311',
      },
      {
        id: 'ivory',
        nameZh: '暖米书籍纸',
        nameEn: '150 GSM BOOK IVORY',
        spec: '欧式典藏书籍暖米纯质纸 · 舒目温润触感',
        bgHex: '#F4EEE1',
        inkHex: '#161513',
      },
      {
        id: 'celadon',
        nameZh: '淡青手工竹纸',
        nameEn: '90 GSM PALE CELADON',
        spec: '天然植物淡青手工竹纤维纸 · 细腻纤维洇墨',
        bgHex: '#EEF2EC',
        inkHex: '#131614',
      },
    ],
  },

  practice: {
    code: '04',
    titleEn: 'PRACTICE & COLOPHON',
    titleZh: '服务能力、合作方式与出版版权',
    subtitle: '我们每年仅承接 6–8 个深度合作项目，由两位合伙人全程直接主持策略、视觉与工程交付。',
    services: [
      {
        code: '01',
        titleZh: '品牌识别与策略',
        titleEn: 'Brand Identity & Strategy',
        summary: '帮助处于转型或跃迁期的机构与品牌重塑叙事，构建兼具辨识度与十年生命力的视觉语言。',
        deliverables: ['品牌定位与视觉审计', '中英双语标志与网格手册', '高端纸品与物料规范'],
      },
      {
        code: '02',
        titleZh: '出版与装帧系统',
        titleEn: 'Editorial & Book Systems',
        summary: '将书籍出版的严谨秩序转译为可落地的跨平台设计系统，消除实体画册与数字阅读之间的割裂感。',
        deliverables: ['艺术画册与年度报告装帧', '全链路 Design Tokens 架构', '多端排版与翻阅体验准则'],
      },
      {
        code: '03',
        titleZh: '非模板叙事官网',
        titleEn: 'Bespoke Digital Flagships',
        summary: '拒绝千篇一律模板的定制品牌官网与旗舰发布页，让每一屏阅读都贴合品牌独特的呼吸节奏。',
        deliverables: ['品牌叙事旗舰官网', '交互式出版物与工艺展厅', '无障碍与极速离线性能工程'],
      },
      {
        code: '04',
        titleZh: '定制字体工程',
        titleEn: 'Custom Type Engineering',
        summary: '将品牌性格凝固于字形轮廓之中，提供兼具专有产权与极致纸屏可读性的双语字库解决方案。',
        deliverables: ['品牌专属展示字体定制', '可变字体轴与微调工程', '高分屏幕与纸面压印调优'],
      },
    ],
    processTitle: '透明的四步合作流程 · 12 周标准交付周期',
    processSteps: [
      {
        step: 'STEP 01',
        duration: '第 1–2 周',
        titleZh: '深度访谈与品牌审计',
        titleEn: 'DISCOVERY & AUDIT',
        description: '与核心决策团队对齐商业目标与客群心智，梳理竞品审美盲区，输出《品牌视觉诊断备忘录》。',
      },
      {
        step: 'STEP 02',
        duration: '第 3–5 周',
        titleZh: '概念原型与排版实验',
        titleEn: 'CONCEPT & PROTOTYPING',
        description: '确立核心网格比例、字体性格与纸墨秩序，交付可直接上手交互的高保真原型，不靠静态幻灯片猜效果。',
      },
      {
        step: 'STEP 03',
        duration: '第 6–10 周',
        titleZh: '工程精铸与印刷校样',
        titleEn: 'CRAFT & ENGINEERING',
        description: '前端零妥协代码实现、物理书页动效微调、实体棉纸打样与字体光学调校并行推进，多轮校样打磨细节。',
      },
      {
        step: 'STEP 04',
        duration: '第 11–12 周',
        titleZh: '交付归档与长期陪跑',
        titleEn: 'DELIVERY & STEWARDSHIP',
        description: '移交完整源码仓库、Design Tokens 文档与品牌使用指南，并提供上线后的季度视觉巡检与延展支持。',
      },
    ],
    clientsTitle: '部分合作机构与品牌名录 · SELECTED CLIENTS (2018—2026)',
    clients: [
      { name: 'Monolith Press', location: 'Zürich', sector: '建筑典藏出版', year: '2025' },
      { name: 'KOTO Museum of Modern Art', location: 'Tokyo / Shanghai', sector: '当代艺术机构', year: '2025' },
      { name: 'SONA Acoustic Instruments', location: 'Munich', sector: '声学实验与出版', year: '2024' },
      { name: 'Vesper Private Bank', location: 'Zürich', sector: '私人银行年报', year: '2024' },
      { name: 'Mori Architectural Press', location: 'Tokyo', sector: '建筑理论出版', year: '2023' },
      { name: 'Heimat Botanicals', location: 'Basel', sector: '植物科研手记', year: '2023' },
      { name: 'Nanjing Contemporary Archive', location: 'Nanjing', sector: '影像文献档案馆', year: '2022' },
      { name: 'Nordic Maritime Press', location: 'Oslo', sector: '航海文献出版', year: '2021' },
    ],
  },

  colophon: {
    availability: '2026 Q3—Q4 档期开放预约 · OPEN FOR COMMISSIONS',
    email: 'kjw@kjwlabs.com',
    addresses: [
      { city: 'ZÜRICH STUDIO', line: 'Talstrasse 82, 8001 Zürich, Switzerland' },
      { city: 'SHANGHAI STUDIO', line: '上海市徐汇区建国西路 490 号 2 栋' },
    ],
    specs: [
      'EDITION: ISSUE 09 · MONOGRAPH 2026',
      'PAPER BASELINE: 600 GSM ARCHIVAL COTTON WHITE (#FAF8F3)',
      'INK PALETTE: LAMPBLACK #141311 · VERMILION #D9381E · COBALT #1A45B8',
      'ENGINEERING: ZERO EXTERNAL ASSETS · SELF-CONTAINED PROCEDURAL EDITION',
    ],
    copyright: '© 2014–2026 ATELIER GRAVITAS · 重力造物设计事务所 · ALL RIGHTS RESERVED.',
  },
};
