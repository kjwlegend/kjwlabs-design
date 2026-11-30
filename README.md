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
│   └── kjw-labs/                 # 02 · KJW Labs 前沿 AI 研究实验室（「光之建筑学」6 章节 3D 官网）
├── shared/                       # 未来跨项目复用的 GLSL 着色器、音频引擎与数学工具
└── docs/                         # 技术拆解教程、架构笔记与性能优化复盘
    └── neon-frontend-tutorial.md # NEON 零基础全栈技术拆解指南
```

---

## 探索作品索引

| # | 项目 | 目录 | 核心技术栈 | 状态 |
| :---: | :--- | :--- | :--- | :---: |
| **01** | **Google NEON Showcase** | [`projects/neon-showcase/`](./projects/neon-showcase/) | Vite · TypeScript · WebGL2 (GLSL 300 es) · Navier-Stokes 流体 · 3D Raymarching · 32K GPU 粒子 · Web Audio 合成器 | ✅ 完成（含 V1 / V2 / Final） |
| **02** | **KJW Labs** | [`projects/kjw-labs/`](./projects/kjw-labs/) | Vite · TypeScript · Three.js · 4 模态空间领域遮罩 · 360° 3D 螺旋公转 · 5 层实时光场 FBO 与 20K 散景粒子 · 独立单文件 `dist` | ✅ V3 阶段完成（弹窗待二期精修） |

---

## 快速启动

在仓库根目录可直接通过统一脚本启动或构建任意子项目：

```bash
# 启动 Google NEON（V1: / · V2: /depth.html · Final: /final.html）
npm run dev:neon

# 构建 Google NEON 生产包
npm run build:neon

# 启动 KJW Labs
npm run dev:kjw

# 构建 KJW Labs 生产包
npm run build:kjw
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
