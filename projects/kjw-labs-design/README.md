# KJW Labs Design — 前沿创意工程与交互设计实验室官网（07 号旗舰项目）

> 目录：`projects/kjw-labs-design/` ｜ 端口：`5180`（dev）/ `4180`（preview）
> 交付形态：100% 自包含离线单文件 `dist/index.html`（双击 `file://` 直接打开，0 外部网络请求，中英双语 `zh-CN` / `EN`）

---

## 核心美学与技术架构

1. **双世界观与 95 / 5 国际克莱因电蓝体系**
   - **前半段暗黑光学剧场（`#07090e`）** + **后半段瑞士建筑工程纸（`#f4f4f2` / `64px` 坐标网格）**。
   - 唯一强调色：**国际克莱因电蓝 `#2457ff`**（高亮 `#5c85ff`，浅底深压对比色 `#163ec9`），仅出现在交互意图发生处：门扉入口、公理关键词、激活管线核心、光学棱镜能量束、激光扫幕光刃与主 CTA。

2. **原创品牌几何标（`src/opening/brandGeom.ts` + `src/components/BrandMark.tsx`）**
   - 3 块 `18°` 倾斜渐进宽度平行建筑棱面（分别象征 `Math` / `Light` / `Motion`）+ 右上角克莱因电蓝校准光点（Focal Lens）。
   - SVG `BrandMark`、3D WebGL SDF 海报（`L04–L07`）与激光扫幕导航栏 3D→2D 停靠共享同一套坐标系，实现 `0px` 跳变无缝衔接。

3. **84 秒 9 幕「从公理到空间工艺」叙事剧场（`src/opening/`）**
   - **`OpeningGate.tsx`**：2D Canvas 渲染 132 节点 Fibonacci + Gabriel 测地多面体、`1/2.6` 降采样景深 bokeh、9 条电蓝-冰白游走彗星；点击后向中轴内爆坍缩为发光电蓝垂直光标，精准飞入 Stage 01 `.caret`。
   - **`IntroTypography.ts`（`01 INTENT` – `04 MATRIX`）**：`Design Manifesto:` 逐字打字 → 抛物线飞入 4×4 四角标尺校准框（无衬线→等宽 Glitch 闪切）→ 十六进制/几何符号解码与 5 位确定性参数码（`0x245` / `1.618` / `60.00`…）向上飞入锁定 → 16 栏 Shader 权重矩阵热力瀑布，导出 `vecRects()` 反投影发射 3D 粒子。
   - **`GraphicsChipField.ts`（`05 CORES`）**：9,600 颗 4 段拖尾加色粒子注入 `z = -14` 的 8×4（`G00`–`G31`）图形管线硅片，依次点亮 `FLUID` / `OPTICS` / `TYPE` / `SPATIAL` / `WAVE` / `MOTION` 六大核心管线，配 56 条微电路、4 通道 PCB 焊盘脉冲、2048×128 旋转遥测带、放射日冕与 280 颗绕行火花。
   - **`CameraRig.ts` + `PosterLayersEngine.ts` + `ProceduralTextures.ts`（`06 CONSTRUCT` – `09 IDENTITY`）**：C2 自然三次样条相机切入，彗星束编织 10 层 Z 轴建筑海报（`L00 grid.plate` … `L09 type.spec`），经由 SDF 轮廓→斜向剖面→激光切边→`512px` 阳极拉丝铝/大理石混凝土/克莱因光学等离子材质填充，左下角同步运行 `studio ▸ craft.glsl`；随后光学球体在透视校准网格地面三连抛物弹跳扫出 KJW 三棱面并点亮焦点光球，Z 轴汇聚成瑞士粗野建筑海报后 Glitch 衰变纯化为品牌标识，搭配 `AudioConductor.ts` 程序化 Web Audio 全程配乐。
   - **1.4 秒电蓝激光扫幕（`App.tsx`）**：点击「进入实验室 ↓」触发水平电蓝激光 `.home-line` 自底向上扫描，实时用 `clip-path` 揭开浅色瑞士工程纸主站、停靠 `LabConsoleCard`、飞入 Logo 并触发主标题字符解码。

4. **浅色瑞士主站 & 6 幕真实可交互微型实验工作台（`src/components/labs/`）**
   - **`Lab01FluidRaymarch.tsx`**：实时 SDF 标量势能场 + 涡旋流线（鼠标牵引奇点、粘滞度/发光度滑块）。
   - **`Lab02OpticalRefraction.tsx`**：斯涅尔折射定律 + 柯西色散六棱晶腔（拖拽旋转晶腔、折射率 `n` 滑块、临界角遥测）。
   - **`Lab03EditorialRiso.tsx`**：暖白棉纸双版 Risograph 网屏套印 press（半调网点密度、电蓝叠印错位、12 栏网格尺规）。
   - **`Lab04SpatialOptics.tsx`**：混凝土建筑剖面与水庭（拖拽天幕/滑块调节太阳高度角 `8°–82°`，晨光/正午/暮色日照重照明）。
   - **`Lab05AcousticPDE.tsx`**：2D 有限差分波动方程 PDE 求解器（点击/拖动水面激发真实干涉涟漪、波速平方与阻尼系数滑块）。
   - **`Lab06BezierMotion.tsx`**：可直接在坐标系内拖拽 `P1 / P2` 控制柄的三次贝塞尔曲线编辑器 + 实时时间轴游标驱动 KJW 棱镜动力学预览。
   - 配套 `LabConsoleCard.tsx`（3 Tab + `← →` 切换 + 打字重播 + 一键复制）、`SpecModal.tsx`（四项工程准则）与 `LabPassModal.tsx`（`LAB PASS · 07` 票根卡片与程序化离线 QR 矩阵）。

---

## 本地运行与构建

```bash
# 在仓库根目录启动开发服务器（端口 5180）
npm run dev:kjwdesign

# 类型检查 + 离线单文件打包（产出 projects/kjw-labs-design/dist/index.html）
npm run build:kjwdesign

# 本地预览单文件构建产物（端口 4180）
npm run preview:kjwdesign
```

支持URL 调试参数：`?t=<0..84>`（直达开场任意时间秒）、`?tr=<0..1.4>`（定格激光扫幕进度）、`?site`（直达浅色主站）。
