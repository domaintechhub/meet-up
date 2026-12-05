import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface MeetSafelyCardProps {
  compact?: boolean;
}

export const MeetSafelyCard: React.FC<MeetSafelyCardProps> = ({ compact = false }) => {
  return (
    <section
      aria-label="Meet safely tips"
      className={`rounded-lg bg-light-surface-container-low border border-light-outline-variant flex items-start gap-3 ${
        compact ? 'p-3.5' : 'p-4 sm:p-5'
      }`}
    >
      <ShieldCheck className="w-5 h-5 text-light-tertiary shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex flex-col gap-1.5">
        <h3 className="font-title text-title-sm text-light-on-surface">Meet safely</h3>
        <ul className="font-body text-body-sm text-light-on-surface-variant space-y-1 list-disc pl-4">
          <li>Always meet in busy, well-known public places like cafes, parks, or open courtyards.</li>
          <li>Tell a friend or family member where you are going and when you expect to be back.</li>
          <li>Trust your instincts, and leave anytime or reschedule if plans feel uncomfortable.</li>
        </ul>
      </div>
    </section>
  );
};
