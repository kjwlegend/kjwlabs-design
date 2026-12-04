/**
 * Single Source of Truth for the KJW Architectural Mark geometry:
 * 3 parallel 18° slanted progressive-width architectural prism facets (Math / Light / Motion)
 * + 1 upper-right Klein Electric Blue Focal Calibration Lens Dot.
 *
 * Shared across SVG BrandMark, 3D SDF Poster Layers, Stage 07 triple bounce focus,
 * and Stage 09 -> Header 0px coordinate docking.
 */

export const MARK_VIEWBOX_W = 280;
export const MARK_VIEWBOX_H = 180;
export const MARK_SLANT_DEG = 18;
export const MARK_SLANT_RAD = (MARK_SLANT_DEG * Math.PI) / 180;
export const MARK_SLANT_TAN = Math.tan(MARK_SLANT_RAD);

export const LOGO_CENTER_Y = 0.32;
export const LOGO_SPAN_W = 3.6;
export const MARK_PX_SCALE = LOGO_SPAN_W / MARK_VIEWBOX_W;

export function markPxToWorld(px: number, py: number): [number, number] {
  return [
    (px - MARK_VIEWBOX_W / 2) * MARK_PX_SCALE,
    -(py - MARK_VIEWBOX_H / 2) * MARK_PX_SCALE + LOGO_CENTER_Y,
  ];
}

export interface PrismSpecSvg {
  id: 'math' | 'light' | 'motion';
  quad: [[number, number], [number, number], [number, number], [number, number]];
  topCenter: [number, number];
  botCenter: [number, number];
}

function makeSlantedPrism(
  id: PrismSpecSvg['id'],
  xTopLeft: number,
  yTop: number,
  width: number,
  yBot: number
): PrismSpecSvg {
  const dx = (yBot - yTop) * MARK_SLANT_TAN;
  const tl: [number, number] = [xTopLeft, yTop];
  const tr: [number, number] = [xTopLeft + width, yTop];
  const br: [number, number] = [xTopLeft + width - dx, yBot];
  const bl: [number, number] = [xTopLeft - dx, yBot];
  return {
    id,
    quad: [tl, tr, br, bl],
    topCenter: [xTopLeft + width * 0.5, yTop],
    botCenter: [xTopLeft + width * 0.5 - dx, yBot],
  };
}

export const MARK_PRISMS_SVG: [PrismSpecSvg, PrismSpecSvg, PrismSpecSvg] = [
  makeSlantedPrism('math', 62, 36, 22, 152),
  makeSlantedPrism('light', 102, 30, 34, 152),
  makeSlantedPrism('motion', 154, 24, 48, 152),
];

export const MARK_FOCAL_DOT_SVG = {
  cx: 236,
  cy: 48,
  r: 22,
};

export const MARK_PRISMS_WORLD = MARK_PRISMS_SVG.map((p) => ({
  id: p.id,
  quad: p.quad.map(([x, y]) => markPxToWorld(x, y)) as [number, number][],
  A: markPxToWorld(p.topCenter[0], p.topCenter[1]),
  B: markPxToWorld(p.botCenter[0], p.botCenter[1]),
  r: ((p.quad[1][0] - p.quad[0][0]) * 0.5) * MARK_PX_SCALE,
}));

export const MARK_FOCAL_DOT_WORLD = {
  c: markPxToWorld(MARK_FOCAL_DOT_SVG.cx, MARK_FOCAL_DOT_SVG.cy),
  r: MARK_FOCAL_DOT_SVG.r * MARK_PX_SCALE,
};
