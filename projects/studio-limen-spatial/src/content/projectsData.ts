import kotoExt from '../assets/photos/01-koto-exterior.webp';
import kotoInt from '../assets/photos/01-koto-interior.webp';
import solisExt from '../assets/photos/02-solis-exterior.webp';
import solisInt from '../assets/photos/02-solis-interior.webp';
import cedarExt from '../assets/photos/03-cedar-exterior.webp';
import cedarInt from '../assets/photos/03-cedar-interior.webp';
import foundryExt from '../assets/photos/04-foundry-exterior.webp';
import foundryInt from '../assets/photos/04-foundry-interior.webp';
import valleyExt from '../assets/photos/05-valley-exterior.webp';
import valleyInt from '../assets/photos/05-valley-interior.webp';
import terraExt from '../assets/photos/06-terra-exterior.webp';
import terraInt from '../assets/photos/06-terra-interior.webp';

export type ProjectTypology =
  | 'cultural'
  | 'residential'
  | 'reuse'
  | 'hospitality'
  | 'workplace';

export type ProjectStatus = 'built' | 'in-progress';

export interface FactSheetItem {
  labelZh: string;
  labelEn: string;
  value: string;
}

export interface NarrativePart {
  index: string;
  headingZh: string;
  headingEn: string;
  body: string;
}

export interface SectionDatum {
  y: number;
  elevMeters: number;
  label: string;
  side?: 'left' | 'right';
}

export interface SectionZone {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  nameZh: string;
  nameEn: string;
}

export interface DaylightRay {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface HumanFigureSpec {
  x: number;
  y: number;
  height?: number;
}

export interface SectionDiagramSpec {
  code: string;
  titleZh: string;
  titleEn: string;
  scale: string;
  spanAnnotation: string;
  caption: string;
  originX: number;
  metersPerUnitX: number;
  groundPolygon: string;
  waterLine?: { x1: number; x2: number; y: number; label: string };
  structureOutlinePaths: string[];
  structureFillPaths?: string[];
  fineDetailPaths?: string[];
  daylightRays: DaylightRay[];
  datums: SectionDatum[];
  figures: HumanFigureSpec[];
  zones: SectionZone[];
}

export interface RelightProfile {
  /** Relative skylight/window brightness cutoff (0.6 - 0.9) */
  skylightCutoff: number;
  /** Warm 2900K architectural interior bloom multiplier */
  warmGlowGain: number;
  /** Morning cyan atmospheric scatter strength */
  morningHaze: number;
  /** Twilight ambient sky dimming factor */
  twilightDarken: number;
  /** Vertical cutoff where upper sky light transitions to interior walls */
  skyZoneY: number;
}

export interface ScaleComparisonSpec {
  /** Peak building elevation above datum (meters) */
  heightMeters: number;
  /** Lowest foundation/water/cliff depth below datum (meters, 0 or negative) */
  depthMeters: number;
  /** Primary section width in meters */
  widthMeters: number;
  /** Concise architectural dimension readout */
  dimensionSummary: string;
  /** Normalized elevation shapes defined in meters relative to local x=0..widthMeters and y=elevMeters (up=+y) */
  outlineMeterPolys: Array<Array<[number, number]>>;
  pocheMeterPolys: Array<Array<[number, number]>>;
  groundMeterPoly?: Array<[number, number]>;
  waterSegmentMeters?: { x1: number; x2: number; elev: number };
}

export interface GridPlacement {
  colStart: number;
  colSpan: number;
  aspectRatio: '16 / 10' | '3 / 4' | '4 / 3';
}

export interface HeroFeatureConfig {
  featured: boolean;
  order: number;
  labelZh: string;
  labelEn: string;
  focalX: number;
  focalY: number;
}

export interface ProjectRecord {
  id: string;
  number: string;
  slug: string;
  titleZh: string;
  titleEn: string;
  locationZh: string;
  locationEn: string;
  coordinates: string;
  typology: ProjectTypology;
  typologyZh: string;
  typologyEn: string;
  status: ProjectStatus;
  statusZh: string;
  statusEn: string;
  year: number;
  yearLabel: string;
  areaSqm: number;
  areaLabel: string;
  premise: string;
  exteriorImage: string;
  interiorImage: string;
  exteriorAspect: '16 / 10' | '3 / 4' | '4 / 3';
  interiorAspect: '16 / 10' | '3 / 4' | '4 / 3';
  exteriorCaption: string;
  interiorCaption: string;
  hero: HeroFeatureConfig;
  grid: GridPlacement;
  relight: RelightProfile;
  scaleMetrics: ScaleComparisonSpec;
  factSheet: FactSheetItem[];
  narrative: [NarrativePart, NarrativePart, NarrativePart];
  sequence: {
    approachIndex: string;
    approachTitleZh: string;
    approachTitleEn: string;
    approachBody: string;
    thresholdSpec: string;
    interiorTitleZh: string;
    interiorTitleEn: string;
    interiorNote: string;
  };
  sectionDiagram: SectionDiagramSpec;
}

export interface TypologyFilterOption {
  key: 'all' | ProjectTypology;
  labelZh: string;
  labelEn: string;
}

export const TYPOLOGY_FILTERS: TypologyFilterOption[] = [
  { key: 'all', labelZh: '全部', labelEn: 'All' },
  { key: 'cultural', labelZh: '文化', labelEn: 'Cultural' },
  { key: 'residential', labelZh: '住宅', labelEn: 'Residential' },
  { key: 'reuse', labelZh: '城市更新', labelEn: 'Reuse' },
  { key: 'hospitality', labelZh: '文旅', labelEn: 'Hospitality' },
  { key: 'workplace', labelZh: '办公园区', labelEn: 'Workplace' },
];

export const PROJECTS: ProjectRecord[] = [
  {
    id: 'koto-water-gallery',
    number: '01',
    slug: 'koto-water-gallery',
    titleZh: '临水美术馆',
    titleEn: 'Koto Water Gallery',
    locationZh: '莫干山 · 浙江',
    locationEn: 'Moganshan, Zhejiang',
    coordinates: '30°37′N 119°51′E',
    typology: 'cultural',
    typologyZh: '文化',
    typologyEn: 'Cultural',
    status: 'built',
    statusZh: '已建成',
    statusEn: 'Built',
    year: 2024,
    yearLabel: '2024',
    areaSqm: 6400,
    areaLabel: '6,400 m²',
    premise: '以十八米悬挑木纹清水混凝土体量悬浮于静水竹海之上，将山岚北向散射光引入无柱展厅。',
    exteriorImage: kotoExt,
    interiorImage: kotoInt,
    exteriorAspect: '16 / 10',
    interiorAspect: '16 / 10',
    exteriorCaption: '山谷南侧石桥入口视角：悬挑清水混凝土主展廊与玄武岩静水池',
    interiorCaption: '主展厅内景：四列混凝土锯齿天窗将均匀北向天光洗刷至整面墙体',
    hero: {
      featured: true,
      order: 1,
      labelZh: '临水美术馆 · 莫干山',
      labelEn: 'Koto Water Gallery · Moganshan',
      focalX: 0.5,
      focalY: 0.5,
    },
    grid: {
      colStart: 1,
      colSpan: 8,
      aspectRatio: '16 / 10',
    },
    relight: {
      skylightCutoff: 0.78,
      warmGlowGain: 1.05,
      morningHaze: 1.0,
      twilightDarken: 0.92,
      skyZoneY: 0.36,
    },
    scaleMetrics: {
      heightMeters: 11.2,
      depthMeters: -0.6,
      widthMeters: 42.0,
      dimensionSummary: '高 +11.2m · 跨度 42.0m（含 18.0m 悬挑）· 6,400 m²',
      outlineMeterPolys: [
        [[4, 3.2], [4, 8.4], [19, 8.4], [19, 11.2], [23, 9.6], [23, 11.2], [27, 9.6], [27, 11.2], [31, 9.6], [31, 11.2], [36, 9.6], [36, 8.4], [40, 8.4], [40, 0], [18, 0], [18, 3.2], [4, 3.2]],
      ],
      pocheMeterPolys: [
        [[4, 7.6], [40, 7.6], [40, 8.4], [4, 8.4]],
        [[4, 3.2], [40, 3.2], [40, 3.9], [4, 3.9]],
        [[18, 0], [20.5, 0], [20.5, 3.2], [18, 3.2]],
        [[37.8, 0], [40, 0], [40, 8.4], [37.8, 8.4]],
      ],
      groundMeterPoly: [[0, 0], [2, 0], [3.5, -0.6], [17.8, -0.6], [18, 0], [42, 0]],
      waterSegmentMeters: { x1: 2.2, x2: 18.0, elev: 0 },
    },
    factSheet: [
      { labelZh: '业主', labelEn: 'Client', value: '莫干山当代艺术基金会' },
      { labelZh: '地点', labelEn: 'Location', value: '中国浙江省德清县莫干山南麓' },
      { labelZh: '类型', labelEn: 'Typology', value: '私人当代美术馆与驻留中心' },
      { labelZh: '建筑面积', labelEn: 'GFA', value: '6,400 m²（含地下恒温藏品库）' },
      { labelZh: '建成状态', labelEn: 'Status', value: '已建成 · 2024 年开馆' },
      { labelZh: '年份', labelEn: 'Year', value: '2021 – 2024' },
      { labelZh: '主持建筑师', labelEn: 'Principal Architects', value: '陆沉 / Lukas Meyer（STUDIO LIMEN）' },
      { labelZh: '结构与幕墙顾问', labelEn: 'Structural & Facade', value: '同济建筑结构所 · Eckersley O’Callaghan' },
      { labelZh: '照明设计', labelEn: 'Lighting Design', value: 'Licht Kunst Licht · 阈间光环境组' },
      { labelZh: '主要材料', labelEn: 'Materials', value: '本地杉木纹清水混凝土、福鼎黑玄武岩、古铜阳极氧化铝窗框、水磨石板岩' },
      { labelZh: '建筑摄影', labelEn: 'Photography', value: '陈溯建筑摄影工作室' },
    ],
    narrative: [
      {
        index: '01',
        headingZh: '场地与气候制约',
        headingEn: 'Site & Climate',
        body: '基地位于莫干山北侧竹海谷口，终年多雾、梅雨季漫长，且有一条季节性山溪横贯场地。传统地上大体量会切断山谷自然汇水路径。我们将美术馆首层退让为一座通透轻盈的木框玻璃迎宾亭，并利用原有低洼地形蓄成玄武岩浅水镜池，使建筑本体以大跨度桥式体量凌空越过水面，将生态水系与微气候降温一并纳入空间系统。',
      },
      {
        index: '02',
        headingZh: '空间门槛与光线组织',
        headingEn: 'Threshold & Daylight',
        body: '访客必须穿过林间毛石栈道、踏水步入半透明的底层门厅，再经由厚重混凝土核心筒内的压低楼梯缓步升起，才得以豁然进入 9.2 米挑高的主展厅。整个核心展厅没有任何侧窗——屋面以 1200mm 深的预应力混凝土锯齿天窗连续排布，只接纳温和稳定的北向天空漫射光，令展墙呈现雕塑般的均匀明暗渐变。',
      },
      {
        index: '03',
        headingZh: '建造逻辑与材料诚实',
        headingEn: 'Tectonics & Materiality',
        body: '上层长 64 米的主展廊本质上是一根空腹预应力箱形梁，左右墙体即主受力腹板，两端分别实现 18 米与 12 米无柱悬挑。模板全部取材自莫干山风倒杉木拼条，拆模后刻意不施任何腻子与涂料，保留木材年轮与水泥浆体咬合出的细腻水平肌理；地面铺设 40mm 厚哑光深色板岩，以沉稳的地面反射稳住高挑空间的重心。',
      },
    ],
    sequence: {
      approachIndex: '03',
      approachTitleZh: '步入建筑 · 从石堤水影到北向天光殿堂',
      approachTitleEn: 'Spatial Sequence · Crossing the Water Plinth',
      approachBody:
        '行至 18 米混凝土悬臂阴影之下，竹风与水面凉气瞬间将城市噪音频段过滤。跨入木框玻璃低廊的短暂收束后，一道窄门将视线引向陡然升高的无柱天光大厅。',
      thresholdSpec: '入口门廊净高 3.15 m → 主展厅净高 9.20 m · 水平转折角 90° · 照度比 1 : 4.2',
      interiorTitleZh: '图版 II · 无柱主展厅与锯齿天窗剖面光场',
      interiorTitleEn: 'Plate II · Column-Free Main Hall & North Sawtooth Daylight',
      interiorNote: '40° 倾角预应力混凝土导光板将高空直射太阳光阻隔于室外，仅允许漫射天光沿着水平木纹墙面垂直滑落。',
    },
    sectionDiagram: {
      code: 'SEC · A-A · 01',
      titleZh: '纵剖面图 · 水上悬挑箱梁与北向锯齿天窗',
      titleEn: 'Longitudinal Section · Cantilevered Box Girder & Sawtooth Skylights',
      scale: '1 : 250',
      spanAnnotation: '悬挑跨度 18,000 mm · 展厅无柱净高 9,200 mm',
      caption: '北向天窗只接纳散射天光（箭头所示），避免展品受直射日照；底层玻璃门厅退缩于 18 米混凝土悬挑影区之下。',
      originX: 210,
      metersPerUnitX: 0.1,
      groundPolygon: '20,275 110,275 135,286 380,286 380,275 745,275 790,235 860,205 860,318 20,318',
      waterLine: { x1: 115, x2: 378, y: 277, label: '玄武岩镜面静水池 ±0.000' },
      structureFillPaths: [
        'M210,165 H725 V275 H705 V208 H228 V246 H210 Z',
        'M390,208 H430 V275 H390 Z',
      ],
      structureOutlinePaths: [
        'M210,165 H725 V275',
        'M210,165 V246 H430 V275',
        'M430,208 H705 V275',
        'M390,208 V275',
        'M430,165 V95 L485,125 V95 L540,125 V95 L595,125 V95 L650,125 V165',
        'M390,208 H705',
      ],
      fineDetailPaths: [
        'M445,208 V275 M465,208 V275 M485,208 V275',
        'M240,165 V208 M280,165 V208 M320,165 V208',
        'M110,275 H390',
        'M480,206 H520 V197 H480 Z',
      ],
      daylightRays: [
        { x1: 455, y1: 72, x2: 455, y2: 192 },
        { x1: 510, y1: 72, x2: 510, y2: 192 },
        { x1: 565, y1: 72, x2: 565, y2: 192 },
        { x1: 620, y1: 72, x2: 620, y2: 192 },
      ],
      datums: [
        { y: 275, elevMeters: 0, label: '±0.000 水面基准', side: 'left' },
        { y: 208, elevMeters: 3.2, label: '+3.200 悬挑梁底', side: 'left' },
        { y: 165, elevMeters: 8.4, label: '+8.400 梁顶檐口', side: 'right' },
        { y: 95, elevMeters: 11.2, label: '+11.200 天窗脊线', side: 'right' },
      ],
      figures: [
        { x: 176, y: 275, height: 18 },
        { x: 565, y: 208, height: 17 },
      ],
      zones: [
        { xMin: 110, xMax: 385, yMin: 246, yMax: 292, nameZh: '玄武岩静水池与石桥入口', nameEn: 'BASALT WATER PLINTH' },
        { xMin: 210, xMax: 390, yMin: 165, yMax: 246, nameZh: '18m 悬挑前厅翼', nameEn: '18M CANTILEVER GALLERY' },
        { xMin: 430, xMax: 705, yMin: 165, yMax: 208, nameZh: '无柱主展厅与石凳', nameEn: 'MAIN COLUMN-FREE HALL' },
        { xMin: 430, xMax: 655, yMin: 80, yMax: 165, nameZh: '北向锯齿天窗光井', nameEn: 'NORTH SAWTOOTH SKYLIGHTS' },
        { xMin: 430, xMax: 705, yMin: 208, yMax: 275, nameZh: '底层木框玻璃门厅', nameEn: 'GLAZED FOYER THRESHOLD' },
      ],
    },
  },
  {
    id: 'solis-headland-sanctuary',
    number: '02',
    slug: 'solis-headland-sanctuary',
    titleZh: '悬崖海岬礼堂',
    titleEn: 'Solis Headland Sanctuary',
    locationZh: '平潭 · 福建',
    locationEn: 'Pingtan, Fujian',
    coordinates: '25°30′N 119°49′E',
    typology: 'cultural',
    typologyZh: '文化',
    typologyEn: 'Cultural',
    status: 'built',
    statusZh: '已建成',
    statusEn: 'Built',
    year: 2023,
    yearLabel: '2023',
    areaSqm: 520,
    areaLabel: '520 m²',
    premise: '以耐海盐分层夯实混凝土单体锚固于花岗岩礁崖之上，在台湾海峡强风中辟出一线天光静室。',
    exteriorImage: solisExt,
    interiorImage: solisInt,
    exteriorAspect: '3 / 4',
    interiorAspect: '3 / 4',
    exteriorCaption: '海岬东侧花岗岩礁盘视角：分层现浇混凝土墙体直接落于琢石基座',
    interiorCaption: '午后四时十五分的光柱：西侧转角天窗缝隙将斜射日光精准投入礼堂中轴',
    hero: {
      featured: false,
      order: 0,
      labelZh: '悬崖海岬礼堂 · 平潭',
      labelEn: 'Solis Headland Sanctuary · Pingtan',
      focalX: 0.5,
      focalY: 0.5,
    },
    grid: {
      colStart: 9,
      colSpan: 4,
      aspectRatio: '3 / 4',
    },
    relight: {
      skylightCutoff: 0.80,
      warmGlowGain: 1.25,
      morningHaze: 0.9,
      twilightDarken: 0.96,
      skyZoneY: 0.22,
    },
    scaleMetrics: {
      heightMeters: 9.6,
      depthMeters: -4.2,
      widthMeters: 12.0,
      dimensionSummary: '高 +9.6m（基座至海峡潮线 -4.2m）· 宽 12.0m · 520 m²',
      outlineMeterPolys: [
        [[1.5, 0], [10.5, 0], [10.5, 0.85], [9.4, 0.85], [9.4, 9.6], [2.6, 9.6], [2.6, 0.85], [1.5, 0.85], [1.5, 0]],
      ],
      pocheMeterPolys: [
        [[1.5, 0], [10.5, 0], [10.5, 0.85], [1.5, 0.85]],
        [[2.6, 0.85], [3.3, 0.85], [3.3, 9.6], [2.6, 9.6]],
        [[8.7, 0.85], [9.4, 0.85], [9.4, 9.6], [8.7, 9.6]],
        [[4.0, 8.7], [8.7, 8.7], [8.7, 9.6], [4.0, 9.6]],
      ],
      groundMeterPoly: [[0, -3.5], [1.2, -1.2], [1.5, 0], [10.5, 0], [12.0, -0.5]],
      waterSegmentMeters: { x1: 0, x2: 1.1, elev: -4.2 },
    },
    factSheet: [
      { labelZh: '业主', labelEn: 'Client', value: '平潭海屿公共文化基金' },
      { labelZh: '地点', labelEn: 'Location', value: '中国福建省平潭岛东北端玄武花岗岩岬角' },
      { labelZh: '类型', labelEn: 'Typology', value: '海岸精神空间 / 小型声学礼堂' },
      { labelZh: '建筑面积', labelEn: 'GFA', value: '520 m²' },
      { labelZh: '建成状态', labelEn: 'Status', value: '已建成 · 2023 年交付' },
      { labelZh: '年份', labelEn: 'Year', value: '2022 – 2023' },
      { labelZh: '主持建筑师', labelEn: 'Principal Architects', value: 'Lukas Meyer / 沈砚（STUDIO LIMEN）' },
      { labelZh: '结构与幕墙顾问', labelEn: 'Structural & Facade', value: 'ARUP 奥雅纳上海工程团队' },
      { labelZh: '照明设计', labelEn: 'Lighting Design', value: '自然天光调控（无夜间泛光外照）' },
      { labelZh: '主要材料', labelEn: 'Materials', value: '掺海沙抗氯盐分层混凝土、平潭青花岗岩条石、炭化落叶松天花格栅、深灰板岩' },
      { labelZh: '建筑摄影', labelEn: 'Photography', value: '陈溯建筑摄影工作室' },
    ],
    narrative: [
      {
        index: '01',
        headingZh: '场地与气候制约',
        headingEn: 'Site & Climate',
        body: '基地常年承受海峡九级以上东北季风与高盐分海雾，任何外挂幕墙或精密金属构件在五年内都会面临严重腐蚀。团队与结构顾问决定放弃一切附加饰面，直接就地清理风化岩面，在裸露花岗岩基床上浇筑 450mm 厚掺矿渣抗盐混凝土整体剪力墙筒体，只面向背风西南侧切开一道 1.35 米宽、不设门扇的深邃入口石隙。',
      },
      {
        index: '02',
        headingZh: '空间门槛与光线组织',
        headingEn: 'Threshold & Daylight',
        body: '一旦侧身穿过 600mm 厚的入口深墙，海风与浪声被瞬间折减成低沉背景底噪。整座 9.6 米高的垂直腔体完全摒弃水平观景窗，转而在端部墙角留下一条仅 280mm 宽、贯穿全高的隐蔽天窗缝隙。随着太阳高度角推移，光刃沿分层墙面缓缓旋转扫过，让时间本身成为唯一的空间尺度。',
      },
      {
        index: '03',
        headingZh: '建造逻辑与材料诚实',
        headingEn: 'Tectonics & Materiality',
        body: '墙体以每日 300mm 为一个浇筑层序分 32 次逐层振捣成型，故意控制模板接缝微渗，留出宛如沉积岩地层的水平粗粝纹路。底脚以凿面平潭青石直接咬合礁岩起伏，既防海浪溅蚀，又确立建筑与地球岩层之间不可剥离的重量关系。',
      },
    ],
    sequence: {
      approachIndex: '03',
      approachTitleZh: '步入建筑 · 穿越石隙与海浪低鸣',
      approachTitleEn: 'Spatial Sequence · Through the Wind-Cut Slot',
      approachBody:
        '沿野草与暗色礁石拾级而上，建筑像一块从海岸长出的直角岩块。当眼睛在昏暗窄廊中适应下来，端壁那道来自九米半高处的斜光束便会骤然显现。',
      thresholdSpec: '入口门洞 1.35 m × 4.60 m · 室腔净高 9.60 m · 天窗缝宽 280 mm · 日光倾角 68°',
      interiorTitleZh: '图版 II · 垂直天窗光刃与分层浇筑肌理',
      interiorTitleEn: 'Plate II · Corner Zenithal Slit & Stratified Concrete Courses',
      interiorNote: '顶部沉暗的炭化落叶松木梁列阵吸收多余杂散回声，同时托起光缝边缘，强化石室的静默纵深。',
    },
    sectionDiagram: {
      code: 'SEC · B-B · 02',
      titleZh: '横剖面图 · 礁岩基座、9.6米光腔与转角天光缝',
      titleEn: 'Cross Section · Granite Plinth, 9.6m Light Shaft & Zenithal Slot',
      scale: '1 : 150',
      spanAnnotation: '抗风筒体墙厚 450 mm · 内部净宽 4,200 mm · 高宽比 2.28 : 1',
      caption: '海岬基岩（左侧海面 -4.200 至基座 ±0.000）托起 9.6 米高混凝土竖井，端壁 280mm 顶光缝将斜射天光投射至板岩地面。',
      originX: 365,
      metersPerUnitX: 0.044,
      groundPolygon: '40,265 130,282 225,295 315,270 365,245 645,245 735,232 820,252 820,320 40,320',
      waterLine: { x1: 40, x2: 265, y: 298, label: '东海高潮位基准 -4.200' },
      structureFillPaths: [
        'M365,225 H635 V245 H365 Z',
        'M425,75 H450 V225 H425 Z',
        'M575,90 H600 V225 H575 Z',
        'M466,75 H575 V96 H466 Z',
      ],
      structureOutlinePaths: [
        'M365,225 H635 V245 H365 Z',
        'M425,75 H450 V225',
        'M466,75 H600 V225',
        'M450,96 H575',
      ],
      fineDetailPaths: [
        'M450,75 H466',
        'M450,120 H575 M450,145 H575 M450,170 H575 M450,195 H575',
        'M480,96 V108 M505,96 V108 M530,96 V108 M555,96 V108',
      ],
      daylightRays: [
        { x1: 458, y1: 52, x2: 535, y2: 223 },
        { x1: 463, y1: 52, x2: 565, y2: 223 },
      ],
      datums: [
        { y: 298, elevMeters: -4.2, label: '-4.200 海平潮线', side: 'left' },
        { y: 245, elevMeters: 0, label: '±0.000 礁崖场地', side: 'left' },
        { y: 225, elevMeters: 0.85, label: '+0.850 圣堂台基', side: 'right' },
        { y: 75, elevMeters: 9.6, label: '+9.600 屋面女儿墙', side: 'right' },
      ],
      figures: [
        { x: 525, y: 225, height: 26 },
      ],
      zones: [
        { xMin: 40, xMax: 320, yMin: 245, yMax: 315, nameZh: '东海花岗岩礁崖', nameEn: 'TIDAL GRANITE REEF' },
        { xMin: 365, xMax: 635, yMin: 225, yMax: 245, nameZh: '平潭青花岗岩台基', nameEn: 'GRANITE PLINTH' },
        { xMin: 450, xMax: 472, yMin: 70, yMax: 225, nameZh: '280mm 垂直天光缝隙', nameEn: 'ZENITHAL LIGHT SLIT' },
        { xMin: 472, xMax: 575, yMin: 96, yMax: 225, nameZh: '9.6m 声学静室主腔', nameEn: 'SANCTUARY LIGHT SHAFT' },
      ],
    },
  },
  {
    id: 'cedar-courtyard-house',
    number: '03',
    slug: 'cedar-courtyard-house',
    titleZh: '杉林庭院宅邸',
    titleEn: 'Cedar Courtyard House',
    locationZh: '大理 · 云南',
    locationEn: 'Dali, Yunnan',
    coordinates: '25°41′N 100°09′E',
    typology: 'residential',
    typologyZh: '住宅',
    typologyEn: 'Residential',
    status: 'built',
    statusZh: '已建成',
    statusEn: 'Built',
    year: 2022,
    yearLabel: '2022',
    areaSqm: 680,
    areaLabel: '680 m²',
    premise: '以深挑雪松屋檐与石灰砂浆实墙围合黑火山砾石内院，让苍山林雾自由流淌于起居边界。',
    exteriorImage: cedarExt,
    interiorImage: cedarInt,
    exteriorAspect: '4 / 3',
    interiorAspect: '16 / 10',
    exteriorCaption: '暮色中的 L 形庭院外廊：深挑雪松檐口、火山砾石小径与镜面水钵',
    interiorCaption: '全开启实木折门起居餐厅：花旗松密肋梁架将杉木苔藓内院框为活动画屏',
    hero: {
      featured: false,
      order: 0,
      labelZh: '杉林庭院宅邸 · 大理',
      labelEn: 'Cedar Courtyard House · Dali',
      focalX: 0.5,
      focalY: 0.5,
    },
    grid: {
      colStart: 2,
      colSpan: 5,
      aspectRatio: '4 / 3',
    },
    relight: {
      skylightCutoff: 0.75,
      warmGlowGain: 1.15,
      morningHaze: 1.15,
      twilightDarken: 0.88,
      skyZoneY: 0.45,
    },
    scaleMetrics: {
      heightMeters: 4.1,
      depthMeters: 0,
      widthMeters: 22.0,
      dimensionSummary: '高 +4.1m · 跨度 22.0m（2.2m 深出檐）· 680 m²',
      outlineMeterPolys: [
        [[1.0, 3.65], [11.5, 4.1], [11.5, 3.3], [10.0, 3.3], [10.0, 0.3], [3.0, 0.3], [3.0, 3.3], [1.0, 3.3], [1.0, 3.65]],
        [[19.2, 0.1], [20.4, 0.1], [20.4, 1.5], [19.2, 1.5], [19.2, 0.1]],
      ],
      pocheMeterPolys: [
        [[1.0, 3.45], [11.5, 3.85], [11.5, 4.1], [1.0, 3.7]],
        [[3.0, 0.3], [3.7, 0.3], [3.7, 3.55], [3.0, 3.55]],
        [[19.2, 0.1], [20.4, 0.1], [20.4, 1.5], [19.2, 1.5]],
      ],
      groundMeterPoly: [[0, 0.3], [10.2, 0.3], [10.4, 0], [22, 0]],
      waterSegmentMeters: { x1: 14.5, x2: 17.5, elev: 0.05 },
    },
    factSheet: [
      { labelZh: '业主', labelEn: 'Client', value: '私人委托（植物学家与陶艺家夫妇）' },
      { labelZh: '地点', labelEn: 'Location', value: '中国云南省大理市苍山缓坡杉林边缘' },
      { labelZh: '类型', labelEn: 'Typology', value: '单层院落型私人住宅' },
      { labelZh: '建筑面积', labelEn: 'GFA', value: '680 m²（占地 1,920 m²）' },
      { labelZh: '建成状态', labelEn: 'Status', value: '已建成 · 2022 年入住' },
      { labelZh: '年份', labelEn: 'Year', value: '2020 – 2022' },
      { labelZh: '主持建筑师', labelEn: 'Principal Architects', value: '陆沉 / 周知行（STUDIO LIMEN）' },
      { labelZh: '结构与幕墙顾问', labelEn: 'Structural & Facade', value: '西南木构工程顾问 · 精工特种门窗' },
      { labelZh: '照明设计', labelEn: 'Lighting Design', value: '2700K 隐藏式檐下漫反射照明' },
      { labelZh: '主要材料', labelEn: 'Materials', value: '北美红雪松企口挂板、手抹水硬性石灰抹灰、大理毛石矮墙、腾冲黑色火山砾石' },
      { labelZh: '建筑摄影', labelEn: 'Photography', value: '朱宇辰空间影像' },
    ],
    narrative: [
      {
        index: '01',
        headingZh: '场地与气候制约',
        headingEn: 'Site & Climate',
        body: '海拔 2,150 米的苍山坡地昼夜温差剧烈，午后强紫外线与傍晚穿谷风交替出现。建筑放弃二层高耸体量，顺应地形展开成两翼呈 90° 的单层院落，背山一侧以厚重夯石与保温石灰实墙抵御寒风，面向谷景与杉林的一侧则完全压低檐口，以深达 2.2 米的悬挑木檐过滤高角度夏晒，同时把冬季低角度斜阳邀入室内。',
      },
      {
        index: '02',
        headingZh: '空间门槛与光线组织',
        headingEn: 'Threshold & Daylight',
        body: '宅邸没有传统意义上的封闭大门：踏过毛石矮墙切口与黑色火山岩碎石步汀，经过圆形静水铜盆折射出的檐底微光，才进入起居翼。最核心的餐厨客厅两侧均配备 7.6 米宽全隐框红雪松折叠玻璃门——天气晴朗时，两翼门扇完全收进墙垛，室内石材地坪与室外苔藓砾石院无缝相连，苍山云雾得以径直穿堂而过。',
      },
      {
        index: '03',
        headingZh: '建造逻辑与材料诚实',
        headingEn: 'Tectonics & Materiality',
        body: '屋盖结构采用 600mm 等距排布的干燥花旗松密肋实木梁，暴露的梁底韵律自内院檐口一路延伸至室内深处，清晰建立水平向视觉秩序。外墙手抹矿物石灰灰泥允许空气与湿气自然呼吸，数年后逐渐生出温和的雨痕与时间铜绿；所有实木长桌、长凳均由当地倒伏老榆木整板开料榫接完成。',
      },
    ],
    sequence: {
      approachIndex: '03',
      approachTitleZh: '步入建筑 · 跨越火山砾石与深木檐影',
      approachTitleEn: 'Spatial Sequence · Across the Moss & Basalt Court',
      approachBody:
        '傍晚步入汀步小径时，室内温暖壁炉火光穿透整幅玻璃正对着苍山剪影亮起；推开全折门扇，湿润松针气息便成为住宅真正的空气壁纸。',
      thresholdSpec: '深挑檐 2,200 mm · 室内净高 3,350 mm · 全开启洞口跨度 7,600 mm',
      interiorTitleZh: '图版 II · 无柱开启的起居餐室与杉林框景',
      interiorTitleEn: 'Plate II · Fully Retractable Cedar Doors to Mist Courtyard',
      interiorNote: '450mm 模数的花旗松屋架连续穿透玻璃交界，将内外屋顶连成同一个庇护伞面。',
    },
    sectionDiagram: {
      code: 'SEC · C-C · 03',
      titleZh: '横剖面图 · 深挑雪松檐口、起居长厅与火山砾石内院',
      titleEn: 'Section · Deep Cedar Eaves, Living Pavilion & Sunken Gravel Court',
      scale: '1 : 125',
      spanAnnotation: '折门开洞跨度 7,600 mm · 双侧出檐 2,200 mm',
      caption: '连续花旗松密肋屋架架设于水硬性石灰实墙（左）与钢柱玻璃幕墙间，深挑檐口精准屏蔽夏季顶晒并引导苍山山雾入室。',
      originX: 165,
      metersPerUnitX: 0.036,
      groundPolygon: '30,248 165,248 165,260 455,260 455,268 725,268 765,250 850,240 850,318 30,318',
      waterLine: { x1: 605, x2: 675, y: 266, label: '院内静水盆' },
      structureFillPaths: [
        'M165,175 H192 V260 H165 Z',
        'M118,154 L488,168 V179 L118,167 Z',
        'M752,226 H774 V252 H752 Z',
      ],
      structureOutlinePaths: [
        'M118,154 L488,168 V179 L118,167 Z',
        'M165,165 V260 H455 V268 H755',
        'M428,176 V260',
        'M752,226 H774 V252',
      ],
      fineDetailPaths: [
        'M215,171 V182 M245,172 V183 M275,173 V184 M305,174 V185 M335,175 V186 M365,176 V187 M395,177 V188',
        'M290,234 H370 V260 M312,234 V260 M348,234 V260',
        'M495,257 Q530,244 565,258',
      ],
      daylightRays: [
        { x1: 590, y1: 110, x2: 410, y2: 256 },
        { x1: 540, y1: 100, x2: 470, y2: 256 },
      ],
      datums: [
        { y: 268, elevMeters: 0, label: '±0.000 砾石庭院', side: 'right' },
        { y: 260, elevMeters: 0.3, label: '+0.300 室内地坪', side: 'left' },
        { y: 168, elevMeters: 3.65, label: '+3.650 木梁檐口', side: 'left' },
        { y: 154, elevMeters: 4.1, label: '+4.100 屋脊线', side: 'left' },
      ],
      figures: [
        { x: 255, y: 260, height: 25 },
        { x: 585, y: 268, height: 24 },
      ],
      zones: [
        { xMin: 118, xMax: 192, yMin: 154, yMax: 260, nameZh: '背山保温石灰实墙', nameEn: 'LIME PLASTER MASS WALL' },
        { xMin: 192, xMax: 428, yMin: 168, yMax: 260, nameZh: '花旗松密肋起居餐室', nameEn: 'LIVING & DINING PAVILION' },
        { xMin: 428, xMax: 492, yMin: 168, yMax: 268, nameZh: '2.2m 深挑雪松檐廊', nameEn: 'CEDAR SOFFIT VERANDA' },
        { xMin: 492, xMax: 774, yMin: 226, yMax: 268, nameZh: '火山砾石与苔藓内院', nameEn: 'BASALT GRAVEL COURT' },
      ],
    },
  },
  {
    id: 'suzhou-creek-foundry',
    number: '04',
    slug: 'suzhou-creek-foundry',
    titleZh: '苏州河红砖仓改造',
    titleEn: 'Suzhou Creek Foundry Reuse',
    locationZh: '上海 · 静安',
    locationEn: 'Jing’an, Shanghai',
    coordinates: '31°14′N 121°27′E',
    typology: 'reuse',
    typologyZh: '城市更新',
    typologyEn: 'Reuse',
    status: 'built',
    statusZh: '已建成',
    statusEn: 'Built',
    year: 2025,
    yearLabel: '2025',
    areaSqm: 4200,
    areaLabel: '4,200 m²',
    premise: '在百年清水红砖历史堆栈旁插入纯净钢玻冬日花园与折板白梯，重构滨水公共阅读中庭。',
    exteriorImage: foundryExt,
    interiorImage: foundryInt,
    exteriorAspect: '16 / 10',
    interiorAspect: '16 / 10',
    exteriorCaption: '苏州河北岸蓝调时刻：保留山墙红砖仓体与东侧新建透明玻璃冬日门厅',
    interiorCaption: '通高共享阅读中庭：粗粝原貌砖拱与极简白钢橡木折梯在天光网格下对话',
    hero: {
      featured: true,
      order: 2,
      labelZh: '苏州河红砖仓改造 · 上海',
      labelEn: 'Suzhou Creek Foundry Reuse · Shanghai',
      focalX: 0.5,
      focalY: 0.5,
    },
    grid: {
      colStart: 7,
      colSpan: 6,
      aspectRatio: '16 / 10',
    },
    relight: {
      skylightCutoff: 0.82,
      warmGlowGain: 1.22,
      morningHaze: 0.85,
      twilightDarken: 0.94,
      skyZoneY: 0.42,
    },
    scaleMetrics: {
      heightMeters: 10.8,
      depthMeters: -1.4,
      widthMeters: 21.0,
      dimensionSummary: '高 +10.8m · 宽 21.0m（老仓净跨 14.4m）· 4,200 m²',
      outlineMeterPolys: [
        [[3.0, 0], [3.0, 8.2], [7.8, 10.8], [13.5, 10.8], [19.0, 9.2], [19.0, 0], [3.0, 0]],
        [[11.8, 4.4], [18.2, 4.4], [18.2, 0]],
      ],
      pocheMeterPolys: [
        [[3.0, 0], [4.1, 0], [4.1, 8.2], [3.0, 8.2]],
        [[11.8, 0], [12.6, 0], [12.6, 4.4], [11.8, 4.4]],
        [[18.2, 0], [19.0, 0], [19.0, 9.2], [18.2, 9.2]],
      ],
      groundMeterPoly: [[0, -1.4], [2.4, -1.4], [2.8, 0], [21.0, 0]],
      waterSegmentMeters: { x1: 0, x2: 2.3, elev: -1.4 },
    },
    factSheet: [
      { labelZh: '业主', labelEn: 'Client', value: '苏河湾文化资产更新发展公司' },
      { labelZh: '地点', labelEn: 'Location', value: '中国上海市静安区北苏州路滨河历史保护区' },
      { labelZh: '类型', labelEn: 'Typology', value: '工业遗产保护与艺术书店综合体' },
      { labelZh: '建筑面积', labelEn: 'GFA', value: '4,200 m²（含 1,100 m² 透明增建）' },
      { labelZh: '建成状态', labelEn: 'Status', value: '已建成 · 2025 年获上海市建筑遗产再生金奖' },
      { labelZh: '年份', labelEn: 'Year', value: '2022 – 2025' },
      { labelZh: '主持建筑师', labelEn: 'Principal Architects', value: '陆沉 / 沈砚（STUDIO LIMEN）' },
      { labelZh: '结构与幕墙顾问', labelEn: 'Structural & Facade', value: '华建历史建筑保护院 · Schlaich Bergermann' },
      { labelZh: '照明设计', labelEn: 'Lighting Design', value: 'RDI 瑞国际照明 · 暗藏书架线性微光' },
      { labelZh: '主要材料', labelEn: 'Materials', value: '修旧红砖砌体、15mm 哑光白喷涂钢折板梯、欧洲白橡木、热轧 H 型黑钢、磨石水磨石' },
      { labelZh: '建筑摄影', labelEn: 'Photography', value: '陈溯建筑摄影工作室' },
    ],
    narrative: [
      {
        index: '01',
        headingZh: '场地与气候制约',
        headingEn: 'Site & Climate',
        body: '原建于 1924 年的三跨坡屋面红砖货仓南临苏州河滨水步道，原东端山墙曾在上世纪八十年代拆毁，留下一片尴尬的街角空隙与外露破损山墙截面。法规严格要求原砖体风貌零加建，同时甲方迫切需要一个面向城市广场的明确公共入口与大型文献出版阅览中庭。',
      },
      {
        index: '02',
        headingZh: '空间门槛与光线组织',
        headingEn: 'Threshold & Daylight',
        body: '我们在东端缺口以“可逆脱开”原则贴建一座通高两层的极细框超白玻璃冬日门厅，使原本封死的残缺砖山墙瞬间化为迎宾大堂的巨幅历史背景墙。入夜后，室内柔和暖光透过 9 米高整片幕墙流淌至湿润花岗岩滨河步砖上；步入内部老仓区，局部揭开屋顶坡面置入 6×14 米方格采光天窗，令老砖拱廊重获均匀充沛的天顶自然光照。',
      },
      {
        index: '03',
        headingZh: '建造逻辑与材料诚实',
        headingEn: 'Tectonics & Materiality',
        body: '所有新置入的结构均遵循“新旧一目了然、物理零锚固破坏”的铁律：新建独立现浇清水混凝土方柱与热轧黑钢梁承担全部二层阅读夹层荷载，不让百年脆弱砖墙多承重一克；中庭核心悬吊一架 15mm 实心白色喷涂钢折板与橡木踏步楼梯，轻盈如纸折般穿梭于粗重红砖拱门与整面通高橡木书墙之间。',
      },
    ],
    sequence: {
      approachIndex: '03',
      approachTitleZh: '步入建筑 · 穿越百年山墙券洞下的时间折叠',
      approachTitleEn: 'Spatial Sequence · Entering Through the Glass Wintergarden',
      approachBody:
        '沿着湿润的河岸步砖贴近透明玻璃盒子，历史外墙“CREEK ARTS”残迹竟直接作为内墙展陈在眼前；穿过两米厚的原有红砖券门，骤然步入书声与天光共鸣的双层共享大厅。',
      thresholdSpec: '冬日门厅挑高 9.10 m · 折板钢梯坡度 31° · 顶部方格天窗跨度 6.20 m',
      interiorTitleZh: '图版 II · 红砖原拱、白钢折梯与双层书架中庭',
      interiorTitleEn: 'Plate II · Historic Brick Arches, White Folded Stair & Reading Atrium',
      interiorNote: '新旧构造始终保持清晰可辨的脱缝间距，以克制的几何对比彰显历史材质的岁月温润。',
    },
    sectionDiagram: {
      code: 'SEC · D-D · 04',
      titleZh: '横剖面图 · 百年红砖券廊、钢木夹层与方格天光中庭',
      titleEn: 'Cross Section · Historic Brick Shell, Inserted Steel Mezzanine & Skylight',
      scale: '1 : 200',
      spanAnnotation: '老仓净跨 14,400 mm · 新旧结构脱缝距离 180 mm',
      caption: '左跨保留原有双层承重砖墙及券洞，中跨置入天窗与白色折板钢梯，右跨以独立 H 型钢柱与混凝土柱支撑橡木阅览夹层。',
      originX: 220,
      metersPerUnitX: 0.037,
      groundPolygon: '20,268 125,295 185,295 190,265 760,265 860,265 860,320 20,320',
      waterLine: { x1: 20, x2: 185, y: 292, label: '苏州河水位 -1.400' },
      structureFillPaths: [
        'M220,125 H252 V265 H220 Z',
        'M542,155 H564 V265 H542 Z',
        'M754,105 H780 V265 H754 Z',
      ],
      structureOutlinePaths: [
        'M220,125 L350,68 H565 L780,105',
        'M220,125 V265 H780 V105',
        'M350,68 V82 H565 V155 H754',
        'M542,155 V265',
        'M340,265 L455,155 H542',
      ],
      fineDetailPaths: [
        'M252,185 Q285,155 318,185 V265 H252 Z',
        'M355,68 H560 M395,68 V82 M445,68 V82 M495,68 V82 M545,68 V82',
        'M564,175 H754 M595,180 V265 M630,180 V265 M665,180 V265 M700,180 V265 M735,180 V265',
      ],
      daylightRays: [
        { x1: 420, y1: 44, x2: 420, y2: 245 },
        { x1: 485, y1: 44, x2: 485, y2: 245 },
      ],
      datums: [
        { y: 292, elevMeters: -1.4, label: '-1.400 苏州河面', side: 'left' },
        { y: 265, elevMeters: 0, label: '±0.000 滨河首层', side: 'left' },
        { y: 155, elevMeters: 4.4, label: '+4.400 夹层阅览平台', side: 'right' },
        { y: 68, elevMeters: 10.8, label: '+10.800 天窗顶部', side: 'right' },
      ],
      figures: [
        { x: 405, y: 265, height: 22 },
        { x: 645, y: 155, height: 20 },
      ],
      zones: [
        { xMin: 20, xMax: 190, yMin: 260, yMax: 308, nameZh: '苏州河北岸滨河驳岸', nameEn: 'SUZHOU CREEK WATERFRONT' },
        { xMin: 220, xMax: 330, yMin: 130, yMax: 265, nameZh: '百年清水红砖券廊', nameEn: '1924 BRICK ARCHES' },
        { xMin: 330, xMax: 542, yMin: 68, yMax: 265, nameZh: '方格天窗与折板白钢梯', nameEn: 'ATRIUM & FOLDED STAIR' },
        { xMin: 542, xMax: 780, yMin: 105, yMax: 265, nameZh: '独立钢木双层阅览书库', nameEn: 'TIMBER MEZZANINE LIBRARY' },
      ],
    },
  },
  {
    id: 'cloud-valley-retreat',
    number: '05',
    slug: 'cloud-valley-retreat',
    titleZh: '云谷茶舍与山居酒店',
    titleEn: 'Cloud Valley Teahouse & Retreat',
    locationZh: '黄山 · 安徽',
    locationEn: 'Huangshan, Anhui',
    coordinates: '30°07′N 118°10′E',
    typology: 'hospitality',
    typologyZh: '文旅',
    typologyEn: 'Hospitality',
    status: 'built',
    statusZh: '已建成',
    statusEn: 'Built',
    year: 2024,
    yearLabel: '2024',
    areaSqm: 3850,
    areaLabel: '3,850 m²',
    premise: '顺应花岗岩崖壁节节跌落干砌毛石台地，以二十二根修长石柱廊将黄山云海延为茶室背景。',
    exteriorImage: valleyExt,
    interiorImage: valleyInt,
    exteriorAspect: '16 / 10',
    interiorAspect: '16 / 10',
    exteriorCaption: '云谷陡坡散落式聚落：干砌毛石护坡墙、炭灰钛锌坡顶与全景窗角',
    interiorCaption: '悬崖列柱茶廊：剁斧混凝土圆柱列阵、无边界山泉水道与整石茶座',
    hero: {
      featured: false,
      order: 0,
      labelZh: '云谷茶舍与山居酒店 · 黄山',
      labelEn: 'Cloud Valley Teahouse · Huangshan',
      focalX: 0.5,
      focalY: 0.5,
    },
    grid: {
      colStart: 1,
      colSpan: 7,
      aspectRatio: '16 / 10',
    },
    relight: {
      skylightCutoff: 0.76,
      warmGlowGain: 1.08,
      morningHaze: 1.25,
      twilightDarken: 0.90,
      skyZoneY: 0.52,
    },
    scaleMetrics: {
      heightMeters: 8.4,
      depthMeters: -4.6,
      widthMeters: 26.0,
      dimensionSummary: '上阶檐口 +8.4m（至崖谷 -4.6m · 总落差 13.0m）· 3,850 m²',
      outlineMeterPolys: [
        [[1.5, 5.2], [1.5, 8.0], [9.5, 8.4], [9.5, 3.2], [13.5, 3.2], [13.5, 4.85], [24.2, 5.2], [24.2, 0], [13.5, 0]],
      ],
      pocheMeterPolys: [
        [[1.5, 7.6], [9.5, 8.0], [9.5, 8.4], [1.5, 8.0]],
        [[13.5, 4.4], [24.2, 4.7], [24.2, 5.2], [13.5, 4.85]],
        [[13.8, 0], [14.3, 0], [14.3, 4.4], [13.8, 4.4]],
        [[17.2, 0], [17.7, 0], [17.7, 4.5], [17.2, 4.5]],
        [[20.6, 0], [21.1, 0], [21.1, 4.6], [20.6, 4.6]],
        [[23.7, 0], [24.2, 0], [24.2, 4.7], [23.7, 4.7]],
      ],
      groundMeterPoly: [[0, 6.2], [4.5, 5.2], [7.5, 3.2], [11.5, 3.0], [13.5, 0], [24.5, 0], [26.0, -4.6]],
      waterSegmentMeters: { x1: 20.5, x2: 24.4, elev: 0.1 },
    },
    factSheet: [
      { labelZh: '业主', labelEn: 'Client', value: '云谷山居文旅有限公司' },
      { labelZh: '地点', labelEn: 'Location', value: '中国安徽省黄山市汤口北坡海拔 1,180m 处' },
      { labelZh: '类型', labelEn: 'Typology', value: '山地精品度假酒店与高山茶空间' },
      { labelZh: '建筑面积', labelEn: 'GFA', value: '3,850 m²（24 间崖居客房 + 悬崖茶廊）' },
      { labelZh: '建成状态', labelEn: 'Status', value: '已建成 · 2024 年获亚洲建协建筑金奖提名' },
      { labelZh: '年份', labelEn: 'Year', value: '2021 – 2024' },
      { labelZh: '主持建筑师', labelEn: 'Principal Architects', value: '陆沉 / 周知行（STUDIO LIMEN）' },
      { labelZh: '结构与幕墙顾问', labelEn: 'Structural & Facade', value: '上海结庐结构事务 · 徽州传统石匠工坊' },
      { labelZh: '照明设计', labelEn: 'Lighting Design', value: '暗夜星空友好型低位洗脚光源' },
      { labelZh: '主要材料', labelEn: 'Materials', value: '本地毛石干垒挡墙、预钝化炭黑钛锌板、手工剁斧混凝土柱、粗凿花岗岩整石条' },
      { labelZh: '建筑摄影', labelEn: 'Photography', value: '朱宇辰空间影像' },
    ],
    narrative: [
      {
        index: '01',
        headingZh: '场地与气候制约',
        headingEn: 'Site & Climate',
        body: '基地平均坡度超过 34°，遍布百年古松与天然花岗岩巨石，机械大型吊装极度困难。建筑师完全放弃集中式酒店大楼方案，采取“顺势散落、步步降台”的小单元聚落策略，将 24 间套房与公区拆分为九座小型石屋，顺着原有等高线和山民石阶穿插安放在松林空隙之间，一棵古松也未砍伐。',
      },
      {
        index: '02',
        headingZh: '空间门槛与光线组织',
        headingEn: 'Threshold & Daylight',
        body: '全案的高潮位于最前端迎向峡谷的“悬崖列柱茶廊”：我们沿着 32 米长台地边缘铺设一条浅水镜面槽，水外即是落差四百米的深谷与翻涌云海；水内则矗立一排高 4.6 米、等距排布的修长剁斧圆柱。柱廊的强烈纵向透视将狂野险峻的山峦过滤为节律沉稳的古典构图，让喝茶的人静静坐于天地边际。',
      },
      {
        index: '03',
        headingZh: '建造逻辑与材料诚实',
        headingEn: 'Tectonics & Materiality',
        body: '所有低于视平线的基座墙全部请徽州本地石匠以场地开挖出的片麻花岗岩干垒砌筑，不抹水泥勾缝，让苔藓与蕨类在雨后自然返生；屋面以轻薄挑出的深灰色预钝化钛锌板折叠收边，呼应徽州青瓦坡屋檐影；茶廊石凳则以两块未抛光的 1.8 吨整石原石直接卡扣安放，风吹日晒不改其色。',
      },
    ],
    sequence: {
      approachIndex: '03',
      approachTitleZh: '步入建筑 · 顺山阶逐级而下的松风序曲',
      approachTitleEn: 'Spatial Sequence · Descending the Granite Steps to the Colonnade',
      approachBody:
        '沿野趣石阶转过最后一道毛石矮墙，头顶沉静深木檩条骤然张开——面前二十余根细长石柱将千峰竞秀的黄山云海收进水镜之中。',
      thresholdSpec: '柱廊全长 32.0 m · 柱距模数 1,900 mm · 柱径 340 mm · 悬崖镜面水槽宽 2,400 mm',
      interiorTitleZh: '图版 II · 列柱茶廊、无边界水镜与千年迎客松峰',
      interiorTitleEn: 'Plate II · Colonnade Tea Gallery & Infinity Mountain Mirror',
      interiorNote: '细柱与深木密檐在强背光下构筑出强烈剪影秩序，整条水道如同一块嵌在山腰的静默黑镜。',
    },
    sectionDiagram: {
      code: 'SEC · E-E · 05',
      titleZh: '阶梯纵剖面 · 干砌石台地与悬崖列柱茶廊',
      titleEn: 'Terraced Section · Dry-Stone Retaining Plinths & Cliff Colonnade',
      scale: '1 : 200',
      spanAnnotation: '台地总落差 8,400 mm · 列柱净高 4,600 mm · 出檐 1,450 mm',
      caption: '客房单元顺应 34° 花岗岩山坡分级跌落（左高右低），最前端设悬挑茶廊与无边界反射水渠，直面深谷云海。',
      originX: 75,
      metersPerUnitX: 0.045,
      groundPolygon: '20,115 160,128 190,152 345,165 385,205 585,205 645,275 745,320 20,320',
      waterLine: { x1: 590, x2: 685, y: 204, label: '悬崖无边界水镜' },
      structureFillPaths: [
        'M85,82 H265 V148 H245 V100 H85 Z',
        'M395,126 H675 V138 H395 Z',
      ],
      structureOutlinePaths: [
        'M75,82 L265,68 V148',
        'M110,96 V152 H345',
        'M265,126 L690,112 V138 H395',
        'M395,138 V205 H688',
        'M440,138 V205 M485,138 V205 M530,138 V205 M575,138 V205 M620,138 V205',
      ],
      fineDetailPaths: [
        'M345,165 H385 V205',
        'M465,192 H520 V205',
        'M540,197 H580 V205',
      ],
      daylightRays: [
        { x1: 785, y1: 118, x2: 525, y2: 202 },
        { x1: 785, y1: 145, x2: 605, y2: 204 },
      ],
      datums: [
        { y: 68, elevMeters: 8.4, label: '+8.400 上阶屋脊', side: 'left' },
        { y: 112, elevMeters: 4.85, label: '+4.850 茶廊深檐', side: 'right' },
        { y: 205, elevMeters: 0, label: '±0.000 茶廊水镜', side: 'right' },
        { y: 275, elevMeters: -4.6, label: '-4.600 深谷峭壁', side: 'right' },
      ],
      figures: [
        { x: 455, y: 205, height: 18 },
        { x: 205, y: 152, height: 17 },
      ],
      zones: [
        { xMin: 75, xMax: 265, yMin: 68, yMax: 152, nameZh: '上阶山坡石屋客房', nameEn: 'UPPER STONE GUEST PAVILION' },
        { xMin: 265, xMax: 395, yMin: 126, yMax: 205, nameZh: '山阶连廊与干砌石挡墙', nameEn: 'GRANITE STEP APPROACH' },
        { xMin: 395, xMax: 605, yMin: 112, yMax: 205, nameZh: '剁斧圆柱列阵茶廊', nameEn: 'COLONNADE TEA GALLERY' },
        { xMin: 590, xMax: 780, yMin: 140, yMax: 275, nameZh: '无边界水镜与黄山云谷', nameEn: 'INFINITY WATER & CLIFF EDGE' },
      ],
    },
  },
  {
    id: 'terra-terraced-campus',
    number: '06',
    slug: 'terra-terraced-campus',
    titleZh: '绿谷阶梯研发园区',
    titleEn: 'Terra Terraced R&D Campus',
    locationZh: '苏黎世 · 瑞士',
    locationEn: 'Zürich, Switzerland',
    coordinates: '47°24′N 08°32′E',
    typology: 'workplace',
    typologyZh: '办公园区',
    typologyEn: 'Workplace',
    status: 'in-progress',
    statusZh: '建造中',
    statusEn: 'In Progress',
    year: 2026,
    yearLabel: '2026',
    areaSqm: 14800,
    areaLabel: '14,800 m²',
    premise: '以逐层退台的瑞士原生云杉森林露台与菱形胶合木构共享中庭，重塑高密度科研建筑的生态尺度。',
    exteriorImage: terraExt,
    interiorImage: terraInt,
    exteriorAspect: '16 / 10',
    interiorAspect: '16 / 10',
    exteriorCaption: '苏黎世市政水镜广场视角：首层石灰岩柱廊与逐层种植瑞士松林的退台立面',
    interiorCaption: '五层通高胶合木斜交华夫格天窗中庭：阶梯式公共论坛看台连接所有研发楼层',
    hero: {
      featured: true,
      order: 3,
      labelZh: '绿谷阶梯研发园区 · 苏黎世',
      labelEn: 'Terra Terraced Campus · Zürich',
      focalX: 0.5,
      focalY: 0.5,
    },
    grid: {
      colStart: 8,
      colSpan: 5,
      aspectRatio: '16 / 10',
    },
    relight: {
      skylightCutoff: 0.77,
      warmGlowGain: 1.28,
      morningHaze: 0.95,
      twilightDarken: 0.94,
      skyZoneY: 0.38,
    },
    scaleMetrics: {
      heightMeters: 22.4,
      depthMeters: -0.2,
      widthMeters: 30.0,
      dimensionSummary: '高 +22.4m（5层胶合木华夫天光中庭）· 宽 30.0m · 14,800 m²',
      outlineMeterPolys: [
        [[2.0, 0], [2.0, 4.8], [5.8, 4.8], [5.8, 9.2], [9.6, 9.2], [9.6, 13.6], [13.4, 13.6], [13.4, 22.4], [28.0, 22.4], [28.0, 0], [2.0, 0]],
      ],
      pocheMeterPolys: [
        [[2.0, 4.2], [28.0, 4.2], [28.0, 4.8], [2.0, 4.8]],
        [[5.8, 8.6], [28.0, 8.6], [28.0, 9.2], [5.8, 9.2]],
        [[9.6, 13.0], [28.0, 13.0], [28.0, 13.6], [9.6, 13.6]],
        [[13.4, 17.4], [28.0, 17.4], [28.0, 18.0], [13.4, 18.0]],
        [[13.4, 21.0], [28.0, 21.0], [28.0, 22.4], [13.4, 22.4]],
        [[27.2, 0], [28.0, 0], [28.0, 22.4], [27.2, 22.4]],
        [[2.0, 0], [2.7, 0], [2.7, 4.2], [2.0, 4.2]],
      ],
      groundMeterPoly: [[0, 0], [30.0, 0]],
      waterSegmentMeters: { x1: 0, x2: 1.6, elev: 0 },
    },
    factSheet: [
      { labelZh: '业主', labelEn: 'Client', value: 'Helvetia CleanTech Research AG' },
      { labelZh: '地点', labelEn: 'Location', value: '瑞士苏黎世北郊 Oerlikon 生态科技区' },
      { labelZh: '类型', labelEn: 'Typology', value: '木混结构零碳研发总部与公共论坛' },
      { labelZh: '建筑面积', labelEn: 'GFA', value: '14,800 m²' },
      { labelZh: '建成状态', labelEn: 'Status', value: '建造中 · 主体木构封顶（预计 2026 Q4 竣工）' },
      { labelZh: '年份', labelEn: 'Year', value: '2023 – 2026' },
      { labelZh: '主持建筑师', labelEn: 'Principal Architects', value: 'Lukas Meyer / 陆沉（STUDIO LIMEN 苏黎世办公室）' },
      { labelZh: '结构与幕墙顾问', labelEn: 'Structural & Facade', value: 'Pirmin Jung Timber Engineering · Emmer Pfenninger' },
      { labelZh: '照明设计', labelEn: 'Lighting Design', value: 'Vogt & Partner · 昼光自动调光系统' },
      { labelZh: '主要材料', labelEn: 'Materials', value: '格劳宾登州认证云杉胶合木、汝拉米黄石灰岩柱廊、深古铜阳极铝框、原生野草露台基质' },
      { labelZh: '建筑摄影', labelEn: 'Photography', value: 'Rasmus Norlander（示范区与中庭实景先导段）' },
    ],
    narrative: [
      {
        index: '01',
        headingZh: '场地与气候制约',
        headingEn: 'Site & Climate',
        body: '基地紧邻苏黎世城市绿廊与高压水景广场，业主要求高达 14,800㎡ 的严密实验与研发办公空间，同时严格遵守瑞士 Minergie-A-Eco 超低能耗与生物多样性指标。我们将庞大的体量面向城市公园逐层后退，使每一层办公楼板之外都拥有相当于半层面积的深覆土生态露台，把地面被占用的绿地如数归还给天空。',
      },
      {
        index: '02',
        headingZh: '空间门槛与光线组织',
        headingEn: 'Threshold & Daylight',
        body: '建筑底层以开放的汝拉石灰岩双跨柱廊围合雨后反射水盘，市民可以自由穿行其间。真正的社交发生于中心 28×22 米通高天光中庭——一座大跨度瑞士云杉斜交菱形华夫格木顶罩住整片公共大厅，三段跌落的米黄石灰岩社交大台阶将咖啡厅、学术报告与各层研发工作站串联成一座立体室内广场。',
      },
      {
        index: '03',
        headingZh: '建造逻辑与材料诚实',
        headingEn: 'Tectonics & Materiality',
        body: '地上二至六层全部采用工厂预制装配式胶合木（Glulam）与正交胶合木（CLT）楼板体系，现场吊装精度控制在 2mm 以内，较纯钢筋混凝土方案减少 64% 隐含碳排放。中庭所有云杉斜交梁格在工厂数控开槽榫接，以纯木构自身的受压网格抵消长达 22 米的无柱屋面挠度，无需任何装饰吊顶遮掩。',
      },
    ],
    sequence: {
      approachIndex: '03',
      approachTitleZh: '步入建筑 · 从石灰岩城市柱廊到木构斜交穹盖',
      approachTitleEn: 'Spatial Sequence · From Limestone Colonnade to Diagrid Atrium',
      approachBody:
        '踏过广场浅水镜面穿过首层 4.8 米高的石质柱廊，室内的气温与尺度瞬间转向温暖：头顶三十余个菱形天窗格笼罩着整座石灰岩阶梯剧场。',
      thresholdSpec: '首层柱廊净高 4.80 m · 中庭木顶跨度 22,000 mm · 5 层阶梯式总高 22.40 m',
      interiorTitleZh: '图版 II · 云杉菱格华夫天窗与石灰岩阶梯论坛',
      interiorTitleEn: 'Plate II · Swiss Spruce Diagrid Skylight & Terraced Forum',
      interiorNote: '阳光透过 1.6 米深的菱形云杉肋格被柔化漫射，整座中庭四季均维持近乎恒定的昼光质感。',
    },
    sectionDiagram: {
      code: 'SEC · F-F · 06',
      titleZh: '剖面图 · 逐层生态退台与中央胶合木华夫天光中庭',
      titleEn: 'Cross Section · Stepped Landscaped Terraces & Timber Diagrid Atrium',
      scale: '1 : 250',
      spanAnnotation: '中庭无柱跨度 22,000 mm · 最高檐口 +22,400 mm',
      caption: '建筑左侧随楼层逐级退台形成五片云杉露台花园，中央为贯穿首至五层的公共台阶论坛与菱格木构天窗顶。',
      originX: 130,
      metersPerUnitX: 0.047,
      groundPolygon: '20,275 860,275 860,320 20,320',
      waterLine: { x1: 35, x2: 118, y: 274, label: '广场水镜 ±0.000' },
      structureFillPaths: [
        'M130,224 H765 V234 H130 Z',
        'M210,180 H765 V190 H210 Z',
        'M290,136 H765 V146 H290 Z',
        'M370,92 H765 V102 H370 Z',
      ],
      structureOutlinePaths: [
        'M130,224 V275 M765,102 V275',
        'M210,180 V224 M290,136 V180 M370,92 V136',
        'M390,74 H660 V92 H390 Z',
        'M390,92 V275 M660,92 V275',
      ],
      fineDetailPaths: [
        'M148,234 V275 M172,234 V275 M196,234 V275',
        'M420,74 L445,92 L470,74 L495,92 L520,74 L545,92 L570,74 L595,92 L620,74 L645,92',
        'M405,275 H455 V252 H495 V228 H535 V204 H575 V180 H625',
        'M150,218 Q170,204 190,218 M235,174 Q255,160 275,174 M315,130 Q335,116 355,130',
      ],
      daylightRays: [
        { x1: 455, y1: 46, x2: 455, y2: 225 },
        { x1: 525, y1: 46, x2: 525, y2: 196 },
        { x1: 595, y1: 46, x2: 595, y2: 174 },
      ],
      datums: [
        { y: 275, elevMeters: 0, label: '±0.000 广场地坪', side: 'left' },
        { y: 224, elevMeters: 4.8, label: '+4.800 柱廊露台', side: 'left' },
        { y: 136, elevMeters: 13.6, label: '+13.600 三层林台', side: 'left' },
        { y: 74, elevMeters: 22.4, label: '+22.400 华夫木顶', side: 'right' },
      ],
      figures: [
        { x: 162, y: 275, height: 15 },
        { x: 472, y: 228, height: 15 },
        { x: 608, y: 180, height: 15 },
      ],
      zones: [
        { xMin: 130, xMax: 210, yMin: 224, yMax: 275, nameZh: '首层汝拉石灰岩城市柱廊', nameEn: 'LIMESTONE PUBLIC COLONNADE' },
        { xMin: 130, xMax: 380, yMin: 92, yMax: 224, nameZh: '逐层退台瑞士云杉森林露台', nameEn: 'STEPPED SPRUCE TERRACES' },
        { xMin: 390, xMax: 660, yMin: 74, yMax: 130, nameZh: '22m 胶合木菱格华夫天窗', nameEn: '22M GLULAM DIAGRID ROOF' },
        { xMin: 390, xMax: 660, yMin: 130, yMax: 275, nameZh: '五层阶梯式公共论坛中庭', nameEn: 'TERRACED FORUM ATRIUM' },
        { xMin: 660, xMax: 765, yMin: 102, yMax: 275, nameZh: 'CLT 木构零碳研发翼', nameEn: 'ZERO-CARBON LAB WING' },
      ],
    },
  },
];

export const HERO_SLIDES = PROJECTS.filter((p) => p.hero.featured).sort(
  (a, b) => a.hero.order - b.hero.order
);
