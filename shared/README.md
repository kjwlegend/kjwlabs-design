# Shared Assets & Utilities (`shared/`)

此目录预留给未来跨多个 Web 探索项目复用的底层模块，建议按领域划分：

- `shared/shaders/` — 可复用的 GLSL 着色器片段（噪声、SDF 原语、ACES 色调映射、色散折射）
- `shared/audio/` — Web Audio 程序化合成器预设与 FFT 工具
- `shared/math/` — 4D 矩阵、弹簧物理（Lerp / Spring）、缓动函数
- `shared/styles/` — 公共排版 token 与基础样式重置

> 当某个探索中的模块在第 2 个项目中被再次需要时，再将其抽离到此处，避免过早抽象。
