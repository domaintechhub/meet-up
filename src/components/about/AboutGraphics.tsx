import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export const SculpturalPetalHeroSvg: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <svg
      viewBox="0 0 1200 520"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
    >
      <defs>
        <radialGradient id="about-hero-glow" cx="50%" cy="46%" r="58%">
          <stop offset="0%" stopColor="#9B674B" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#6E4430" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#39251F" stopOpacity="1" />
        </radialGradient>
        <linearGradient id="about-petal-a" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#A67559" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#39251F" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="about-petal-b" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#E9DDC9" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#5C3829" stopOpacity="0.92" />
        </linearGradient>
      </defs>

      <rect width="1200" height="520" fill="url(#about-hero-glow)" />

      <motion.g
        initial={false}
        animate={
          prefersReducedMotion
            ? undefined
            : {
                y: [0, -8, 0],
                rotate: [0, 1.5, 0],
              }
        }
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: '600px 260px' }}
      >
        <path
          d="M210 470C230 220 430 60 660 80C560 220 480 350 470 500H210V470Z"
          fill="url(#about-petal-a)"
        />
        <path
          d="M520 510C490 290 610 110 860 65C820 215 745 375 720 510H520Z"
          fill="url(#about-petal-b)"
        />
        <ellipse
          cx="585"
          cy="285"
          rx="265"
          ry="145"
          transform="rotate(-24 585 285)"
          fill="#81543C"
          fillOpacity="0.58"
          stroke="#E9DDC9"
          strokeOpacity="0.28"
          strokeWidth="1.5"
        />
        <ellipse
          cx="655"
          cy="235"
          rx="220"
          ry="118"
          transform="rotate(28 655 235)"
          fill="#9E6C50"
          fillOpacity="0.45"
          stroke="#E9DDC9"
          strokeOpacity="0.28"
          strokeWidth="1.5"
        />
        <circle
          cx="595"
          cy="258"
          r="195"
          stroke="#E9DDC9"
          strokeOpacity="0.18"
          strokeWidth="1.2"
        />
        <circle
          cx="625"
          cy="275"
          r="275"
          stroke="#E9DDC9"
          strokeOpacity="0.12"
          strokeWidth="1"
        />
      </motion.g>
    </svg>
  );
};

export const WireframeTunnelSvg: React.FC = () => {
  const rings = Array.from({ length: 12 }, (_, idx) => {
    const t = idx / 11;
    const r = 138 - idx * 9.5;
    const cy = 160 + t * 52;
    return { r, cy, opacity: 0.25 + t * 0.45 };
  });

  return (
    <svg
      viewBox="0 0 360 320"
      fill="none"
      aria-hidden="true"
      className="w-full max-w-[300px] h-auto mx-auto transition-transform duration-500 motion-reduce:transition-none group-hover:scale-[1.03]"
    >
      {rings.map((ring, idx) => (
        <circle
          key={idx}
          cx="180"
          cy={ring.cy}
          r={ring.r}
          stroke="#81543C"
          strokeOpacity={ring.opacity}
          strokeWidth="1"
        />
      ))}
    </svg>
  );
};

export const WireframeTwinGlobesSvg: React.FC = () => {
  const renderGlobe = (cy: number) => (
    <g>
      <circle cx="180" cy={cy} r="76" stroke="#81543C" strokeOpacity="0.55" strokeWidth="1" />
      <ellipse cx="180" cy={cy} rx="58" ry="76" stroke="#81543C" strokeOpacity="0.42" strokeWidth="1" />
      <ellipse cx="180" cy={cy} rx="38" ry="76" stroke="#81543C" strokeOpacity="0.42" strokeWidth="1" />
      <ellipse cx="180" cy={cy} rx="18" ry="76" stroke="#81543C" strokeOpacity="0.42" strokeWidth="1" />
      <line x1="180" y1={cy - 76} x2="180" y2={cy + 76} stroke="#81543C" strokeOpacity="0.4" strokeWidth="1" />
    </g>
  );

  return (
    <svg
      viewBox="0 0 360 340"
      fill="none"
      aria-hidden="true"
      className="w-full max-w-[300px] h-auto mx-auto transition-transform duration-500 motion-reduce:transition-none group-hover:scale-[1.03]"
    >
      {renderGlobe(94)}
      {renderGlobe(246)}
    </svg>
  );
};

export const WireframeOrbitalRingsSvg: React.FC = () => {
  const rings = Array.from({ length: 10 }, (_, idx) => {
    const t = idx / 9;
    return {
      rx: 122 - idx * 8.5,
      ry: 132 - idx * 9,
      cy: 162 + t * 44,
      opacity: 0.28 + t * 0.42,
    };
  });

  return (
    <svg
      viewBox="0 0 360 320"
      fill="none"
      aria-hidden="true"
      className="w-full max-w-[300px] h-auto mx-auto transition-transform duration-500 motion-reduce:transition-none group-hover:scale-[1.03]"
    >
      {rings.map((ring, idx) => (
        <ellipse
          key={idx}
          cx="180"
          cy={ring.cy}
          rx={ring.rx}
          ry={ring.ry}
          stroke="#81543C"
          strokeOpacity={ring.opacity}
          strokeWidth="1"
        />
      ))}
    </svg>
  );
};
