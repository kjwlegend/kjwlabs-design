/**
 * Procedural Carved Stone Vermilion Seal Engine ("朱砂钤印").
 * Renders authentic Shoushan-stone hand-carved cinnabar chops with edge chipping,
 * hold-pressure ink saturation, and cotton-paper fiber feibai (飞白) texture.
 */

export type SealStyleId = 'zhuwen' | 'baiwen' | 'exlibris' | 'proof';

export interface SealStampOptions {
  style: SealStyleId;
  /** Physical pressing force / hold duration mapped to [0.28..1.0]. */
  strength?: number;
  /** Output CSS width in pixels on the target paper canvas. */
  sizePx?: number;
  /** Optional collector or proof serial (e.g. "N° 009"). */
  serial?: string;
  /** Deterministic seed for subtle hand-carved grain & organic tilt. */
  seed?: number;
}

function seededRand(seed: number): () => number {
  let s = (seed | 0) || 1337;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

/**
 * Stamps a hand-carved cinnabar seal centered at (cx, cy) in CSS pixels on `ctx`
 * (assumes `ctx` has already been scaled or caller passes `dpr`).
 */
export function stampArchivalSeal(
  ctx: CanvasRenderingContext2D,
  dpr: number,
  cx: number,
  cy: number,
  opts: SealStampOptions
): void {
  const size = opts.sizePx ?? 88;
  const strength = Math.max(0.28, Math.min(1.0, opts.strength ?? 0.78));
  const seed = opts.seed ?? Math.floor(Math.random() * 99999);
  const rand = seededRand(seed);

  const res = 220;
  const off = document.createElement('canvas');
  off.width = res;
  off.height = res;
  const octx = off.getContext('2d');
  if (!octx) return;

  const cinnabar = '#C93019';
  const cinnabarDeep = '#B32612';
  const pad = 16;
  const inner = res - pad * 2;

  octx.save();

  if (opts.style === 'zhuwen') {
    // 朱文印 (Relief): Vermilion hand-carved frame + vertical seal-order 重力 / 造物
    octx.strokeStyle = cinnabar;
    octx.lineWidth = 10;
    octx.lineJoin = 'round';
    octx.strokeRect(pad, pad, inner, inner);

    // Subtle inner guide rule
    octx.strokeStyle = 'rgba(201, 48, 25, 0.38)';
    octx.lineWidth = 2;
    octx.beginPath();
    octx.moveTo(res * 0.5, pad + 12);
    octx.lineTo(res * 0.5, res - pad - 12);
    octx.stroke();

    // Traditional right-to-left top-to-bottom order: right col 重力, left col 造物
    octx.fillStyle = cinnabarDeep;
    octx.font = '700 64px "Songti SC", "STSong", "Noto Serif SC", Georgia, serif';
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillText('重', res * 0.69, res * 0.34);
    octx.fillText('力', res * 0.69, res * 0.68);
    octx.fillText('造', res * 0.31, res * 0.34);
    octx.fillText('物', res * 0.31, res * 0.68);
  } else if (opts.style === 'baiwen') {
    // 白文印 (Intaglio): Solid hand-carved cinnabar stone block with crisp white characters
    octx.fillStyle = cinnabar;
    octx.beginPath();
    octx.roundRect(pad, pad, inner, inner, 6);
    octx.fill();

    // Cut white characters out so actual cotton paper shows cleanly underneath
    octx.globalCompositeOperation = 'destination-out';
    octx.fillStyle = '#000000';
    octx.font = '700 62px "Songti SC", "STSong", "Noto Serif SC", Georgia, serif';
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillText('落', res * 0.69, res * 0.34);
    octx.fillText('墨', res * 0.69, res * 0.68);
    octx.fillText('成', res * 0.31, res * 0.34);
    octx.fillText('章', res * 0.31, res * 0.68);
    octx.globalCompositeOperation = 'source-over';
  } else if (opts.style === 'exlibris') {
    // 藏书印 (Bilingual Collector's Ex-Libris): Rectangular architectural monograph chop
    const rPadX = 12;
    const rPadY = 24;
    const rw = res - rPadX * 2;
    const rh = res - rPadY * 2;

    octx.strokeStyle = cinnabar;
    octx.lineWidth = 7;
    octx.strokeRect(rPadX, rPadY, rw, rh);
    octx.lineWidth = 2;
    octx.strokeRect(rPadX + 8, rPadY + 8, rw - 16, rh - 16);

    octx.fillStyle = cinnabarDeep;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';

    octx.font = '700 17px "JetBrains Mono", monospace';
    octx.fillText('EX LIBRIS · ISSUE 09', res * 0.5, rPadY + 32);

    octx.strokeStyle = cinnabar;
    octx.lineWidth = 2;
    octx.beginPath();
    octx.moveTo(rPadX + 18, rPadY + 50);
    octx.lineTo(res - rPadX - 18, rPadY + 50);
    octx.moveTo(rPadX + 18, res - rPadY - 46);
    octx.lineTo(res - rPadX - 18, res - rPadY - 46);
    octx.stroke();

    octx.font = '700 40px "Songti SC", "STSong", "Noto Serif SC", serif';
    octx.fillText('重力造物藏书', res * 0.5, res * 0.52);

    octx.font = '700 15px "JetBrains Mono", monospace';
    octx.fillText(opts.serial ?? '2026 · N° 009', res * 0.5, res - rPadY - 26);
  } else {
    // 校样审定印 (Proofing Bench Approval Stamp)
    octx.strokeStyle = cinnabar;
    octx.lineWidth = 8;
    octx.beginPath();
    octx.arc(res * 0.5, res * 0.5, res * 0.41, 0, Math.PI * 2);
    octx.stroke();

    octx.lineWidth = 2.5;
    octx.beginPath();
    octx.arc(res * 0.5, res * 0.5, res * 0.34, 0, Math.PI * 2);
    octx.stroke();

    octx.fillStyle = cinnabarDeep;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.font = '700 15px "JetBrains Mono", monospace';
    octx.fillText('PROOF VERIFIED', res * 0.5, res * 0.33);

    octx.font = '700 38px "Songti SC", "STSong", "Noto Serif SC", serif';
    octx.fillText('校样审定', res * 0.5, res * 0.54);

    octx.font = '700 14px "JetBrains Mono", monospace';
    octx.fillText(opts.serial ?? 'GRAVITAS · 2026', res * 0.5, res * 0.72);
  }

  // Hand-carved edge chips ("残边") + cotton-paper fiber feibai ("飞白")
  octx.globalCompositeOperation = 'destination-out';
  const dryness = 1.0 - strength; // 0.0 (lush press) .. 0.72 (light crisp tap)

  // Stone perimeter micro-chips
  const chipCount = 14 + Math.floor(dryness * 18);
  for (let i = 0; i < chipCount; i++) {
    const side = Math.floor(rand() * 4);
    let px = pad;
    let py = pad;
    if (side === 0) { px = pad + rand() * inner; py = pad + (rand() - 0.5) * 8; }
    else if (side === 1) { px = pad + rand() * inner; py = res - pad + (rand() - 0.5) * 8; }
    else if (side === 2) { px = pad + (rand() - 0.5) * 8; py = pad + rand() * inner; }
    else { px = res - pad + (rand() - 0.5) * 8; py = pad + rand() * inner; }
    octx.fillStyle = `rgba(0,0,0,${(0.45 + rand() * 0.5).toFixed(2)})`;
    octx.beginPath();
    octx.ellipse(px, py, 2 + rand() * 5.5, 1.5 + rand() * 3.5, rand() * Math.PI, 0, Math.PI * 2);
    octx.fill();
  }

  // Cotton fiber paper-tooth dry speckles across interior
  const grainCount = Math.floor(140 + dryness * 520);
  for (let i = 0; i < grainCount; i++) {
    const gx = pad + rand() * inner;
    const gy = pad + rand() * inner;
    const rx = 0.7 + rand() * (1.8 + dryness * 3.2);
    const ry = 0.5 + rand() * (1.2 + dryness * 1.8);
    octx.fillStyle = `rgba(0,0,0,${(0.2 + rand() * (0.35 + dryness * 0.5)).toFixed(2)})`;
    octx.beginPath();
    octx.ellipse(gx, gy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    octx.fill();
  }

  octx.restore();

  // Composite onto target paper with multiply ink absorption & natural organic tilt
  const angleRad = ((rand() - 0.5) * 5.2 * Math.PI) / 180;
  const inkAlpha = 0.78 + strength * 0.18;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = inkAlpha;
  ctx.drawImage(off, -size * 0.5, -size * 0.5, size, size);
  ctx.restore();
}
