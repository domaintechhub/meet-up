import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

const SPRITE_SHEET_SRC = '/assets/aistudio/Romantic_Date_and_Big_Five_Sprite_Sheet_52a689bc.png';
const PREF_STORAGE_KEY = 'thirdplace_homepage_parade_enabled';

type SpriteKey = 'man' | 'woman' | 'lion' | 'leopard' | 'elephant' | 'rhino' | 'buffalo';

interface SpriteFrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const SPRITE_FRAMES: Record<SpriteKey, SpriteFrameRect[]> = {
  man: [
    { x: 182, y: 8, w: 95, h: 175 },
    { x: 470, y: 8, w: 91, h: 175 },
    { x: 745, y: 8, w: 84, h: 175 },
    { x: 1026, y: 8, w: 101, h: 175 },
    { x: 1306, y: 8, w: 92, h: 175 },
  ],
  woman: [
    { x: 179, y: 199, w: 95, h: 201 },
    { x: 478, y: 199, w: 89, h: 201 },
    { x: 745, y: 199, w: 94, h: 201 },
    { x: 1041, y: 199, w: 93, h: 201 },
    { x: 1313, y: 199, w: 95, h: 201 },
  ],
  lion: [
    { x: 76, y: 404, w: 241, h: 139 },
    { x: 404, y: 404, w: 223, h: 139 },
    { x: 702, y: 404, w: 212, h: 139 },
    { x: 972, y: 404, w: 225, h: 139 },
    { x: 1249, y: 404, w: 228, h: 139 },
  ],
  leopard: [
    { x: 88, y: 552, w: 226, h: 106 },
    { x: 407, y: 552, w: 224, h: 106 },
    { x: 687, y: 552, w: 227, h: 106 },
    { x: 965, y: 552, w: 234, h: 106 },
    { x: 1247, y: 552, w: 234, h: 106 },
  ],
  elephant: [
    { x: 105, y: 664, w: 211, h: 132 },
    { x: 422, y: 664, w: 208, h: 132 },
    { x: 710, y: 664, w: 202, h: 132 },
    { x: 987, y: 664, w: 209, h: 132 },
    { x: 1269, y: 664, w: 210, h: 132 },
  ],
  rhino: [
    { x: 98, y: 803, w: 209, h: 109 },
    { x: 412, y: 803, w: 212, h: 109 },
    { x: 698, y: 803, w: 212, h: 109 },
    { x: 976, y: 803, w: 215, h: 109 },
    { x: 1267, y: 803, w: 214, h: 109 },
  ],
  buffalo: [
    { x: 98, y: 919, w: 212, h: 101 },
    { x: 409, y: 919, w: 214, h: 101 },
    { x: 704, y: 919, w: 207, h: 101 },
    { x: 981, y: 919, w: 212, h: 101 },
    { x: 1268, y: 919, w: 209, h: 101 },
  ],
};

interface CharacterRuntime {
  x: number;
  y: number;
  vx: number;
  facing: 1 | -1;
  frameIndex: number;
  frameTimer: number;
}

interface TrailSegment {
  x: number;
  y: number;
  vx: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'snow' | 'dust' | 'steam' | 'zzz' | 'firefly';
  text?: string;
}

interface AnimalCue {
  key: Extract<SpriteKey, 'lion' | 'leopard' | 'elephant' | 'rhino' | 'buffalo'>;
  enterStart: number;
  enterEnd: number;
  fromSide: 'left' | 'right';
  targetRatio: number;
  targetFacing: 1 | -1;
  desktopHeight: number;
  mobileHeight: number;
  sleepPhase: number;
  sleepLocation: 'tree' | 'ground';
}

export const PARADE_PHASES = {
  walkEnd: 0.16,
  standHoldEnd: 0.3,
  seatedTeaStart: 0.3,
  seatedTeaEnd: 0.45,
  santaStart: 0.45,
  santaEnd: 0.6,
  animalsStart: 0.6,
  animalsEnd: 0.86,
  settleStart: 0.86,
  sleepStart: 0.95,
  safariStart: 0.95,
  safariStop: 0.98,
} as const;

export const ANIMAL_CUES: AnimalCue[] = [
  {
    key: 'leopard',
    enterStart: 0.6,
    enterEnd: 0.72,
    fromSide: 'left',
    targetRatio: 0.13,
    targetFacing: 1,
    desktopHeight: 33,
    mobileHeight: 25,
    sleepPhase: 0.2,
    sleepLocation: 'tree',
  },
  {
    key: 'lion',
    enterStart: 0.64,
    enterEnd: 0.76,
    fromSide: 'right',
    targetRatio: 0.71,
    targetFacing: -1,
    desktopHeight: 40,
    mobileHeight: 30,
    sleepPhase: 1.4,
    sleepLocation: 'ground',
  },
  {
    key: 'rhino',
    enterStart: 0.68,
    enterEnd: 0.8,
    fromSide: 'left',
    targetRatio: 0.28,
    targetFacing: 1,
    desktopHeight: 37,
    mobileHeight: 28,
    sleepPhase: 2.5,
    sleepLocation: 'ground',
  },
  {
    key: 'buffalo',
    enterStart: 0.72,
    enterEnd: 0.83,
    fromSide: 'right',
    targetRatio: 0.57,
    targetFacing: -1,
    desktopHeight: 37,
    mobileHeight: 28,
    sleepPhase: 3.7,
    sleepLocation: 'ground',
  },
  {
    key: 'elephant',
    enterStart: 0.76,
    enterEnd: 0.86,
    fromSide: 'left',
    targetRatio: 0.43,
    targetFacing: 1,
    desktopHeight: 46,
    mobileHeight: 34,
    sleepPhase: 4.9,
    sleepLocation: 'ground',
  },
];

const MOBILE_ANIMAL_RATIOS: Record<AnimalCue['key'], number> = {
  leopard: 0.1,
  rhino: 0.22,
  elephant: 0.34,
  buffalo: 0.46,
  lion: 0.57,
};

const TABLET_ANIMAL_RATIOS: Record<AnimalCue['key'], number> = {
  leopard: 0.12,
  rhino: 0.25,
  elephant: 0.39,
  buffalo: 0.53,
  lion: 0.66,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function createOffscreenCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function buildTableSprite(): HTMLCanvasElement {
  const canvas = createOffscreenCanvas(30, 22);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  // Left café chair (with backrest) & right café chair (with backrest)
  px(0, 7, 2, 15, '#3E2715');
  px(0, 14, 6, 2, '#6E4527');
  px(4, 16, 2, 6, '#3E2715');

  px(28, 7, 2, 15, '#3E2715');
  px(24, 14, 6, 2, '#6E4527');
  px(24, 16, 2, 6, '#3E2715');

  // Table stem & foot
  px(14, 12, 2, 9, '#3E2715');
  px(11, 20, 8, 2, '#2B1A0D');

  // Bistro tabletop
  px(7, 10, 16, 2, '#8C4A27');
  px(8, 9, 14, 1, '#B36A3E');

  // Center ceramic teapot (Kenyan chai pot)
  px(13, 6, 4, 3, '#A84B2A');
  px(14, 5, 2, 1, '#D9824C');
  px(17, 7, 1, 1, '#A84B2A');
  px(12, 7, 1, 2, '#7C321A');

  // Two porcelain teacups with warm amber tea & saucers
  px(8, 7, 3, 2, '#F7F6F2');
  px(9, 7, 1, 1, '#C67D30');
  px(8, 8, 3, 1, '#D6CEC2');

  px(19, 7, 3, 2, '#F7F6F2');
  px(20, 7, 1, 1, '#C67D30');
  px(19, 8, 3, 1, '#D6CEC2');

  return canvas;
}

function buildSantaFrames(): HTMLCanvasElement[] {
  const frames: HTMLCanvasElement[] = [];
  for (let frameIdx = 0; frameIdx < 4; frameIdx += 1) {
    const canvas = createOffscreenCanvas(24, 24);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      frames.push(canvas);
      continue;
    }

    const px = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };

    const bob = frameIdx === 1 || frameIdx === 3 ? -1 : 0;

    // Gift sack slung over left shoulder (behind Santa facing right)
    px(1, 7 + bob, 6, 8, '#9A5B2C');
    px(2, 6 + bob, 4, 2, '#B6733D');
    px(3, 5 + bob, 2, 1, '#D97706'); // tie
    px(2, 4 + bob, 2, 2, '#2E7D32'); // green present corner
    px(4, 5 + bob, 2, 2, '#EAB308'); // gold ribbon

    // Red hat + white trim + pom-pom
    px(9, 2 + bob, 6, 2, '#DC2626');
    px(7, 3 + bob, 3, 2, '#DC2626');
    px(6, 4 + bob, 2, 2, '#FFFFFF'); // pom-pom
    px(9, 4 + bob, 7, 2, '#FFFFFF'); // hat brim

    // Face + eyes + beard
    px(10, 6 + bob, 6, 3, '#FDBA74');
    px(14, 7 + bob, 1, 1, '#1F2937');
    px(15, 7 + bob, 1, 1, '#EF4444'); // rosy nose
    px(9, 9 + bob, 7, 3, '#FFFFFF');
    px(10, 12 + bob, 5, 1, '#F3F4F6');

    // Red coat + black belt + gold buckle + white hem
    px(8, 10 + bob, 7, 6, '#DC2626');
    px(7, 13 + bob, 8, 2, '#1F2937');
    px(12, 13 + bob, 2, 2, '#FBBF24');
    px(7, 16 + bob, 8, 2, '#FFFFFF');

    // Extended hand holding sack strap
    px(13, 11 + bob, 3, 2, '#FFFFFF');
    px(15, 11 + bob, 2, 2, '#DC2626');

    // Boots stride animation
    if (frameIdx === 0) {
      px(8, 18, 3, 4, '#111827');
      px(13, 18, 3, 4, '#111827');
      px(8, 21, 4, 2, '#030712');
      px(13, 21, 4, 2, '#030712');
    } else if (frameIdx === 1) {
      px(7, 18, 3, 3, '#111827');
      px(14, 18, 3, 4, '#111827');
      px(6, 20, 4, 2, '#030712');
      px(14, 21, 4, 2, '#030712');
    } else if (frameIdx === 2) {
      px(10, 18, 3, 4, '#111827');
      px(12, 18, 3, 4, '#111827');
      px(10, 21, 4, 2, '#030712');
      px(12, 21, 4, 2, '#030712');
    } else {
      px(13, 18, 3, 3, '#111827');
      px(8, 18, 3, 4, '#111827');
      px(14, 20, 4, 2, '#030712');
      px(8, 21, 4, 2, '#030712');
    }

    frames.push(canvas);
  }
  return frames;
}

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getInitialUserToggle(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(PREF_STORAGE_KEY);
    if (saved === 'false') return false;
  } catch {
    // ignore storage access issues
  }
  return true;
}

export const HomepagePixelParade: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(
    getInitialReducedMotion,
  );
  const [userEnabled, setUserEnabled] = useState<boolean>(getInitialUserToggle);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setPrefersReducedMotion(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const isOverlayActive = userEnabled && !prefersReducedMotion;

  const handleToggle = () => {
    if (prefersReducedMotion) return;
    setUserEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(PREF_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!isOverlayActive) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;

    const spriteSheet = new Image();
    let sheetReady = false;
    spriteSheet.onload = () => {
      sheetReady = true;
    };
    spriteSheet.src = SPRITE_SHEET_SRC;

    const tableSprite = buildTableSprite();
    const santaFrames = buildSantaFrames();

    const manState: CharacterRuntime = {
      x: 0,
      y: 0,
      vx: 0,
      facing: 1,
      frameIndex: 0,
      frameTimer: 0,
    };
    const womanState: CharacterRuntime = {
      x: 0,
      y: 0,
      vx: 0,
      facing: -1,
      frameIndex: 0,
      frameTimer: 0,
    };
    const santaState: CharacterRuntime = {
      x: -60,
      y: 0,
      vx: 0,
      facing: 1,
      frameIndex: 0,
      frameTimer: 0,
    };
    const safariState = {
      x: 2000,
      vx: 0,
      wheelAngle: 0,
    };
    const animalStates: Record<AnimalCue['key'], CharacterRuntime> = {
      leopard: { x: -80, y: 0, vx: 0, facing: 1, frameIndex: 0, frameTimer: 0 },
      lion: { x: 2000, y: 0, vx: 0, facing: -1, frameIndex: 0, frameTimer: 0 },
      rhino: { x: -80, y: 0, vx: 0, facing: 1, frameIndex: 0, frameTimer: 0 },
      buffalo: { x: 2000, y: 0, vx: 0, facing: -1, frameIndex: 0, frameTimer: 0 },
      elephant: { x: -80, y: 0, vx: 0, facing: 1, frameIndex: 0, frameTimer: 0 },
    };

    let trails: TrailSegment[] = [];
    let particles: Particle[] = [];

    let width = window.innerWidth;
    let height = canvas.clientHeight || (width < 768 ? 164 : 112);
    let mobileNavClearance = 86;

    const measureMobileNavClearance = (viewportWidth: number) => {
      if (viewportWidth >= 768) return 8;
      const navEl = document.querySelector('nav[aria-label="Mobile navigation"]');
      if (navEl) {
        const rect = navEl.getBoundingClientRect();
        if (rect.height > 0 && rect.top > 0) {
          return clamp(Math.ceil(window.innerHeight - rect.top) + 8, 76, 132);
        }
      }
      return 86;
    };

    const resize = () => {
      width = window.innerWidth;
      height = canvas.clientHeight || (width < 768 ? 164 : 112);
      mobileNavClearance = measureMobileNavClearance(width);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    };
    resize();
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => resize());
      resizeObserver.observe(canvas);
    }

    const getScrollProgress = () => {
      const docEl = document.documentElement;
      const viewportH = window.visualViewport?.height || window.innerHeight || docEl.clientHeight || 800;
      const maxScroll = Math.max(1, docEl.scrollHeight - viewportH);
      const scrollY = window.scrollY ?? window.pageYOffset ?? docEl.scrollTop ?? 0;
      return clamp(scrollY / maxScroll, 0, 1);
    };

    let smoothProgress = getScrollProgress();
    let initializedPositions = false;
    let lastTime = performance.now();
    let steamTimer = 0;
    let santaSnowTimer = 0;
    let zzzTimer = 0;
    let fireflyTimer = 0;
    let safariDustTimer = 0;

    const drawSpriteFrame = (
      key: SpriteKey,
      frameIdx: number,
      centerX: number,
      bottomY: number,
      targetHeight: number,
      facing: 1 | -1,
      alpha: number,
      scaleY = 1,
      scaleX = 1,
      tiltRad = 0,
      cropBottomRatio = 1,
    ) => {
      if (!sheetReady || alpha <= 0.01) return;
      const frames = SPRITE_FRAMES[key];
      const rect = frames[frameIdx % frames.length];
      const srcH = Math.max(1, Math.round(rect.h * cropBottomRatio));
      const aspect = rect.w / rect.h;
      const drawH = Math.round(targetHeight * cropBottomRatio * scaleY);
      const drawW = Math.round(targetHeight * aspect * scaleX);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.translate(Math.round(centerX), Math.round(bottomY));
      if (tiltRad !== 0) {
        ctx.rotate(tiltRad);
      }
      ctx.scale(facing, 1);
      ctx.drawImage(
        spriteSheet,
        rect.x,
        rect.y,
        rect.w,
        srcH,
        -Math.round(drawW / 2),
        -drawH,
        drawW,
        drawH,
      );
      ctx.restore();
    };

    const drawSeatedTeaCharacter = (
      key: 'man' | 'woman',
      centerX: number,
      groundYPos: number,
      fullHeight: number,
      facing: 1 | -1,
      alpha: number,
      sipPhase: number,
      isSpeaking: boolean,
      convoPhase: number,
    ) => {
      if (!sheetReady || alpha <= 0.01) return;
      const rect = SPRITE_FRAMES[key][0];
      const torsoSrcH = Math.round(rect.h * 0.56);
      const aspect = rect.w / rect.h;
      const drawW = Math.round(fullHeight * aspect);
      const torsoDrawH = Math.round(fullHeight * 0.56);
      const seatTopY = Math.round(fullHeight * 0.25);
      const sipLift = Math.round((Math.sin(sipPhase) * 0.5 + 0.5) * 2);
      const leanX = isSpeaking ? 1.5 : 0;
      const bodyBob = isSpeaking
        ? Math.round(Math.sin(convoPhase * 7.5) * 0.9)
        : Math.sin(convoPhase * 3.2) > 0.72
          ? 1
          : 0;
      const gestureLift = isSpeaking ? Math.round(Math.sin(convoPhase * 5.8) * 1.6) : 0;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.translate(Math.round(centerX), Math.round(groundYPos));
      ctx.scale(facing, 1);

      // Seated bent legs & footwear resting on ground
      if (key === 'man') {
        ctx.fillStyle = '#18181B';
        ctx.fillRect(-Math.round(drawW * 0.22), -seatTopY, Math.round(drawW * 0.55), 5);
        ctx.fillRect(Math.round(drawW * 0.16), -seatTopY + 3, 5, seatTopY - 6);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(Math.round(drawW * 0.16), -3, 7, 3);
      } else {
        ctx.fillStyle = '#B91C1C';
        ctx.fillRect(-Math.round(drawW * 0.24), -seatTopY, Math.round(drawW * 0.54), 5);
        ctx.fillStyle = '#8D5524';
        ctx.fillRect(Math.round(drawW * 0.16), -seatTopY + 3, 4, seatTopY - 6);
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(Math.round(drawW * 0.16), -3, 6, 3);
      }

      // Upper torso + head lowered cleanly onto the café chair seat with conversational lean/nod
      ctx.drawImage(
        spriteSheet,
        rect.x,
        rect.y,
        rect.w,
        torsoSrcH,
        -Math.round(drawW / 2) + Math.round(leanX),
        -(seatTopY + torsoDrawH) + 3 + bodyBob,
        drawW,
        torsoDrawH,
      );

      // Expressive hand/arm + cup of warm tea held forward toward the table
      const cupX = Math.round(drawW * 0.28) + Math.round(leanX);
      const cupY = -(seatTopY + Math.round(torsoDrawH * 0.28)) - sipLift - gestureLift;
      ctx.fillStyle = key === 'man' ? '#1E293B' : '#8D5524';
      ctx.fillRect(cupX - 4, cupY + 2, 5, 2);
      ctx.fillStyle = '#F7F6F2';
      ctx.fillRect(cupX, cupY, 5, 4);
      ctx.fillStyle = '#C67D30';
      ctx.fillRect(cupX + 1, cupY, 3, 1);

      ctx.restore();
    };

    const drawConversationBubble = (
      speakerX: number,
      headTopY: number,
      facing: 1 | -1,
      alpha: number,
      turnProgress: number,
      turnIndex: number,
      timeSec: number,
    ) => {
      if (alpha <= 0.05) return;
      const edgeFade =
        turnProgress < 0.14
          ? clamp(turnProgress / 0.14, 0, 1)
          : turnProgress > 0.86
            ? clamp((1 - turnProgress) / 0.14, 0, 1)
            : 1;
      const finalAlpha = alpha * edgeFade;
      if (finalAlpha <= 0.02) return;

      const bubbleW = 24;
      const bubbleH = 13;
      const bobY = Math.round(Math.sin(timeSec * 4) * 1);
      const bx = Math.round(speakerX + facing * 6 - bubbleW / 2);
      const by = Math.max(3, Math.round(headTopY - bubbleH - 7 + bobY));

      ctx.save();
      ctx.globalAlpha = finalAlpha;
      ctx.imageSmoothingEnabled = false;

      // Pixel outline + crisp cream speech bubble body
      ctx.fillStyle = '#172119';
      ctx.fillRect(bx + 1, by, bubbleW - 2, bubbleH);
      ctx.fillRect(bx, by + 1, bubbleW, bubbleH - 2);

      ctx.fillStyle = '#FFFDF8';
      ctx.fillRect(bx + 1, by + 1, bubbleW - 2, bubbleH - 2);

      // Tail pointing toward the active speaker
      const tailX = Math.round(speakerX + facing * 2);
      ctx.fillStyle = '#172119';
      ctx.fillRect(tailX - 2, by + bubbleH, 4, 2);
      ctx.fillRect(tailX - 1, by + bubbleH + 2, 2, 2);
      ctx.fillStyle = '#FFFDF8';
      ctx.fillRect(tailX - 1, by + bubbleH - 1, 2, 2);

      // Animated conversation beats inside the bubble
      const beat = turnIndex % 3;
      if (beat === 1) {
        // Warm heart + friendly chatter dots
        ctx.fillStyle = '#C2410C';
        const hx = bx + 5;
        const hy = by + 4;
        ctx.fillRect(hx, hy, 2, 2);
        ctx.fillRect(hx + 3, hy, 2, 2);
        ctx.fillRect(hx, hy + 1, 5, 2);
        ctx.fillRect(hx + 1, hy + 3, 3, 1);
        ctx.fillRect(hx + 2, hy + 4, 1, 1);

        ctx.fillStyle = '#1B4D26';
        ctx.fillRect(bx + 13, by + 6, 6, 1);
        ctx.fillRect(bx + 13, by + 8, 4, 1);
      } else {
        // Bouncing 3-dot conversation cadence
        ctx.fillStyle = '#1B4D26';
        for (let i = 0; i < 3; i += 1) {
          const dotJump = Math.sin(timeSec * 8 - i * 1.1) > 0.35 ? -1 : 0;
          ctx.fillRect(bx + 6 + i * 5, by + 6 + dotJump, 2, 2);
        }
      }

      ctx.restore();
    };

    const drawShadow = (x: number, y: number, radiusX: number, alpha: number) => {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.fillStyle = `rgba(12, 18, 14, ${0.24 * alpha})`;
      ctx.beginPath();
      ctx.ellipse(Math.round(x), Math.round(y), Math.round(radiusX), 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawJungleFoliage = (groundY: number, opacity: number, timeSec: number) => {
      if (opacity <= 0.02) return;
      ctx.save();
      ctx.globalAlpha = opacity;

      // Soft misty rainforest ground glow
      const mistGrad = ctx.createLinearGradient(0, groundY - 26, 0, groundY + 6);
      mistGrad.addColorStop(0, 'rgba(163, 206, 145, 0)');
      mistGrad.addColorStop(0.65, 'rgba(46, 125, 50, 0.16)');
      mistGrad.addColorStop(1, 'rgba(16, 48, 24, 0.34)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, groundY - 26, width, 32);

      // Traveling wind gusts blowing naturally left-to-right across fern & grass clusters
      const step = width < 640 ? 34 : 42;
      const count = Math.ceil(width / step) + 1;
      for (let i = 0; i < count; i += 1) {
        const bx = i * step + ((i % 2) * 8 - 4);
        const gustWave =
          Math.sin(timeSec * 1.45 - bx * 0.015) * 0.55 +
          Math.sin(timeSec * 2.7 - bx * 0.028) * 0.25 +
          0.45;
        const bend = 2.5 + gustWave * 5.2;
        const bladeH = 11 + (i % 3) * 4;

        // Curved botanical grass blades
        ctx.strokeStyle = i % 2 === 0 ? '#1B4D26' : '#256433';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, groundY);
        ctx.quadraticCurveTo(bx + bend * 0.35, groundY - bladeH * 0.55, bx + bend, groundY - bladeH);
        ctx.stroke();

        ctx.strokeStyle = i % 3 === 0 ? '#3E8845' : '#2E7D32';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx + 5, groundY);
        ctx.quadraticCurveTo(
          bx + 5 + bend * 0.4,
          groundY - (bladeH - 3) * 0.55,
          bx + 5 + bend * 1.15,
          groundY - (bladeH - 3),
        );
        ctx.stroke();

        // Lush fern mini-frond every third cluster
        if (i % 3 === 0) {
          ctx.strokeStyle = '#569F4E';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(bx - 5, groundY);
          ctx.quadraticCurveTo(
            bx - 5 + bend * 0.45,
            groundY - 7,
            bx - 5 + bend * 1.25,
            groundY - 12,
          );
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    const drawLeopardTree = (
      treeX: number,
      groundYPos: number,
      branchYPos: number,
      opacity: number,
      viewportMode: 'mobile' | 'tablet' | 'desktop',
      timeSec: number,
    ) => {
      if (opacity <= 0.02) return;
      const isMobileView = viewportMode === 'mobile';
      const isTabletView = viewportMode === 'tablet';
      const gustShift = Math.sin(timeSec * 1.4 - 0.5) * 2.2 + Math.sin(timeSec * 2.6) * 0.8;
      const trunkX = Math.round(treeX - (isMobileView ? 11 : isTabletView ? 14 : 16));
      const trunkW = isMobileView ? 7 : isTabletView ? 8 : 9;
      const trunkTopY = Math.round(branchYPos - (isMobileView ? 4 : isTabletView ? 5 : 6));
      const canopyY = Math.round(branchYPos - (isMobileView ? 14 : isTabletView ? 18 : 21));

      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.imageSmoothingEnabled = false;

      // Roots & shaded mossy trunk
      ctx.fillStyle = '#3B2516';
      ctx.fillRect(trunkX - 3, Math.round(groundYPos - 3), trunkW + 6, 4);
      ctx.fillRect(trunkX, trunkTopY, trunkW, Math.round(groundYPos - trunkTopY));
      ctx.fillStyle = '#563923';
      ctx.fillRect(trunkX + 2, trunkTopY + 2, Math.max(2, Math.floor(trunkW * 0.45)), Math.round(groundYPos - trunkTopY - 3));

      // Sturdy horizontal leopard-resting branch extending right across treeX
      const branchLen = isMobileView ? 36 : isTabletView ? 44 : 50;
      ctx.fillStyle = '#3B2516';
      ctx.fillRect(trunkX + 2, Math.round(branchYPos), branchLen, isMobileView ? 5 : 6);
      ctx.fillStyle = '#5C3E27';
      ctx.fillRect(trunkX + 3, Math.round(branchYPos), branchLen - 4, 2);
      // Fork branch rising into canopy
      ctx.fillStyle = '#3B2516';
      ctx.fillRect(trunkX + Math.round(branchLen * 0.35), canopyY + 4, 4, Math.round(branchYPos - canopyY - 3));

      // Wind-swaying layered rainforest canopy above the resting branch
      const canopySway = Math.round(gustShift);
      const canopyCenterX = Math.round(treeX + (isMobileView ? 2 : 4) + canopySway);
      const clusters = [
        { dx: -20, dy: 2, rx: isMobileView ? 15 : isTabletView ? 19 : 22, ry: isMobileView ? 7 : isTabletView ? 9 : 11, color: '#163D1F' },
        { dx: 12, dy: 3, rx: isMobileView ? 17 : isTabletView ? 21 : 24, ry: isMobileView ? 7 : isTabletView ? 9 : 11, color: '#1A4B25' },
        { dx: -4, dy: -5, rx: isMobileView ? 21 : isTabletView ? 26 : 30, ry: isMobileView ? 8 : isTabletView ? 11 : 13, color: '#256433' },
        { dx: 6, dy: -8, rx: isMobileView ? 14 : isTabletView ? 17 : 20, ry: isMobileView ? 6 : isTabletView ? 8 : 9, color: '#468C45' },
        { dx: -12, dy: -7, rx: isMobileView ? 11 : isTabletView ? 14 : 16, ry: isMobileView ? 5 : isTabletView ? 7 : 8, color: '#6BB054' },
      ];
      for (const c of clusters) {
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.ellipse(canopyCenterX + c.dx, canopyY + c.dy, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hanging vine swaying softly from outer tip of the branch
      const vineX = Math.round(trunkX + branchLen - 3);
      const vineSwing = Math.round(Math.sin(timeSec * 1.9) * 2.5);
      ctx.strokeStyle = '#3D8242';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(vineX, Math.round(branchYPos + 4));
      ctx.quadraticCurveTo(vineX + vineSwing * 0.5, Math.round(branchYPos + 12), vineX + vineSwing, Math.round(branchYPos + 18));
      ctx.stroke();

      ctx.restore();
    };

    const drawSafariJeep = (
      centerX: number,
      groundYPos: number,
      alpha: number,
      wheelAngle: number,
      isStopped: boolean,
      viewportMode: 'mobile' | 'tablet' | 'desktop',
      timeSec: number,
    ) => {
      if (alpha <= 0.02) return;
      const scale = viewportMode === 'mobile' ? 1.05 : viewportMode === 'tablet' ? 1.28 : 1.45;
      const jeepW = Math.round(54 * scale);
      const jeepH = Math.round(28 * scale);
      const bounceY = isStopped
        ? Math.sin(timeSec * 2.4) * 0.35
        : Math.sin(wheelAngle * 2) * 0.9;
      const bodyLeft = Math.round(centerX - jeepW / 2);
      const bodyBottom = Math.round(groundYPos - 5 * scale + bounceY);
      const wheelR = Math.round(6 * scale);
      const frontWheelX = Math.round(centerX - 15 * scale);
      const rearWheelX = Math.round(centerX + 14 * scale);
      const wheelY = Math.round(groundYPos - wheelR);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = false;

      // Soft warm headlight beam shining left toward the sleeping animals when stopped
      if (isStopped) {
        const beamGrad = ctx.createLinearGradient(bodyLeft, bodyBottom - 8 * scale, bodyLeft - 68 * scale, bodyBottom + 4);
        beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.32)');
        beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(bodyLeft + 1, bodyBottom - Math.round(9 * scale));
        ctx.lineTo(bodyLeft - Math.round(68 * scale), groundYPos);
        ctx.lineTo(bodyLeft - Math.round(68 * scale), bodyBottom - Math.round(16 * scale));
        ctx.closePath();
        ctx.fill();
      }

      // Open-top passengers inside cabin (young man in dark blazer + young lady in red dress facing left)
      if (sheetReady) {
        const cabinBaseY = bodyBottom - Math.round(10 * scale);
        const passengerH = Math.round(24 * scale);
        const lookPhase = isStopped ? Math.sin(timeSec * 1.9) : 0;
        const binocRaised = isStopped && Math.sin(timeSec * 1.4) > -0.15;

        const drawPassenger = (
          key: 'man' | 'woman',
          pxX: number,
          leanOffset: number,
          hasBinoculars: boolean,
        ) => {
          const rect = SPRITE_FRAMES[key][0];
          const headTorsoSrcH = Math.round(rect.h * 0.44);
          const aspect = rect.w / rect.h;
          const drawW = Math.round(passengerH * aspect);
          const drawH = Math.round(passengerH * 0.44);
          const bob = isStopped ? Math.round(lookPhase * 0.8) : 0;

          ctx.save();
          ctx.translate(Math.round(pxX), Math.round(cabinBaseY + bob));
          ctx.scale(-1, 1); // Face left toward the animals!
          ctx.drawImage(
            spriteSheet,
            rect.x,
            rect.y,
            rect.w,
            headTorsoSrcH,
            -Math.round(drawW / 2) + leanOffset,
            -drawH + 2,
            drawW,
            drawH,
          );
          if (hasBinoculars) {
            // Tiny pixel binoculars held up toward the animals & tree
            ctx.fillStyle = '#1E293B';
            ctx.fillRect(Math.round(drawW * 0.14), -Math.round(drawH * 0.62), 5, 3);
            ctx.fillStyle = '#93C5FD';
            ctx.fillRect(Math.round(drawW * 0.14) + 4, -Math.round(drawH * 0.62), 1, 2);
          }
          ctx.restore();
        };

        // Lady in front/middle seat, Young Man beside/behind her looking out together
        drawPassenger('woman', centerX - 3 * scale, isStopped ? 1 : 0, false);
        drawPassenger('man', centerX + 9 * scale, isStopped ? 1 : 0, binocRaised);
      }

      // Safari roll-cage & cream canvas roof canopy above passengers
      ctx.fillStyle = '#262D20';
      ctx.fillRect(bodyLeft + Math.round(13 * scale), bodyBottom - Math.round(23 * scale), Math.round(2 * scale), Math.round(14 * scale)); // front windshield post
      ctx.fillRect(bodyLeft + Math.round(29 * scale), bodyBottom - Math.round(23 * scale), Math.round(2 * scale), Math.round(14 * scale));
      ctx.fillRect(bodyLeft + Math.round(44 * scale), bodyBottom - Math.round(23 * scale), Math.round(2 * scale), Math.round(14 * scale));
      // Canvas safari top
      ctx.fillStyle = '#DFD6B5';
      ctx.fillRect(bodyLeft + Math.round(12 * scale), bodyBottom - Math.round(25 * scale), Math.round(36 * scale), Math.round(3 * scale));
      ctx.fillStyle = '#B8AF8B';
      ctx.fillRect(bodyLeft + Math.round(12 * scale), bodyBottom - Math.round(23 * scale), Math.round(36 * scale), Math.round(1 * scale));

      // Main safari Land Cruiser chassis (facing left)
      // Hood (front left)
      ctx.fillStyle = '#6B7A47';
      ctx.fillRect(bodyLeft + Math.round(2 * scale), bodyBottom - Math.round(11 * scale), Math.round(14 * scale), Math.round(9 * scale));
      // Lower door & rear cargo tub (leaving open window cutout above)
      ctx.fillRect(bodyLeft + Math.round(14 * scale), bodyBottom - Math.round(10 * scale), Math.round(34 * scale), Math.round(8 * scale));
      // Highlight stripe & dark chassis underbody
      ctx.fillStyle = '#85965C';
      ctx.fillRect(bodyLeft + Math.round(3 * scale), bodyBottom - Math.round(11 * scale), Math.round(12 * scale), Math.round(2 * scale));
      ctx.fillRect(bodyLeft + Math.round(15 * scale), bodyBottom - Math.round(10 * scale), Math.round(32 * scale), Math.round(2 * scale));
      ctx.fillStyle = '#2B3324';
      ctx.fillRect(bodyLeft, bodyBottom - Math.round(3 * scale), jeepW - Math.round(2 * scale), Math.round(3 * scale));

      // Front bull-bar & glowing amber/cream headlight
      ctx.fillStyle = '#1E241A';
      ctx.fillRect(bodyLeft - Math.round(2 * scale), bodyBottom - Math.round(10 * scale), Math.round(3 * scale), Math.round(9 * scale));
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(bodyLeft, bodyBottom - Math.round(9 * scale), Math.round(3 * scale), Math.round(3 * scale));

      // Rear-mounted spare tire (right side)
      ctx.fillStyle = '#181C18';
      ctx.fillRect(bodyLeft + Math.round(48 * scale), bodyBottom - Math.round(14 * scale), Math.round(4 * scale), Math.round(10 * scale));

      // Spinning knobby safari wheels
      const drawWheel = (wx: number) => {
        ctx.fillStyle = '#141816';
        ctx.beginPath();
        ctx.arc(wx, wheelY, wheelR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#9CA3AF';
        ctx.beginPath();
        ctx.arc(wx, wheelY, Math.max(2, Math.round(wheelR * 0.48)), 0, Math.PI * 2);
        ctx.fill();

        // Spoke rotation indicator
        ctx.strokeStyle = '#374151';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(wx + Math.cos(wheelAngle) * wheelR * 0.45, wheelY + Math.sin(wheelAngle) * wheelR * 0.45);
        ctx.lineTo(wx - Math.cos(wheelAngle) * wheelR * 0.45, wheelY - Math.sin(wheelAngle) * wheelR * 0.45);
        ctx.stroke();
      };
      drawWheel(frontWheelX);
      drawWheel(rearWheelX);

      // Admiring heart / wildlife-watch bubble above the stopped safari couple
      if (isStopped) {
        const bx = Math.round(centerX - 10);
        const by = Math.max(3, Math.round(bodyBottom - jeepH - 13 + Math.sin(timeSec * 3.2) * 1.2));
        ctx.fillStyle = '#172119';
        ctx.fillRect(bx + 1, by, 18, 11);
        ctx.fillRect(bx, by + 1, 20, 9);
        ctx.fillStyle = '#FFFDF8';
        ctx.fillRect(bx + 1, by + 1, 18, 9);
        // Little pointer toward the couple looking left
        ctx.fillStyle = '#172119';
        ctx.fillRect(bx + 6, by + 11, 3, 2);

        const showHeart = Math.floor(timeSec / 2.2) % 2 === 0;
        if (showHeart) {
          ctx.fillStyle = '#C2410C';
          ctx.fillRect(bx + 7, by + 3, 2, 2);
          ctx.fillRect(bx + 11, by + 3, 2, 2);
          ctx.fillRect(bx + 7, by + 4, 6, 2);
          ctx.fillRect(bx + 8, by + 6, 4, 1);
          ctx.fillRect(bx + 9, by + 7, 2, 1);
        } else {
          // Little camera / star sparkle
          ctx.fillStyle = '#1B4D26';
          ctx.fillRect(bx + 6, by + 4, 8, 4);
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(bx + 9, by + 5, 2, 2);
        }
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      if (cancelled) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const timeSec = now / 1000;

      const targetProgress = getScrollProgress();
      smoothProgress += (targetProgress - smoothProgress) * Math.min(1, dt * 7.5);
      if (Math.abs(targetProgress - smoothProgress) < 0.0004) {
        smoothProgress = targetProgress;
      }

      const isMobile = width < 768;
      const isTablet = width >= 768 && width < 1024;
      const viewportMode: 'mobile' | 'tablet' | 'desktop' = isMobile
        ? 'mobile'
        : isTablet
          ? 'tablet'
          : 'desktop';
      const groundY = isMobile ? height - mobileNavClearance : height - 8;
      const centerX = width * 0.5;
      const tableSeatGap = isMobile ? 20 : isTablet ? 24 : 28;
      const maxSafeSpread = Math.max(48, centerX - tableSeatGap - 74);
      const coupleSpread = Math.min(isMobile ? 110 : isTablet ? 185 : 240, width * 0.32, maxSafeSpread);

      // 1. Man + Woman: 0–16% walk in and meet at table, 16–45% idle/seated hold
      const walkProgress = clamp(smoothProgress / 0.16, 0, 1);
      const walkEased = easeOutCubic(walkProgress);
      const targetManX = centerX - tableSeatGap - (1 - walkEased) * coupleSpread;
      const targetWomanX = centerX + tableSeatGap + (1 - walkEased) * coupleSpread;

      if (!initializedPositions) {
        manState.x = targetManX;
        womanState.x = targetWomanX;
        manState.y = groundY;
        womanState.y = groundY;
      }

      const prevManX = manState.x;
      const prevWomanX = womanState.x;
      manState.x += (targetManX - manState.x) * Math.min(1, dt * 14);
      womanState.x += (targetWomanX - womanState.x) * Math.min(1, dt * 14);
      manState.y = groundY;
      womanState.y = groundY;
      manState.vx = (manState.x - prevManX) / dt;
      womanState.vx = (womanState.x - prevWomanX) / dt;
      manState.facing = manState.vx < -4 ? -1 : 1;
      womanState.facing = womanState.vx > 4 ? 1 : -1;

      if (Math.abs(manState.vx) > 6) {
        manState.frameTimer += dt * (4 + Math.min(8, Math.abs(manState.vx) * 0.03));
        if (manState.frameTimer >= 1) {
          manState.frameIndex = (manState.frameIndex + 1) % 5;
          manState.frameTimer = 0;
          if (smoothProgress < 0.45) {
            trails.push({
              x: manState.x - manState.facing * 6,
              y: groundY - 2,
              vx: -manState.facing * 14,
              life: 0.45,
              maxLife: 0.45,
              color: 'rgba(220, 232, 224, 0.75)',
              width: 10,
            });
          }
        }
      } else {
        manState.frameIndex = 0;
      }

      if (Math.abs(womanState.vx) > 6) {
        womanState.frameTimer += dt * (4 + Math.min(8, Math.abs(womanState.vx) * 0.03));
        if (womanState.frameTimer >= 1) {
          womanState.frameIndex = (womanState.frameIndex + 1) % 5;
          womanState.frameTimer = 0;
          if (smoothProgress < 0.45) {
            trails.push({
              x: womanState.x - womanState.facing * 6,
              y: groundY - 2,
              vx: -womanState.facing * 14,
              life: 0.45,
              maxLife: 0.45,
              color: 'rgba(220, 232, 224, 0.75)',
              width: 10,
            });
          }
        }
      } else {
        womanState.frameIndex = 0;
      }

      const coupleAlpha =
        smoothProgress <= 0.45 ? 1 : clamp(1 - (smoothProgress - 0.45) / 0.08, 0, 1);
      const sitFactor =
        smoothProgress >= 0.3 && smoothProgress <= 0.48
          ? clamp((smoothProgress - 0.28) / 0.03, 0, 1)
          : 0;

      if (coupleAlpha > 0.25 && smoothProgress >= 0.14 && smoothProgress <= 0.46) {
        steamTimer += dt;
        const steamInterval = sitFactor > 0.5 ? 0.24 : 0.48;
        if (steamTimer > steamInterval) {
          steamTimer = 0;
          const spoutChoice = Math.random();
          const steamX =
            spoutChoice < 0.34 ? centerX - 10 : spoutChoice < 0.67 ? centerX : centerX + 10;
          particles.push({
            x: steamX,
            y: groundY - (isMobile ? 24 : isTablet ? 27 : 30),
            vx: (Math.random() - 0.5) * 6,
            vy: -14 - Math.random() * 8,
            size: 2,
            life: 1.1,
            maxLife: 1.1,
            color: 'rgba(255, 251, 240, 0.88)',
            kind: 'steam',
          });
        }
      }

      // 2. Santa crosses with his sack of gifts: 45–60%
      const santaProgress = clamp((smoothProgress - 0.45) / 0.15, 0, 1);
      const santaVisible = smoothProgress >= 0.44 && smoothProgress <= 0.62;
      const targetSantaX = -48 + santaProgress * (width + 96);
      if (!initializedPositions) {
        santaState.x = targetSantaX;
      }
      const prevSantaX = santaState.x;
      santaState.x += (targetSantaX - santaState.x) * Math.min(1, dt * 14);
      santaState.y = groundY;
      santaState.vx = (santaState.x - prevSantaX) / dt;
      santaState.facing = santaState.vx < -4 ? -1 : 1;

      if (santaVisible) {
        if (Math.abs(santaState.vx) > 5) {
          santaState.frameTimer += dt * 8;
          if (santaState.frameTimer >= 1) {
            santaState.frameIndex = (santaState.frameIndex + 1) % santaFrames.length;
            santaState.frameTimer = 0;
            trails.push({
              x: santaState.x - santaState.facing * 10,
              y: groundY - 2,
              vx: -santaState.facing * 18,
              life: 0.5,
              maxLife: 0.5,
              color: 'rgba(255, 255, 255, 0.8)',
              width: 14,
            });
          }
        }
        santaSnowTimer += dt;
        if (santaSnowTimer > 0.08) {
          santaSnowTimer = 0;
          particles.push({
            x: santaState.x + (Math.random() - 0.5) * 24,
            y: groundY - 12 - Math.random() * 26,
            vx: (Math.random() - 0.5) * 18,
            vy: 14 + Math.random() * 14,
            size: Math.random() > 0.5 ? 3 : 2,
            life: 1.0,
            maxLife: 1.0,
            color: Math.random() > 0.25 ? '#FFFFFF' : '#FDE68A',
            kind: 'snow',
          });
        }
      }

      // 3. Big Five animals run in, staggered (60–86%), settle into jungle footer (86–95%), then sleep (leopard on tree, others on ground) 95–100%
      const jungleOpacity = clamp((smoothProgress - 0.84) / 0.1, 0, 1);
      const settleFactor = clamp((smoothProgress - 0.86) / 0.06, 0, 1);
      const sleepFactor = clamp((smoothProgress - 0.945) / 0.03, 0, 1);
      const leopardBranchY = groundY - (isMobile ? 24 : isTablet ? 31 : 38);
      const animalMargin = isMobile ? 24 : isTablet ? 44 : 56;
      const getAnimalTargetRatio = (cue: AnimalCue) =>
        isMobile
          ? MOBILE_ANIMAL_RATIOS[cue.key]
          : isTablet
            ? TABLET_ANIMAL_RATIOS[cue.key]
            : cue.targetRatio;

      for (const cue of ANIMAL_CUES) {
        const state = animalStates[cue.key];
        const runProgress = clamp(
          (smoothProgress - cue.enterStart) / (cue.enterEnd - cue.enterStart),
          0,
          1,
        );
        const startX = cue.fromSide === 'left' ? -72 : width + 72;
        const restX = clamp(width * getAnimalTargetRatio(cue), animalMargin, width - animalMargin);
        const targetX = startX + easeOutCubic(runProgress) * (restX - startX);

        const climbEased = cue.sleepLocation === 'tree' ? easeOutCubic(settleFactor) : 0;
        const targetY =
          cue.sleepLocation === 'tree'
            ? groundY + (leopardBranchY - groundY) * climbEased + sleepFactor * 2
            : groundY + sleepFactor * 2;

        if (!initializedPositions) {
          state.x = targetX;
          state.y = targetY;
        }
        const prevX = state.x;
        state.x += (targetX - state.x) * Math.min(1, dt * 12);
        state.y += (targetY - state.y) * Math.min(1, dt * 12);
        state.vx = (state.x - prevX) / dt;
        state.facing = Math.abs(state.vx) > 6 ? (state.vx >= 0 ? 1 : -1) : cue.targetFacing;

        if (Math.abs(state.vx) > 8 && smoothProgress >= cue.enterStart) {
          state.frameTimer += dt * (6 + Math.min(8, Math.abs(state.vx) * 0.025));
          if (state.frameTimer >= 1) {
            state.frameIndex = (state.frameIndex + 1) % 5;
            state.frameTimer = 0;
            trails.push({
              x: state.x - state.facing * 14,
              y: groundY - 2,
              vx: -state.facing * 22,
              life: 0.42,
              maxLife: 0.42,
              color: 'rgba(217, 169, 108, 0.72)',
              width: 12,
            });
            particles.push({
              x: state.x - state.facing * 12,
              y: groundY - 3,
              vx: -state.facing * (12 + Math.random() * 14),
              vy: -6 - Math.random() * 10,
              size: 2,
              life: 0.55,
              maxLife: 0.55,
              color: 'rgba(217, 169, 108, 0.85)',
              kind: 'dust',
            });
          }
        } else if (runProgress >= 0.99) {
          state.frameIndex = 0;
        }
      }

      // 4. Safari Land Cruiser with the young man & lady drives in, stops, and admires the animals (95–100%)
      const safariVisible = smoothProgress >= 0.945;
      const safariFade = safariVisible ? clamp((smoothProgress - 0.945) / 0.015, 0, 1) : 0;
      const safariDriveProgress = clamp((smoothProgress - 0.95) / 0.03, 0, 1);
      const safariStopped = safariDriveProgress >= 0.96;
      const safariParkX = isMobile
        ? clamp(width - 96, Math.min(width - 92, 172), width - 92)
        : isTablet
          ? clamp(width * 0.84, width - 156, width - 106)
          : clamp(width * 0.88, width - 176, width - 92);
      const safariStartX = width + 78;
      const targetSafariX = safariStartX + easeOutCubic(safariDriveProgress) * (safariParkX - safariStartX);
      if (!initializedPositions) {
        safariState.x = targetSafariX;
      }
      const prevSafariX = safariState.x;
      safariState.x += (targetSafariX - safariState.x) * Math.min(1, dt * 10);
      safariState.vx = (safariState.x - prevSafariX) / dt;
      safariState.wheelAngle += safariState.vx * dt * 0.14;

      if (safariVisible && Math.abs(safariState.vx) > 8) {
        safariDustTimer += dt;
        if (safariDustTimer > 0.07) {
          safariDustTimer = 0;
          particles.push({
            x: safariState.x + (isMobile ? 16 : 24),
            y: groundY - 3,
            vx: 14 + Math.random() * 16,
            vy: -6 - Math.random() * 8,
            size: 2,
            life: 0.5,
            maxLife: 0.5,
            color: 'rgba(217, 169, 108, 0.82)',
            kind: 'dust',
          });
        }
      }

      if (sleepFactor > 0.35) {
        zzzTimer += dt;
        if (zzzTimer > 0.55) {
          zzzTimer = 0;
          const cue = ANIMAL_CUES[Math.floor(Math.random() * ANIMAL_CUES.length)];
          const st = animalStates[cue.key];
          particles.push({
            x: st.x + st.facing * 12,
            y: st.y - (isMobile ? 16 : 20),
            vx: 4 + Math.random() * 4,
            vy: -11 - Math.random() * 5,
            size: 10,
            life: 1.7,
            maxLife: 1.7,
            color: '#E4EFDC',
            kind: 'zzz',
            text: Math.random() > 0.5 ? 'z' : 'Z',
          });
        }
      }

      if (settleFactor > 0.45) {
        fireflyTimer += dt;
        if (fireflyTimer > 0.24) {
          fireflyTimer = 0;
          particles.push({
            x: Math.random() * width,
            y: groundY - 4 - Math.random() * 20,
            vx: 8 + Math.random() * 14,
            vy: -3 - Math.random() * 7,
            size: Math.random() > 0.65 ? 3 : 2,
            life: 1.7,
            maxLife: 1.7,
            color: Math.random() > 0.35 ? '#D9F99D' : '#69AD56',
            kind: 'firefly',
          });
        }
      }

      initializedPositions = true;

      // Update trails & particles
      trails = trails
        .map((tr) => ({ ...tr, x: tr.x + tr.vx * dt, life: tr.life - dt }))
        .filter((tr) => tr.life > 0);

      particles = particles
        .map((pt) => ({
          ...pt,
          x: pt.x + pt.vx * dt,
          y: pt.y + pt.vy * dt,
          life: pt.life - dt,
        }))
        .filter((pt) => pt.life > 0);

      // Render frame
      ctx.clearRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = false;

      // Jungle foliage along bottom edge for 86–100%
      drawJungleFoliage(groundY, jungleOpacity * 0.9, timeSec);

      // Leopard's acacia/rainforest resting tree on the left (86–100%)
      const leopardCue = ANIMAL_CUES[0];
      const leopardTreeX = clamp(width * getAnimalTargetRatio(leopardCue), animalMargin, width - animalMargin);
      drawLeopardTree(leopardTreeX, groundY, leopardBranchY, jungleOpacity, viewportMode, timeSec);

      // Trails
      for (const tr of trails) {
        const ratio = clamp(tr.life / tr.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = ratio * 0.85;
        ctx.fillStyle = tr.color;
        ctx.fillRect(Math.round(tr.x - tr.width / 2), Math.round(tr.y), Math.round(tr.width * ratio), 2);
        ctx.restore();
      }

      // 0–45% Couple & Café Table
      if (coupleAlpha > 0.01) {
        const tableScale = isMobile ? 1.45 : isTablet ? 1.65 : 1.85;
        const tableW = Math.round(tableSprite.width * tableScale);
        const tableH = Math.round(tableSprite.height * tableScale);
        drawShadow(centerX, groundY, tableW * 0.42, coupleAlpha * 0.85);
        ctx.save();
        ctx.globalAlpha = coupleAlpha;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
          tableSprite,
          Math.round(centerX - tableW / 2),
          Math.round(groundY - tableH),
          tableW,
          tableH,
        );
        ctx.restore();

        const humanIdleBob =
          smoothProgress >= 0.16 && smoothProgress < 0.3
            ? Math.sin(timeSec * 3) * 0.8
            : 0;
        const manH = isMobile ? 36 : isTablet ? 42 : 46;
        const womanH = isMobile ? 39 : isTablet ? 45 : 50;
        const seatPullIn = sitFactor * (isMobile ? 4 : isTablet ? 5 : 6);

        drawShadow(manState.x + seatPullIn, groundY, 12, coupleAlpha);
        drawShadow(womanState.x - seatPullIn, groundY, 12, coupleAlpha);

        if (sitFactor >= 0.5) {
          const turnDuration = 1.5;
          const turnIndex = Math.floor(timeSec / turnDuration);
          const turnProgress = (timeSec % turnDuration) / turnDuration;
          const activeSpeaker: 'man' | 'woman' = turnIndex % 2 === 0 ? 'man' : 'woman';
          const manSeatedX = manState.x + seatPullIn;
          const womanSeatedX = womanState.x - seatPullIn;

          drawSeatedTeaCharacter(
            'man',
            manSeatedX,
            groundY,
            manH,
            1,
            coupleAlpha,
            timeSec * 2.2,
            activeSpeaker === 'man',
            timeSec,
          );
          drawSeatedTeaCharacter(
            'woman',
            womanSeatedX,
            groundY,
            womanH,
            -1,
            coupleAlpha,
            timeSec * 2.2 + 1.4,
            activeSpeaker === 'woman',
            timeSec + 0.8,
          );

          const speakerH = activeSpeaker === 'man' ? manH : womanH;
          const speakerHeadTopY = groundY - Math.round(speakerH * 0.81) + 3;
          drawConversationBubble(
            activeSpeaker === 'man' ? manSeatedX : womanSeatedX,
            speakerHeadTopY,
            activeSpeaker === 'man' ? 1 : -1,
            coupleAlpha * sitFactor,
            turnProgress,
            turnIndex,
            timeSec,
          );
        } else {
          drawSpriteFrame(
            'man',
            manState.frameIndex,
            manState.x,
            groundY + humanIdleBob,
            manH,
            manState.facing,
            coupleAlpha,
          );
          drawSpriteFrame(
            'woman',
            womanState.frameIndex,
            womanState.x,
            groundY - humanIdleBob,
            womanH,
            womanState.facing,
            coupleAlpha,
          );
        }
      }

      // 45–60% Santa with gift sack
      if (santaVisible) {
        const santaFade =
          smoothProgress < 0.46
            ? clamp((smoothProgress - 0.44) / 0.02, 0, 1)
            : smoothProgress > 0.59
              ? clamp(1 - (smoothProgress - 0.59) / 0.03, 0, 1)
              : 1;
        const santaScale = isMobile ? 1.75 : isTablet ? 1.95 : 2.15;
        const sFrame = santaFrames[santaState.frameIndex % santaFrames.length];
        const drawW = Math.round(sFrame.width * santaScale);
        const drawH = Math.round(sFrame.height * santaScale);
        drawShadow(santaState.x, groundY, 15, santaFade);
        ctx.save();
        ctx.globalAlpha = santaFade;
        ctx.imageSmoothingEnabled = false;
        ctx.translate(Math.round(santaState.x), Math.round(groundY));
        ctx.scale(santaState.facing, 1);
        ctx.drawImage(sFrame, -Math.round(drawW / 2), -drawH, drawW, drawH);
        ctx.restore();
      }

      // 60–100% Big Five Animals (leopard sleeps on tree branch, others sleep down on ground 95–100%)
      for (const cue of ANIMAL_CUES) {
        if (smoothProgress < cue.enterStart) continue;
        const st = animalStates[cue.key];
        const animalH = isMobile
          ? cue.mobileHeight
          : isTablet
            ? Math.round((cue.mobileHeight + cue.desktopHeight) / 2)
            : cue.desktopHeight;
        const breathWave = Math.sin(timeSec * 2.1 + cue.sleepPhase) * 0.038;
        const groundSquashY =
          sleepFactor > 0.01
            ? (1 - sleepFactor * 0.3) * (1 + sleepFactor * breathWave)
            : 1 - settleFactor * 0.05;
        const groundStretchX = 1 + sleepFactor * 0.08;
        const groundCropRatio = 1 - sleepFactor * 0.24;
        const groundTiltRad = st.facing * sleepFactor * (cue.sleepLocation === 'tree' ? 0.04 : 0.08);
        const settleOffsetY = cue.sleepLocation === 'tree' ? 0 : settleFactor * 2 + sleepFactor * 3;
        const shadowRadius = animalH * (0.45 + sleepFactor * 0.14);

        drawShadow(st.x, st.y + 1, shadowRadius, cue.sleepLocation === 'tree' ? 0.65 : 0.9);
        drawSpriteFrame(
          cue.key,
          st.frameIndex,
          st.x,
          st.y + settleOffsetY,
          animalH,
          st.facing,
          1,
          groundSquashY,
          groundStretchX,
          groundTiltRad,
          groundCropRatio,
        );

        // Sleepy closed-eye crescent indicator once curled down on the branch or ground (95–100%)
        if (sleepFactor > 0.45) {
          ctx.save();
          ctx.globalAlpha = sleepFactor;
          ctx.fillStyle = '#E4EFDC';
          ctx.font = 'bold 9px monospace';
          ctx.fillText('◡', Math.round(st.x + st.facing * 9), Math.round(st.y - animalH * 0.34));
          ctx.restore();
        }
      }

      // 95–100% Safari jeep driving in, stopping, with young man & lady admiring the animals
      if (safariVisible) {
        drawShadow(
          safariState.x,
          groundY + 1,
          isMobile ? 22 : isTablet ? 29 : 34,
          safariFade * 0.85,
        );
        drawSafariJeep(
          safariState.x,
          groundY,
          safariFade,
          safariState.wheelAngle,
          safariStopped,
          viewportMode,
          timeSec,
        );
      }

      // Foreground wind-swept grass tufts overlapping paws slightly in jungle footer (86–100%)
      if (jungleOpacity > 0.25) {
        ctx.save();
        ctx.globalAlpha = jungleOpacity * 0.85;
        ctx.strokeStyle = '#184722';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        const step = width < 640 ? 44 : 58;
        for (let x = 14; x < width; x += step) {
          const gust =
            Math.sin(timeSec * 1.6 - x * 0.015) * 0.6 +
            Math.cos(timeSec * 2.9 - x * 0.025) * 0.2 +
            0.45;
          const bend = 2 + gust * 4.5;
          ctx.beginPath();
          ctx.moveTo(x, groundY + 1);
          ctx.quadraticCurveTo(x + bend * 0.4, groundY - 4, x + bend, groundY - 8);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(x + 4, groundY + 1);
          ctx.quadraticCurveTo(x + 4 + bend * 0.5, groundY - 5, x + 4 + bend * 1.2, groundY - 10);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Particles (snow, savannah dust, coffee steam, sleep Zzz, fireflies)
      for (const pt of particles) {
        const ratio = clamp(pt.life / pt.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = ratio;
        ctx.fillStyle = pt.color;
        if (pt.kind === 'zzz' && pt.text) {
          ctx.font = 'bold 11px monospace';
          ctx.fillText(pt.text, Math.round(pt.x), Math.round(pt.y));
        } else {
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
      resizeObserver?.disconnect();
    };
  }, [isOverlayActive]);

  if (prefersReducedMotion) {
    return null;
  }

  return (
    <>
      {isOverlayActive && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          data-testid="homepage-pixel-parade"
          className="motion-reduce:hidden pointer-events-none fixed bottom-0 left-0 w-full h-[calc(164px+env(safe-area-inset-bottom))] md:h-[112px] z-40"
        />
      )}

      <button
        type="button"
        data-no-glass="true"
        onClick={handleToggle}
        aria-pressed={isOverlayActive}
        aria-label={isOverlayActive ? 'Hide animated characters' : 'Show animated characters'}
        title={isOverlayActive ? 'Hide animated characters' : 'Show animated characters'}
        className="motion-reduce:hidden fixed right-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-3 md:right-3 z-[41] w-11 h-11 rounded-full bg-[#141A15]/75 hover:bg-[#141A15]/90 text-white border border-white/20 backdrop-blur-sm shadow-sm inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
      >
        {isOverlayActive ? (
          <EyeOff className="w-4 h-4" aria-hidden="true" />
        ) : (
          <Eye className="w-4 h-4" aria-hidden="true" />
        )}
      </button>
    </>
  );
};
