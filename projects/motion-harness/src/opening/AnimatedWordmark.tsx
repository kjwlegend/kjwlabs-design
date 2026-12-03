import React from 'react';

interface AnimatedWordmarkProps {
  /** 0..1 progressive geometric reveal (matches Stage 09 t=76.7..80.2) */
  progress: number;
  ink?: string;
}

/**
 * Animated lockup wordmark ("Motion 帧驭 / Harness") whose characters emerge
 * smoothly via staggered clip-mask reveals alongside the 3D WebGL symbol during Stage 09.
 */
export const AnimatedWordmark: React.FC<AnimatedWordmarkProps> = ({
  progress,
  ink = '#f2f2ef',
}) => {
  const row1Clip = Math.max(0, Math.min(1, progress * 1.15));
  const row2Clip = Math.max(0, Math.min(1, (progress - 0.14) * 1.18));
  const cnAlpha = Math.max(0, Math.min(1, (progress - 0.55) / 0.4));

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
        filter: 'drop-shadow(0 0 12px rgba(255,255,255,0.12))',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.16em',
          fontSize: 'clamp(32px, 5.2vw, 72px)',
          clipPath: `inset(0 ${((1 - row1Clip) * 100).toFixed(1)}% 0 0)`,
          opacity: Math.min(1, row1Clip * 4),
        }}
      >
        <span>Motion</span>
        <span
          style={{
            fontSize: '0.32em',
            fontWeight: 500,
            writingMode: 'vertical-rl',
            letterSpacing: '0.08em',
            color: 'rgba(242,242,239,0.72)',
            opacity: cnAlpha,
            transform: `translateY(${((1 - cnAlpha) * 6).toFixed(1)}px)`,
          }}
        >
          帧驭
        </span>
      </div>
      <div
        style={{
          fontSize: 'clamp(32px, 5.2vw, 72px)',
          clipPath: `inset(0 ${((1 - row2Clip) * 100).toFixed(1)}% 0 0)`,
          opacity: Math.min(1, row2Clip * 4),
        }}
      >
        Harness
      </div>
    </div>
  );
};
