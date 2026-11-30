export interface ResearchProject {
  id: number;
  slug: string;
  code: string;
  title: string;
  subtitle: string;
  year: string;
  category: 'WORLD MODELS' | 'NEURAL GRAPHICS' | 'INTERPRETABILITY' | 'EMBODIED AGENTS' | 'FOUNDATION';
  uiColor: string;
  secondaryColor: string;
  wavelength: string;
  shaderMode: number;
  abstract: string;
  architecture: string;
  metrics: { value: string; label: string }[];
  keywords: string[];
}

export interface ChapterMeta {
  index: number;
  id: string;
  name: string;
  weight: number;
  accent: string;
}

/**
 * Finite 6-chapter "Architecture of Light" narrative arc (total 2200vh).
 * Every chapter deconstructs one physical phenomenon of Light through KJW Labs'
 * signature Beveled Hexagonal Optical Chamber:
 *   01 INCIDENCE -> 02 REFRACTION -> 03 SPECTRUM -> 04 INTERFERENCE -> 05 DIFFRACTION -> 06 COHERENCE
 */
export interface OpticalReelMeta {
  index: number;
  code: string;
  name: string;
  wavelength: string;
  colorA: string;
  colorB: string;
  accent: string;
  caption: string;
  telemetryLine1: string;
  telemetryLine2: string;
}

/**
 * 5 Live Procedural Optical Field Reels powering Chapter 5 (05 // DIFFRACTION).
 * Rendered dynamically into an offscreen 512x288 Live Field FBO (or swapped seamlessly
 * with any HTMLVideoElement via Chapter5OpticalArray.setVideoSource).
 */
export const OPTICAL_REELS: OpticalReelMeta[] = [
  {
    index: 0,
    code: 'REEL 01',
    name: 'SOLAR CAUSTIC',
    wavelength: '594 nm',
    colorA: '#ff9638',
    colorB: '#d93829',
    accent: '#ffb357',
    caption: 'Thermal diffusion transport — incandescent caustic currents modeled across 128 spectral bands.',
    telemetryLine1: 'SOLAR CAUSTIC FIELD',
    telemetryLine2: '594 NM · RADIATIVE TRANSPORT',
  },
  {
    index: 1,
    code: 'REEL 02',
    name: 'PRISM NEBULA',
    wavelength: '432 nm',
    colorA: '#e048ff',
    colorB: '#38e8ff',
    accent: '#d975ff',
    caption: 'Multi-slit spectral dispersion — neural wavefronts fracturing into high-order interference.',
    telemetryLine1: 'PRISM NEBULA DISPERSION',
    telemetryLine2: '432 NM · CHROMATIC WAVEFRONT',
  },
  {
    index: 2,
    code: 'REEL 03',
    name: 'CHERENKOV PULSE',
    wavelength: '468 nm',
    colorA: '#3d8bff',
    colorB: '#48f0ff',
    accent: '#5be3ff',
    caption: 'Relativistic phase velocity — coherent Cherenkov shockwaves radiating through latent space.',
    telemetryLine1: 'CHERENKOV PHASE SHOCK',
    telemetryLine2: '468 NM · COHERENT RADIATION',
  },
  {
    index: 3,
    code: 'REEL 04',
    name: 'EMERALD MATRIX',
    wavelength: '526 nm',
    colorA: '#2ee89e',
    colorB: '#b9f248',
    accent: '#50e3c2',
    caption: 'Mechanistic circuit tomography — sparse autoencoder activations mapping monosemantic paths.',
    telemetryLine1: 'EMERALD CIRCUIT FIELD',
    telemetryLine2: '526 NM · SPARSE TOMOGRAPHY',
  },
  {
    index: 4,
    code: 'REEL 05',
    name: 'ECLIPSE CORONA',
    wavelength: '562 nm',
    colorA: '#f6d285',
    colorB: '#8e6bff',
    accent: '#f5ca7a',
    caption: 'Gravitational lensing geometry — curved geodesic light paths around high-density attractors.',
    telemetryLine1: 'ECLIPSE CORONA LENS',
    telemetryLine2: '562 NM · GEODESIC CONVERGENCE',
  },
];

export const CHAPTERS: ChapterMeta[] = [
  { index: 0, id: 'incidence', name: 'INCIDENCE', weight: 360, accent: '#50e3c2' },
  { index: 1, id: 'refraction', name: 'REFRACTION', weight: 150, accent: '#62b6ff' },
  { index: 2, id: 'spectrum', name: 'SPECTRUM', weight: 980, accent: '#7c90ff' },
  { index: 3, id: 'interference', name: 'INTERFERENCE', weight: 240, accent: '#4fd1ff' },
  { index: 4, id: 'diffraction', name: 'DIFFRACTION', weight: 260, accent: '#ffb357' },
  { index: 5, id: 'coherence', name: 'COHERENCE', weight: 280, accent: '#8e84ff' },
];

export const RESEARCH_PROJECTS: ResearchProject[] = [
  {
    id: 0,
    slug: 'aether-7',
    code: 'EXP // 01',
    title: 'AETHER-7',
    subtitle: '4D SPATIAL WORLD SIMULATOR',
    year: '2026',
    category: 'WORLD MODELS',
    uiColor: '#4fd1ff',
    secondaryColor: '#3b82f6',
    wavelength: '472 nm',
    shaderMode: 0,
    abstract:
      'A continuous 4D physical world simulator capable of forecasting fluid dynamics, optical scattering, and rigid-body collisions 120 steps ahead from a single sparse observation frame.',
    architecture: 'SPATIOTEMPORAL DIFFUSION TRANSFORMER · 48B PARAMS · LATENT PDE INTEGRATOR',
    metrics: [
      { value: '60 FPS', label: 'LATENT ROLLOUT' },
      { value: '48B', label: 'ACTIVE WEIGHTS' },
      { value: '0.94', label: 'PHYSICAL FIDELITY' },
      { value: '120×', label: 'VS CLASSICAL FEM' },
    ],
    keywords: ['world', 'physics', 'simulation', '4d', 'video', 'spatial', 'aether'],
  },
  {
    id: 1,
    slug: 'prism-diffusion',
    code: 'EXP // 02',
    title: 'PRISM DIFFUSION',
    subtitle: 'SPECTRAL NEURAL LIGHT TRANSPORT',
    year: '2026',
    category: 'NEURAL GRAPHICS',
    uiColor: '#9d7bff',
    secondaryColor: '#50e3c2',
    wavelength: '428 nm',
    shaderMode: 1,
    abstract:
      'Real-time neural radiance transport predicting dispersive caustics, subsurface translucency, and multi-bounce spectral interference in under 1.2 milliseconds per frame.',
    architecture: 'NEURAL RADIANCE CACHING · WAVELENGTH-CONDITIONED HASH GRID · WEBGL2',
    metrics: [
      { value: '1.1 ms', label: 'FRAME LATENCY' },
      { value: '32 BAND', label: 'SPECTRAL BASIS' },
      { value: '4K', label: 'REALTIME OUTPUT' },
      { value: '99.2%', label: 'PATH-TRACE PARITY' },
    ],
    keywords: ['graphics', 'rendering', 'shader', 'caustics', 'optics', 'prism', 'light'],
  },
  {
    id: 2,
    slug: 'synapse-atlas',
    code: 'EXP // 03',
    title: 'SYNAPSE ATLAS',
    subtitle: 'MECHANISTIC CIRCUIT TOPOLOGY',
    year: '2025',
    category: 'INTERPRETABILITY',
    uiColor: '#50e3c2',
    secondaryColor: '#4a8fe7',
    wavelength: '504 nm',
    shaderMode: 2,
    abstract:
      'Interactive 3D cartography of monosemantic circuits extracted via billion-feature sparse autoencoders, revealing how reasoning manifolds fold during chain-of-thought synthesis.',
    architecture: 'TOPK SPARSE AUTOENCODER · CAUSAL CIRCUIT ATTRIBUTION · HYPERBOLIC LAYOUT',
    metrics: [
      { value: '1.2M', label: 'MAPPED FEATURES' },
      { value: '84.7%', label: 'CIRCUIT COVERAGE' },
      { value: '128K', label: 'CONTEXT PROBE' },
      { value: 'OPEN', label: 'WEIGHT RELEASE' },
    ],
    keywords: ['interpretability', 'circuits', 'transformer', 'sparse', 'atlas', 'explainability'],
  },
  {
    id: 3,
    slug: 'kinetic-mind',
    code: 'EXP // 04',
    title: 'KINETIC MIND',
    subtitle: 'LATENT WHOLE-BODY CONTROL',
    year: '2026',
    category: 'EMBODIED AGENTS',
    uiColor: '#34d399',
    secondaryColor: '#06b6d4',
    wavelength: '524 nm',
    shaderMode: 3,
    abstract:
      'Zero-shot dexterous manipulation and dynamic locomotion synthesized through a continuous Riemannian action manifold, transferring seamlessly from GPU simulation to physical robotics.',
    architecture: 'FLOW-MATCHING POLICY · PROPRIOCEPTIVE TOKENIZER · 500HZ CONTROL LOOP',
    metrics: [
      { value: '500 Hz', label: 'TORQUE CONTROL' },
      { value: '0-SHOT', label: 'SIM-TO-REAL' },
      { value: '42 DOF', label: 'COUPLED JOINTS' },
      { value: '96.4%', label: 'RECOVERY RATE' },
    ],
    keywords: ['robotics', 'embodied', 'agent', 'control', 'manipulation', 'kinetic', 'motion'],
  },
  {
    id: 4,
    slug: 'echo-latent',
    code: 'EXP // 05',
    title: 'ECHO LATENT',
    subtitle: 'ACOUSTIC FIELD SYNTHESIS',
    year: '2025',
    category: 'FOUNDATION',
    uiColor: '#7b8cff',
    secondaryColor: '#c084fc',
    wavelength: '442 nm',
    shaderMode: 4,
    abstract:
      'Physically grounded neural acoustics model that synthesizes 3D ambisonic soundscapes conditioned on room geometry, material absorption spectra, and real-time semantic intent.',
    architecture: 'NEURAL IMPULSE RESPONSE · CONTINUOUS WAVELET FLOW · AMBISONIC 3RD ORDER',
    metrics: [
      { value: '48 kHz', label: 'NATIVE STREAM' },
      { value: '16 CH', label: 'SPATIAL FIELD' },
      { value: '14 ms', label: 'SYNTH LATENCY' },
      { value: '3D', label: 'GEOMETRY AWARE' },
    ],
    keywords: ['audio', 'sound', 'acoustics', 'spatial', 'music', 'echo', 'foundation'],
  },
  {
    id: 5,
    slug: 'helios-reasoner',
    code: 'EXP // 06',
    title: 'HELIOS REASONER',
    subtitle: 'NEURO-SYMBOLIC GEOMETRY PROVER',
    year: '2026',
    category: 'FOUNDATION',
    uiColor: '#60a5fa',
    secondaryColor: '#50e3c2',
    wavelength: '462 nm',
    shaderMode: 5,
    abstract:
      'Hybrid neuro-symbolic architecture coupling latent test-time search with formal Lean verification, discovering concise proofs for Olympiad-grade geometry and topology conjectures.',
    architecture: 'MONTE-CARLO LATENT TREE SEARCH · FORMAL KERNEL VERIFIER · TEST-TIME COMPUTE',
    metrics: [
      { value: '94.1%', label: 'FORMAL BENCH' },
      { value: '100%', label: 'VERIFIED STEPS' },
      { value: '18×', label: 'PROOF COMPACTION' },
      { value: 'LEAN4', label: 'PROOF ENGINE' },
    ],
    keywords: ['reasoning', 'math', 'proof', 'symbolic', 'llm', 'foundation', 'helios'],
  },
  {
    id: 6,
    slug: 'vortex-fields',
    code: 'EXP // 07',
    title: 'VORTEX FIELDS',
    subtitle: 'DIFFERENTIABLE NEURAL CFD',
    year: '2025',
    category: 'NEURAL GRAPHICS',
    uiColor: '#a78bfa',
    secondaryColor: '#38bdf8',
    wavelength: '416 nm',
    shaderMode: 6,
    abstract:
      'Fourier-neural operator surrogate solving high-Reynolds turbulent Navier-Stokes equations end-to-end differentiably for interactive aerodynamic design and real-time plasma visuals.',
    architecture: 'SPHERICAL FOURIER NEURAL OPERATOR · MULTI-SCALE VORTICITY LOSS · FP16',
    metrics: [
      { value: '1000×', label: 'SOLVER SPEEDUP' },
      { value: 'Re 10⁵', label: 'TURBULENCE REGIME' },
      { value: 'DIFF', label: 'INVERSE DESIGN' },
      { value: '0.8 ms', label: 'STEP TIME' },
    ],
    keywords: ['fluid', 'cfd', 'vortex', 'navier', 'physics', 'graphics', 'turbulence'],
  },
  {
    id: 7,
    slug: 'polyglot-core',
    code: 'EXP // 08',
    title: 'POLYGLOT CORE',
    subtitle: 'CROSS-SENSORY ALIGNMENT SPACE',
    year: '2026',
    category: 'INTERPRETABILITY',
    uiColor: '#f5b96b',
    secondaryColor: '#50e3c2',
    wavelength: '576 nm',
    shaderMode: 7,
    abstract:
      'A unified hyperspherical representation aligning vision, tactile force maps, spatial audio, and symbolic code into a single invertible geometry with zero modality collapse.',
    architecture: 'HYPERSPHERICAL CONTRASTIVE FLOW · MODALITY-AGNOSTIC ROUTER · 6 MODALITIES',
    metrics: [
      { value: '6 MOD', label: 'UNIFIED SPACE' },
      { value: '0.02', label: 'ALIGNMENT DRIFT' },
      { value: '8192 D', label: 'MANIFOLD DIM' },
      { value: '98.1%', label: 'CROSS RETRIEVAL' },
    ],
    keywords: ['multimodal', 'alignment', 'vision', 'tactile', 'representation', 'polyglot'],
  },
];
