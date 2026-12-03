# GOOGLE NEON Showcase (`projects/neon-showcase`)

以 Google 旗舰模型 **NEON（原子序数 10 · 光学霓虹）** 为主题的三部曲交互式网页实验，零外部 3D/音频引擎依赖，纯手写 **WebGL2 (GLSL 300 es) + Canvas 2D + Web Audio API**。

## 三个演进版本

| 版本 | 入口文件 | 定位与特点 |
| :--- | :--- | :--- |
| **Final（推荐主入口）** | `final.html` | **V1 × V2 五幕叙事融合终极版**：V2 纵深超空间开场 → 无缝冲出至 V1 5 波段色散棱镜 → 32K 光子结晶 → 4D 拓扑 + 思维树双联 → 克尔黑洞音频共振台与 `⌘K` 指令台 |
| **V1 · Vertical** | `index.html` | 竖屏全技术展示版：Navier-Stokes 实时流体、5 波段折射棱镜、X-Ray 蓝图透视镜、32K 光子、4D 超立方体、思维树、2D 波动方程、4 模式音频共振实验室 |
| **V2 · Depth** | `depth.html` | 纯 Z 轴空间纵深版：滚轮向屏幕深处推进（`000m → 1000m`）、30 步零 `atan` 光线步进隧道、2,800 道透视拉伸曲速光束、6 站台 3D 空间舱室与自动驾驶跃迁 |

## 本地运行与构建

```bash
# 在项目根目录运行
npm run dev:neon
npm run build:neon

# 或进入本目录运行
cd projects/neon-showcase
npm install
npm run dev
npm run build
```

## 核心快捷键

- **`X`（长按）**：开启实时着色器 X-Ray 蓝图透视镜
- **`⌘K` / `Ctrl+K`**：呼出光学指令台（惰性气体光谱切换、时间膨胀 `0.25× / 1× / 2.2×`、章节跃迁、超新星）
- **空白处长按 0.4s 松开**：触发引力坍缩与色散超新星冲击波
- **`Space`（仅 V2）**：开启 Hyperdrive 超光速推进

---

designed by [KJWLabs](https://kjwlabs.com)
