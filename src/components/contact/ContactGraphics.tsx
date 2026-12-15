import React from 'react';

export const SquiggleArrowSvg: React.FC<{ className?: string }> = ({
  className = 'w-14 h-9 text-[#5E6342]',
}) => (
  <svg viewBox="0 0 84 44" fill="none" aria-hidden="true" className={className}>
    <path
      d="M4 34C15 34 17 10 28 10C38 10 38 30 48 30C58 30 58 18 68 18H78"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M70 10L79 18L70 26"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const AsteriskMedallionSvg: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
    <circle cx="24" cy="24" r="24" fill="#E9DDC9" />
    <path
      d="M24 12V36M12 24H36M15.5 15.5L32.5 32.5M32.5 15.5L15.5 32.5"
      stroke="#39251F"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
  </svg>
);

export const SparkleMedallionSvg: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
    <circle cx="24" cy="24" r="24" fill="#D5DBC4" />
    <path
      d="M24 10C25.4 18.8 29.2 22.6 38 24C29.2 25.4 25.4 29.2 24 38C22.6 29.2 18.8 25.4 10 24C18.8 22.6 22.6 18.8 24 10Z"
      fill="#313624"
    />
  </svg>
);

export const DiamondClusterBadgeSvg: React.FC<{ className?: string }> = ({
  className = 'w-20 h-20',
}) => (
  <svg viewBox="0 0 88 88" fill="none" aria-hidden="true" className={className}>
    <circle cx="44" cy="44" r="44" fill="#E9DDC9" />
    <rect x="44" y="21" width="14" height="14" transform="rotate(45 44 21)" fill="#3C4128" />
    <rect x="61" y="38" width="14" height="14" transform="rotate(45 61 38)" fill="#3C4128" />
    <rect x="27" y="38" width="14" height="14" transform="rotate(45 27 38)" fill="#3C4128" />
    <rect x="44" y="55" width="14" height="14" transform="rotate(45 44 55)" fill="#3C4128" />
  </svg>
);

export const ProcessStepSceneSvg: React.FC<{ stepIndex: number }> = ({ stepIndex }) => {
  if (stepIndex === 0) {
    return (
      <svg viewBox="0 0 560 360" fill="none" aria-hidden="true" className="w-full h-auto block">
        <rect width="560" height="360" rx="16" fill="#313624" />
        <rect x="44" y="54" width="320" height="210" rx="10" fill="#3E442E" stroke="#777B55" strokeWidth="1.5" />
        <circle cx="66" cy="74" r="4" fill="#9FA479" />
        <circle cx="80" cy="74" r="4" fill="#9FA479" />
        <circle cx="94" cy="74" r="4" fill="#9FA479" />
        <rect x="66" y="100" width="96" height="140" rx="6" fill="#24281B" />
        <path d="M84 180L108 156L124 168L146 136" stroke="#E9DDC9" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M196 190L234 152L270 166L318 118" stroke="#FAF7F2" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="194" y="210" width="142" height="12" rx="4" fill="#52583D" />
        <rect x="394" y="140" width="118" height="176" rx="14" fill="#24281B" stroke="#777B55" strokeWidth="1.5" />
        <circle cx="453" cy="204" r="24" stroke="#E9DDC9" strokeWidth="1.5" />
        <path d="M443 204L450 211L464 196" stroke="#E9DDC9" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (stepIndex === 1) {
    return (
      <svg viewBox="0 0 560 360" fill="none" aria-hidden="true" className="w-full h-auto block">
        <rect width="560" height="360" rx="16" fill="#313624" />
        <path
          d="M72 280C104 205 186 176 280 176C374 176 456 205 488 280H72Z"
          fill="#3E442E"
          stroke="#777B55"
          strokeWidth="1.5"
        />
        <ellipse cx="280" cy="252" rx="110" ry="42" stroke="#9FA479" strokeWidth="1.2" strokeDasharray="6 6" />
        <rect x="210" y="68" width="140" height="148" rx="16" fill="#24281B" stroke="#9FA479" strokeWidth="1.5" />
        <rect x="234" y="96" width="92" height="12" rx="4" fill="#52583D" />
        <rect x="234" y="120" width="66" height="10" rx="4" fill="#52583D" />
        <circle cx="280" cy="170" r="22" fill="#E9DDC9" fillOpacity="0.2" stroke="#E9DDC9" strokeWidth="1.5" />
        <path d="M272 170H288M280 162V178" stroke="#E9DDC9" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 560 360" fill="none" aria-hidden="true" className="w-full h-auto block">
      <rect width="560" height="360" rx="16" fill="#313624" />
      <rect x="116" y="48" width="142" height="264" rx="12" fill="#3E442E" stroke="#777B55" strokeWidth="1.5" />
      <rect x="302" y="48" width="142" height="264" rx="12" fill="#3E442E" stroke="#777B55" strokeWidth="1.5" />
      <circle cx="187" cy="166" r="44" stroke="#9FA479" strokeWidth="1.2" />
      <circle cx="373" cy="166" r="44" stroke="#9FA479" strokeWidth="1.2" />
      <path d="M170 166L182 178L206 154" stroke="#E9DDC9" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M356 166L368 178L392 154" stroke="#FAF7F2" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M258 180H302" stroke="#E9DDC9" strokeWidth="2" strokeDasharray="4 4" />
    </svg>
  );
};

export const WindingPathArrowSvg: React.FC = () => (
  <svg
    viewBox="0 0 360 190"
    fill="none"
    aria-hidden="true"
    className="w-full max-w-[320px] h-auto"
  >
    <path
      d="M12 36H118C136 36 146 46 146 62C146 78 136 88 118 88H46C28 88 18 98 18 114C18 130 28 140 46 140H268C288 140 298 150 298 168V180"
      stroke="#A8AD84"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <path
      d="M284 166L298 182L312 166"
      stroke="#A8AD84"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
