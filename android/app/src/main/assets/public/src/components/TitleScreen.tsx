import React, { useEffect } from 'react';
import { Play, RotateCcw } from 'lucide-react';

interface TitleScreenProps {
  hasSavedCity: boolean;
  savedCityName: string;
  savedPopulation: number;
  onStart: () => void;
  onNewCity: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedCity,
  savedCityName,
  savedPopulation,
  onStart,
  onNewCity,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart]);

  return (
    <div className="fixed inset-0 w-screen h-dvh z-50 flex flex-col items-center justify-between safe-screen-padding pointer-events-auto overflow-hidden bg-[#070d18]">
      {/* Full-bleed HD Wallpaper (Bundaran HI Jakarta Twilight) */}
      <img
        src="/assets/aistudio/Gemini_Generated_Image_4ee91b95738f79db_c9602b1c.jpeg"
        alt="Panorama Perkotaan Indonesia"
        className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
      />
      {/* Subtle top & bottom gradient scrim so the center skyline stays crisp while UI stays legible */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#070d18]/75 via-[#070d18]/18 to-[#070d18]/88 pointer-events-none" />

      <div className="relative z-10 w-full max-w-xl flex flex-col items-center text-center mt-4 sm:mt-8">
        {/* Bespoke Architectural Skyline Lockup SVG */}
        <svg
          viewBox="0 0 360 112"
          className="w-72 sm:w-96 h-auto drop-shadow-[0_6px_24px_rgba(0,0,0,0.8)]"
          aria-label="Nusantara Skylines"
        >
          <defs>
            <linearGradient id="skylineGold" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="52%" stopColor="#e2f1ff" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          {/* Minimalist City Silhouette Crest */}
          <g fill="url(#skylineGold)" opacity="0.95">
            <rect x="88" y="28" width="12" height="24" rx="1.5" />
            <rect x="104" y="18" width="14" height="34" rx="1.5" />
            <rect x="122" y="10" width="18" height="42" rx="1.5" />
            <polygon points="131,2 135,10 127,10" />
            <rect x="144" y="22" width="15" height="30" rx="1.5" />
            <rect x="163" y="6" width="22" height="46" rx="2" />
            <rect x="172" y="0" width="4" height="8" rx="1" />
            <rect x="189" y="16" width="16" height="36" rx="1.5" />
            <rect x="209" y="24" width="14" height="28" rx="1.5" />
            <rect x="227" y="14" width="16" height="38" rx="1.5" />
            <rect x="247" y="30" width="12" height="22" rx="1.5" />
            {/* River ribbon arc */}
            <path
              d="M72 56 Q180 49 288 56"
              stroke="url(#skylineGold)"
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
            />
          </g>
          <text
            x="180"
            y="84"
            textAnchor="middle"
            fill="#f8fafc"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="800"
            fontSize="27"
            letterSpacing="0.06em"
          >
            NUSANTARA SKYLINES
          </text>
          <text
            x="180"
            y="104"
            textAnchor="middle"
            fill="#cbd5e1"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="500"
            fontSize="11.5"
            letterSpacing="0.18em"
          >
            SIMULASI PEMBANGUNAN KOTA 3D
          </text>
        </svg>
      </div>

      {/* Center remains open showcasing the Bundaran HI twilight skyline wallpaper */}

      <div className="relative z-10 w-full max-w-md flex flex-col items-center gap-3 mb-2 sm:mb-4">
        {hasSavedCity && (
          <p className="text-xs sm:text-sm text-slate-100 font-medium drop-shadow">
            {savedCityName} <span className="text-slate-300 mx-1.5">·</span>{' '}
            <span className="font-mono-num">{savedPopulation.toLocaleString('id-ID')}</span> Warga
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 w-full">
          <button
            type="button"
            onClick={onStart}
            className="min-h-[48px] px-7 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 active:scale-[0.98] text-slate-950 font-bold text-sm sm:text-base tracking-wide shadow-lg shadow-sky-500/30 transition-all flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{hasSavedCity ? 'Lanjutkan Kota' : 'Mulai Membangun'}</span>
          </button>

          {hasSavedCity && (
            <button
              type="button"
              onClick={onNewCity}
              className="min-h-[48px] px-5 py-3 rounded-xl hud-surface-subtle hover:bg-slate-800/95 active:scale-[0.98] text-slate-100 font-semibold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Kota Baru</span>
            </button>
          )}
        </div>

        <p className="text-[11px] sm:text-xs text-slate-200/90 text-center mt-1 tracking-wide drop-shadow">
          1 Jari Geser Kamera · 2 Jari Zoom &amp; Putar · Seret Bangun Jalan · Ketuk Inspeksi
        </p>
      </div>
    </div>
  );
};
