import React, { useEffect, useMemo, useRef } from 'react';

interface FlowCurvesBgProps {
  focusX?: number;
  focusY?: number;
  count?: number;
  accents?: number;
  seed?: number;
  theme?: 'light' | 'dark';
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const FlowCurvesBg: React.FC<FlowCurvesBgProps> = ({
  focusX = 0.68,
  focusY = 0.5,
  count = 36,
  accents = 5,
  seed = 17,
  theme = 'light',
}) => {
  const pulseHostRef = useRef<HTMLDivElement>(null);

  const curves = useMemo(() => {
    const rand = mulberry32(seed);
    const W = 1600;
    const H = 900;
    const fx = focusX * W;
    const fy = focusY * H;
    const sampleY = () => fy + (rand() - 0.5) * H * 1.35;

    return Array.from({ length: count }, (_, idx) => {
      const y0 = sampleY();
      const y1 = sampleY();
      const pull = 0.68 + rand() * 0.32;
      const jitter = () => (rand() - 0.5) * 96;
      const cx1 = -20 + (fx - -20) * pull + jitter();
      const cy1 = y0 + (fy - y0) * pull + jitter();
      const cx2 = 1620 + (fx - 1620) * pull + jitter();
      const cy2 = y1 + (fy - y1) * pull + jitter();
      return {
        id: idx,
        d: `M -20 ${y0.toFixed(0)} C ${cx1.toFixed(0)} ${cy1.toFixed(0)} ${cx2.toFixed(0)} ${cy2.toFixed(0)} 1620 ${y1.toFixed(0)}`,
        accent: idx < accents,
        opacity: 0.25 + rand() * 0.65,
        delay: rand(),
      };
    });
  }, [focusX, focusY, count, accents, seed]);

  useEffect(() => {
    const host = pulseHostRef.current;
    if (!host) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const svgNS = 'http://www.w3.org/2000/svg';
    const pathEl = document.createElementNS(svgNS, 'path');
    const runners: { el: HTMLElement; anim: Animation }[] = [];

    for (const c of curves.filter((item) => item.accent)) {
      pathEl.setAttribute('d', c.d);
      const total = pathEl.getTotalLength();
      const samples = 44;
      const pts = Array.from({ length: samples }, (_, i) =>
        pathEl.getPointAtLength((total * i) / (samples - 1))
      );

      let prevAngle = 0;
      const keyframes: Keyframe[] = pts.map((pt, i) => {
        const next = pts[Math.min(samples - 1, i + 1)];
        const prev = pts[Math.max(0, i - 1)];
        let deg = (Math.atan2(next.y - prev.y, next.x - prev.x) * 180) / Math.PI;
        if (i > 0) {
          while (deg - prevAngle > 180) deg -= 360;
          while (deg - prevAngle < -180) deg += 360;
        }
        prevAngle = deg;
        return {
          left: `${(pt.x / 16).toFixed(3)}%`,
          top: `${(pt.y / 9).toFixed(3)}%`,
          transform: `rotate(${deg.toFixed(1)}deg)`,
          opacity: i < 2 || i > samples - 3 ? 0 : 0.92,
        };
      });

      const dot = document.createElement('span');
      dot.className = 'hero-pulse-dot';
      host.appendChild(dot);

      const anim = dot.animate(keyframes, {
        duration: 4200 + Math.round(c.delay * 1600),
        delay: -Math.round(c.delay * 4000),
        iterations: Infinity,
        easing: 'linear',
      });
      runners.push({ el: dot, anim });
    }

    return () => {
      for (const r of runners) {
        r.anim.cancel();
        r.el.remove();
      }
    };
  }, [curves]);

  return (
    <div className="hero-curves-layer" aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="none">
        {curves.map((c) => (
          <path
            key={c.id}
            d={c.d}
            fill="none"
            stroke={
              theme === 'dark'
                ? c.accent
                  ? 'rgba(92, 133, 255, 0.56)'
                  : 'rgba(238, 241, 246, 0.28)'
                : c.accent
                ? 'rgba(36, 87, 255, 0.24)'
                : 'rgba(18, 22, 32, 0.085)'
            }
            strokeWidth={c.accent ? 1.2 : 0.85}
            opacity={c.opacity}
          />
        ))}
      </svg>
      <div
        ref={pulseHostRef}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      />
    </div>
  );
};
