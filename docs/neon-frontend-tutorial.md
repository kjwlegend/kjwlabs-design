# 从零拆解 GOOGLE NEON：前端新手也能看懂的“炫技网站”制作全攻略

> [!TIP]
> **先破除一个常见误区**：很多人看到这个网页的第一反应是“这肯定用了很重的 3D 引擎、很多预渲染视频和音频素材吧？”
> **恰恰相反！** 整个项目打包后只有 **28 KB** 的 JavaScript（gzip 后），**0 张外部图片、0 个视频、0 个 MP3、0 个第三方 3D 库（连 Three.js 都没用）**。所有画面、光影、流体、3D 雕塑、4D 投影和音乐，全是用**浏览器原生能力 + 数学公式**实时算出来的。
>
> 本教程对应源码位于 [`projects/neon-showcase/`](../projects/neon-showcase/)（现已包含 V1 `index.html`、V2 纵深版 `depth.html` 与终极五幕融合版 `final.html`）。

---

## 一、全局鸟瞰：这个网站究竟是如何运转的？

你可以把这个网站想象成一部**实时互动科幻电影**，由 5 个明确分工的部门协同工作：

```mermaid
flowchart TD
    HTML["1. 骨架与排版 (index.html + styles.css)"] --> MAIN["2. 总导演与心跳循环 (main.ts)"]
    STATE["3. 全局神经中枢 (state.ts)"] <--> MAIN
    MAIN -->|"每帧 60~120 次驱动"| FLUID["WebGL2 全屏背景: 流体 + 3D 光线步进棱镜"]
    MAIN -->|"可见时渲染"| PHOTON["WebGL2 Act II: 32,768 粒子 3D 结晶器"]
    MAIN -->|"可见时渲染"| MICRO["Canvas 2D Act III: 4D 超立方体 / 思维树 / 波动场"]
    MAIN -->|"可见时渲染"| LAB["WebGL2 Act IV: 4 模式音频共振着色器"]
    MAIN -->|"每帧读取 FFT 频谱"| AUDIO["Web Audio API: 纯代码合成器"]
    AUDIO -->|"64 频段数据流"| FLUID
    AUDIO -->|"64 频段数据流"| LAB
    INTER["交互层 (interactions.ts): 磁吸 / 光标 / 3D 玻璃"] --> STATE
```

### 用到的核心技术清单（全部为浏览器原生 API）

| 层级 | 技术名称 | 在网站里负责什么 | 对应源码 |
| :--- | :--- | :--- | :--- |
| **工程工具** | **Vite + TypeScript** | 秒级热更新、静态类型防错、极速打包 | [package.json](../projects/neon-showcase/package.json) |
| **界面与美学** | **现代 HTML5 + CSS3** | 瑞士网格排版、磨砂玻璃、动态变量换肤、3D 卡片倾斜 | [index.html](../projects/neon-showcase/index.html)、[styles.css](../projects/neon-showcase/src/styles.css) |
| **交互物理** | **DOM + Pointer Events + Lerp** | 光学准星光标、磁吸按钮、滚动视差、文字乱码解码 | [interactions.ts](../projects/neon-showcase/src/engine/interactions.ts) |
| **2D 数学绘图** | **HTML5 Canvas 2D** | 4D 超立方体投影、Tree-of-Thought 推理树、波动方程矩阵 | [microVisuals.ts](../projects/neon-showcase/src/engine/microVisuals.ts) |
| **3D / GPU 特效** | **WebGL2 + GLSL ES 3.00** | 流体动力学、3D 光线步进玻璃色散、3.2 万粒子、黑洞透镜 | [fluidPrismGL.ts](../projects/neon-showcase/src/engine/fluidPrismGL.ts)、[photonFieldGL.ts](../projects/neon-showcase/src/engine/photonFieldGL.ts)、[cymaticsLabGL.ts](../projects/neon-showcase/src/engine/cymaticsLabGL.ts) |
| **实时音频** | **Web Audio API** | 无 MP3 实时合成环境音效、玻璃竖琴拨弦、FFT 频谱提取 | [audioSynth.ts](../projects/neon-showcase/src/engine/audioSynth.ts) |

---

## 二、第一层：现代前端地基（HTML + CSS + 交互质感）

即使你暂时完全不懂 3D 和 WebGL，仅凭这一层的 **5 个 CSS/JS 技巧**，就已经能把普通网页瞬间拉升到苹果官网级别的高级感。

### 1. 为什么视觉高级而不“土嗨”？
新手做“霓虹风”最容易踩坑：**全屏乱加发光阴影**。本网站的视觉克制来自三个设计原则：
- **深空光学底色**：不用纯黑 `#000000`，而用偏冷光学曜石黑 `#030408` + 极细 `1px` 半透明白边 `rgba(255, 255, 255, 0.09)`。
- **字体混搭对比**：用三种性格迥异的字体制造杂志级层次——极宽几何无衬线 **`Syne`** 做大标题、古典斜体衬线 **`Instrument Serif`** 做金句点缀（如 *infinite / Crystallized / Resonance*）、等宽代码字体 **`JetBrains Mono`** 做精密航天遥测参数。
- **真实物理配色**：主题色取自**氖元素（Ne-10）真实发射光谱**（640.2nm 绯红 `#FF3D1F` + 585.2nm 琥珀金 `#FFB800` + 折射青 `#00E5FF`）。

### 2. 一键切换四种惰性气体主题的原理：CSS 自定义变量
在 [styles.css](../projects/neon-showcase/src/styles.css#L1-L18) 中，所有主题色都不写死，而是定义成变量 `--neon-primary`、`--neon-accent`。
当你按 `⌘K` 切换气体光谱时，[state.ts](../projects/neon-showcase/src/engine/state.ts#L142-L156) 只需改写根节点的 CSS 变量，全站 UI 颜色就瞬间同步更新：

```ts
document.documentElement.style.setProperty('--neon-primary', spectrum.primaryHex);
```

### 3. 鼠标追踪高光玻璃卡片 & 3D 物理倾斜
Act III 的每一张 Bento 卡片，鼠标移上去时不仅会立体倾斜，边缘还会有一束跟着鼠标移动的柔光。做法非常简单，只需 JS + CSS 配合（见 [interactions.ts](../projects/neon-showcase/src/engine/interactions.ts#L35-L56)）：

1. **JS 算鼠标在卡片里的相对坐标 `(x, y)`**，写入卡片自己的 CSS 变量 `--mx`、`--my`，同时算出旋转角度 `rotateX / rotateY`：
```ts
card.style.setProperty('--mx', `${x}px`);
card.style.setProperty('--my', `${y}px`);
card.style.transform = `perspective(1100px) rotateX(${-ny * 4.5}deg) rotateY(${nx * 4.5}deg)`;
```
2. **CSS 用 `::before` 伪元素画一个圆心在 `(--mx, --my)` 的径向渐变光斑**：
```css
.bento-card::before {
  background: radial-gradient(360px circle at var(--mx) var(--my), rgba(255, 61, 31, 0.18), transparent 70%);
}
```

### 4. 磁吸按钮（Magnetic Button）与乱码解码文字
- **磁吸按钮**（[interactions.ts](../projects/neon-showcase/src/engine/interactions.ts#L14-L33)）：计算鼠标距离按钮中心的偏移量 `(dx, dy)`，让按钮向鼠标方向轻轻偏移 `transform: translate3d(dx * 0.25px, dy * 0.25px, 0)`，移开时依靠 CSS `cubic-bezier(0.16, 1, 0.3, 1)` 弹簧回弹。
- **滚动乱码解码**（[interactions.ts](../projects/neon-showcase/src/engine/interactions.ts#L58-L109)）：利用浏览器原生 `IntersectionObserver` 监听标题进入屏幕的瞬间，用随机科技字符逐位替换成真实文字。

---

## 三、第二层：游戏引擎思维——统一心跳循环与“丝滑秘密”

> [!IMPORTANT]
> **新手进阶最重要的一课**：普通网页是“点一下动一下”；而高端互动网站像**电子游戏**一样，拥有一个每秒跳动 60~120 次的统一主循环。

### 1. `requestAnimationFrame` 主循环
打开 [main.ts](../projects/neon-showcase/src/main.ts#L369-L412)，你会发现全站只有一个核心 `frame(now)` 函数：
- 算出两帧之间的时间间隔 `rawDt`（比如 60Hz 屏幕下约 `0.0166` 秒）。
- 顺手算出右上角实时显示的 **`FPS` 和毫秒数**。
- 依次驱动流体背景、粒子、4D 超立方体、思维树、光标环和跑马灯更新一帧画面。

### 2. 为什么所有动效都有“丝滑惯性”？答案是 Lerp（线性插值）
如果你直接把光标外环的坐标设成鼠标坐标，它看起来会很生硬。
我们在代码中到处都用到了这行神奇的**指数阻尼插值公式**：

```ts
// 每一帧，让当前值向目标值靠近一小步（比如 14%）
current += (target - current) * Math.min(1, dt * 14);
```
就这么一行简单的数学，创造了：
- 光标外环延迟追随内点的丝滑感；
- 3D 棱镜随鼠标缓慢优雅偏转的重量感；
- 长按坍缩蓄力与松手回弹的弹性；
- 切换 4 种惰性气体时，所有 WebGL 光色如液态般柔和渐变。

### 3. “时间膨胀（0.25× 子弹时间）”是怎么实现的？
其实只需要把每一帧的时间步长乘以一个全局倍率（`appState.timeScale`）：
```ts
const dt = Math.min(rawDt, 0.033) * appState.timeScale;
```
当你在 `⌘K` 指令台点下 **`0.25×`** 时，所有引擎的 `dt` 同时变成原来的四分之一，流体、粒子、黑洞、思维树和 4D 超立方体就同步进入了“黑客帝国子弹时间”！

### 4. 性能保命技巧：离屏暂停
页面上有 7 个实时画布，如果全都每帧渲染会很耗 GPU。在 [main.ts](../projects/neon-showcase/src/main.ts#L93-L108) 中，我们用 `IntersectionObserver` 监听每个模块是否在屏幕可见区域内——**滑出屏幕的画布自动暂停渲染**，把全部算力留给用户眼前正在看的那一幕。

---

## 四、第三层：Canvas 2D 数学引擎（新手最友好的“炫技入口”）

Act III 的四张核心科技卡片全部用浏览器最基础的 **2D 画布（`canvas.getContext('2d')`）** 画出来的，只需 `moveTo`、`lineTo`、`arc` 和一点点高中数学，非常推荐新手优先上手！详见 [microVisuals.ts](../projects/neon-showcase/src/engine/microVisuals.ts)。

### 1. 4D 超立方体（Tesseract）是怎么画在 2D 屏幕上的？
代码位置：[Tesseract4DEngine](../projects/neon-showcase/src/engine/microVisuals.ts#L14-L208)

- **建模超简单**：3D 正方体有 $2^3 = 8$ 个顶点 $(\pm 1, \pm 1, \pm 1)$；那么 4D 超立方体就是 $2^4 = 16$ 个顶点 $(\pm 1, \pm 1, \pm 1, \pm 1)$！用 `0~15` 的二进制位就能瞬间生成这 16 个点，任意两个二进制只差 1 位的点之间连一条棱（共 32 条棱）。
- **四维旋转**：2D 旋转是在 `XY` 平面转；4D 旋转只要套用完全一样的 `cos/sin` 旋转矩阵，作用在 `XW`、`YW`、`ZW` 平面上即可！
- **降维打击（两次透视投影）**：
  - 先把 4D 压成 3D（根据第 4 维坐标 `w` 做近大远小缩放）：`scale4 = 1 / (2.85 - w)`
  - 再把 3D 压成 2D 屏幕坐标：`scale3 = 1 / (2.4 - z3)`
  - 最后用 2D Canvas 把 32 条线连起来，并根据 `w` 值决定线条颜色深浅与粗细，就有了震撼的四维嵌套穿透效果！

### 2. 实时思维树（Tree-of-Thought）
代码位置：[NeuralTreeEngine](../projects/neon-showcase/src/engine/microVisuals.ts#L213-L434)
1. 从左侧根节点出发，用广度优先搜索（BFS）向右侧逐层随机生成分支节点，并给每个节点赋予评分。
2. 挑出最右侧得分最高的叶子节点，顺着 `parent` 指针一路回溯标记为 `optimal`（金色最优解），低分分支标记为 `pruned`（绯红剪枝）。
3. 父子节点之间用平滑的三次贝塞尔曲线 `ctx.bezierCurveTo()` 连接，并在最优路径上用三次贝塞尔参数方程算出实时移动的白色光球位置。

### 3. 交互式二维水波矩阵（2D 波动方程 PDE）
代码位置：[LatentWaveEngine](../projects/neon-showcase/src/engine/microVisuals.ts#L515-L600)
别被“偏微分方程”吓到！在 `22 × 12` 的网格里，离散化后的二维水波传播代码核心**只有 4 行**：
```ts
// 每个格子的下一帧高度 = (上下左右 4 个邻居的平均值 * 2 - 它上一帧的高度) * 阻尼衰减
const avg = (curr[left] + curr[right] + curr[up] + curr[down]) * 0.5;
next[i] = (avg - prev[i]) * 0.94;
```
当鼠标划过某个格子时，把它的高度设为 `1.65`（相当于往水面滴了一滴水），下一帧波纹就会自动遵循物理定律向四周扩散并发生真实干涉！

---

## 五、第四层：WebGL2 与 GLSL 着色器——释放显卡的真正威力

全屏流体、3D 彩虹玻璃棱镜、3.2 万颗粒子和黑洞引力透镜，为什么用普通 JavaScript 画不动，但 WebGL2 能轻松跑到 60~120 FPS？

> [!NOTE]
> **给新手的最强比喻**：
> - **CPU（JavaScript）** 像 **1 位全能博士**，擅长按顺序处理复杂逻辑，但让他自己给 200 万个屏幕像素逐个上色会累死。
> - **GPU（WebGL2 / GLSL）** 像 **5000 个同时动笔的画师**，你写好一段短短的 **GLSL 着色器配方（Shader）**，5000 个核心在同一毫秒内并行算出所有 200 万个像素的颜色！

一个 WebGL2 渲染管线包含两个着色器：
- **顶点着色器（Vertex Shader）**：决定“点/三角形放在屏幕哪里”。
- **片元着色器（Fragment Shader）**：决定“屏幕上的每一个像素涂什么颜色”。

### 1. 全屏流体动力学：Ping-Pong FBO（乒乓帧缓冲）
代码位置：[fluidPrismGL.ts](../projects/neon-showcase/src/engine/fluidPrismGL.ts#L1-L179)

显卡怎么模拟像烟雾和墨水一样流动的 **Navier-Stokes（纳维-斯托克斯）流体**？
核心技巧叫 **Ping-Pong FBO（乒乓缓冲区）**：在显存里准备两张不可见的画布纹理 `A` 和 `B`：
1. 读取 `A` 里当前的速度场/染料，经过物理计算后，画到 `B` 上；
2. 把 `A` 和 `B` 的身份互换（`swap()`），下一帧反过来读 `B` 写 `A`。

每一帧我们让 GPU 连续跑完 7 个小型 Pass（通道）：

```mermaid
flowchart LR
    SPLAT["1. Splat 注入鼠标速度与彩色染料"] --> CURL["2. Curl 计算漩涡强度"]
    CURL --> VORT["3. Vorticity 强化卷曲涡流"]
    VORT --> DIV["4. Divergence 算液体压缩散度"]
    DIV --> PRES["5. Pressure 迭代 8 次消除压力"]
    PRES --> PROJ["6. Projection 扣除压力梯度"]
    PROJ --> ADV["7. Advect 随速度场推动染料流动"]
```

### 2. 无 3D 模型却有 3D 玻璃：Raymarching（光线步进）与 5 波段色散
代码位置：[DISPLAY_FRAG](../projects/neon-showcase/src/engine/fluidPrismGL.ts#L181-L550)

首屏那个可以变形的 3D 玻璃雕塑**并不是 Blender 导出的 `.glb` 模型**，而是纯靠数学公式实时渲染出来的：
- **SDF（有向距离场）**：写一个函数 `mapScene(p)`，输入空间任意一点 `p`，返回它离雕塑表面有多远（比如球体是 `length(p) - r`，圆环是 `sdTorus(p)`）。把圆环和八面体用平滑最小值函数 `smin()` 融在一起，就会产生液态玻璃融合的雕塑感！
- **滚动形态变换**：只要用 `mix(形状A, 形状B, 滚动进度)`，雕塑就能随着你往下滚动，自然地从**陀螺棱镜**变成**量子晶格**，再变成**液态磁流体球**。
- **Raymarching（光线步进）**：从眼睛朝每个像素发射一条射线，每次往前迈出 `mapScene(pos)` 这么安全的步长，最多走 48 步就能精准“撞”到物体表面（我们还加了**包围球早退优化**：射线如果根本擦不到雕塑外围的隐形大球，直接跳过 48 步循环，性能暴涨 3 倍！）。
- **5 波段物理色散**：撞到玻璃表面后，使用 GLSL 内置的斯涅尔折射函数 `refract(光线, 法线, 1.0 / IOR)`，对**红、橙、绿、青、紫 5 种不同折射率**分别算一次折射光线并叠加，白光就会在玻璃边缘自然拆解成极度逼真的彩虹棱镜！
- **Shader X-Ray 透视镜**：按住 `X` 键时，把鼠标坐标 `uMouseRaw` 传给着色器。片元着色器判断当前像素距离鼠标是否小于圆半径 `0.22`——**圆内切换渲染三平面线框 + SDF 等高线，圆外正常渲染玻璃**，这就是实时透视蓝图的秘密！

### 3. 32,768 颗粒子任意文字 3D 结晶器
代码位置：[photonFieldGL.ts](../projects/neon-showcase/src/engine/photonFieldGL.ts)

为什么 3 万多颗 3D 粒子丝毫不卡？因为 **JS 从不在每帧里遍历这 32,768 个粒子**！
1. **文字变 3D 坐标（[generateTextCloud](../projects/neon-showcase/src/engine/photonFieldGL.ts#L498-L555)）**：在内存里创建一个看不见的 2D `<canvas>`，把你输入的文字（如 `"GOOGLE"`）画成白字，调用 `ctx.getImageData()` 扫描像素，把所有白色像素的 `(x, y)` 收集起来加上一点随机深度 `z`，一次性打包成 `Float32Array` 上传到显卡显存。
2. **纯 GPU 变形动画（[PARTICLE_VERT](../projects/neon-showcase/src/engine/photonFieldGL.ts#L12-L106)）**：显卡同时存着“起点位置 `aStart`”和“目标位置 `aTarget`”。每一帧 CPU 只传一个 `0 → 1` 的小数 `uMorph`，显卡里的 32,768 个顶点自己并行算出螺旋炸裂、聚集、光标斥力与黑洞漩涡！

### 4. 四模式音频共振实验室
代码位置：[cymaticsLabGL.ts](../projects/neon-showcase/src/engine/cymaticsLabGL.ts)

在一个画布里放进 4 个片元函数，通过整数 `uMode` 瞬间切换：
- `PRISM WAVE`：3 个波源发出的正弦波叠加形成光学干涉条纹；
- `FERROFLUID`：3D 球体表面叠加强烈高频 `sin(x)*sin(y)*sin(z)` 尖刺模拟磁流体；
- `CYMATICS`：直接套用物理学家克拉尼（Chladni）的二维驻波方程 $\cos(n\pi x)\cos(m\pi y) - \cos(m\pi x)\cos(n\pi y) = 0$，把振幅接近 0 的波节线点亮；
- `KERR LENS`：利用引力偏折公式把背后的程序化星空弯折成黑洞爱因斯坦环，并用角度余弦模拟相对论多普勒聚束（一侧偏蓝、一侧偏红）。

---

## 六、第五层：Web Audio API 程序化音频合成器

代码位置：[audioSynth.ts](../projects/neon-showcase/src/engine/audioSynth.ts)

浏览器内置了一台完整的**模块化音乐合成器**！我们没有加载任何 `.mp3`，而是用代码把音频节点像插线板一样连起来：

```mermaid
flowchart LR
    OSC["Oscillator 振荡器 (发出锯齿波/正弦波)"] --> FILTER["BiquadFilter 低通滤波器 (柔化音色)"]
    FILTER --> DELAY["Delay 立体声回声延迟 (空灵氛围)"]
    FILTER --> MASTER["MasterGain 总音量"]
    DELAY --> MASTER
    MASTER --> FFT["AnalyserNode 频谱分析器 (输出 64 格音量)"]
    FFT --> OUT["扬声器输出"]
    FFT -.->|"每帧上传为 64x1 纹理"| GPU["WebGL2 着色器实时跳动"]
```

- **为什么随便点画布都很好听、绝不跑调？**
  我们在代码顶部准备了一个 **C-Lydian（利底亚）神秘科幻调式音阶表**（`LYDIAN_SCALE_HZ`），根据鼠标点击的横向位置 `nx` 挑出对应频率，用两个正弦波做 **FM 频率调制**（瞬间产生类似玻璃竖琴/水晶钟的清脆音色），再根据 `nx` 设定左右声道声像（`StereoPanner`）。
- **音画联动**：每帧调用 `analyser.getByteFrequencyData(fftBuffer)` 拿到 64 个频段的实时能量，作为一张 `64×1` 像素的灰度图上传给 WebGL2，驱动底部均衡器条纹和着色器律动！

---

## 七、给前端新手的“6 阶段手把手复刻路线图”

不要试图一口气写完整个网站！建议按**从易到难、每步都能马上看到炫酷成果**的 6 个阶段逐步攀登：

| 阶段 | 学习目标 | 动手练手小项目（建议从 100 行代码开始） | 对照本项目源码 |
| :--- | :--- | :--- | :--- |
| **第 1 阶段** | **现代 CSS 视觉质感** | 用 Vite 新建页面，做出 1 张带鼠标跟随径向光斑 + 3D 倾斜的磨砂玻璃卡片，和 1 个磁吸按钮。 | [styles.css](../projects/neon-showcase/src/styles.css)、[interactions.ts](../projects/neon-showcase/src/engine/interactions.ts) |
| **第 2 阶段** | **Canvas 2D + 游戏循环** | 写一个 `requestAnimationFrame` 循环 + `lerp` 追随光标，再挑战 50 行代码实现**二维水波点阵**和**4D 超立方体旋转**。 | [microVisuals.ts](../projects/neon-showcase/src/engine/microVisuals.ts) |
| **第 3 阶段** | **Web Audio 声音魔法** | 写一个点击页面就用 `OscillatorNode` + 利底亚音阶发声的“网页电子琴”，再接上 `AnalyserNode` 画出跳动的柱状图。 | [audioSynth.ts](../projects/neon-showcase/src/engine/audioSynth.ts) |
| **第 4 阶段** | **人生第一段 GLSL Shader** | 用 WebGL2 画一个铺满屏幕的三角形，在片元着色器里写出渐变色波纹，并把 `uTime` 和 `uMouse` 传进去互动（可先去 *The Book of Shaders* 网站边看边练）。 | [cymaticsLabGL.ts](../projects/neon-showcase/src/engine/cymaticsLabGL.ts) |
| **第 5 阶段** | **3D Raymarching 与 GPU 粒子** | 在片元着色器里写一个球体 SDF + 法线光照；再试试用离屏 Canvas 读取文字像素，把 10,000 个点画进 WebGL2。 | [photonFieldGL.ts](../projects/neon-showcase/src/engine/photonFieldGL.ts) |
| **第 6 阶段** | **多 Pass FBO 流体与全局编排** | 学习 Framebuffer 离屏渲染，实现 Ping-Pong 双缓冲，把流体、着色器、音频和 `⌘K` 状态系统通过 `state.ts` 串成一个完整作品！ | [fluidPrismGL.ts](../projects/neon-showcase/src/engine/fluidPrismGL.ts)、[main.ts](../projects/neon-showcase/src/main.ts) |

> [!TIP]
> **马上就能动手玩转这份代码的小实验**：
> 1. 打开 [state.ts](../projects/neon-showcase/src/engine/state.ts#L19-L76)，试着新增第 5 种你喜欢的气体配色（比如“氦气粉金”）。
> 2. 打开 [microVisuals.ts](../projects/neon-showcase/src/engine/microVisuals.ts#L569-L579)，把水波阻尼系数 `0.94` 改成 `0.98`，观察水波变得像无摩擦超流体一样久久不散！
> 3. 打开 [fluidPrismGL.ts](../projects/neon-showcase/src/engine/fluidPrismGL.ts#L294-L306)，把 `sdTorus` 的半径或扭曲系数 `twist` 改大，保存后 Vite 会在 50 毫秒内热更新，立刻看到 3D 棱镜的实时变化！
