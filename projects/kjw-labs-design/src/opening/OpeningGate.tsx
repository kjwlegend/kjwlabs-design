import React, { useEffect, useRef, useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import { COPY, Lang } from '../i18n';

interface OpeningGateProps {
  lang: Lang;
  getCaretRect: () => DOMRect | null;
  onStart: () => void;
  onDone: () => void;
}

const NODE_COUNT = 132;
const KLEIN_RGB = [36, 87, 255] as const;
const KLEIN_STR = KLEIN_RGB.join(',');
const WHITE_RGB = [238, 241, 246] as const;
const COMET_STR = '92,155,255';
const BLUR_DOWNSCALE = 2.6;
const COMET_COUNT = 9;
const COMET_SPEED = 2.4;
const COMET_TAIL = 1.5;

const clamp01 = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const inv = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const eio2 = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const ein3 = (x: number) => x * x * x;
const smooth = (x: number) => x * x * (3 - 2 * x);
const mixRgb = (a: readonly number[], b: readonly number[], t: number) =>
  a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',');

interface SphereNode {
  x: number;
  y: number;
  z: number;
  lag: number;
  accent: boolean;
}

function buildGabrielPolyhedron(): { nodes: SphereNode[]; edges: [number, number][] } {
  let s = 24577;
  const rand = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967295;
  };

  const nodes: SphereNode[] = Array.from({ length: NODE_COUNT }, (_, n) => {
    const y = 1 - (2 * (n + 0.5)) / NODE_COUNT;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = n * 2.399963;
    const jitter = 1 + (rand() - 0.5) * 0.08;
    return {
      x: Math.cos(a) * r * jitter,
      y: y * jitter,
      z: Math.sin(a) * r * jitter,
      lag: rand(),
      accent: rand() < 0.07,
    };
  });

  const dist2 = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
    (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;

  // Gabriel graph skeleton: connect (i, j) iff no third node lies inside their diametral sphere
  const edges: [number, number][] = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const d2 = dist2(nodes[i], nodes[j]);
      if (d2 > 0.96) continue;
      const mid = {
        x: (nodes[i].x + nodes[j].x) * 0.5,
        y: (nodes[i].y + nodes[j].y) * 0.5,
        z: (nodes[i].z + nodes[j].z) * 0.5,
      };
      const rad2 = d2 * 0.25;
      let ok = true;
      for (let k = 0; k < nodes.length; k++) {
        if (k !== i && k !== j && dist2(nodes[k], mid) < rad2) {
          ok = false;
          break;
        }
      }
      if (ok) edges.push([i, j]);
    }
  }
  return { nodes, edges };
}

function walkGraphPath(nodes: SphereNode[], adj: number[][], start: number): number[] {
  const path = [start];
  for (let step = 0; step < 5; step++) {
    const cur = nodes[path[path.length - 1]];
    const prev = path.length > 1 ? nodes[path[path.length - 2]] : null;
    const cands = adj[path[path.length - 1]]
      .filter((idx) => !path.includes(idx))
      .map((idx) => {
        const nxt = nodes[idx];
        const align = prev
          ? (cur.x - prev.x) * (nxt.x - cur.x) +
            (cur.y - prev.y) * (nxt.y - cur.y) +
            (cur.z - prev.z) * (nxt.z - cur.z)
          : 0;
        return [idx, align + Math.random() * 0.02] as const;
      })
      .sort((a, b) => b[1] - a[1]);
    if (!cands.length) break;
    path.push(cands[0][0]);
  }
  return path;
}

export const OpeningGate: React.FC<OpeningGateProps> = ({
  lang,
  getCaretRect,
  onStart,
  onDone,
}) => {
  const copy = COPY[lang].gate;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const caretRef = useRef(getCaretRect);
  const onDoneRef = useRef(onDone);
  caretRef.current = getCaretRect;
  onDoneRef.current = onDone;

  const ctrlRef = useRef<{
    begin: () => boolean;
    nudge: () => boolean;
    move: (nx: number, ny: number) => void;
    leave: () => void;
  } | null>(null);

  const [phase, setPhase] = useState<'idle' | 'gather' | 'clear'>('idle');
  const [nudgeCount, setNudgeCount] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const bokehCanvas = document.createElement('canvas');
    const bokehCtx = bokehCanvas.getContext('2d');
    if (!ctx || !bokehCtx) return;

    const { nodes, edges } = buildGabrielPolyhedron();
    const adj: number[][] = nodes.map(() => []);
    for (const [a, b] of edges) {
      adj[a].push(b);
      adj[b].push(a);
    }

    let disposed = false;
    let gatherStart: number | null = null;
    let lastNudge = -1e9;
    let cleared = false;
    let finished = false;
    let rafId = 0;

    let W = window.innerWidth;
    let H = window.innerHeight;
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    const startMs = performance.now();
    let prevMs = startMs;
    let spinAngle = 0;
    let hoverHeat = 0;
    const pointer = { x: 0, y: 0, inside: false };
    const smoothPtr = { x: 0, y: 0 };

    const projected = nodes.map(() => ({ x: 0, y: 0, d: 0, k: 0 }));
    const comets: { path: number[] | null; born: number }[] = Array.from({ length: COMET_COUNT }, (_, i) => ({
      path: null,
      born: 0.2 + i * 0.4,
    }));

    const pickFrontNode = () => {
      const front = projected
        .map((p, idx) => [idx, Math.hypot(p.x - W * 0.5, p.y - H * 0.5)] as const)
        .filter(([idx]) => projected[idx].d > 0.75)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 24);
      return front.length ? front[Math.floor(Math.random() * front.length)][0] : Math.floor(Math.random() * nodes.length);
    };

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      bokehCanvas.width = Math.ceil(W / BLUR_DOWNSCALE);
      bokehCanvas.height = Math.ceil(H / BLUR_DOWNSCALE);
    };
    resize();
    window.addEventListener('resize', resize);

    const makeBatch = () => {
      const buckets = new Map<string, { c: CanvasRenderingContext2D; width: number; style: string; pts: number[] }>();
      const push = (
        c: CanvasRenderingContext2D,
        width: number,
        rgb: string,
        alpha: number,
        ...coords: number[]
      ) => {
        if (alpha < 0.004) return;
        const qAlpha = Math.round(Math.sqrt(Math.min(1, alpha)) * 40) ** 2 / 1600;
        const qWidth = Math.round(width * 4) / 4;
        const key = `${c === ctx ? 0 : 1}|${qWidth}|${rgb}|${qAlpha}`;
        let b = buckets.get(key);
        if (!b) {
          b = { c, width: qWidth, style: `rgba(${rgb},${qAlpha})`, pts: [] };
          buckets.set(key, b);
        }
        b.pts.push(...coords);
      };
      return {
        line: (
          c: CanvasRenderingContext2D,
          a: { x: number; y: number },
          b: { x: number; y: number },
          w: number,
          rgb: string,
          al: number
        ) => push(c, w, rgb, al, a.x, a.y, b.x, b.y),
        dot: (c: CanvasRenderingContext2D, p: { x: number; y: number }, r: number, rgb: string, al: number) =>
          push(c, r, rgb, al, p.x, p.y),
        flushStrokes() {
          for (const b of buckets.values()) {
            b.c.lineWidth = b.width;
            b.c.strokeStyle = b.style;
            b.c.beginPath();
            for (let i = 0; i < b.pts.length; i += 4) {
              b.c.moveTo(b.pts[i], b.pts[i + 1]);
              b.c.lineTo(b.pts[i + 2], b.pts[i + 3]);
            }
            b.c.stroke();
          }
          buckets.clear();
        },
        flushDots() {
          for (const b of buckets.values()) {
            b.c.fillStyle = b.style;
            b.c.beginPath();
            for (let i = 0; i < b.pts.length; i += 2) {
              b.c.moveTo(b.pts[i] + b.width, b.pts[i + 1]);
              b.c.arc(b.pts[i], b.pts[i + 1], b.width, 0, Math.PI * 2);
            }
            b.c.fill();
          }
          buckets.clear();
        },
      };
    };

    const edgeBatch = makeBatch();
    const dotBatch = makeBatch();
    const glowBatch = makeBatch();

    const frame = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(frame);

      const dt = Math.min(0.05, (now - prevMs) / 1000);
      prevMs = now;
      const t = (now - startMs) / 1000;
      const g = gatherStart === null ? -1 : (now - gatherStart) / 1000;

      if (g >= 1.0 && !cleared) {
        cleared = true;
        setPhase('clear');
      }
      if (g >= 1.45 && !finished) {
        finished = true;
        onDoneRef.current();
        return;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      bokehCtx.setTransform(1 / BLUR_DOWNSCALE, 0, 0, 1 / BLUR_DOWNSCALE, 0, 0);
      bokehCtx.clearRect(0, 0, W, H);

      const radius = Math.min(W, H) * (W < 600 ? 0.34 : 0.27) * (1 + 0.012 * Math.sin(t * 1.3));
      const cx = W * 0.5;
      const cy = H * 0.5;
      const fov = radius * 3.2;

      const hoverIn = pointer.inside && Math.hypot(pointer.x * W * 0.5, pointer.y * H * 0.5) < radius * 1.1 ? 1 : 0;
      const nudgeHot = Math.max(0, 1 - (now - lastNudge) / 900);
      hoverHeat += (Math.max(hoverIn, nudgeHot) - hoverHeat) * (1 - Math.exp(-dt / 0.15));

      spinAngle += dt * (0.16 + 0.3 * hoverHeat) * (g < 0 ? 1 : 1 + 6 * inv(g, 0, 0.6));
      smoothPtr.x += (pointer.x - smoothPtr.x) * 0.05;
      smoothPtr.y += (pointer.y - smoothPtr.y) * 0.05;

      const cyaw = Math.cos(spinAngle + smoothPtr.x * 0.5);
      const syaw = Math.sin(spinAngle + smoothPtr.x * 0.5);
      const pitch = -0.32 + smoothPtr.y * 0.35 + 0.06 * Math.sin(t * 0.4);
      const cpitch = Math.cos(pitch);
      const spitch = Math.sin(pitch);

      const heatFrac = g < 0 ? 0 : inv(g, 0.1, 0.45);
      const caretRect = g >= 0 ? caretRef.current() : null;
      const caretH = caretRect?.height || 44;
      const moveToCaret = eio2(inv(g, 0.68, 1.12));
      const barHalfH = radius * 0.4 + (caretH * 0.5 - radius * 0.4) * eio2(inv(g, 0.5, 1.0));
      const targetX = cx + ((caretRect ? caretRect.left + caretRect.width * 0.5 : cx) - cx) * moveToCaret;
      const targetY = cy + ((caretRect ? caretRect.top + caretRect.height * 0.5 : cy) - cy) * moveToCaret;

      for (let i = 0; i < nodes.length; i++) {
        const nd = nodes[i];
        const k = g < 0 ? 0 : ein3(inv(g - nd.lag * 0.14, 0, 0.46));
        const rx = nd.x * cyaw + nd.z * syaw;
        const rz = -nd.x * syaw + nd.z * cyaw;
        const ry = nd.y * cpitch - rz * spitch;
        const rzz = nd.y * spitch + rz * cpitch;
        const persp = fov / (fov - rzz * radius);
        const sx = cx + rx * radius * persp;
        const sy = cy - ry * radius * persp;

        projected[i] = {
          x: sx + (targetX - sx) * k,
          y: sy + (targetY - nd.y * barHalfH - sy) * k,
          d: clamp01((rzz + 1) * 0.5),
          k,
        };
      }

      const sphereVis = 1 - inv(g, 0.56, 0.66);
      if (sphereVis > 0) {
        const edgeRgb = mixRgb(WHITE_RGB, KLEIN_RGB, heatFrac);
        if (g >= 0) {
          ctx.globalCompositeOperation = 'lighter';
          for (const [ia, ib] of edges) {
            const pa = projected[ia];
            const pb = projected[ib];
            const mk = Math.min(pa.k, pb.k);
            glowBatch.line(ctx, pa, pb, 2 + 4 * mk, KLEIN_STR, (0.04 + 0.12 * mk) * heatFrac * sphereVis);
          }
          glowBatch.flushStrokes();
        }
        ctx.globalCompositeOperation = 'source-over';

        const sharpWeight = (d: number, k: number) => Math.max(k, smooth(inv(d, 0.42, 0.7)));
        for (const [ia, ib] of edges) {
          const pa = projected[ia];
          const pb = projected[ib];
          const avgD = (pa.d + pb.d) * 0.5;
          const mk = Math.min(pa.k, pb.k);
          const alpha = Math.min(1, 0.3 * Math.pow(avgD, 2.2) * (1 + 0.7 * hoverHeat) + 0.85 * mk) * sphereVis;
          const sharp = sharpWeight(avgD, mk);
          edgeBatch.line(ctx, pa, pb, 0.7 + 0.9 * mk, edgeRgb, alpha * sharp);
          edgeBatch.line(bokehCtx, pa, pb, 1.2, edgeRgb, alpha * (1 - sharp));
        }
        edgeBatch.flushStrokes();

        for (let i = 0; i < nodes.length; i++) {
          const p = projected[i];
          const nd = nodes[i];
          const r = (0.7 + 1.3 * p.d) * (nd.accent ? 1.55 : 1) * (1 - p.k);
          const a = 0.95 * Math.pow(p.d, 1.8) * (1 - p.k);
          if (r <= 0.05 || a <= 0.005) continue;
          const sharp = sharpWeight(p.d, p.k);
          const col = mixRgb(nd.accent && g < 0 ? KLEIN_RGB : WHITE_RGB, KLEIN_RGB, heatFrac);
          dotBatch.dot(ctx, p, r, col, a * sharp);
          dotBatch.dot(bokehCtx, p, r + 0.6, col, a * (1 - sharp));
        }
        dotBatch.flushDots();

        // 9 Klein-electric-blue to ice-white comets traversing Gabriel graph edges
        const cometFade = g < 0 ? 1 : 1 - inv(g, 0, 0.25);
        if (cometFade > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          const samplePath = (path: number[], pos: number) => {
            const idx = Math.min(path.length - 2, Math.max(0, Math.floor(pos)));
            const frac = clamp01(pos - idx);
            const pa = projected[path[idx]];
            const pb = projected[path[idx + 1]];
            return {
              x: pa.x + (pb.x - pa.x) * frac,
              y: pa.y + (pb.y - pa.y) * frac,
              d: pa.d + (pb.d - pa.d) * frac,
            };
          };

          for (const cm of comets) {
            if (t < cm.born) continue;
            if (!cm.path) cm.path = walkGraphPath(nodes, adj, pickFrontNode());
            const maxSeg = cm.path.length - 1;
            const head = (t - cm.born) * COMET_SPEED;
            if (head - COMET_TAIL > maxSeg) {
              cm.path = null;
              cm.born = t + Math.random() * 0.8;
              continue;
            }
            if (maxSeg < 1) continue;
            for (let s = 0; s < 8; s++) {
              const p0 = head - COMET_TAIL * (1 - s / 8);
              const p1 = head - COMET_TAIL * (1 - (s + 1) / 8);
              if (p1 <= 0 || p0 >= maxSeg) continue;
              const pt0 = samplePath(cm.path, Math.max(0, p0));
              const pt1 = samplePath(cm.path, Math.min(maxSeg, p1));
              const wgt = Math.pow((s + 1) / 8, 1.6) * Math.pow((pt0.d + pt1.d) * 0.5, 3) * cometFade * sphereVis;
              glowBatch.line(ctx, pt0, pt1, 4.2, COMET_STR, 0.14 * wgt);
              glowBatch.line(ctx, pt0, pt1, 1.35, '220,234,255', 0.9 * wgt);
            }
          }
          glowBatch.flushStrokes();
          ctx.globalCompositeOperation = 'source-over';
          ctx.lineCap = 'butt';
        }

        // Composite out-of-focus bokeh back hemisphere behind crisp front hemisphere
        ctx.globalCompositeOperation = 'destination-over';
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'low';
        ctx.drawImage(bokehCanvas, 0, 0, bokehCanvas.width * BLUR_DOWNSCALE, bokehCanvas.height * BLUR_DOWNSCALE);
        ctx.globalCompositeOperation = 'source-over';
      }

      // Imploded luminous Klein-blue cursor bar flying directly into Stage 01 caret
      const barAlpha = g < 0 ? 0 : inv(g, 0.5, 0.6) * (1 - inv(g, 1.15, 1.4));
      if (barAlpha > 0) {
        ctx.globalCompositeOperation = 'lighter';
        for (const [lw, la] of [
          [10, 0.18],
          [4.5, 0.4],
        ]) {
          ctx.lineWidth = lw;
          ctx.strokeStyle = `rgba(${KLEIN_STR},${la * barAlpha})`;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(targetX, targetY - barHalfH);
          ctx.lineTo(targetX, targetY + barHalfH);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineCap = 'butt';
        ctx.fillStyle = `rgba(116,158,255,${barAlpha})`;
        ctx.fillRect(targetX - 1, targetY - barHalfH, 2, barHalfH * 2);
      }
    };

    ctrlRef.current = {
      begin: () => {
        if (gatherStart !== null || disposed) return false;
        gatherStart = performance.now();
        return true;
      },
      nudge: () => {
        const now = performance.now();
        if (gatherStart !== null || now - lastNudge < 900) return false;
        lastNudge = now;
        return true;
      },
      move: (nx, ny) => {
        pointer.x = nx;
        pointer.y = ny;
        pointer.inside = true;
      },
      leave: () => {
        pointer.inside = false;
      },
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctrlRef.current = null;
    };
  }, []);

  const handleBegin = () => {
    if (ctrlRef.current?.begin()) {
      setPhase('gather');
      onStart();
    }
  };

  const handleNudge = () => {
    if (ctrlRef.current?.nudge()) {
      setNudgeCount((c) => c + 1);
    }
  };

  return (
    <div
      className="opening-gate"
      data-phase={phase}
      onWheel={handleNudge}
      onTouchMove={handleNudge}
      onPointerMove={(e) =>
        ctrlRef.current?.move((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1)
      }
      onPointerLeave={() => ctrlRef.current?.leave()}
    >
      <div className="og-words" aria-hidden="true">
        <span key={nudgeCount} data-nudged={nudgeCount > 0 ? 'true' : undefined}>
          <em>{copy.clickLead}</em>
          {copy.clickTail}
        </span>
      </div>

      <canvas ref={canvasRef} className="og-canvas" aria-hidden="true" />

      <div className="og-brand" aria-hidden="true">
        <BrandMark theme="dark" size="md" />
      </div>

      <button
        type="button"
        className="og-begin"
        onClick={handleBegin}
        aria-label={`${copy.clickLead}${copy.clickTail}`}
      />
    </div>
  );
};
