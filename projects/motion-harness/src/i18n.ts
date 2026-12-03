export type Lang = 'zh-CN' | 'en';

export interface ChapterStep {
  num: string;
  label: string;
}

export interface ChapterMeta {
  id: string;
  num: string;
  navLabel: string;
  tier: 'STANDARD' | 'PRO';
  title: string;
  desc: string;
  extraLink?: string;
  steps: ChapterStep[];
}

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
    toAgent: string;
    prompt: string;
    tokens: string[];
    hotTokens: string[];
    litTokens: string[];
    embedNote: string;
    logoTagline: string;
  };
  nav: {
    guide: string;
    account: string;
    joinBeta: string;
  };
  hero: {
    line1: string;
    line2Lead: string;
    line2Accent: string;
    enSub: string;
    desc: string;
    replayIntro: string;
  };
  install: {
    agentBadge: string;
    npmBadge: string;
    agentTab: string;
    npmTab: string;
    switchHint: string;
    permLabel: string;
    permTooltip: string;
    agentNote: string;
    npmNote1: string;
    npmNote2: string;
    copyPrompt: string;
    copyCmd: string;
    copied: string;
    promptPrefix: string;
    promptMid1: string;
    promptMid2: string;
    promptMid3: string;
    promptEnd: string;
    fullPromptText: string;
  };
  chapters: ChapterMeta[];
  finale: {
    title: string;
    guideCta: string;
  };
  footer: {
    brand: string;
    icp: string;
    copyright: string;
    replay: string;
  };
  community: {
    kicker: string;
    title: string;
    subtitle: string;
    wechatSub: string;
    wechatExpiry: string;
    wechatPrimary: string;
    wechatSecondary: string;
    qqSub: string;
    qqHint: string;
    qqPrimary: string;
    qqSecondary: string;
    discordSub: string;
    discordHint: string;
    discordPrimary: string;
    discordSecondary: string;
    footerNote: string;
    opsLabel: string;
    copyWx: string;
    qqLabel: string;
    copyQq: string;
  };
  guide: {
    kicker: string;
    title: string;
    subtitle: string;
    steps: { num: string; title: string; cmd?: string; desc: string }[];
    close: string;
  };
}

export const COPY: Record<Lang, CopyBundle> = {
  'zh-CN': {
    pageTitle: '帧驭 MotionHarness — 万千动态 由你导演',
    gate: {
      clickLead: '点击',
      clickTail: ' 驾驭动态',
      hint: 'CLICK SPHERE TO LAUNCH · 9-STAGE MOTION ENGINE',
      skip: '跳过动画',
      pause: '暂停播放',
      resume: '继续播放',
      replay: '重播',
      toAgent: 'To Agent:',
      prompt: '请以帧驭MotionHarness的Logo为范本，制作一条开场动效',
      tokens: ['请', '以', '帧', '驭', 'Motion', 'Harness', '的', 'Logo', '为', '范本', '，', '制作', '一条', '开场', '动效'],
      hotTokens: ['帧', '驭'],
      litTokens: ['Motion', 'Harness', 'Logo', '范本'],
      embedNote: '显示前 16 维',
      logoTagline: 'HORSEPOWER BY AI · DIRECTION BY YOU',
    },
    nav: {
      guide: '使用教程',
      account: '登录 / 注册',
      joinBeta: '加入内测群',
    },
    hero: {
      line1: '万千动态',
      line2Lead: '由你',
      line2Accent: '导演',
      enSub: 'HORSEPOWER BY AI · DIRECTION BY YOU',
      desc: 'Agent原生的动效套件，为易用的AI动效创作而生',
      replayIntro: '重播 3D 开场动效',
    },
    install: {
      agentBadge: 'PROMPT · AGENT',
      npmBadge: 'SHELL · NPM',
      agentTab: 'Agent 调用',
      npmTab: 'NPM 调用',
      switchHint: '← → 切换',
      permLabel: '安装前，先调整 Agent 权限',
      permTooltip:
        '请确保你的编程 Agent（如 Claude Code、Cursor、Codex、Antigravity）拥有执行终端命令与读写本地工作区的权限，以便自动完成 CLI 安装与 Studio 启动。',
      agentNote: '复制这段提示词发给你的编程 Agent。',
      npmNote1: '把安装命令复制到电脑的终端里运行。',
      npmNote2: '首次安装会打开 Studio 教程；如果没有自动打开，请运行下面这条命令。',
      copyPrompt: '复制提示词',
      copyCmd: '复制安装命令',
      copied: '已复制到剪贴板',
      promptPrefix: '请安装 MotionHarness（帧驭）的 CLI：',
      promptMid1: '。运行 ',
      promptMid2: '，并阅读 ',
      promptMid3: '。如果 Studio 没有自动打开，请运行 ',
      promptEnd: '。后续我会提供相关的需求，用于创建可编辑的动画工程。',
      fullPromptText:
        '请安装 MotionHarness（帧驭）的 CLI：npm install -g @motionharness/cli。运行 mh doctor，并阅读 mh skill。如果 Studio 没有自动打开，请运行 mh studio home。后续我会提供相关的需求，用于创建可编辑的动画工程。',
    },
    chapters: [
      {
        id: 'workspace',
        num: '01',
        navLabel: '开放工作台',
        tier: 'STANDARD',
        title: '不限技术栈\n让Agent放开创作',
        desc: '只保留核心契约，React、Three.js、Canvas、GSAP 都由 Agent 自由发挥。预览、导出、标记和版本交给 MotionHarness，Agent 少做重复工作。',
        steps: [
          { num: '01', label: '一句话交给 Agent' },
          { num: '02', label: '技术栈随意选' },
          { num: '03', label: '只守核心契约' },
          { num: '04', label: '省下重复工作' },
        ],
      },
      {
        id: 'markers',
        num: '02',
        navLabel: 'AI 标记',
        tier: 'STANDARD',
        title: '使用AI标记\n精确且高效的修改动效',
        desc: '一键添加AI标记，想改什么画面、想改什么目标，顺口的事儿。',
        steps: [
          { num: '01', label: '点击画面添加标记' },
          { num: '02', label: '在标记里写修改意见' },
          { num: '03', label: '保存标记交给 Agent' },
          { num: '04', label: '查看修改结果' },
          { num: '05', label: '在时间线上打标记' },
          { num: '06', label: '按标记切换画面风格' },
        ],
      },
      {
        id: 'versions',
        num: '03',
        navLabel: '版本管理',
        tier: 'STANDARD',
        title: '人改了什么\nAI改了什么\n历史记录里都有',
        desc: '你调过的参数和 Agent 做过的修改，都能在创作历史里查看，全部可回溯，人与AI真正协作。',
        steps: [
          { num: '01', label: '打开版本' },
          { num: '02', label: '每轮修改都有记录' },
          { num: '03', label: '一键撤回' },
          { num: '04', label: '马上对比' },
        ],
      },
      {
        id: 'export',
        num: '04',
        navLabel: '导出与工程',
        tier: 'STANDARD',
        title: '导出视频\n也把工程留着',
        desc: '不仅支持常规视频导出，也可以把源码、作品数据和素材一起打包成 .vmg 文件，方便把工程交于他人。',
        steps: [
          { num: '01', label: '导出视频' },
          { num: '02', label: '保存工程副本' },
          { num: '03', label: '代码和素材一起打包' },
        ],
      },
      {
        id: 'gui',
        num: '05',
        navLabel: '界面编辑',
        tier: 'PRO',
        title: 'AI 做的动画\n你也能上手改',
        desc: '把需求告诉编程 Agent，让它创建 MotionHarness 动画工程。打开 Studio 就能选图层、调整开放的参数和拖动关键帧，接着改这段动画。',
        steps: [
          { num: '01', label: '让 Agent 拆分参数' },
          { num: '02', label: '图层管理' },
          { num: '03', label: '修改参数' },
          { num: '04', label: '拖动关键帧' },
          { num: '05', label: '调节曲线' },
        ],
      },
      {
        id: 'decoupled',
        num: '06',
        navLabel: '代码与参数隔离',
        tier: 'PRO',
        title: '拆分\n就要拆得细',
        desc: '代码与参数隔离：你手调的参数写进作品数据，无需写回源码，从底层解决 Agent 修改与用户编辑的冲突。工程也因此更适合做成模板，配合即将上线的模板社区，让有价值的创意流动起来。',
        steps: [
          { num: '01', label: '源码、参数、素材分开放' },
          { num: '02', label: '手调参数不写回源码' },
          { num: '03', label: 'Agent 改源码互不冲突' },
          { num: '04', label: '做成模板 流动起来' },
        ],
      },
      {
        id: 'davinci',
        num: '07',
        navLabel: '达芬奇桥接',
        tier: 'PRO',
        title: 'MotionHarness与达芬奇\n工程双向连接\n使用MCP 一句话产出\n口播带动效视频',
        desc: '使用我们的达芬奇桥接插件，让动效融入你的剪辑工作流。动效片段与普通视频片段具备相同的编辑性，同时可快速找到对应的 MotionHarness 工程进行修改。',
        extraLink: '查看桥接安装方法',
        steps: [
          { num: '01', label: '从 Studio 发送' },
          { num: '02', label: '从片段打开工程' },
          { num: '03', label: '改好再更新' },
        ],
      },
    ],
    finale: {
      title: '从你的第一段动画开始',
      guideCta: '跟做第一段动画',
    },
    footer: {
      brand: '帧驭 / MOTION HARNESS',
      icp: '浙ICP备2026009289号-2',
      copyright: '© 2026 MOTION HARNESS',
      replay: '重播开场',
    },
    community: {
      kicker: 'MOTIONHARNESS · BETA',
      title: '加入 MotionHarness 内测群',
      subtitle: '交流使用问题、反馈 Bug，也欢迎分享你的作品和建议。',
      wechatSub: '微信内测群',
      wechatExpiry: '有效期至 2026/12/31 00:00',
      wechatPrimary: '复制群聊二维码信息',
      wechatSecondary: '复制运营微信',
      qqSub: 'QQ 内测群',
      qqHint: '扫码加入 QQ 群',
      qqPrimary: '复制群号',
      qqSecondary: '复制邀请口令',
      discordSub: 'Discord 社群',
      discordHint: '扫码或点击下方按钮加入',
      discordPrimary: '加入 Discord',
      discordSecondary: '复制邀请链接',
      footerNote: '如果想加微信内测群，请添加微信号 MotionHarness 或 LoomAgent。',
      opsLabel: '运营微信',
      copyWx: '复制微信号',
      qqLabel: 'QQ 群',
      copyQq: '复制QQ群号',
    },
    guide: {
      kicker: 'QUICKSTART · 5 MIN',
      title: '跟做你的第一段 MotionHarness 动效',
      subtitle: '四步完成从安装 CLI 到在 Studio 微调关键帧与导出 MP4 / 达芬奇桥接的完整闭环。',
      steps: [
        {
          num: '01',
          title: '安装 CLI 与检查运行环境',
          cmd: 'npm install -g @motionharness/cli && mh doctor',
          desc: '全局安装帧驭命令行工具并检测本地 Chromium / FFmpeg 导出管线状态。',
        },
        {
          num: '02',
          title: '读取 Skill 规范并让 Agent 创建工程',
          cmd: 'mh skill && mh init orange-district',
          desc: 'Agent 仅需实现 prepareFrame(time) 契约，可自由选择 React、Three.js、Canvas 2D 或 GSAP。',
        },
        {
          num: '03',
          title: '在 Studio 中用 AI 标记与面板微调',
          cmd: 'mh studio home',
          desc: '在画面上点选添加 AI 标记交给 Agent 修改，或在 PRO 面板中实时调整参数、关键帧与贝塞尔缓动曲线。',
        },
        {
          num: '04',
          title: '导出视频、打包 .vmg 或发送至达芬奇',
          cmd: 'mh export --format mp4 --fps 30 --bridge resolve',
          desc: '支持逐帧无丢帧渲染 MP4 / ProRes / PNG，并可通过达芬奇桥接插件实现剪辑时间线双向同步。',
        },
      ],
      close: '开始创作',
    },
  },
  en: {
    pageTitle: 'MotionHarness — Horsepower by AI, Direction by You',
    gate: {
      clickLead: 'Click',
      clickTail: ' to harness motion',
      hint: 'CLICK SPHERE TO LAUNCH · 9-STAGE MOTION ENGINE',
      skip: 'Skip Intro',
      pause: 'Pause',
      resume: 'Resume',
      replay: 'Replay',
      toAgent: 'To Agent:',
      prompt: 'Make an opening animation modeled on the 帧驭 MotionHarness logo',
      tokens: ['Make', 'an', 'opening', 'animation', 'modeled', 'on', 'the', '帧', '驭', 'Motion', 'Harness', 'logo'],
      hotTokens: ['帧', '驭'],
      litTokens: ['Motion', 'Harness', 'opening', 'animation', 'logo'],
      embedNote: 'first 16 dims shown',
      logoTagline: 'HORSEPOWER BY AI · DIRECTION BY YOU',
    },
    nav: {
      guide: 'Guide',
      account: 'Sign in',
      joinBeta: 'Join Beta',
    },
    hero: {
      line1: 'Infinite Motion',
      line2Lead: 'Directed by ',
      line2Accent: 'You',
      enSub: 'HORSEPOWER BY AI · DIRECTION BY YOU',
      desc: 'An Agent-native motion suite crafted for effortless AI motion creation.',
      replayIntro: 'Replay 3D Intro',
    },
    install: {
      agentBadge: 'PROMPT · AGENT',
      npmBadge: 'SHELL · NPM',
      agentTab: 'Agent Prompt',
      npmTab: 'NPM CLI',
      switchHint: '← → switch',
      permLabel: 'Configure Agent permissions before installing',
      permTooltip:
        'Ensure your coding Agent (Claude Code, Cursor, Codex, Antigravity) can run shell commands and edit local workspace files to install the CLI and open Studio.',
      agentNote: 'Copy and send this prompt to your coding Agent.',
      npmNote1: 'Copy and run the install command in your terminal.',
      npmNote2: 'Studio opens automatically on first install; otherwise run the command below.',
      copyPrompt: 'Copy Prompt',
      copyCmd: 'Copy Command',
      copied: 'Copied to clipboard',
      promptPrefix: 'Please install the MotionHarness CLI: ',
      promptMid1: '. Run ',
      promptMid2: ' and read ',
      promptMid3: '. If Studio does not launch automatically, run ',
      promptEnd: '. Next I will share my brief to create an editable motion project.',
      fullPromptText:
        'Please install the MotionHarness CLI: npm install -g @motionharness/cli. Run mh doctor and read mh skill. If Studio does not launch automatically, run mh studio home. Next I will share my brief to create an editable motion project.',
    },
    chapters: [
      {
        id: 'workspace',
        num: '01',
        navLabel: 'Open Workbench',
        tier: 'STANDARD',
        title: 'Any Stack.\nUnbounded Agent Creation.',
        desc: 'Keep only the core frame contract—let Agents freely use React, Three.js, Canvas, or GSAP while MotionHarness handles preview, export, markers, and versioning.',
        steps: [
          { num: '01', label: 'One-line brief' },
          { num: '02', label: 'Pick any stack' },
          { num: '03', label: 'Minimal contract' },
          { num: '04', label: 'Zero boilerplate' },
        ],
      },
      {
        id: 'markers',
        num: '02',
        navLabel: 'AI Markers',
        tier: 'STANDARD',
        title: 'Pinpoint Edits\nWith AI Markers',
        desc: 'Drop visual or timeline markers in one click to tell your Agent exactly what element or moment to transform.',
        steps: [
          { num: '01', label: 'Click canvas to pin' },
          { num: '02', label: 'Write edit note' },
          { num: '03', label: 'Dispatch to Agent' },
          { num: '04', label: 'Inspect morph' },
          { num: '05', label: 'Mark timeline' },
          { num: '06', label: 'Switch styles live' },
        ],
      },
      {
        id: 'versions',
        num: '03',
        navLabel: 'Versioning',
        tier: 'STANDARD',
        title: 'Human Tweaks.\nAgent Edits.\nEvery Step Tracked.',
        desc: 'Every parameter tweak and Agent iteration lives in a unified history—roll back or compare any checkpoint in one click.',
        steps: [
          { num: '01', label: 'Open history' },
          { num: '02', label: 'Track every turn' },
          { num: '03', label: 'Instant rollback' },
          { num: '04', label: 'Compare states' },
        ],
      },
      {
        id: 'export',
        num: '04',
        navLabel: 'Export & Package',
        tier: 'STANDARD',
        title: 'Export Video.\nKeep the Project.',
        desc: 'Render frame-accurate MP4, ProRes, or PNG sequences—and bundle source code, document params, and media assets into a portable .vmg archive.',
        steps: [
          { num: '01', label: 'Render video' },
          { num: '02', label: 'Save archive' },
          { num: '03', label: 'Bundle code & assets' },
        ],
      },
      {
        id: 'gui',
        num: '05',
        navLabel: 'Visual Studio',
        tier: 'PRO',
        title: 'AI-Made Motion,\nHands-On Control',
        desc: 'Ask your Agent to expose editable controls—then open Studio to pick layers, tune live sliders, drag keyframes, and sculpt easing curves.',
        steps: [
          { num: '01', label: 'Expose params' },
          { num: '02', label: 'Manage layers' },
          { num: '03', label: 'Tune controls' },
          { num: '04', label: 'Drag keyframes' },
          { num: '05', label: 'Sculpt curves' },
        ],
      },
      {
        id: 'decoupled',
        num: '06',
        navLabel: 'Code & Data Split',
        tier: 'PRO',
        title: 'Cleanly\nDecoupled',
        desc: 'Manual tweaks write to document.json instead of source code, eliminating merge conflicts with Agents and turning any animation into a reusable template.',
        steps: [
          { num: '01', label: 'Code, data & assets split' },
          { num: '02', label: 'Tweaks stay in JSON' },
          { num: '03', label: 'Conflict-free AI edits' },
          { num: '04', label: 'Ship as templates' },
        ],
      },
      {
        id: 'davinci',
        num: '07',
        navLabel: 'DaVinci Bridge',
        tier: 'PRO',
        title: 'Two-Way Bridge\nWith DaVinci Resolve',
        desc: 'Send clips straight to your Resolve timeline, reopen the live MotionHarness project from any clip, and push updates back in place.',
        extraLink: 'View Bridge Setup',
        steps: [
          { num: '01', label: 'Send from Studio' },
          { num: '02', label: 'Open from clip' },
          { num: '03', label: 'Update in place' },
        ],
      },
    ],
    finale: {
      title: 'Start Your First Motion Piece',
      guideCta: 'Follow the Quickstart Guide',
    },
    footer: {
      brand: '帧驭 / MOTION HARNESS',
      icp: 'Zhejiang ICP 2026009289-2',
      copyright: '© 2026 MOTION HARNESS',
      replay: 'Replay Intro',
    },
    community: {
      kicker: 'MOTIONHARNESS · BETA',
      title: 'Join MotionHarness Beta Community',
      subtitle: 'Ask questions, report bugs, and showcase your AI-directed motion pieces.',
      wechatSub: 'WeChat Beta Group',
      wechatExpiry: 'Valid until 2026/12/31 00:00',
      wechatPrimary: 'Copy WeChat Group Info',
      wechatSecondary: 'Copy Ops WeChat ID',
      qqSub: 'QQ Beta Group',
      qqHint: 'Scan to join QQ group',
      qqPrimary: 'Copy Group ID',
      qqSecondary: 'Copy Invite Code',
      discordSub: 'Discord Server',
      discordHint: 'Scan or click below to join',
      discordPrimary: 'Join Discord',
      discordSecondary: 'Copy Invite Link',
      footerNote: 'To join the WeChat group directly, add WeChat ID MotionHarness or LoomAgent.',
      opsLabel: 'Ops WeChat',
      copyWx: 'Copy ID',
      qqLabel: 'QQ Group',
      copyQq: 'Copy QQ ID',
    },
    guide: {
      kicker: 'QUICKSTART · 5 MIN',
      title: 'Build Your First MotionHarness Animation',
      subtitle: 'Four concise steps from CLI setup to Studio keyframes, MP4 export, and DaVinci Resolve round-tripping.',
      steps: [
        {
          num: '01',
          title: 'Install CLI & Verify Environment',
          cmd: 'npm install -g @motionharness/cli && mh doctor',
          desc: 'Install the global CLI and verify Chromium / FFmpeg frame rendering readiness.',
        },
        {
          num: '02',
          title: 'Load Skill & Scaffold With Your Agent',
          cmd: 'mh skill && mh init orange-district',
          desc: 'Agents only implement prepareFrame(time) using React, Three.js, Canvas 2D, or GSAP.',
        },
        {
          num: '03',
          title: 'Direct via AI Markers & Studio Controls',
          cmd: 'mh studio home',
          desc: 'Drop canvas markers for Agent revisions or tune parameters, keyframes, and curves directly in Studio.',
        },
        {
          num: '04',
          title: 'Export MP4 / .vmg or Bridge to DaVinci',
          cmd: 'mh export --format mp4 --fps 30 --bridge resolve',
          desc: 'Render deterministic video, package portable .vmg archives, or sync straight into DaVinci Resolve.',
        },
      ],
      close: 'Start Creating',
    },
  },
};
