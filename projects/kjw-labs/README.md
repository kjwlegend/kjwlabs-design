# KJW Labs (`projects/kjw-labs`)

聚焦**前沿 AI 研究与探索**的沉浸式单 Canvas 3D 官网实验项目。围绕**“光之建筑学（Architecture of Light）”**主线，以**空心倒角六棱光学晶腔**为视觉母题，将全站 6 屏重构为光的 6 个物理阶段（**入射 → 折射 → 光谱 → 干涉 → 衍射 → 相干**）。

全站 100% 由 TypeScript + Three.js + 原创 GLSL 着色器与程序化 Web Audio 生成，零外部贴图/视频依赖，且打包后的 [`dist/index.html`](./dist/index.html) 支持**离线直接双击打开（`file://` 零跨域报错）**。

---

## 一、6 章节「光」之叙事结构（有限页面 · 首尾镜像闭环）

全站由固定覆盖的 `.FXScroll`（总虚拟高度 `2270vh`，有限页面干净收尾于第 6 屏页脚）驱动 6 个隔离的 `FXScene` 场景，跨章节使用**独立空间领域遮罩转场**与 **C¹ 速度连续负向预滚**，彻底消除半透明叠影与切章跳帧：

| 章节 | 物理阶段 | 虚拟高度 | 空间领地转场 | 核心视觉与交互实现 |
| :---: | :--- | :---: | :---: | :--- |
| **01** | **INCIDENCE · 入射** | `360vh` | 开篇纵深钻入 | 6 瓣倒角磨砂折射六棱晶腔（翡翠青 → 蓝宝石 → 紫晶）+ 5 层纵深嵌套六边形光隧与径向虚线轨 + 沿曲线滑行的八面体菱形光子 |
| **02** | **REFRACTION · 折射** | `150vh` | `01→02` 六角光门展开 | 镜头穿过六角光门进入晶腔，透过实心折射取景窗观察 `FRONTIER NEURAL SYSTEMS` 宣言产生真实 RGB 色散，底部射出 3 股变径螺旋光束 |
| **03** | **SPECTRUM · 光谱** | `980vh` | `02→03` 斜向微磨砂切幕 | **360° 3D 螺旋环绕画廊**：56 节 `InstancedMesh` 深黑曜石六翼棱镜波导脊柱（真实深度遮挡 + 无取模单调纵滑）+ 8,000 颗解析螺旋流场光子云 + 8 张 GLSL 曲面玻璃实验卡片公转 + AI 分类/问答检索 |
| **04** | **INTERFERENCE · 干涉** | `240vh` | `03→04` 反斜向空间裁切 | 双层悬浮六棱光学干涉谐振环 + 3 条环绕虚线光迹 + 内部 3 层测地线 3D 神经拓扑与光子核 + 双光源波干涉镜面地板 |
| **05** | **DIFFRACTION · 衍射** | `260vh` | `04→05` 斜向微磨砂切幕 | **5 层实时光场影像与散景粒子爆发**：离屏 `512×288` 动态光场 FBO（5 组可切换/自动轮播影像，支持原生 `.mp4` 热插拔）驱动 20,800 颗双混合亮度纵深散景粒子 + 实时 IBL 折射六棱晶环与 14 片翼展玻璃百叶 + `« REEL 01/05 »` 索引器 |
| **06** | **COHERENCE · 相干** | `280vh` | `05→06` 竖向光学快门 | **首尾镜像闭环（反向钻出）**：镜头从纵深光隧反向抽离至全景，三路多波长虚线光迹汇聚入双生六棱晶腔与中央光子核，底部呈现 `06 // COHERENCE` 有限页脚 |

---

## 二、核心技术架构与图形学实现

### 1. 单 Canvas 多场景离屏管线（`FXScene` + `ScrollController`）
- **按需离屏渲染**：6 个主章节与 1 个 SPA 详情暗房（`DetailChamberScene`）均为独立 `FXScene` 子类，常态每帧仅渲染当前 1 个活跃场景到 `sceneRT_A`，仅在跨章边界窗口内双渲染 `sceneRT_A` / `sceneRT_B` 交由合成器切割混合。
- **C¹ 速度连续跨章预滚**：[ScrollController.ts](./src/engine/ScrollController.ts) 在进入下一章节的遮罩区采用负向预滚 `toProgress = (t - 1.0) * preRoll`（其中 `preRoll = bandPx / nextHeight`），保证跨章接缝处位置（`0.0000`）与角速度双重连续，杜绝卡片或镜头回跳。

### 2. 后处理与 4 模态空间领域遮罩（`NukeComposer`）
- **独立空间领地遮罩**：[NukeComposer.ts](./src/engine/NukeComposer.ts) 内置基于 SDF 与高频微磨砂玻璃噪点的 4 种空间切幕（`Mode 0` 六角传送门、`Mode 1/2` 正反倾角斜切幕、`Mode 3` 竖向中缝快门），仅在切线带施加克制的局部折光与微暗切面阴影，杜绝双曝光叠影。
- **纯光学光标与电影级调色**：16 节点纯光学光丝拖尾 + 微透镜局部折射（无水墨污渍）+ 亮度阈值预过滤（`0.62`）+ 2 Pass Kawase Bloom + 水平变形宽银幕光斑（Anamorphic Streak）+ 径向色散与 ACES Filmic 色调映射。

### 3. 第 3 屏 360° 3D 螺旋公转与稳态 60fps 优化
- **InstancedMesh 批处理**：[Chapter3Research.ts](./src/scenes/Chapter3Research.ts) 将中央脊柱 56 节切角棱镜与 28 道准直环合并为 2 个 `InstancedMesh`（总绘制调用由 82 次降至 3 次），脊柱纵向全覆盖 `[-17.5, +17.5]` 单调平滑位移，消除任何取模回弹。
- **确定性深度排序与高速流场**：曲面卡片设置 `depthWrite: false, depthTest: true` 配合基于 `z` 的显式 `renderOrder`，确保背面卡片被不透明黑曜石中轴物理遮挡且交错无闪烁；粒子使用三阶解析三角流场替代昂贵的顶点 3D Simplex 噪声，滚动期间稳态维持 ~60fps。

### 4. 第 5 屏 5 层实时光场 FBO 与双混合散景粒子云
- **同源光场心脏**：[Chapter5OpticalArray.ts](./src/scenes/Chapter5OpticalArray.ts) 每帧向 `512×288` 离屏 `fieldRT` 渲染 5 组电影明暗对比 AI 光场（含雾化实验文字底纹与对角线溶解切镜），同时暴露 `setVideoSource(videoEl)` 与全局 `window.__KJW_LABS__.setChapter5Video(videoEl)` 随时替换为真实 `.mp4` `VideoTexture`。
- **双混合电影散景粒子**：18,000 颗 `NormalBlending` 细颗粒散景（暗区呈深炭色实体叠压遮挡，亮区沿 `+Z` 朝镜头纵深凸起并放大为光学散景圆斑）+ 2,800 颗 `AdditiveBlending` 高阈值高光星火，兼顾油画颗粒质感与高光 Bloom 爆发力。
- **实时光场 IBL 联动打光**：中央双层六棱晶环、交叉抛物光带、14 片深烟熏玻璃百叶与 6 枚漂浮黑曜石微棱镜全部按法线折射/反射偏移采样 `tField`，切换光场瞬间全场光色毫秒级同步。

### 5. 音频、UI 与稳定性工程细节
- **程序化 Web Audio**：[SoundEngine.ts](./src/audio/SoundEngine.ts) 纯代码合成 3 首空间环境音轨、随滚动速度调制的低通滤波风声、交互高频微音与实时 `AnalyserNode` 胶囊波形。
- **Apple Silicon Metal WebGL2 防护**：所有着色器 `pow()` 底数统一 `max(..., 1e-4)` 并在 Bloom 预过滤端 `clamp(c, 0.0, 5.0)`，杜绝 `NaN` 横向涂抹黑条；[UIController.ts](./src/ui/UIController.ts) 节流 `:root` CSS 变量更新并安全兜底 `file://` 下的 `history.replaceState`。

---

## 三、源码结构

```text
projects/kjw-labs/
├── index.html                        # 语义壳层、HUD 胶囊、光场索引器与弹窗容器
├── vite.config.ts                    # 单文件内联构建插件（输出可直接双击的 dist/index.html）
├── dist/
│   └── index.html                    # 独立可双击运行的单文件生产产物
└── src/
    ├── main.ts                       # 单 Canvas 主循环、场景调度与全局诊断句柄
    ├── styles.css                    # 空间 HUD、2270vh 章节轨道、光场索引与弹窗样式
    ├── data/research.ts              # 6 章节元数据、8 项 AI 研究课题与 5 组光场影像配置
    ├── audio/SoundEngine.ts          # 程序化 Web Audio 3 轨声景与波形分析
    ├── ui/UIController.ts            # 预加载环、字符乱码导航、AI 筛选、光场索引与弹窗
    ├── shaders/
    │   ├── common.ts                 # Simplex/Curl 噪声、薄膜干涉、ACES 与圆角 SDF
    │   └── researchArtwork.ts        # 8 套原创生成式 AI 课题卡片 GLSL 艺术画面
    ├── engine/
    │   ├── FXScene.ts                # 隔离章节场景基类与 Shader 预热
    │   ├── ScrollController.ts       # 有限 6 章节平滑滚动与 C¹ 连续预滚控制器
    │   └── NukeComposer.ts           # 4 模态空间遮罩、光学光标、Bloom/Streak 合成器
    └── scenes/
        ├── geometryHelpers.ts        # 倒角空心六棱晶腔、5 层光隧、光子晶体与虚线轨
        ├── Chapter1Singularity.ts    # 01 // INCIDENCE
        ├── Chapter2Manifesto.ts      # 02 // REFRACTION
        ├── Chapter3Research.ts       # 03 // SPECTRUM（360° 3D 螺旋环绕画廊）
        ├── Chapter4Chamber.ts        # 04 // INTERFERENCE
        ├── Chapter5OpticalArray.ts   # 05 // DIFFRACTION（5 层实时光场与散景粒子）
        ├── Chapter6Convergence.ts    # 06 // COHERENCE（反向钻出闭环）
        └── DetailChamberScene.ts     # SPA 3D 课题详情光学暗房
```

---

## 四、后续迭代规划（Roadmap）

当前版本已完成 6 章节核心光学视觉叙事、3D 螺旋公转、空间领域遮罩转场与实时光场粒子系统；下一阶段重点规划如下：

1. **弹窗与覆盖层体验升级（近期优先）**
   - **Research 详情弹窗（`DetailOverlay`）**：升级为更具光学玻璃质感与信息层级的沉浸式阅读面板，增强 3D 暗房模型与右侧论文指标/架构卡片的联动微动效，支持左右切换课题时的相机平滑过渡与滚轮阻尼退场。
   - **Studio 实验室弹窗（`StudioOverlay`）**：重构排版密度、团队/合作联系交互与光学边框细节，补齐一键复制邮箱反馈及表单提交微交互。
   - **第 3 屏 AI 检索反馈弹层（`ChatDOM`）**：优化自然语言查询结果展示卡片，增加结果高亮跳转提示与清空筛选快捷动作。
2. **第 5 屏真实视频素材接入**
   - 接入实拍或 AI 生成的循环 `.mp4` 实验视频集（直接复用已预留的 `setVideoSource(videoEl)` 管线），并支持索引器切换不同视频片段与视频加载兜底回退到 GPU 过程化光场。
3. **跨端与性能分级适配**
   - 为移动端 / 低功耗核显增加自动画质分级（自适应 DPR 与粒子数 `50%–100%` 缩放），补齐触摸滑动阻尼与窄屏 HUD 折叠布局。
4. **字体离线化与可访问性**
   - 支持本地打包字体子集实现 100% 离线字体一致渲染，并为偏好减弱动效的用户提供 `prefers-reduced-motion` 静谧模式。

---

## 五、运行、构建与直接打开 `dist`

### 直接打开打包产物（零服务器依赖）

打包后的单文件产物位于 [`projects/kjw-labs/dist/index.html`](./dist/index.html)（所有 JS 与 CSS 已以 IIFE 形态内联，无 ES Module `file://` 跨域限制）：

- **macOS / Windows**：在访达或资源管理器中**直接双击 `dist/index.html`** 即可用 Chrome / Safari / Edge 完整运行全部 WebGL2 3D 场景与音频交互。
- **静态部署**：也可直接将 `dist/` 目录拖放至 Vercel、Netlify、Cloudflare Pages 或 GitHub Pages。

### 本地开发与重新打包

```bash
# 在仓库根目录运行
npm run dev:kjw       # 启动本地开发服务
npm run build:kjw     # TypeScript 检查 + 打包独立单文件 dist/index.html
npm run preview:kjw   # 通过本地静态服务预览 dist

# 或进入本目录运行
cd projects/kjw-labs
npm install
npm run dev
npm run build
```

---

designed by [KJWLabs](https://kjwlabs.com)
