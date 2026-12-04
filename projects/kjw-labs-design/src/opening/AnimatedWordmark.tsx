import React from 'react';

interface AnimatedWordmarkProps {
  /** 0..1 progressive geometric reveal (matches Stage 09 t=76.7..80.2) */
  progress: number;
  ink?: string;
}

/**
 * Animated lockup wordmark ("KJW Labs / Design") whose characters emerge
 * smoothly via staggered clip-mask reveals alongside the 3D WebGL architectural mark during Stage 09.
 */
export const AnimatedWordmark: React.FC<AnimatedWordmarkProps> = ({
  progress,
  ink = '#eef1f6',
}) => {
  const row1Clip = Math.max(0, Math.min(1, progress * 1.15));
  const row2Clip = Math.max(0, Math.min(1, (progress - 0.14) * 1.18));
  const badgeAlpha = Math.max(0, Math.min(1, (progress - 0.55) / 0.4));

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        color: ink,
        fontFamily: 'var(--sans)',
        fontWeight: 600,
        letterSpacing: '-0.032em',
        lineHeight: 0.96,
        userSelect: 'none',
        filter: 'drop-shadow(0 0 14px rgba(92,133,255,0.16))',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.16em',
          fontSize: 'clamp(30px, 4.9vw, 68px)',
          whiteSpace: 'nowrap',
          clipPath: `inset(0 ${((1 - row1Clip) * 100).toFixed(1)}% 0 0)`,
          opacity: Math.min(1, row1Clip * 4),
        }}
      >
        <span>KJW Labs</span>
        <span
          style={{
            fontSize: '0.26em',
            fontFamily: 'var(--mono)',
            fontWeight: 500,
            letterSpacing: '0.12em',
            color: '#5c85ff',
            opacity: badgeAlpha,
            transform: `translateY(${((1 - badgeAlpha) * 6).toFixed(1)}px)`,
          }}
        >
          07
        </span>
      </div>
      <div
        style={{
          fontSize: 'clamp(30px, 4.9vw, 68px)',
          whiteSpace: 'nowrap',
          clipPath: `inset(0 ${((1 - row2Clip) * 100).toFixed(1)}% 0 0)`,
          opacity: Math.min(1, row2Clip * 4),
          color: 'rgba(238,241,246,0.88)',
        }}
      >
        Design
      </div>
    </div>
  );
};
