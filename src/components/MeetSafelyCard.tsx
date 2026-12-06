import React from 'react';
import { Check, ShieldCheck } from 'lucide-react';

interface MeetSafelyCardProps {
  compact?: boolean;
}

export const MeetSafelyCard: React.FC<MeetSafelyCardProps> = ({ compact = false }) => {
  return (
    <section
      aria-label="Meet safely tips"
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#EAF3E3] via-[#E4EEDB] to-[#D8E8CB] border border-[#C6DAB6] flex items-start gap-3.5 ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      <div className="w-9 h-9 rounded-full bg-white/80 border border-[#C6DAB6] flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
        <ShieldCheck className="w-5 h-5 text-[#2E7D32]" aria-hidden="true" />
      </div>

      <div className="relative z-10 flex flex-col gap-2 pr-0 sm:pr-28">
        <h3 className="font-title text-title-md text-[#172119]">Meet safely</h3>
        <ul className="font-body text-body-sm text-[#2E3C30] space-y-1.5">
          <li className="flex items-start gap-2">
            <Check className="w-4 h-4 text-[#2E7D32] shrink-0 mt-0.5" aria-hidden="true" />
            <span>Always meet in busy, well-known public places like cafes, parks, or open courtyards.</span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="w-4 h-4 text-[#2E7D32] shrink-0 mt-0.5" aria-hidden="true" />
            <span>Tell a friend or family member where you are going and when you expect to be back.</span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="w-4 h-4 text-[#2E7D32] shrink-0 mt-0.5" aria-hidden="true" />
            <span>Trust your instincts, and leave anytime or reschedule if plans feel uncomfortable.</span>
          </li>
        </ul>
      </div>

      {!compact && (
        <svg
          aria-hidden="true"
          viewBox="0 0 180 120"
          className="hidden sm:block pointer-events-none absolute right-2 bottom-0 w-40 h-28 text-[#7DA86F]/45"
          fill="currentColor"
        >
          <path d="M0 120 Q45 95 92 108 Q138 92 180 112 L180 120 Z" opacity="0.45" />
          <path d="M114 112 C116 84 116 68 112 52 L120 52 C121 68 122 86 125 112 Z" opacity="0.85" />
          <circle cx="116" cy="40" r="24" opacity="0.8" />
          <circle cx="94" cy="48" r="18" opacity="0.7" />
          <circle cx="138" cy="48" r="17" opacity="0.7" />
          <circle cx="116" cy="24" r="16" opacity="0.75" />
        </svg>
      )}
    </section>
  );
};
