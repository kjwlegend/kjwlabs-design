# Web Explorations Lab

一个长期探索**前沿 Web 交互、实时图形学（WebGL2 / Three.js / GLSL）、程序化音频、空间排版与视觉叙事**的开源实验仓库。

仓库内目前已完整收录 **7 套零模板感、可离线单文件运行的旗舰交互站点**，**每一套均提供完整源码 + 可直接复用的 `prompt.md` 提示词规范**——拉下来即可本地运行、研究着色器，或直接把 `prompt.md` 交给 AI 改造成你的个人官网、作品集或产品落地页。

---

## 作品视觉一览

| 03 · Atelier Gravitas（浅色纸感翻书） | 04 · STUDIO LIMEN（推门切图作品集） |
| :---: | :---: |
| [![Atelier Gravitas](./promo/covers/01-atelier-gravitas-cover-16x9.png)](./projects/atelier-gravitas/) | [![STUDIO LIMEN SPATIAL](./promo/covers/02-studio-limen-spatial-cover-16x9.png)](./projects/studio-limen-spatial/) |
| **05 · AURA ONE（121KB 滚动换材质）** | **02 · KJW Labs（6 幕 3D 官网）** |
| [![AURA ONE](./promo/covers/03-aura-one-cover-16x9.png)](./projects/sonic-topography/) | [![KJW Labs](./promo/covers/04-kjw-labs-cover-16x9.png)](./projects/kjw-labs/) |
| **01 · Google NEON（150KB 零依赖动效）** | **06 · 帧驭 MotionHarness（84s 9 幕剧场）** |
| [![Google NEON](./promo/covers/05-google-neon-cover-16x9.png)](./projects/neon-showcase/) | [![MotionHarness](./projects/motion-harness/social/ep1_cover_16x9.png)](./projects/motion-harness/) |

---

## 全部作品索引（7 套全部已完成）

| # | 项目 | 目录 | 核心亮点与技术栈 | 提示词与文档 | 状态 |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **01** | **Google NEON Showcase** | [`projects/neon-showcase/`](./projects/neon-showcase/) | 零外部 3D 库（仅 ~150KB 单文件 HTML）· Vite · TypeScript · WebGL2 · 光速隧道 · Navier-Stokes 流体与 X-Ray 透视镜 · 32K GPU 粒子拼字 · 4D 超立方体 · 克尔黑洞与 Web Audio 合成器 | [`prompt.md`](./projects/neon-showcase/prompt.md) · [零基础教程](./docs/neon-frontend-tutorial.md) · [README](./projects/neon-showcase/README.md) | ✅ 完成（V1 / V2 / Final） |
| **02** | **KJW Labs** | [`projects/kjw-labs/`](./projects/kjw-labs/) | 6 幕「光之建筑学」3D 官网 · Three.js · 六棱晶腔光门 · 玻璃棱镜 RGB 色散折射 · 360° 3D 螺旋画廊 · 斜向切屏与 20.8K 景深粒子光场 · 单文件 `dist` | [`prompt.md`](./projects/kjw-labs/prompt.md) · [README](./projects/kjw-labs/README.md) | ✅ 完成 |
| **03** | **Atelier Gravitas** | [`projects/atelier-gravitas/`](./projects/atelier-gravitas/) | 瑞士出版级浅色纸感专刊 · 5 跨页裸脊精装书壳 · 3D 弧长守恒物理翻页 · 3D 折纸手风琴 · 棉纸墨水扩散 · 真网屏 Risograph · CPU EDT SDF 压印 · 蘸水笔与长按篆刻印章 · 单文件 `dist` | [`prompt.md`](./projects/atelier-gravitas/prompt.md) | ✅ 完成（V4 出彩版） |
| **04** | **STUDIO LIMEN SPATIAL** | [`projects/studio-limen-spatial/`](./projects/studio-limen-spatial/) | 国际建筑与空间事务所作品集 · 12 张实景建筑摄影内联 · DOM 同步 WebGL2 光学画布 · 光标「推门」外/内景切换 · 12 栏 FLIP 网格 / 年鉴目录 / 尺度对比 · 晨午暮实时重照明 · 滚动剖面放样 · 单文件 `dist` | [`prompt.md`](./projects/studio-limen-spatial/prompt.md) | ✅ 完成（空间突破版） |
| **05** | **AURA ONE (Sonic Topography)** | [`projects/sonic-topography/`](./projects/sonic-topography/) | 121KB 纯代码旗舰硬件 Scrollytelling 落地页 · 4-Pass 原生 WebGL2 四重材质连续切换（宣纸→水银→丝绸→极光）· 9 点 2D 波动方程 PDE · 驻波对比与三频振膜解析 · FFT 闭环试听室 · 单文件 `dist` | [`prompt.md`](./projects/sonic-topography/prompt.md) | ✅ 完成（V2 旗舰版） |
| **06** | **帧驭 MotionHarness** | [`projects/motion-harness/`](./projects/motion-harness/) | Agent 原生动效套件官网逐帧复刻 · React 19 · Gabriel 图光标内爆门扉 · 84s 9 幕 WebGL/DOM 叙事剧场（32 单元硅片 MoE / 9.6K 粒子 / 10 层 SDF 粗野海报 / 彗星织图 / 三连弹跳 / Web Audio）· 1.4s 激光扫幕 · 7 幕 Studio 横向巡展 · 中英双语 · 单文件 `dist` | [`prompt.md`](./projects/motion-harness/prompt.md) · [README](./projects/motion-harness/README.md) | ✅ 完成（逐帧精修版） |
| **07** | **KJW Labs Design** | [`projects/kjw-labs-design/`](./projects/kjw-labs-design/) | 前沿创意工程与交互设计实验室旗舰官网 · React 19 · 国际克莱因电蓝 `#2457ff` + 暖白瑞士工程纸双世界观 · 84s 9 幕「从公理到空间工艺」剧场 · 1.4s 电蓝激光扫幕 · 6 幕可交互程序化实验工作台（流体 / 光学 / Riso 排版 / 建筑日照 / 波动 PDE / 贝塞尔曲线）· 中英双语 · 单文件 `dist` | [`prompt.md`](./projects/kjw-labs-design/prompt.md) · [README](./projects/kjw-labs-design/README.md) | ✅ 完成 |

> **从短视频来找源码？快速对照**：
> 扣 `1` 浅色纸感翻书 → [`atelier-gravitas`](./projects/atelier-gravitas/) ｜ 扣 `2` 推门作品集 → [`studio-limen-spatial`](./projects/studio-limen-spatial/) ｜ 扣 `3` 121KB 滚动换材质 → [`sonic-topography`](./projects/sonic-topography/) ｜ 扣 `4` 6 幕 3D 官网 → [`kjw-labs`](./projects/kjw-labs/) ｜ 扣 `5` 150KB 零依赖动效 → [`neon-showcase`](./projects/neon-showcase/) ｜ 动效拆解系列 → [`motion-harness`](./projects/motion-harness/) & [`kjw-labs-design`](./projects/kjw-labs-design/)

---

## 快速启动与单文件构建

每个子项目独立管理依赖；首次运行前先在对应项目目录安装依赖，随后可在仓库根目录直接启动预览或打包成**双击 `file://` 即可离线打开的单文件 `dist/index.html`**：

```bash
# 示例：安装单个项目依赖后运行与打包（以 atelier-gravitas 为例）
npm --prefix projects/atelier-gravitas install
npm run dev:gravitas      # 本地开发预览
npm run build:gravitas    # 产出离线单文件 projects/atelier-gravitas/dist/index.html
```

全部 7 个项目的根目录快捷脚本一览：

```bash
# 01 · Google NEON（V1 / V2 / Final）
npm run dev:neon && npm run build:neon

# 02 · KJW Labs
npm run dev:kjw && npm run build:kjw

# 03 · Atelier Gravitas（纸·书·笔·墨 品牌与字体事务所）
npm run dev:gravitas && npm run build:gravitas

# 04 · STUDIO LIMEN SPATIAL（阈间建筑事务所）
npm run dev:limen && npm run build:limen

# 05 · AURA ONE（121KB 声学地貌旗舰硬件发布页）
npm run dev:aura && npm run build:aura

# 06 · 帧驭 MotionHarness（9 幕剧场 + 7 幕 Studio 巡展）
npm run dev:mh && npm run build:mh

# 07 · KJW Labs Design（克莱因电蓝 9 幕剧场 + 6 幕交互实验工作台）
npm run dev:kjwdesign && npm run build:kjwdesign
```

**复用 `prompt.md` 改造成你自己的网站**：打开任意项目目录下的 `prompt.md`，将其连同你的品牌名/产品文案发给 AI 编程助手，保留其中的材质约束、禁止清单与交互架构，即可快速改出零模板感的定制页面。

---

## 仓库目录结构

```text
kjwlabs-design/
├── README.md                     # 仓库总览、视觉预览、作品索引与快速启动
├── .gitignore                    # 全局忽略规则（依赖、dist 构建产物、本地大体积视频）
├── package.json                  # 根级快捷调度脚本（dev / build / preview 各子项目）
├── projects/                     # 所有独立的 Web 探索项目（一实验一目录，各自独立依赖）
│   ├── neon-showcase/            # 01 · Google NEON 旗舰交互三部曲 (V1 / V2 / Final + prompt.md)
│   ├── kjw-labs/                 # 02 · KJW Labs 6 章节 3D 官网 (+ prompt.md)
│   ├── atelier-gravitas/         # 03 · Atelier Gravitas「纸·书·笔·墨」5 跨页专刊 (+ prompt.md)
│   ├── studio-limen-spatial/     # 04 · STUDIO LIMEN SPATIAL 建筑空间官网 (+ prompt.md)
│   ├── sonic-topography/         # 05 · AURA ONE 121KB 声学地貌 5 幕落地页 (+ prompt.md)
│   ├── motion-harness/           # 06 · 帧驭 MotionHarness 完整复刻 (+ prompt.md / social/)
│   └── kjw-labs-design/          # 07 · KJW Labs Design 创意工程实验室官网 (+ prompt.md)
├── promo/                        # 社媒宣发文案与多比例 V5 封面素材（大体积 .mp4 本地保留）
├── shared/                       # 跨项目复用的 GLSL 着色器、音频引擎与数学工具预留区
└── docs/                         # 技术拆解教程、架构笔记与性能优化复盘
    └── neon-frontend-tutorial.md # NEON 零基础全栈技术拆解指南
```

---

## 新增一个 Web 探索的约定

1. **目录命名**：在 `projects/` 下新建 kebab-case 目录，一实验一目录。
2. **依赖隔离**：每个项目自带独立的 `package.json`、`vite.config.ts`、`prompt.md` 与 `README.md`，自由选择原生 WebGL2、Three.js、React 或 WebGPU。
3. **端口错峰**：给常驻开发的项目分配固定端口（`5173`–`5180`），便于同时预览多个作品。
4. **文档沉淀**：攻克核心图形学/交互算法或性能瓶颈后，将规范写入项目 `prompt.md` 或 `docs/`，并更新本 `README.md` 索引。
5. **按需抽离**：同一段 Shader 或工具在 2 个以上项目里复用时再沉淀进 `shared/`。

---

## 推荐学习文档与提示词

- [NEON 炫技网站零基础全栈技术拆解教程](./docs/neon-frontend-tutorial.md)
- [Google NEON 零依赖 WebGL2 架构与提示词](./projects/neon-showcase/prompt.md)
- [MotionHarness 84s 9 幕剧场复刻提示词与架构指南](./projects/motion-harness/prompt.md)
- [KJW Labs Design 实验室官网提示词规范](./projects/kjw-labs-design/prompt.md)

---

designed by [KJWLabs](https://kjwlabs.com)
