import { SectionDiagramSpec } from '../content/projectsData';
import { clamp, escapeHtml, prefersReducedMotion } from '../utils/dom';

/**
 * Renders a Swiss monochrome architectural section drawing SVG enhanced with:
 * 1) Scroll-triggered architectural drafting lofting sequence (stroke-dashoffset draw-in)
 * 2) Precision cursor crosshair reading calibrated elevation (+m), span (m), and spatial zone
 */
export function renderSectionDiagramSvg(spec: SectionDiagramSpec, uid: string): string {
  const hatchId = `earth-hatch-${escapeHtml(uid)}`;
  const arrowId = `light-arrow-${escapeHtml(uid)}`;

  const fills = (spec.structureFillPaths ?? [])
    .map((d) => `<path d="${escapeHtml(d)}" class="sec-poche" />`)
    .join('');

  const outlines = spec.structureOutlinePaths
    .map((d) => `<path d="${escapeHtml(d)}" class="sec-outline sec-loft-primary" />`)
    .join('');

  const details = (spec.fineDetailPaths ?? [])
    .map((d) => `<path d="${escapeHtml(d)}" class="sec-fine sec-loft-detail" />`)
    .join('');

  const water = spec.waterLine
    ? `
      <line x1="${spec.waterLine.x1}" y1="${spec.waterLine.y}" x2="${spec.waterLine.x2}" y2="${spec.waterLine.y}" class="sec-water-line sec-loft-detail" />
      <line x1="${spec.waterLine.x1 + 18}" y1="${spec.waterLine.y + 4}" x2="${spec.waterLine.x2 - 22}" y2="${spec.waterLine.y + 4}" class="sec-water-ripple" />
      <text x="${(spec.waterLine.x1 + spec.waterLine.x2) / 2}" y="${spec.waterLine.y + 15}" text-anchor="middle" class="sec-micro-label">${escapeHtml(spec.waterLine.label)}</text>
    `
    : '';

  const rays = spec.daylightRays
    .map(
      (r) =>
        `<line x1="${r.x1}" y1="${r.y1}" x2="${r.x2}" y2="${r.y2}" class="sec-daylight-ray sec-loft-ray" marker-end="url(#${arrowId})" />`
    )
    .join('');

  const datums = spec.datums
    .map((d) => {
      const isLeft = d.side !== 'right';
      const xStart = isLeft ? 16 : 698;
      const xEnd = isLeft ? 210 : 864;
      const textX = isLeft ? 18 : 862;
      const anchor = isLeft ? 'start' : 'end';
      const triX = isLeft ? 24 : 856;
      return `
        <line x1="${xStart}" y1="${d.y}" x2="${xEnd}" y2="${d.y}" class="sec-datum-line" />
        <polygon points="${triX},${d.y} ${triX - 3.5},${d.y - 6} ${triX + 3.5},${d.y - 6}" class="sec-datum-mark" />
        <text x="${textX}" y="${d.y - 4}" text-anchor="${anchor}" class="sec-datum-label">${escapeHtml(d.label)}</text>
      `;
    })
    .join('');

  const figures = spec.figures
    .map((f) => {
      const h = f.height ?? 18;
      const headR = Math.max(1.4, h * 0.095);
      const bodyH = h - headR * 2.2;
      const shoulderW = h * 0.24;
      const footW = h * 0.16;
      const headCy = f.y - h + headR;
      const shoulderY = f.y - bodyH;
      return `
        <g class="sec-human-figure" aria-label="1.75m 建筑人物尺度参照">
          <circle cx="${f.x}" cy="${headCy.toFixed(1)}" r="${headR.toFixed(1)}" />
          <path d="M${(f.x - shoulderW).toFixed(1)},${shoulderY.toFixed(1)} L${(f.x + shoulderW).toFixed(1)},${shoulderY.toFixed(1)} L${(f.x + footW).toFixed(1)},${f.y} L${(f.x - footW).toFixed(1)},${f.y} Z" />
        </g>
      `;
    })
    .join('');

  return `
    <figure class="monograph-section-plate">
      <div class="section-plate-header">
        <div class="section-plate-code-group">
          <span class="mono-tag">${escapeHtml(spec.code)}</span>
          <span class="section-plate-title">${escapeHtml(spec.titleZh)} · ${escapeHtml(spec.titleEn)}</span>
        </div>
        <div class="section-plate-specs">
          <span>比例 ${escapeHtml(spec.scale)}</span>
          <span class="spec-sep">/</span>
          <span>${escapeHtml(spec.spanAnnotation)}</span>
        </div>
      </div>

      <div class="section-svg-frame" data-loft-state="pending">
        <div class="section-crosshair-hud mono-num" aria-hidden="true">
          <span class="hud-item">EL <strong class="hud-elev">±0.00 m</strong></span>
          <span class="hud-sep">·</span>
          <span class="hud-item">SPAN <strong class="hud-span">0.0 m</strong></span>
          <span class="hud-sep">·</span>
          <span class="hud-zone">光标移入剖面图读取实时标高与空间坐标</span>
        </div>

        <svg
          class="architectural-section-svg"
          viewBox="0 0 880 330"
          role="img"
          aria-label="${escapeHtml(spec.titleZh)} ${escapeHtml(spec.titleEn)} 建筑剖面图"
        >
          <defs>
            <pattern id="${hatchId}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(23,22,20,0.16)" stroke-width="0.8" />
            </pattern>
            <marker id="${arrowId}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M1,1.5 L7,4 L1,6.5" fill="none" stroke="rgba(23,22,20,0.68)" stroke-width="1" />
            </marker>
          </defs>

          <!-- Structural column reference ticks -->
          <g class="sec-grid-ticks" aria-hidden="true">
            <line x1="160" y1="18" x2="160" y2="318" />
            <line x1="340" y1="18" x2="340" y2="318" />
            <line x1="520" y1="18" x2="520" y2="318" />
            <line x1="700" y1="18" x2="700" y2="318" />
          </g>

          <!-- Earth cut hatch polygon -->
          <polygon points="${escapeHtml(spec.groundPolygon)}" fill="url(#${hatchId})" class="sec-ground-fill" />
          <polyline points="${escapeHtml(spec.groundPolygon)}" class="sec-ground-line sec-loft-ground" />

          ${water}
          ${fills}
          ${details}
          ${outlines}
          ${rays}
          ${figures}
          ${datums}

          <!-- Live Architectural Drafting Crosshair -->
          <g class="sec-crosshair-overlay" aria-hidden="true">
            <line class="sec-xhair-h" x1="14" y1="0" x2="866" y2="0" />
            <line class="sec-xhair-v" x1="0" y1="14" x2="0" y2="318" />
            <circle class="sec-xhair-dot" cx="0" cy="0" r="2.6" />
          </g>

          <!-- Scale & North/Light Key -->
          <g transform="translate(20, 20)" class="sec-scale-key">
            <line x1="0" y1="8" x2="60" y2="8" />
            <line x1="0" y1="4" x2="0" y2="12" />
            <line x1="30" y1="5" x2="30" y2="11" />
            <line x1="60" y1="4" x2="60" y2="12" />
            <text x="68" y="11" class="sec-micro-label">0 — 5 — 10m · SCALE ${escapeHtml(spec.scale)} · 1.75m SCALE FIGURE</text>
          </g>
        </svg>
      </div>

      <figcaption class="section-plate-caption">${escapeHtml(spec.caption)}</figcaption>
    </figure>
  `;
}

/**
 * Piecewise-linear elevation interpolation across the section's printed datum markers
 * so crosshair readouts always align to the exact millimeter with drawn elevation tags.
 */
function interpolateElevationMeters(spec: SectionDiagramSpec, svgY: number): number {
  const sorted = [...spec.datums].sort((a, b) => a.y - b.y);
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0].elevMeters;

  if (svgY <= sorted[0].y) {
    const p0 = sorted[0];
    const p1 = sorted[1];
    const slope = (p1.elevMeters - p0.elevMeters) / Math.max(1, p1.y - p0.y);
    return p0.elevMeters + slope * (svgY - p0.y);
  }
  const last = sorted[sorted.length - 1];
  const prev = sorted[sorted.length - 2];
  if (svgY >= last.y) {
    const slope = (last.elevMeters - prev.elevMeters) / Math.max(1, last.y - prev.y);
    return last.elevMeters + slope * (svgY - last.y);
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (svgY >= a.y && svgY <= b.y) {
      const t = (svgY - a.y) / Math.max(0.001, b.y - a.y);
      return a.elevMeters + (b.elevMeters - a.elevMeters) * t;
    }
  }
  return 0;
}

/**
 * Attaches IntersectionObserver architectural line lofting and live crosshair telemetry
 * to a freshly rendered section diagram plate. Returns a cleanup callback.
 */
export function attachSectionPlateInteractions(
  container: HTMLElement,
  spec: SectionDiagramSpec
): () => void {
  const frame = container.querySelector<HTMLElement>('.section-svg-frame');
  const svg = container.querySelector<SVGSVGElement>('.architectural-section-svg');
  if (!frame || !svg) return () => {};

  const hud = frame.querySelector<HTMLElement>('.section-crosshair-hud');
  const elevEl = frame.querySelector<HTMLElement>('.hud-elev');
  const spanEl = frame.querySelector<HTMLElement>('.hud-span');
  const zoneEl = frame.querySelector<HTMLElement>('.hud-zone');
  const xhairGroup = svg.querySelector<SVGGElement>('.sec-crosshair-overlay');
  const xhairH = svg.querySelector<SVGLineElement>('.sec-xhair-h');
  const xhairV = svg.querySelector<SVGLineElement>('.sec-xhair-v');
  const xhairDot = svg.querySelector<SVGCircleElement>('.sec-xhair-dot');

  // 1. Prepare stroke-dashoffset for architectural drafting lofting
  const loftPaths = Array.from(
    svg.querySelectorAll<SVGGeometryElement>(
      '.sec-loft-ground, .sec-loft-primary, .sec-loft-detail, .sec-loft-ray'
    )
  );

  if (!prefersReducedMotion()) {
    loftPaths.forEach((el) => {
      try {
        const len = el.getTotalLength();
        if (len > 0) {
          el.style.strokeDasharray = `${len.toFixed(1)}`;
          el.style.strokeDashoffset = `${len.toFixed(1)}`;
        }
      } catch {
        // Ignore unmeasurable geometry elements
      }
    });
  } else {
    frame.dataset.loftState = 'drawn';
  }

  let io: IntersectionObserver | null = null;
  const triggerLoft = () => {
    if (frame.dataset.loftState === 'drawn') return;
    frame.dataset.loftState = 'drawn';
    loftPaths.forEach((el) => {
      el.style.strokeDashoffset = '0';
    });
  };

  if (!prefersReducedMotion() && typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          window.requestAnimationFrame(triggerLoft);
          io?.disconnect();
        }
      },
      { threshold: 0.18 }
    );
    io.observe(frame);
  } else {
    triggerLoft();
  }

  // 2. Live Architectural Crosshair Telemetry
  const onPointerMove = (e: PointerEvent) => {
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const svgX = clamp(((e.clientX - rect.left) / rect.width) * 880, 14, 866);
    const svgY = clamp(((e.clientY - rect.top) / rect.height) * 330, 14, 318);

    xhairGroup?.classList.add('is-active');
    hud?.classList.add('is-active');

    xhairH?.setAttribute('y1', svgY.toFixed(1));
    xhairH?.setAttribute('y2', svgY.toFixed(1));
    xhairV?.setAttribute('x1', svgX.toFixed(1));
    xhairV?.setAttribute('x2', svgX.toFixed(1));
    xhairDot?.setAttribute('cx', svgX.toFixed(1));
    xhairDot?.setAttribute('cy', svgY.toFixed(1));

    const elevM = interpolateElevationMeters(spec, svgY);
    const spanM = (svgX - spec.originX) * spec.metersPerUnitX;

    if (elevEl) {
      const sign = Math.abs(elevM) < 0.01 ? '±' : elevM > 0 ? '+' : '';
      elevEl.textContent = `${sign}${elevM.toFixed(2)} m`;
    }
    if (spanEl) {
      spanEl.textContent = `${spanM >= 0 ? '' : ''}${spanM.toFixed(1)} m`;
    }
    if (zoneEl) {
      const matchZone = spec.zones.find(
        (z) => svgX >= z.xMin && svgX <= z.xMax && svgY >= z.yMin && svgY <= z.yMax
      );
      zoneEl.textContent = matchZone
        ? `${matchZone.nameZh} · ${matchZone.nameEn}`
        : `${spec.titleZh}`;
    }
  };

  const onPointerLeave = () => {
    xhairGroup?.classList.remove('is-active');
    hud?.classList.remove('is-active');
    if (zoneEl) {
      zoneEl.textContent = '光标移入剖面图读取实时标高与空间坐标';
    }
  };

  svg.addEventListener('pointermove', onPointerMove, { passive: true });
  svg.addEventListener('pointerleave', onPointerLeave);

  return () => {
    io?.disconnect();
    svg.removeEventListener('pointermove', onPointerMove);
    svg.removeEventListener('pointerleave', onPointerLeave);
  };
}
