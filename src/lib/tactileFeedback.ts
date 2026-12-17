export const TACTILE_CONTROL_SELECTOR =
  'button:not(:disabled), [role="button"]:not([aria-disabled="true"]), input[type="button"]:not(:disabled), input[type="submit"]:not(:disabled), a[href][class*="rounded-"]';

export const TACTILE_LINK_SELECTOR = 'a[href]';

const MIN_PRESS_DURATION_MS = 150;
const GLASS_FLASH_DURATION_MS = 340;
const HAPTIC_DEBOUNCE_MS = 45;
const SYNTHETIC_CLICK_GUARD_MS = 90;

let lastHapticAt: number | null = null;

export function triggerHapticPulse(durationMs = 10): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (lastHapticAt !== null && now - lastHapticAt < HAPTIC_DEBOUNCE_MS) {
    return false;
  }
  lastHapticAt = now;

  try {
    return navigator.vibrate(durationMs);
  } catch {
    return false;
  }
}

export function resetTactileFeedbackForTests(): void {
  lastHapticAt = null;
}

function isDisabledControl(el: HTMLElement): boolean {
  if ((el as HTMLButtonElement | HTMLInputElement).disabled) return true;
  if (el.getAttribute('aria-disabled') === 'true') return true;
  return false;
}

function findTactileTarget(node: EventTarget | null): HTMLElement | null {
  const target = node as HTMLElement | null;
  if (!target || typeof target.closest !== 'function') return null;
  const control = target.closest(TACTILE_CONTROL_SELECTOR) as HTMLElement | null;
  if (control && !isDisabledControl(control)) return control;
  const link = target.closest(TACTILE_LINK_SELECTOR) as HTMLElement | null;
  if (link && !isDisabledControl(link)) return link;
  return null;
}

export function installGlobalTactileFeedback(): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }

  const pressTimers = new WeakMap<HTMLElement, number>();
  const pressStartTimes = new WeakMap<HTMLElement, number>();
  const glassTimers = new WeakMap<HTMLElement, number>();
  const lastActivatedAt = new WeakMap<HTMLElement, number>();
  const activePointers = new Map<number, HTMLElement>();

  const prefersReducedMotion = () =>
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const setCoordinates = (el: HTMLElement, clientX?: number, clientY?: number) => {
    if (typeof clientX === 'number' && typeof clientY === 'number') {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const xPct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
        const yPct = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
        const xVal = `${xPct.toFixed(1)}%`;
        const yVal = `${yPct.toFixed(1)}%`;
        el.style.setProperty('--press-x', xVal);
        el.style.setProperty('--press-y', yVal);
        if (el.tagName === 'BUTTON' && el.getAttribute('data-no-glass') !== 'true') {
          el.style.setProperty('--glass-x', xVal);
          el.style.setProperty('--glass-y', yVal);
        }
        return;
      }
    }

    el.style.setProperty('--press-x', '50%');
    el.style.setProperty('--press-y', '50%');
    if (el.tagName === 'BUTTON' && el.getAttribute('data-no-glass') !== 'true') {
      el.style.setProperty('--glass-x', '50%');
      el.style.setProperty('--glass-y', '70%');
    }
  };

  const triggerGlassFlash = (el: HTMLElement) => {
    if (prefersReducedMotion()) return;
    if (el.tagName !== 'BUTTON' || el.getAttribute('data-no-glass') === 'true') return;
    const prevTimer = glassTimers.get(el);
    if (prevTimer) window.clearTimeout(prevTimer);
    el.setAttribute('data-glass-active', 'true');
    const timer = window.setTimeout(() => {
      el.removeAttribute('data-glass-active');
      glassTimers.delete(el);
    }, GLASS_FLASH_DURATION_MS);
    glassTimers.set(el, timer);
  };

  const beginPress = (el: HTMLElement, clientX?: number, clientY?: number, autoRelease = false) => {
    const prevTimer = pressTimers.get(el);
    if (prevTimer) {
      window.clearTimeout(prevTimer);
      pressTimers.delete(el);
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    pressStartTimes.set(el, now);
    lastActivatedAt.set(el, now);

    setCoordinates(el, clientX, clientY);
    el.setAttribute('data-tactile-press', 'true');
    triggerGlassFlash(el);
    triggerHapticPulse(el.matches(TACTILE_CONTROL_SELECTOR) ? 10 : 6);

    if (autoRelease) {
      const timer = window.setTimeout(() => {
        el.removeAttribute('data-tactile-press');
        pressTimers.delete(el);
      }, MIN_PRESS_DURATION_MS);
      pressTimers.set(el, timer);
    }
  };

  const releasePress = (el: HTMLElement) => {
    const prevTimer = pressTimers.get(el);
    if (prevTimer) {
      window.clearTimeout(prevTimer);
      pressTimers.delete(el);
    }
    const startedAt = pressStartTimes.get(el) ?? 0;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const elapsed = now - startedAt;
    const remaining = Math.max(0, MIN_PRESS_DURATION_MS - elapsed);

    if (remaining === 0) {
      el.removeAttribute('data-tactile-press');
      return;
    }

    const timer = window.setTimeout(() => {
      el.removeAttribute('data-tactile-press');
      pressTimers.delete(el);
    }, remaining);
    pressTimers.set(el, timer);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const target = e.target as HTMLElement | null;
    const btn = target?.closest('button:not([data-no-glass="true"])') as HTMLButtonElement | null;
    if (btn && !btn.disabled && !prefersReducedMotion()) {
      setCoordinates(btn, e.clientX, e.clientY);
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    if (typeof e.button === 'number' && e.button !== 0 && e.pointerType === 'mouse') return;
    const el = findTactileTarget(e.target);
    if (!el) return;
    if (typeof e.pointerId === 'number') {
      activePointers.set(e.pointerId, el);
    }
    beginPress(el, e.clientX, e.clientY, false);
  };

  const onPointerEnd = (e: PointerEvent) => {
    if (typeof e.pointerId !== 'number') return;
    const el = activePointers.get(e.pointerId);
    if (!el) return;
    activePointers.delete(e.pointerId);
    releasePress(el);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = findTactileTarget(e.target);
    if (!el) return;
    beginPress(el, undefined, undefined, true);
  };

  const onClick = (e: MouseEvent) => {
    const el = findTactileTarget(e.target);
    if (!el) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const last = lastActivatedAt.get(el);
    if (last !== undefined && now - last < SYNTHETIC_CLICK_GUARD_MS) return;
    const hasCoords = e.clientX !== 0 || e.clientY !== 0;
    beginPress(el, hasCoords ? e.clientX : undefined, hasCoords ? e.clientY : undefined, true);
  };

  const releaseAllActive = () => {
    activePointers.forEach((el) => releasePress(el));
    activePointers.clear();
  };

  const noopTouch = () => {};

  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.addEventListener('pointerup', onPointerEnd, { passive: true });
  document.addEventListener('pointercancel', onPointerEnd, { passive: true });
  document.addEventListener('touchstart', noopTouch, { passive: true });
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('click', onClick, true);
  window.addEventListener('blur', releaseAllActive);

  return () => {
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerdown', onPointerDown);
    document.removeEventListener('pointerup', onPointerEnd);
    document.removeEventListener('pointercancel', onPointerEnd);
    document.removeEventListener('touchstart', noopTouch);
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('click', onClick, true);
    window.removeEventListener('blur', releaseAllActive);
    activePointers.clear();
  };
}
