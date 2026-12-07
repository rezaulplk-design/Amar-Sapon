import React, { useState } from 'react';

export const BRAND_LOGO_IMAGE_SRC = '/src/assets/images/amar_sapon_logo_1796118265183.jpg';

export const BrandLogoSvg: React.FC<{ className?: string }> = ({ className = 'h-full w-full' }) => (
  <svg
    viewBox="0 0 120 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="আমাৰ সপোন (Amar Sapon) Emblem"
  >
    <defs>
      <linearGradient id="amarBookIndigo" x1="16" y1="62" x2="104" y2="104" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#1e1b4b" />
        <stop offset="100%" stopColor="#312e81" />
      </linearGradient>
      <linearGradient id="amarEmeraldWing" x1="36" y1="54" x2="84" y2="88" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#047857" />
        <stop offset="100%" stopColor="#10b981" />
      </linearGradient>
      <linearGradient id="amarFlameGold" x1="60" y1="30" x2="60" y2="62" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fbbf24" />
        <stop offset="100%" stopColor="#d97706" />
      </linearGradient>
    </defs>

    <rect width="120" height="120" rx="24" fill="#FAF8F4" />

    {/* Aspirational four-point star */}
    <path
      d="M60 11L63.4 20.6L73 24L63.4 27.4L60 37L56.6 27.4L47 24L56.6 20.6L60 11Z"
      fill="#D97706"
    />

    {/* Knowledge lamp flame */}
    <path
      d="M60 36C64.5 42.5 69.5 47.5 68.5 54.5C67.7 60 64 63 60 63C56 63 52.3 60 51.5 54.5C50.5 47.5 55.5 42.5 60 36Z"
      fill="url(#amarFlameGold)"
    />
    <path
      d="M60 46C62.2 49.2 64.2 52 63.6 55.4C63.1 58.2 61.6 59.8 60 59.8C58.4 59.8 56.9 58.2 56.4 55.4C55.8 52 57.8 49.2 60 46Z"
      fill="#FEF3C7"
    />

    {/* Lamp rim & stem */}
    <path d="M51 66H69L65.5 72.5H54.5L51 66Z" fill="#1E1B4B" />
    <path d="M57.5 73.5H62.5L61.2 91.5H58.8L57.5 73.5Z" fill="#047857" />

    {/* Emerald inner book wings */}
    <path
      d="M57 88C52 75 41 64 25 57C36 67 47 76 53 91L57 88Z"
      fill="url(#amarEmeraldWing)"
    />
    <path
      d="M63 88C68 75 79 64 95 57C84 67 73 76 67 91L63 88Z"
      fill="url(#amarEmeraldWing)"
    />

    {/* Open book outer pages & base */}
    <path
      d="M17 48C29 62 43 68 55 83V93C42 81 28 76 16 63C15.5 57.5 16 52.5 17 48Z"
      fill="url(#amarBookIndigo)"
    />
    <path
      d="M103 48C91 62 77 68 65 83V93C78 81 92 76 104 63C104.5 57.5 104 52.5 103 48Z"
      fill="url(#amarBookIndigo)"
    />
    <path
      d="M18 88C31 82 44 84 55 96C58 99 62 99 65 96C76 84 89 82 102 88L97 96C84 91 72 93 64 102C61.5 104.5 58.5 104.5 56 102C48 93 36 91 23 96L18 88Z"
      fill="url(#amarBookIndigo)"
    />
  </svg>
);

export const BRAND_LOGO_HTML_EMBLEM = `<svg width="44" height="44" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" style="border-radius:10px;border:1px solid #cbd5e1;flex-shrink:0;" aria-label="Amar Sapon Logo">
  <rect width="120" height="120" rx="22" fill="#FAF8F4"/>
  <path d="M60 11L63.4 20.6L73 24L63.4 27.4L60 37L56.6 27.4L47 24L56.6 20.6L60 11Z" fill="#D97706"/>
  <path d="M60 36C64.5 42.5 69.5 47.5 68.5 54.5C67.7 60 64 63 60 63C56 63 52.3 60 51.5 54.5C50.5 47.5 55.5 42.5 60 36Z" fill="#F59E0B"/>
  <path d="M60 46C62.2 49.2 64.2 52 63.6 55.4C63.1 58.2 61.6 59.8 60 59.8C58.4 59.8 56.9 58.2 56.4 55.4C55.8 52 57.8 49.2 60 46Z" fill="#FEF3C7"/>
  <path d="M51 66H69L65.5 72.5H54.5L51 66Z" fill="#1E1B4B"/>
  <path d="M57.5 73.5H62.5L61.2 91.5H58.8L57.5 73.5Z" fill="#047857"/>
  <path d="M57 88C52 75 41 64 25 57C36 67 47 76 53 91L57 88Z" fill="#047857"/>
  <path d="M63 88C68 75 79 64 95 57C84 67 73 76 67 91L63 88Z" fill="#047857"/>
  <path d="M17 48C29 62 43 68 55 83V93C42 81 28 76 16 63C15.5 57.5 16 52.5 17 48Z" fill="#1E1B4B"/>
  <path d="M103 48C91 62 77 68 65 83V93C78 81 92 76 104 63C104.5 57.5 104 52.5 103 48Z" fill="#1E1B4B"/>
  <path d="M18 88C31 82 44 84 55 96C58 99 62 99 65 96C76 84 89 82 102 88L97 96C84 91 72 93 64 102C61.5 104.5 58.5 104.5 56 102C48 93 36 91 23 96L18 88Z" fill="#1E1B4B"/>
</svg>`;

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'h-9 w-9' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-indigo-900/15 bg-[#FAF8F4] shadow-sm dark:border-indigo-400/25 ${className}`}
    >
      {imgFailed ? (
        <BrandLogoSvg className="h-full w-full" />
      ) : (
        <img
          src={BRAND_LOGO_IMAGE_SRC}
          alt="আমাৰ সপোন (Amar Sapon) logo"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      )}
    </span>
  );
};
