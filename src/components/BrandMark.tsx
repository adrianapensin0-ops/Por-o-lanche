import type { FC } from 'react';
import { Flame } from 'lucide-react';
import { isValidImageUrl } from '../lib/format.ts';

export const BrandMark: FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Minimalist cellar arch + ember mark */}
    <path
      d="M5 30V17C5 9.82 10.82 4 18 4C25.18 4 31 9.82 31 17V30"
      stroke="#C2410C"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M11 24H25M12 19.5C13.5 15.5 22.5 15.5 24 19.5"
      stroke="#F5F0E6"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path d="M12.5 28H23.5" stroke="#881D1D" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

const TONE_MAP: Record<
  string,
  { accent: string; glow: string; label: string; sub: string }
> = {
  coca: {
    accent: '#991B1B',
    glow: 'from-[#7F1D1D]/45 via-[#1B1312] to-[#12100E]',
    label: 'ORIGINAL',
    sub: '350ml',
  },
  coca_zero: {
    accent: '#3F3F46',
    glow: 'from-[#27272A]/80 via-[#171211] to-[#100E0C]',
    label: 'ZERO AÇÚCAR',
    sub: '350ml',
  },
  guarana: {
    accent: '#166534',
    glow: 'from-[#14532D]/45 via-[#141712] to-[#100F0D]',
    label: 'GUARANÁ',
    sub: '350ml',
  },
  sprite: {
    accent: '#0F766E',
    glow: 'from-[#115E59]/45 via-[#121716] to-[#100F0D]',
    label: 'LIMÃO',
    sub: '350ml',
  },
  schweppes: {
    accent: '#B45309',
    glow: 'from-[#92400E]/45 via-[#181410] to-[#100F0D]',
    label: 'CITRUS',
    sub: '350ml',
  },
};

export const BeverageCanVisual: FC<{ tone?: string; name: string }> = ({
  tone = 'coca',
  name,
}) => {
  const cfg = TONE_MAP[tone] ?? TONE_MAP.coca;
  const shortTitle = name.replace(/\s*350\s*ml/i, '');

  return (
    <div
      className={`relative w-full h-full bg-gradient-to-br ${cfg.glow} flex items-center justify-center overflow-hidden`}
      aria-hidden="true"
    >
      <div className="relative flex flex-col items-center justify-center">
        {/* Stylized metallic soda can silhouette */}
        <div
          className="relative w-20 h-32 rounded-t-[10px] rounded-b-[8px] border border-[#F5F0E6]/18 shadow-2xl flex flex-col items-center justify-between py-3 px-2 overflow-hidden"
          style={{
            background: `linear-gradient(105deg, rgba(255,255,255,0.12) 0%, ${cfg.accent} 32%, #0C0B0A 95%)`,
          }}
        >
          <div className="w-12 h-1 rounded-full bg-[#F5F0E6]/35" />
          <div className="text-center leading-tight">
            <span className="block text-[9px] tracking-[0.16em] text-[#F5F0E6]/75 font-mono">
              {cfg.label}
            </span>
            <span className="block font-display text-xs font-semibold text-[#F5F0E6] mt-1 line-clamp-2">
              {shortTitle}
            </span>
          </div>
          <span className="text-[10px] font-mono tabular-nums text-[#F5F0E6]/80">
            {cfg.sub}
          </span>
          {/* Subtle glass highlight */}
          <div className="absolute inset-y-0 left-2 w-2 bg-gradient-to-r from-white/15 to-transparent pointer-events-none" />
        </div>
        <div className="w-16 h-2 rounded-full bg-black/60 blur-[3px] mt-1.5" />
      </div>
    </div>
  );
};

export const ProductMedia: FC<{
  imageUrl?: string;
  alt: string;
  category: string;
  beverageTone?: string;
  className?: string;
}> = ({ imageUrl, alt, category, beverageTone, className = '' }) => {
  if (category === 'bebidas' && !isValidImageUrl(imageUrl)) {
    return <BeverageCanVisual tone={beverageTone} name={alt} />;
  }

  if (!isValidImageUrl(imageUrl)) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-[#231B16] via-[#171310] to-[#0E0C0A] flex flex-col items-center justify-center text-[#8E8272] ${className}`}
      >
        <Flame className="w-7 h-7 text-[#C2410C]/60 mb-2" />
        <span className="text-xs font-medium text-[#C8BCA8]/70 px-4 text-center line-clamp-2">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#141210] overflow-hidden">
      <img
        src={imageUrl}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        className={`w-full h-full object-cover transition-transform duration-500 ease-out ${className}`}
        onError={(e) => {
          const el = e.currentTarget;
          el.style.display = 'none';
          const fallback = el.nextElementSibling as HTMLElement | null;
          if (fallback) fallback.classList.remove('hidden');
        }}
      />
      <div className="hidden absolute inset-0 bg-gradient-to-br from-[#231B16] via-[#171310] to-[#0E0C0A] flex flex-col items-center justify-center text-[#8E8272]">
        <Flame className="w-7 h-7 text-[#C2410C]/60 mb-2" />
        <span className="text-xs font-medium text-[#C8BCA8]/70 px-4 text-center line-clamp-2">
          {alt}
        </span>
      </div>
    </div>
  );
};
