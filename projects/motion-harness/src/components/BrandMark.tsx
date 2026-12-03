import React, { useId } from 'react';

interface BrandMarkProps {
  theme?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  theme = 'light',
  size = 'md',
  showWordmark = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const isDark = theme === 'dark';

  const dims =
    size === 'lg'
      ? { symW: 78, symH: 48, titleSize: 28, cnSize: 11 }
      : size === 'sm'
      ? { symW: 30, symH: 19, titleSize: 13, cnSize: 8 }
      : { symW: 36, symH: 22, titleSize: 15, cnSize: 8.5 };

  const c1a = isDark ? '#f4f4f2' : '#30312f';
  const c1b = isDark ? '#d8d9d6' : '#111211';
  const c2a = isDark ? '#a6a8ad' : '#9a9996';
  const c2b = isDark ? '#707378' : '#272927';
  const c3a = isDark ? '#6f7278' : '#aaa8a2';
  const c3b = isDark ? '#a6a8ad' : '#868783';
  const trailColor = isDark ? '#ffffff' : '#272826';
  const textColor = isDark ? '#f4f4f2' : '#151619';
  const subColor = isDark ? 'rgba(244,244,242,0.62)' : 'rgba(21,22,25,0.58)';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: size === 'lg' ? 18 : 9,
        lineHeight: 1,
      }}
    >
      <svg
        width={dims.symW}
        height={dims.symH}
        viewBox="0 0 292 180"
        fill="none"
        aria-label="MotionHarness Symbol"
      >
        <defs>
          <linearGradient id={`${uid}-s1`} gradientUnits="userSpaceOnUse" x1="210" y1="184" x2="170" y2="320">
            <stop offset="0" stopColor={c1a} />
            <stop offset="1" stopColor={c1b} />
          </linearGradient>
          <linearGradient id={`${uid}-s2`} gradientUnits="userSpaceOnUse" x1="255" y1="199" x2="226" y2="320">
            <stop offset="0" stopColor={c2a} />
            <stop offset="1" stopColor={c2b} />
          </linearGradient>
          <linearGradient id={`${uid}-s3`} gradientUnits="userSpaceOnUse" x1="312" y1="204" x2="277" y2="318">
            <stop offset="0" stopColor={c3a} stopOpacity="0.06" />
            <stop offset="0.45" stopColor={c3a} stopOpacity="0.65" />
            <stop offset="1" stopColor={c3b} />
          </linearGradient>
          <linearGradient id={`${uid}-dot`} gradientUnits="userSpaceOnUse" x1="352" y1="190" x2="380" y2="241">
            <stop offset="0" stopColor="#ff7326" />
            <stop offset="0.55" stopColor="#ff6113" />
            <stop offset="1" stopColor="#f15105" />
          </linearGradient>
          <linearGradient id={`${uid}-t1`} gradientUnits="userSpaceOnUse" x1="224" y1="206" x2="224" y2="290">
            <stop offset="0" stopColor={trailColor} stopOpacity="0.28" />
            <stop offset="1" stopColor={trailColor} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${uid}-t2`} gradientUnits="userSpaceOnUse" x1="271" y1="220" x2="271" y2="296">
            <stop offset="0" stopColor={trailColor} stopOpacity="0.18" />
            <stop offset="1" stopColor={trailColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        <g transform="translate(-125 -166)">
          <path d="M220 200H227V292H220Z" fill={`url(#${uid}-t1)`} />
          <path d="M267 215H274V296H267Z" fill={`url(#${uid}-t2)`} />
          <path
            d="M189.222 305.761 L226.322 213.161 C230.554 202.6 225.422 190.609 214.861 186.378 C204.3 182.146 192.309 187.278 188.078 197.839 L150.978 290.439 C146.746 301 151.878 312.991 162.439 317.222 C173 321.454 184.991 316.322 189.222 305.761 Z"
            fill={`url(#${uid}-s1)`}
          />
          <path
            d="M244.072 306.436 L273.172 224.636 C276.782 214.489 271.482 203.338 261.336 199.728 C251.189 196.118 240.038 201.418 236.428 211.564 L207.328 293.364 C203.718 303.511 209.018 314.662 219.164 318.272 C229.311 321.882 240.462 316.582 244.072 306.436 Z"
            fill={`url(#${uid}-s2)`}
          />
          <path
            d="M294.844 306.031 L327.744 233.431 C332.234 223.521 327.841 211.847 317.931 207.356 C308.021 202.866 296.347 207.259 291.856 217.169 L258.956 289.769 C254.466 299.679 258.859 311.353 268.769 315.844 C278.679 320.334 290.353 315.941 294.844 306.031 Z"
            fill={`url(#${uid}-s3)`}
          />
          <circle cx="365.8" cy="214.5" r="27.5" fill={`url(#${uid}-dot)`} />
        </g>
      </svg>
      {showWordmark && (
        <span
          style={{
            display: 'inline-flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            lineHeight: 0.96,
            letterSpacing: '-0.03em',
            color: textColor,
            fontWeight: 600,
            fontSize: dims.titleSize,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <span>Motion</span>
            <span
              style={{
                fontSize: dims.cnSize,
                fontWeight: 500,
                letterSpacing: '0.02em',
                color: subColor,
                writingMode: 'vertical-rl',
                lineHeight: 1,
                transform: 'translateY(1px)',
              }}
            >
              帧驭
            </span>
          </span>
          <span>Harness</span>
        </span>
      )}
    </span>
  );
};
