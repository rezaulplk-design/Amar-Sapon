import React, { useId } from 'react';

interface AssamMapBackdropProps {
  variant?: 'hero' | 'canvas' | 'header';
  className?: string;
}

/**
 * Subtle, geographically recognizable vector outline of Assam (Brahmaputra Valley,
 * Karbi Anglong & Dima Hasao plateau, and Barak Valley) with delicate Brahmaputra
 * and Barak river contours. Purely decorative (aria-hidden, pointer-events-none, no-print).
 */
export const AssamMapBackdrop: React.FC<AssamMapBackdropProps> = ({
  variant = 'canvas',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const fillGradId = `assam-fill-${uid}`;
  const strokeGradId = `assam-stroke-${uid}`;

  // Accurate simplified clockwise contour of Assam in viewBox 0 0 640 360
  const assamBorderPath =
    'M 25 175 L 18 148 L 22 128 L 46 118 L 88 114 L 138 110 L 194 106 L 246 102 L 302 91 L 368 72 L 432 48 L 494 28 L 548 20 L 584 28 L 598 46 L 576 68 L 542 78 L 510 92 L 478 116 L 444 136 L 404 160 L 382 186 L 344 198 L 356 226 L 348 254 L 364 278 L 344 306 L 310 326 L 274 332 L 254 306 L 266 274 L 288 256 L 272 234 L 250 206 L 216 194 L 176 182 L 132 180 L 88 178 L 48 194 L 32 186 Z';

  // Brahmaputra River meandering NE -> W across the valley
  const brahmaputraPath =
    'M 564 42 C 525 56, 488 76, 444 98 C 398 120, 344 122, 286 138 C 236 152, 186 164, 134 162 C 88 160, 56 164, 30 174';

  // Majuli river island fork contour
  const majuliForkPath = 'M 464 88 C 446 86, 424 94, 412 108';

  // Barak River meandering through southern Barak Valley
  const barakPath = 'M 352 282 C 328 292, 298 286, 266 278';

  const anchorPoints = [
    { cx: 186, cy: 162, r: 3.2 }, // Guwahati
    { cx: 438, cy: 112, r: 2.6 }, // Jorhat / Majuli
    { cx: 526, cy: 62, r: 2.6 }, // Dibrugarh
    { cx: 294, cy: 126, r: 2.4 }, // Tezpur
    { cx: 312, cy: 292, r: 2.5 }, // Silchar
    { cx: 78, cy: 136, r: 2.3 }, // Kokrajhar / BTR
  ];

  const isHero = variant === 'hero';
  const isHeader = variant === 'header';

  return (
    <div
      aria-hidden="true"
      className={`no-print pointer-events-none select-none overflow-hidden ${className}`}
    >
      <svg
        viewBox="0 0 640 360"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id={fillGradId} x1="0%" y1="60%" x2="100%" y2="20%">
            <stop offset="0%" stopColor="#1E3A8A" stopOpacity={isHero ? '0.075' : isHeader ? '0.06' : '0.045'} />
            <stop offset="55%" stopColor="#0D9488" stopOpacity={isHero ? '0.065' : isHeader ? '0.05' : '0.038'} />
            <stop offset="100%" stopColor="#D97706" stopOpacity={isHero ? '0.055' : isHeader ? '0.04' : '0.03'} />
          </linearGradient>
          <linearGradient id={strokeGradId} x1="0%" y1="50%" x2="100%" y2="30%">
            <stop offset="0%" stopColor="#1E3A8A" stopOpacity={isHero ? '0.20' : isHeader ? '0.16' : '0.11'} />
            <stop offset="55%" stopColor="#0D9488" stopOpacity={isHero ? '0.18' : isHeader ? '0.14' : '0.10'} />
            <stop offset="100%" stopColor="#D97706" stopOpacity={isHero ? '0.16' : isHeader ? '0.12' : '0.09'} />
          </linearGradient>
        </defs>

        {/* Subtle topographic halo grid arcs */}
        <g opacity={isHero ? '0.08' : '0.045'} stroke="#1E3A8A" strokeWidth="0.75" strokeDasharray="3 5">
          <ellipse cx="305" cy="176" rx="285" ry="152" />
          <ellipse cx="305" cy="176" rx="220" ry="114" />
        </g>

        {/* Assam state silhouette */}
        <path
          d={assamBorderPath}
          fill={`url(#${fillGradId})`}
          stroke={`url(#${strokeGradId})`}
          strokeWidth={isHero ? '1.6' : '1.25'}
          strokeLinejoin="round"
        />

        {/* Delicate inner boundary contour */}
        <path
          d={assamBorderPath}
          transform="translate(305 176) scale(0.955) translate(-305 -176)"
          stroke="#0D9488"
          strokeOpacity={isHero ? '0.09' : '0.055'}
          strokeWidth="0.9"
          strokeDasharray="4 4"
          strokeLinejoin="round"
        />

        {/* Brahmaputra & Barak river contours */}
        <path
          d={brahmaputraPath}
          stroke="#0D9488"
          strokeOpacity={isHero ? '0.24' : isHeader ? '0.18' : '0.13'}
          strokeWidth={isHero ? '2.1' : '1.7'}
          strokeLinecap="round"
        />
        <path
          d={majuliForkPath}
          stroke="#0D9488"
          strokeOpacity={isHero ? '0.18' : '0.11'}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d={barakPath}
          stroke="#0D9488"
          strokeOpacity={isHero ? '0.20' : '0.12'}
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Subtle cultural/academic landmark nodes */}
        {anchorPoints.map((pt, idx) => (
          <g key={idx}>
            <circle
              cx={pt.cx}
              cy={pt.cy}
              r={pt.r * 2.2}
              fill="#1E3A8A"
              fillOpacity={isHero ? '0.07' : '0.045'}
            />
            <circle
              cx={pt.cx}
              cy={pt.cy}
              r={pt.r}
              fill={idx === 0 ? '#D97706' : '#0D9488'}
              fillOpacity={isHero ? '0.22' : '0.14'}
            />
          </g>
        ))}
      </svg>
    </div>
  );
};
