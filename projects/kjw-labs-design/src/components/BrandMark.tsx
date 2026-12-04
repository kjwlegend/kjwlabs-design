import React, { useId } from 'react';
import {
  MARK_FOCAL_DOT_SVG,
  MARK_PRISMS_SVG,
  MARK_VIEWBOX_H,
  MARK_VIEWBOX_W,
} from '../opening/brandGeom';

interface BrandMarkProps {
  theme?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

const quadPath = (pts: [[number, number], [number, number], [number, number], [number, number]]) =>
  `M${pts[0][0]} ${pts[0][1]} L${pts[1][0]} ${pts[1][1]} L${pts[2][0]} ${pts[2][1]} L${pts[3][0]} ${pts[3][1]} Z`;

export const BrandMark: React.FC<BrandMarkProps> = ({
  theme = 'light',
  size = 'md',
  showWordmark = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const isDark = theme === 'dark';

  const dims =
    size === 'lg'
      ? { symW: 78, symH: 50, titleSize: 26, subSize: 11 }
      : size === 'sm'
      ? { symW: 30, symH: 19, titleSize: 12.5, subSize: 8 }
      : { symW: 36, symH: 23, titleSize: 14.5, subSize: 9 };

  // Prism 1 (Math) — crisp high contrast
  const p1Top = isDark ? '#f7f8fc' : '#14171f';
  const p1Bot = isDark ? '#d2daea' : '#2c3345';
  // Prism 2 (Light) — mid architectural slate
  const p2Top = isDark ? '#cfd7e8' : '#566078';
  const p2Bot = isDark ? '#5d6984' : '#3a4256';
  // Prism 3 (Motion) — deep structural anchor
  const p3Top = isDark ? '#7c89a6' : '#96a0b8';
  const p3Bot = isDark ? '#262f45' : '#65708a';

  const textColor = isDark ? '#eef1f6' : '#14171f';
  const subColor = isDark ? 'rgba(238,241,246,0.7)' : 'rgba(20,23,31,0.68)';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: size === 'lg' ? 18 : 10,
        lineHeight: 1,
      }}
    >
      <svg
        className="site-brand-sym"
        width={dims.symW}
        height={dims.symH}
        viewBox={`0 0 ${MARK_VIEWBOX_W} ${MARK_VIEWBOX_H}`}
        fill="none"
        aria-label="KJW Labs Design Symbol"
      >
        <defs>
          <linearGradient id={`${uid}-p1`} gradientUnits="userSpaceOnUse" x1="73" y1="36" x2="35" y2="152">
            <stop offset="0" stopColor={p1Top} />
            <stop offset="1" stopColor={p1Bot} />
          </linearGradient>
          <linearGradient id={`${uid}-p2`} gradientUnits="userSpaceOnUse" x1="119" y1="30" x2="79" y2="152">
            <stop offset="0" stopColor={p2Top} />
            <stop offset="1" stopColor={p2Bot} />
          </linearGradient>
          <linearGradient id={`${uid}-p3`} gradientUnits="userSpaceOnUse" x1="178" y1="24" x2="136" y2="152">
            <stop offset="0" stopColor={p3Top} />
            <stop offset="1" stopColor={p3Bot} />
          </linearGradient>
          <linearGradient id={`${uid}-dot`} gradientUnits="userSpaceOnUse" x1="220" y1="28" x2="254" y2="68">
            <stop offset="0" stopColor="#5c85ff" />
            <stop offset="0.55" stopColor="#2457ff" />
            <stop offset="1" stopColor="#163ec9" />
          </linearGradient>
        </defs>

        <path d={quadPath(MARK_PRISMS_SVG[0].quad)} fill={`url(#${uid}-p1)`} />
        <path d={quadPath(MARK_PRISMS_SVG[1].quad)} fill={`url(#${uid}-p2)`} />
        <path d={quadPath(MARK_PRISMS_SVG[2].quad)} fill={`url(#${uid}-p3)`} />
        <circle
          cx={MARK_FOCAL_DOT_SVG.cx}
          cy={MARK_FOCAL_DOT_SVG.cy}
          r={MARK_FOCAL_DOT_SVG.r}
          fill={`url(#${uid}-dot)`}
        />
      </svg>

      {showWordmark && (
        <span
          className="site-brand-word"
          style={{
            display: 'inline-flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            lineHeight: 0.98,
            letterSpacing: '-0.03em',
            color: textColor,
            fontWeight: 600,
            fontSize: dims.titleSize,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span>KJW Labs</span>
            <span
              style={{
                fontSize: dims.subSize,
                fontFamily: 'var(--mono)',
                fontWeight: 600,
                letterSpacing: '0.06em',
                color: isDark ? '#5c85ff' : '#163ec9',
              }}
            >
              07
            </span>
          </span>
          <span style={{ color: subColor, fontWeight: 500 }}>Design</span>
        </span>
      )}
    </span>
  );
};
