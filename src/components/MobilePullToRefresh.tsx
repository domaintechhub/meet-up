import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

interface MobilePullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  disabled?: boolean;
}

const PULL_THRESHOLD = 64;
const MAX_PULL_DISTANCE = 92;
const MIN_REFRESH_MS = 650;
const MOBILE_MAX_WIDTH = 767;

function hasScrolledAncestor(target: EventTarget | null): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.scrollTop > 0) {
      const style = window.getComputedStyle(node);
      if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

function isIgnoredTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.closest(
      '[role="dialog"], .leaflet-container, input, textarea, select, [contenteditable="true"], [data-no-pull-refresh="true"]',
    ),
  );
}

export const MobilePullToRefresh: React.FC<MobilePullToRefreshProps> = ({
  onRefresh,
  disabled = false,
}) => {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;
  const refreshingRef = useRef(false);
  refreshingRef.current = isRefreshing;

  const gestureRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    distance: number;
    hapticFired: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    distance: 0,
    hapticFired: false,
  });

  useEffect(() => {
    if (disabled || typeof window === 'undefined') return;

    const resetGesture = () => {
      gestureRef.current.active = false;
      gestureRef.current.distance = 0;
      gestureRef.current.hapticFired = false;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current) return;
      if (window.innerWidth > MOBILE_MAX_WIDTH) return;
      if (e.touches.length !== 1) return;
      if (window.scrollY > 0) return;
      if (isIgnoredTarget(e.target) || hasScrolledAncestor(e.target)) return;

      const touch = e.touches[0];
      gestureRef.current = {
        active: true,
        startX: touch.clientX,
        startY: touch.clientY,
        distance: 0,
        hapticFired: false,
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      const g = gestureRef.current;
      if (!g.active || refreshingRef.current) return;
      if (e.touches.length !== 1) {
        resetGesture();
        setPullDistance(0);
        return;
      }

      if (window.scrollY > 0) {
        resetGesture();
        setPullDistance(0);
        return;
      }

      const touch = e.touches[0];
      const deltaY = touch.clientY - g.startY;
      const deltaX = touch.clientX - g.startX;

      if (deltaY < -6) {
        resetGesture();
        setPullDistance(0);
        return;
      }

      if (deltaY <= 0) {
        g.distance = 0;
        setPullDistance(0);
        return;
      }

      // Cancel pull gesture if user is swiping horizontally (e.g. carousels or cards).
      if (Math.abs(deltaX) > deltaY * 0.9 && deltaY < 24) {
        resetGesture();
        setPullDistance(0);
        return;
      }

      if (deltaY > 8 && e.cancelable) {
        e.preventDefault();
      }

      const damped = Math.min(deltaY * 0.48, MAX_PULL_DISTANCE);
      g.distance = damped;
      setPullDistance(damped);

      if (damped >= PULL_THRESHOLD && !g.hapticFired) {
        g.hapticFired = true;
        try {
          navigator.vibrate?.(12);
        } catch {
          // Ignore devices/browsers without vibration support.
        }
      } else if (damped < PULL_THRESHOLD && g.hapticFired) {
        g.hapticFired = false;
      }
    };

    const handleTouchEnd = () => {
      const g = gestureRef.current;
      if (!g.active) return;

      const shouldRefresh = g.distance >= PULL_THRESHOLD && !refreshingRef.current;
      resetGesture();

      if (!shouldRefresh) {
        setPullDistance(0);
        return;
      }

      setIsRefreshing(true);
      setPullDistance(56);
      const startedAt = Date.now();

      Promise.resolve()
        .then(() => onRefreshRef.current())
        .catch(() => {
          // Errors are handled inside app refresh/sync handlers.
        })
        .finally(() => {
          const remaining = Math.max(0, MIN_REFRESH_MS - (Date.now() - startedAt));
          window.setTimeout(() => {
            setIsRefreshing(false);
            setPullDistance(0);
          }, remaining);
        });
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [disabled]);

  const visible = isRefreshing || pullDistance > 6;
  const ready = pullDistance >= PULL_THRESHOLD;
  const progress = Math.min(pullDistance / PULL_THRESHOLD, 1);
  const translateY = visible ? Math.round(pullDistance - 52) : -68;

  return (
    <div
      aria-live="polite"
      role="status"
      className={`md:hidden pointer-events-none fixed inset-x-0 top-0 z-[70] flex justify-center transition-opacity duration-150 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div
        style={{
          transform: `translate3d(0, ${translateY + 14}px, 0)`,
        }}
        className={`mt-[env(safe-area-inset-top)] inline-flex items-center gap-2 h-10 px-3.5 rounded-full bg-white border shadow-[0_8px_24px_rgba(0,0,0,0.14)] transition-transform ${
          isRefreshing ? 'duration-200 ease-out' : pullDistance === 0 ? 'duration-200 ease-out' : 'duration-0'
        } ${ready || isRefreshing ? 'border-[#BBF7D0] text-[#15803D]' : 'border-[#E5E7EB] text-[#4B5563]'}`}
      >
        <RefreshCw
          className={`w-4 h-4 shrink-0 ${
            isRefreshing ? 'animate-spin text-[#16A34A]' : ready ? 'text-[#16A34A]' : 'text-[#6B7280]'
          }`}
          style={
            isRefreshing
              ? undefined
              : { transform: `rotate(${Math.round(progress * 300)}deg)` }
          }
          aria-hidden="true"
        />
        <span className="font-label text-[12px] font-semibold whitespace-nowrap">
          {isRefreshing ? 'Refreshing...' : ready ? 'Release to refresh' : 'Pull to refresh'}
        </span>
      </div>
    </div>
  );
};
