import React from 'react';
import { Check, ShieldCheck } from 'lucide-react';

interface MeetSafelyCardProps {
  compact?: boolean;
}

export const MeetSafelyCard: React.FC<MeetSafelyCardProps> = ({ compact = false }) => {
  return (
    <section
      aria-label="Meet safely tips"
      className={`relative overflow-hidden rounded-[20px] bg-gradient-to-r from-[#EBF2E2] via-[#DDEBC9] to-[#C8DFAD] border border-[#BFD5A5] shadow-[0_6px_24px_-14px_rgba(27,77,38,0.28)] flex items-start gap-4 ${
        compact ? 'p-4' : 'px-5 py-5 sm:px-7 sm:py-6'
      }`}
    >
      <div className="relative z-10 w-10 h-10 rounded-full bg-white/85 border border-[#C3D8AC] flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
        <ShieldCheck className="w-5 h-5 text-[#1B4D26]" strokeWidth={2.1} aria-hidden="true" />
      </div>

      <div className={`relative z-10 flex flex-col gap-2 ${compact ? '' : 'pr-0 sm:pr-44'}`}>
        <h3 className="font-title text-[17px] leading-6 font-bold text-[#0F2E17]">Meet safely</h3>
        <ul className="font-body text-[13.5px] leading-[19px] text-[#283B2C] space-y-1.5">
          <li className="flex items-start gap-2">
            <Check className="w-4 h-4 text-[#1E5C2C] shrink-0 mt-0.5" strokeWidth={2.4} aria-hidden="true" />
            <span>Always meet in busy, well-known public places like cafés, parks, or open courtyards.</span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="w-4 h-4 text-[#1E5C2C] shrink-0 mt-0.5" strokeWidth={2.4} aria-hidden="true" />
            <span>Tell a friend or family member where you are going and when you expect to be back.</span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="w-4 h-4 text-[#1E5C2C] shrink-0 mt-0.5" strokeWidth={2.4} aria-hidden="true" />
            <span>Trust your instincts, and leave anytime or reschedule if plans feel uncomfortable.</span>
          </li>
        </ul>
      </div>

      {!compact && (
        <svg
          aria-hidden="true"
          viewBox="0 0 360 132"
          preserveAspectRatio="xMaxYMax slice"
          className="hidden sm:block pointer-events-none absolute inset-y-0 right-0 h-full w-[360px]"
        >
          {/* Soft layered rolling hills */}
          <path
            d="M0 132 Q85 52 195 78 T360 66 L360 132 Z"
            fill="#CEE3B6"
            fillOpacity="0.65"
          />
          <path
            d="M75 132 Q175 72 265 96 T360 88 L360 132 Z"
            fill="#B7D49A"
            fillOpacity="0.72"
          />
          {/* Subtle wooden park bench */}
          <g transform="translate(212, 96)">
            <rect x="0" y="6" width="52" height="5" rx="1.5" fill="#6F875B" />
            <rect x="0" y="13" width="52" height="5" rx="1.5" fill="#647B51" />
            <rect x="4" y="21" width="44" height="4" rx="1.5" fill="#596E47" />
            <rect x="6" y="4" width="3.5" height="30" rx="1" fill="#4D613D" />
            <rect x="42.5" y="4" width="3.5" height="30" rx="1" fill="#4D613D" />
          </g>
          {/* Swaying park canopy tree */}
          <g className="animate-tree-sway" style={{ transformOrigin: '308px 128px' }}>
            <path
              d="M304 128 C305 102 306 86 303 68 L313 68 C311 86 312 102 314 128 Z"
              fill="#6E7F5A"
            />
            <circle cx="308" cy="48" r="28" fill="#82AF6B" />
            <circle cx="286" cy="57" r="20" fill="#77A360" />
            <circle cx="330" cy="56" r="19" fill="#8BB772" />
            <circle cx="306" cy="30" r="18" fill="#92BD79" />
            <circle cx="318" cy="42" r="14" fill="#9AC481" fillOpacity="0.65" />
          </g>
          {/* Foreground mound */}
          <path
            d="M150 132 Q255 112 360 120 L360 132 Z"
            fill="#A6C888"
            fillOpacity="0.5"
          />
        </svg>
      )}
    </section>
  );
};
