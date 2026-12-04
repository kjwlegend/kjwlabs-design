# Web Explorations Lab

一个用于长期探索**前沿 Web 交互、实时图形学（WebGL2 / WebGPU / Three.js）、程序化音频、空间排版与视觉叙事**的个人实验仓库。

每个实验项目在 `projects/` 下独立管理依赖与构建配置，技术栈互不污染，便于快速开新坑、保留迭代历史与独立部署。

---

## 目录结构规划

```text
website/
├── README.md                     # 仓库总览、作品索引与新增实验规范
├── .gitignore                    # 全局忽略规则（依赖、构建产物、系统/编辑器缓存）
├── package.json                  # 根级快捷调度脚本（dev / build 各子项目）
├── projects/                     # 所有独立的 Web 探索项目（推荐一实验一目录）
│   ├── neon-showcase/            # 01 · Google NEON 旗舰交互三部曲 (V1 / V2 / Final)
│   ├── kjw-labs/                 # 02 · KJW Labs 前沿 AI 研究实验室（「光之建筑学」6 章节 3D 官网）
│   ├── atelier-gravitas/         # 03 · Atelier Gravitas 瑞士出版级品牌与字体事务所（「纸·书·笔·墨」5 跨页精装专刊）
│   ├── studio-limen-spatial/     # 04 · STUDIO LIMEN SPATIAL 国际建筑事务所（「阈间空间学」WebGL2 实景空间官网）
│   ├── sonic-topography/         # 05 · AURA ONE 声学地貌旗舰硬件产品 5 幕 Scrollytelling 官网
│   ├── motion-harness/           # 06 · 帧驭 MotionHarness（9 幕 3D 开场 + 7 幕 Studio 横向巡展完整复刻）
│   └── kjw-labs-design/          # 07 · KJW Labs Design（克莱因电蓝 9 幕创意工程开场 + 6 幕互动实验室巡展）
├── promo/                        # 社媒宣发文案与多比例 V5 封面素材（大体积 .mp4 本地保留）
├── shared/                       # 未来跨项目复用的 GLSL 着色器、音频引擎与数学工具
└── docs/                         # 技术拆解教程、架构笔记与性能优化复盘
    └── neon-frontend-tutorial.md # NEON 零基础全栈技术拆解指南
```

---

## 探索作品索引

| # | 项目 | 目录 | 商业范式与核心技术栈 | 构建规范 | 状态 |
| :---: | :--- | :--- | :--- | :---: | :---: |
| **01** | **Google NEON Showcase** | [`projects/neon-showcase/`](./projects/neon-showcase/) | 概念科技旗舰三部曲 · Vite · TypeScript · WebGL2 · Navier-Stokes 流体 · 3D Raymarching · 32K GPU 粒子 · 单文件 `dist` | [教程](./docs/neon-frontend-tutorial.md) | ✅ 完成（V1 / V2 / Final） |
| **02** | **KJW Labs** | [`projects/kjw-labs/`](./projects/kjw-labs/) | 前沿 AI 研究实验室 · Three.js · 4 模态空间领域遮罩 · 360° 3D 螺旋公转 · 5 层光场 FBO · 单文件 `dist` | [`prompt.md`](./projects/kjw-labs/prompt.md) | ✅ 完成 |
| **03** | **Atelier Gravitas** | [`projects/atelier-gravitas/`](./projects/atelier-gravitas/) | 品牌/出版/字体事务所专刊 · 5 跨页裸脊精装书壳 · 3D 弧长守恒物理翻页 · 3D 折纸手风琴 · 棉纸墨水扩散 · 真网屏 Risograph · CPU EDT SDF 压印 · 30° 蘸水笔与篆刻印章 · 单文件 `dist` | [`prompt.md`](./projects/atelier-gravitas/prompt.md) | ✅ 完成（V4 出彩版） |
| **04** | **STUDIO LIMEN SPATIAL** | [`projects/studio-limen-spatial/`](./projects/studio-limen-spatial/) | 国际建筑与空间事务所 · 12 张实景建筑摄影内联 · 全页 DOM 同步 WebGL2 光学画布 · 门槛光幕外/内景推门 · 12 栏 FLIP 活网格 / 年鉴目录 / 真实尺度横比 · 共享元素穿门转场 · 实景晨午暮重照明 · 滚动放样黑白剖面 · 单文件 `dist` | [`prompt.md`](./projects/studio-limen-spatial/prompt.md) | ✅ 完成（空间突破版） |
| **05** | **AURA ONE (Sonic Topography)** | [`projects/sonic-topography/`](./projects/sonic-topography/) | 旗舰硬件 Scrollytelling 发布页 · 4-Pass WebGL2 四重声学地形（宣纸→水银→丝绸→极光）· 9 点 2D 波动方程 PDE · 房间驻波对比与三频振膜解析 · 沉浸试听室与 FFT 闭环 · 单文件 `dist` | [`prompt.md`](./projects/sonic-topography/prompt.md) | ✅ 完成（V2 旗舰版） |
| **06** | **帧驭 MotionHarness** | [`projects/motion-harness/`](./projects/motion-harness/) | Agent 原生动效套件官网逐帧复刻 · React 19 · Gabriel 图光标内爆门扉 · 84s 9 幕 WebGL/DOM 叙事剧场（32 单元硅片 MoE / 9.6K 粒子 / 10 层 SDF 粗野海报 / 彗星织图 / 三连弹跳 / Web Audio）· 1.4s 激光扫幕转场 · 7 幕 Studio 横向巡展 · 中英双语 · 单文件 `dist` | [`README.md`](./projects/motion-harness/README.md) | ✅ 完成（逐帧精修版） |
| **07** | **KJW Labs Design** | [`projects/kjw-labs-design/`](./projects/kjw-labs-design/) | 前沿创意工程与交互设计实验室旗舰官网 · React 19 · 国际克莱因电蓝 `#2457ff` + 暖白瑞士工程纸双世界观 · 84s 9 幕「从公理到空间工艺」WebGL/DOM/SDF/WebAudio 剧场 · 1.4s 电蓝激光扫幕 · 6 幕可交互程序化微型实验工作台（流体/光学/排版/建筑/波动 PDE/贝塞尔）· 单文件 `dist` | [`prompt.md`](./projects/kjw-labs-design/prompt.md) | ✅ 完成 |

---

## 快速启动

在仓库根目录可直接通过统一脚本启动或构建任意子项目（所有项目 `build` 均产出可直接双击 `file://` 打开的自包含单文件 HTML）：

```bash
# 01 · Google NEON（V1 / V2 / Final）
npm run dev:neon && npm run build:neon

# 02 · KJW Labs
npm run dev:kjw && npm run build:kjw

# 03 · Atelier Gravitas（纸·书·笔·墨 品牌与字体事务所）
npm run dev:gravitas && npm run build:gravitas

# 04 · STUDIO LIMEN SPATIAL（阈间建筑事务所）
npm run dev:limen && npm run build:limen

# 05 · AURA ONE（声学地貌旗舰硬件发布页）
npm run dev:aura && npm run build:aura

# 06 · 帧驭 MotionHarness（完整复刻）
npm run dev:mh && npm run build:mh

# 07 · KJW Labs Design（创意工程与交互设计实验室）
npm run dev:kjwdesign && npm run build:kjwdesign
```

---

## 新增一个 Web 探索的约定

为了保证项目增长到 10+、20+ 时仓库依然清爽、易维护，建议遵循以下轻量规范：

1. **目录命名**：在 `projects/` 下新建 kebab-case 目录，如 `projects/02-fluid-typography/` 或 `projects/solar-system-webgpu/`。
2. **依赖隔离**：每个项目自带独立的 `package.json`、`vite.config.ts` 与 `README.md`（写清灵感来源、交互玩法和预览截图），不同项目可自由选择原生 WebGL2、Three.js、React、WebGPU 等任意技术栈。
3. **端口错峰**：给常驻开发的项目分配固定端口（如 `5173`、`5174`、`5175`…），便于同时预览多个作品。
4. **文档沉淀**：每次攻克一个酷炫算法或踩过性能坑（如 Raymarching 早退、合成器 `backdrop-filter` 调优），把心得记入 `docs/`，并在本 `README.md` 的索引表中登记。
5. **按需抽离**：不要过早封装；同一段 Shader 或工具在 2 个以上项目里被复用时，再沉淀进 `shared/`。

---

## 推荐学习文档

- [NEON 炫技网站零基础全栈技术拆解教程](./docs/neon-frontend-tutorial.md)

---

designed by [KJWLabs](https://kjwlabs.com)
