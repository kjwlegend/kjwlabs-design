export type Lang = 'zh-CN' | 'en';

export interface ChapterStep {
  num: string;
  label: string;
}

export interface ChapterMeta {
  id: string;
  num: string;
  navLabel: string;
  tier: 'EXPERIMENTS' | 'SYSTEMS';
  sourceProject: string;
  title: string;
  desc: string;
  extraLink?: string;
  steps: ChapterStep[];
}

export type ConsoleTab = 'explore' | 'stack' | 'booking';

export interface CopyBundle {
  pageTitle: string;
  gate: {
    clickLead: string;
    clickTail: string;
    hint: string;
    skip: string;
    pause: string;
    resume: string;
    replay: string;
    autoplay: string;
    scrollSmall: string;
    scrollLead: string;
    toLabel: string;
    embedNote: string;
    logoTagline: string;
  };
  nav: {
    specs: string;
    matrix: string;
    bookCta: string;
  };
  hero: {
    line1: string;
    line2Lead: string;
    line2Accent: string;
    enSub: string;
    desc: string;
    replayIntro: string;
  };
  console: {
    badges: Record<ConsoleTab, string>;
    tabs: Record<ConsoleTab, string>;
    switchHint: string;
    infoLabel: string;
    infoTooltip: string;
    notes: Record<ConsoleTab, string>;
    explorePrefix: string;
    exploreMid1: string;
    exploreMid2: string;
    exploreEnd: string;
    stackCmd1: string;
    stackCmd2: string;
    stackNote2: string;
    bookingNote2: string;
    bookingEmail: string;
    bookingBrief: string;
    copyTexts: Record<ConsoleTab, string>;
    copyLabels: Record<ConsoleTab, string>;
    copied: string;
    enterLab: string;
    platformLabels: [string, string, string];
  };
  chapters: ChapterMeta[];
  finale: {
    title: string;
    specCta: string;
  };
  footer: {
    brand: string;
    icp: string;
    copyright: string;
    replay: string;
  };
  labPass: {
    kicker: string;
    title: string;
    subtitle: string;
    githubSub: string;
    githubHint: string;
    githubPrimary: string;
    githubSecondary: string;
    mailSub: string;
    mailHint: string;
    mailPrimary: string;
    mailSecondary: string;
    sessionSub: string;
    sessionExpiry: string;
    sessionPrimary: string;
    sessionSecondary: string;
    footerNote: string;
    directLabel: string;
    copyAddr: string;
    repoLabel: string;
    copyRepo: string;
  };
  specModal: {
    kicker: string;
    title: string;
    subtitle: string;
    steps: { num: string; title: string; cmd?: string; desc: string }[];
    close: string;
  };
}

export const COPY: Record<Lang, CopyBundle> = {
  'zh-CN': {
    pageTitle: 'KJW Labs Design — 创意工程与交互设计实验室',
    gate: {
      clickLead: '点击',
      clickTail: ' 进入实验室',
      hint: 'CLICK SPHERE TO ENTER · 9-STAGE SPATIAL CRAFT THEATER',
      skip: '跳过开场',
      pause: '暂停播放',
      resume: '继续播放',
      replay: '重播',
      autoplay: '自动播放',
      scrollSmall: '建议佩戴耳机体验',
      scrollLead: '向下滚动',
      toLabel: 'Design Manifesto:',
      embedNote: '显示前 16 维',
      logoTagline: 'CRAFTED IN MATH · RENDERED IN REAL TIME',
    },
    nav: {
      specs: '工程规范',
      matrix: '实验矩阵',
      bookCta: '预约交流',
    },
    hero: {
      line1: '以代码雕琢',
      line2Lead: '空间与',
      line2Accent: '光影',
      enSub: 'CRAFTED IN MATH · RENDERED IN REAL TIME',
      desc: 'KJW Labs Design 是探索前沿 Web 图形学、空间交互、程序化视觉与出版级网页体验的旗舰实验室——用实时工程本身完成第一件代表作。',
      replayIntro: '重播 3D 开场剧场',
    },
    console: {
      badges: {
        explore: 'LAB · MANIFESTO',
        stack: 'SYSTEM · STACK',
        booking: 'STUDIO · SESSION',
      },
      tabs: {
        explore: '探索实验室',
        stack: '设计体系与栈',
        booking: '合作预约',
      },
      switchHint: '← → 切换',
      infoLabel: '95 / 5 克莱因电蓝色彩与零外部依赖规范',
      infoTooltip:
        '全站仅使用国际克莱因电蓝 #2457ff 作为唯一交互强调色，结合离线程序化 WebGL2 着色器、2D Canvas 与 Web Audio，打包为 0 外部网络请求的独立单文件。',
      notes: {
        explore: '从抽象公理出发，串联仓库 01–06 六大实时图形实验方向。',
        stack: '运行根级命令以启动开发预览或构建离线单文件产物。',
        booking: '实验室面向前沿品牌官网、交互叙事与定制 WebGL 体验开放合作。',
      },
      explorePrefix: '公理体系：',
      exploreMid1: ' · 色彩纪律 ',
      exploreMid2: ' · 在线工作台 ',
      exploreEnd: '，所有着色器与纹理均由实时数学过程生成。',
      stackCmd1: 'npm run dev:kjwdesign',
      stackCmd2: 'npm run build:kjwdesign',
      stackNote2: '单文件打包验证（TypeScript 零错误 + Vite IIFE 离线 HTML）：',
      bookingNote2: '发送项目简报模板或复制联系邮箱：',
      bookingEmail: 'hello@kjwlabs.design',
      bookingBrief: 'KJW-LAB-07 // Spatial Web & Real-Time Shader Brief',
      copyTexts: {
        explore:
          'KJW Labs Design — 用数学、光影与实时代码，将设计意图铸造为可触摸的空间体验（#2457ff Klein Blue · 60fps Single-File WebGL2/Canvas）。',
        stack: 'npm run dev:kjwdesign && npm run build:kjwdesign',
        booking: 'hello@kjwlabs.design | Subject: KJW-LAB-07 Collaboration Brief',
      },
      copyLabels: {
        explore: '复制实验室宣言',
        stack: '复制构建命令',
        booking: '复制联系邮件',
      },
      copied: '已复制到剪贴板',
      enterLab: '进入实验室',
      platformLabels: ['WebGL2 / GLSL', '60 FPS Budget', '0 External Net'],
    },
    chapters: [
      {
        id: 'fluid-raymarch',
        num: '01',
        navLabel: '流体光场',
        tier: 'EXPERIMENTS',
        sourceProject: '01 · NEON Showcase',
        title: '流体与光线步进\n实时场域交互',
        desc: '以可扰动的标量距离场与涡旋流线模拟流体张力。光标划过画布即可牵引电荷奇点，并实时调节粘滞度与克莱因电蓝发光能量。',
        steps: [
          { num: '01', label: '层流涡旋场' },
          { num: '02', label: '双奇点吸引' },
          { num: '03', label: '电蓝能量泛光' },
        ],
      },
      {
        id: 'optical-refraction',
        num: '02',
        navLabel: '光学晶腔',
        tier: 'EXPERIMENTS',
        sourceProject: '02 · KJW Labs',
        title: '光学晶腔与\n斯涅尔色散场',
        desc: '平行准直光束射入旋转六棱光学晶腔，经界面两次折射并按柯西色散定律分离光谱，产生随角度漂移的焦散光带。',
        steps: [
          { num: '01', label: '低色散校准' },
          { num: '02', label: '布儒斯特临界' },
          { num: '03', label: '强色散展宽' },
        ],
      },
      {
        id: 'editorial-riso',
        num: '03',
        navLabel: '瑞士排版',
        tier: 'EXPERIMENTS',
        sourceProject: '03 · Atelier Gravitas',
        title: '瑞士排版网格与\n双色 Risograph 工艺',
        desc: '在暖白棉纸坐标网格上执行炭黑与克莱因电蓝双版套印，实时模拟半调网屏加网密度、机械错位偏差与裁切角线。',
        steps: [
          { num: '01', label: '标准套准印样' },
          { num: '02', label: '粗网屏错版偏移' },
          { num: '03', label: '精密尺规检视' },
        ],
      },
      {
        id: 'spatial-optics',
        num: '04',
        navLabel: '空间光影',
        tier: 'SYSTEMS',
        sourceProject: '04 · STUDIO LIMEN',
        title: '空间建筑剖面与\n晨午暮日照重照明',
        desc: '混凝土悬挑建筑与室内水庭剖面随太阳高度角实时重计算光线投影、地面镜面反射与体光穿透感。',
        steps: [
          { num: '01', label: '晨光 16° 低射' },
          { num: '02', label: '正午 68° 穿透' },
          { num: '03', label: '暮色 10° 蓝调' },
        ],
      },
      {
        id: 'acoustic-pde',
        num: '05',
        navLabel: '声学波场',
        tier: 'SYSTEMS',
        sourceProject: '05 · AURA ONE',
        title: '2D 波动方程 PDE\n实时干涉地形',
        desc: '直接求解二维有限差分波动方程。点击或拖动水面即可激发真实涟漪，观察波峰叠加干涉与阻尼吸收边界。',
        steps: [
          { num: '01', label: '双偶极子干涉' },
          { num: '02', label: '驻波腔体共鸣' },
          { num: '03', label: '脉冲衰减测试' },
        ],
      },
      {
        id: 'bezier-motion',
        num: '06',
        navLabel: '时间编排',
        tier: 'SYSTEMS',
        sourceProject: '06 · MotionHarness',
        title: '时间轴与三次贝塞尔\n参数化动效编排',
        desc: '在坐标系中直接拖拽 P1 / P2 控制柄雕塑加减速曲线，实时驱动 KJW 棱镜几何标运动并观测速度微积分遥测。',
        extraLink: '查看实验室工程准则',
        steps: [
          { num: '01', label: 'Expo 锐速入场' },
          { num: '02', label: 'Swiss 精密顿挫' },
          { num: '03', label: '过冲弹性弧线' },
        ],
      },
    ],
    finale: {
      title: '从公理到下一件空间作品',
      specCta: '查看实验室工程准则',
    },
    footer: {
      brand: 'KJW LABS DESIGN · WEB EXPLORATIONS LAB 07',
      icp: '0 EXTERNAL REQUESTS · SINGLE-FILE BUILD',
      copyright: '© 2026 KJW LABS',
      replay: '重播开场',
    },
    labPass: {
      kicker: 'KJW LABS DESIGN · LAB PASS 07',
      title: '实验室通行证与合作联络',
      subtitle: '浏览源码仓库、发起前沿创意工程合作，或预约 1 对 1 技术设计交流。',
      githubSub: '开源实验仓库',
      githubHint: '浏览 01–07 全部探索项目源码',
      githubPrimary: '复制仓库地址',
      githubSecondary: '复制项目目录路径',
      mailSub: '合作与定制委托',
      mailHint: '旗舰官网 / WebGL 叙事 / 设计工程咨询',
      mailPrimary: '复制合作邮箱',
      mailSecondary: '复制简报模板',
      sessionSub: '设计工程研讨预约',
      sessionExpiry: '通行证有效 · BATCH 2026.Q4',
      sessionPrimary: '复制预约暗号',
      sessionSecondary: '复制工作室标识',
      footerNote: '所有联系方式均支持离线复制；当前单文件离线产物不向任何第三方域名发起网络请求。',
      directLabel: '联系邮箱',
      copyAddr: '复制邮箱',
      repoLabel: '实验代号',
      copyRepo: '复制代号',
    },
    specModal: {
      kicker: 'ENGINEERING STANDARDS · 07',
      title: 'KJW Labs Design 四项工程准则',
      subtitle: '每一件实验室作品都同时作为设计品与实时渲染基准，遵循严格的零依赖与帧率纪律。',
      steps: [
        {
          num: '01',
          title: '零外部依赖（Zero External Assets）',
          cmd: 'procedural: atlas(512px) + webgl2 + webaudio',
          desc: '所有纹理、建筑石材、光晕粒子、声场合成与 QR 矩阵均在浏览器本地实时计算生成，确保 0 网络请求。',
        },
        {
          num: '02',
          title: '60fps 性能预算（Deterministic Frame Budget）',
          cmd: 'batching + HalfFloat bloom + fixed-step PDE',
          desc: 'Draw call 合批与样式写入缓存确保主站交互画布与 84 秒 3D 剧场保持流畅响应。',
        },
        {
          num: '03',
          title: '像素级跨坐标系接力（0px Coordinate Handoff）',
          cmd: '2D Canvas Gate -> DOM Typo -> 3D SDF -> Header SVG',
          desc: '从开场门扉光束到导航栏 SVG，全程共享同一套品牌几何坐标与视口映射，实现零跳变转场。',
        },
        {
          num: '04',
          title: '离线单文件交付（Standalone Single-File Build）',
          cmd: 'npm run build:kjwdesign -> dist/index.html',
          desc: '通过 Vite IIFE 与 CSS/JS 内联打包为单一 HTML 文件，双击 file:// 即可完整运行。',
        },
      ],
      close: '返回实验室',
    },
  },
  en: {
    pageTitle: 'KJW Labs Design — Creative Engineering & Interaction Design Lab',
    gate: {
      clickLead: 'Click',
      clickTail: ' to Enter Lab',
      hint: 'CLICK SPHERE TO ENTER · 9-STAGE SPATIAL CRAFT THEATER',
      skip: 'Skip Intro',
      pause: 'Pause',
      resume: 'Resume',
      replay: 'Replay',
      autoplay: 'Autoplay',
      scrollSmall: 'HEADPHONES RECOMMENDED',
      scrollLead: 'SCROLL DOWN',
      toLabel: 'Design Manifesto:',
      embedNote: 'first 16 dims shown',
      logoTagline: 'CRAFTED IN MATH · RENDERED IN REAL TIME',
    },
    nav: {
      specs: 'Standards',
      matrix: 'Lab Pass',
      bookCta: 'Book Session',
    },
    hero: {
      line1: 'Spatial Craft',
      line2Lead: 'Forged in ',
      line2Accent: 'Code',
      enSub: 'CRAFTED IN MATH · RENDERED IN REAL TIME',
      desc: 'KJW Labs Design is an experimental web graphics and spatial interaction studio—treating real-time engineering itself as our primary flagship artifact.',
      replayIntro: 'Replay 3D Theater',
    },
    console: {
      badges: {
        explore: 'LAB · MANIFESTO',
        stack: 'SYSTEM · STACK',
        booking: 'STUDIO · SESSION',
      },
      tabs: {
        explore: 'Explore Lab',
        stack: 'Design Stack',
        booking: 'Collaborate',
      },
      switchHint: '← → switch',
      infoLabel: '95 / 5 Klein Electric Blue & Zero-External-Net Standard',
      infoTooltip:
        'Only International Klein Electric Blue #2457ff is used as the focal interaction accent alongside procedural WebGL2 shaders, 2D Canvas, and Web Audio in a single offline HTML artifact.',
      notes: {
        explore: 'From abstract axioms to six live procedural web craft workbenches.',
        stack: 'Run workspace commands for live development or standalone single-file output.',
        booking: 'Open for flagship interactive web launches, shader systems, and creative R&D.',
      },
      explorePrefix: 'Axioms: ',
      exploreMid1: ' · Accent ',
      exploreMid2: ' · Interactive ',
      exploreEnd: '—all shaders and surfaces synthesized mathematically in real time.',
      stackCmd1: 'npm run dev:kjwdesign',
      stackCmd2: 'npm run build:kjwdesign',
      stackNote2: 'Type-check & offline single-file HTML bundle (dist/index.html):',
      bookingNote2: 'Copy the collaboration email or project brief tag:',
      bookingEmail: 'hello@kjwlabs.design',
      bookingBrief: 'KJW-LAB-07 // Spatial Web & Real-Time Shader Brief',
      copyTexts: {
        explore:
          'KJW Labs Design — Forging design intent into tactile spatial web craft with math, light, and code (#2457ff Klein Blue · 60fps Offline WebGL2).',
        stack: 'npm run dev:kjwdesign && npm run build:kjwdesign',
        booking: 'hello@kjwlabs.design | Subject: KJW-LAB-07 Collaboration Brief',
      },
      copyLabels: {
        explore: 'Copy Manifesto',
        stack: 'Copy Commands',
        booking: 'Copy Studio Email',
      },
      copied: 'Copied to clipboard',
      enterLab: 'Enter Lab',
      platformLabels: ['WebGL2 / GLSL', '60 FPS Budget', '0 External Net'],
    },
    chapters: [
      {
        id: 'fluid-raymarch',
        num: '01',
        navLabel: 'Fluid & SDF',
        tier: 'EXPERIMENTS',
        sourceProject: '01 · NEON Showcase',
        title: 'Fluid Field &\nRaymarched Energy',
        desc: 'Interactive scalar metaball SDF and curl-flow streamlines. Drag across the chamber to steer singularities while tuning viscosity and Klein-blue luminance.',
        steps: [
          { num: '01', label: 'Laminar Vortex' },
          { num: '02', label: 'Dual Singularity' },
          { num: '03', label: 'Electric Bloom' },
        ],
      },
      {
        id: 'optical-refraction',
        num: '02',
        navLabel: 'Optics',
        tier: 'EXPERIMENTS',
        sourceProject: '02 · KJW Labs',
        title: 'Optical Cavity &\nSnell Dispersion',
        desc: 'Collimated beams traverse a rotating hexagonal crystal prism, refracting across dual interfaces via Cauchy dispersion with live critical-angle telemetry.',
        steps: [
          { num: '01', label: 'Low Dispersion' },
          { num: '02', label: 'Brewster Threshold' },
          { num: '03', label: 'Wide Spectrum' },
        ],
      },
      {
        id: 'editorial-riso',
        num: '03',
        navLabel: 'Editorial',
        tier: 'EXPERIMENTS',
        sourceProject: '03 · Atelier Gravitas',
        title: 'Swiss Grid &\nDual-Plate Risograph',
        desc: 'Warm cotton engineering paper printed with Charcoal & Klein Blue overprint plates—adjust halftone screen density, misregistration offset, and grid guides live.',
        steps: [
          { num: '01', label: 'Locked Registration' },
          { num: '02', label: 'Coarse Screen Shift' },
          { num: '03', label: 'Grid & Trim Proof' },
        ],
      },
      {
        id: 'spatial-optics',
        num: '04',
        navLabel: 'Spatial Light',
        tier: 'SYSTEMS',
        sourceProject: '04 · STUDIO LIMEN',
        title: 'Architectural Section &\nSolar Relighting',
        desc: 'Concrete cantilevers and threshold court dynamically relit across dawn, noon, and dusk solar altitudes with real-time shadow length and water reflection.',
        steps: [
          { num: '01', label: 'Dawn 16° Grazing' },
          { num: '02', label: 'Noon 68° Zenith' },
          { num: '03', label: 'Dusk 10° Blue Hour' },
        ],
      },
      {
        id: 'acoustic-pde',
        num: '05',
        navLabel: 'Wave PDE',
        tier: 'SYSTEMS',
        sourceProject: '05 · AURA ONE',
        title: '2D Wave Equation\nInterference Topography',
        desc: 'Live finite-difference 2D wave PDE solver rendered as a topographic contour mesh. Click or drag anywhere on the surface to excite interfering wave fronts.',
        steps: [
          { num: '01', label: 'Dual Dipole Field' },
          { num: '02', label: 'Standing Cavity' },
          { num: '03', label: 'Impulse Decay' },
        ],
      },
      {
        id: 'bezier-motion',
        num: '06',
        navLabel: 'Bezier Rig',
        tier: 'SYSTEMS',
        sourceProject: '06 · MotionHarness',
        title: 'Timeline &\nCubic-Bezier Sculptor',
        desc: 'Drag P1 and P2 easing handles directly on the curve plot to drive the kinetic KJW prism facets and inspect live velocity derivatives.',
        extraLink: 'View Engineering Standards',
        steps: [
          { num: '01', label: 'Expo Crisp Snap' },
          { num: '02', label: 'Swiss Precision' },
          { num: '03', label: 'Kinetic Overshoot' },
        ],
      },
    ],
    finale: {
      title: 'From Axiom to Your Next Spatial Work',
      specCta: 'View Engineering Standards',
    },
    footer: {
      brand: 'KJW LABS DESIGN · WEB EXPLORATIONS LAB 07',
      icp: '0 EXTERNAL REQUESTS · SINGLE-FILE BUILD',
      copyright: '© 2026 KJW LABS',
      replay: 'Replay Intro',
    },
    labPass: {
      kicker: 'KJW LABS DESIGN · LAB PASS 07',
      title: 'Lab Pass & Collaboration Channels',
      subtitle: 'Inspect the source repository, initiate a custom flagship build, or schedule a technical design review.',
      githubSub: 'Open Exploration Repo',
      githubHint: 'Browse full source for Explorations 01–07',
      githubPrimary: 'Copy Repo Identifier',
      githubSecondary: 'Copy Workspace Path',
      mailSub: 'Studio Commissions',
      mailHint: 'Flagship WebGL / Spatial Storytelling / R&D',
      mailPrimary: 'Copy Studio Email',
      mailSecondary: 'Copy Brief Template',
      sessionSub: 'Design Engineering Review',
      sessionExpiry: 'PASS ACTIVE · BATCH 2026.Q4',
      sessionPrimary: 'Copy Session Token',
      sessionSecondary: 'Copy Studio Tag',
      footerNote: 'All pass credentials copy locally offline; zero third-party network calls are triggered.',
      directLabel: 'Studio Email',
      copyAddr: 'Copy Email',
      repoLabel: 'Lab Code',
      copyRepo: 'Copy Code',
    },
    specModal: {
      kicker: 'ENGINEERING STANDARDS · 07',
      title: 'Four Pillars of KJW Labs Design',
      subtitle: 'Every interactive piece serves simultaneously as a visual work and a deterministic real-time benchmark.',
      steps: [
        {
          num: '01',
          title: 'Zero External Dependencies',
          cmd: 'procedural: atlas(512px) + webgl2 + webaudio',
          desc: 'Textures, concrete/aluminum grain, particle sparks, procedural Web Audio, and offline QR matrices synthesize locally with 0 network calls.',
        },
        {
          num: '02',
          title: '60fps Frame Budget',
          cmd: 'batching + HalfFloat bloom + fixed-step PDE',
          desc: 'Draw-call batching and cached DOM style writers keep both the 84s 3D opening and all 6 interactive lab canvases fluid.',
        },
        {
          num: '03',
          title: '0px Cross-Coordinate Handoff',
          cmd: '2D Canvas Gate -> DOM Typo -> 3D SDF -> Header SVG',
          desc: 'Shared geometric coordinates bridge 2D Canvas, DOM boxes, WebGL2 shaders, and Header SVG with pixel-locked continuity.',
        },
        {
          num: '04',
          title: 'Standalone Single-File Delivery',
          cmd: 'npm run build:kjwdesign -> dist/index.html',
          desc: 'Inlines IIFE JavaScript and stylesheets into one portable HTML artifact that runs offline directly via file://.',
        },
      ],
      close: 'Return to Lab',
    },
  },
};
