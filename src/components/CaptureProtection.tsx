import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';

const TEMP_BLANK_DURATION_MS = 1600;

export function isCaptureProtectedRoute(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/') return false;
  if (normalized === '/tables' || normalized.startsWith('/tables/')) return false;
  return true;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

function isScreenshotShortcut(event: KeyboardEvent): boolean {
  if (event.key === 'PrintScreen') return true;
  const lower = event.key.toLowerCase();
  // macOS screenshots (Cmd+Shift+3/4/5/6)
  if (event.metaKey && event.shiftKey && (lower === '3' || lower === '4' || lower === '5' || lower === '6')) {
    return true;
  }
  // Windows Snipping Tool (Win+Shift+S) / cross-platform capture shortcuts (Ctrl+Shift+S)
  if ((event.metaKey || event.ctrlKey) && event.shiftKey && lower === 's') {
    return true;
  }
  return false;
}

function clearClipboardBestEffort(): void {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText('').catch(() => {});
    }
  } catch {
    // Ignore clipboard permission errors in restricted contexts.
  }
  try {
    window.getSelection?.()?.removeAllRanges();
  } catch {
    // Ignore selection errors.
  }
}

export const CaptureProtection: React.FC = () => {
  const { pathname } = useLocation();
  const isProtected = isCaptureProtectedRoute(pathname);
  const [isObscured, setIsObscured] = useState(false);
  const tempTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;

    const clearTempTimer = () => {
      if (tempTimerRef.current !== null) {
        window.clearTimeout(tempTimerRef.current);
        tempTimerRef.current = null;
      }
    };

    if (!isProtected) {
      root.removeAttribute('data-capture-protected');
      root.removeAttribute('data-capture-obscured');
      setIsObscured(false);
      clearTempTimer();
      return;
    }

    root.setAttribute('data-capture-protected', 'true');
    // Never blank the screen on route entry or passive blur/visibility events
    // (on iOS Safari/PWA, location prompts, pickers, and system UI trigger blur).
    setIsObscured(false);

    const triggerTempBlank = () => {
      clearTempTimer();
      setIsObscured(true);
      clearClipboardBestEffort();
      tempTimerRef.current = window.setTimeout(() => {
        tempTimerRef.current = null;
        setIsObscured(false);
      }, TEMP_BLANK_DURATION_MS);
    };

    const handleBeforePrint = () => {
      clearTempTimer();
      setIsObscured(true);
    };

    const handleAfterPrint = () => {
      clearTempTimer();
      setIsObscured(false);
    };

    const handlePointerDown = () => {
      if (tempTimerRef.current === null) {
        setIsObscured(false);
      }
    };

    const handleKeyEvent = (event: KeyboardEvent) => {
      if (isScreenshotShortcut(event)) {
        event.preventDefault();
        triggerTempBlank();
      }
    };

    const handleContextMenu = (event: MouseEvent) => {
      if (!isEditableTarget(event.target)) {
        event.preventDefault();
      }
    };

    const handleDragStart = (event: DragEvent) => {
      if (!isEditableTarget(event.target)) {
        event.preventDefault();
      }
    };

    const handleCopyOrCut = (event: ClipboardEvent) => {
      if (!isEditableTarget(event.target)) {
        event.preventDefault();
      }
    };

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyEvent, true);
    window.addEventListener('keyup', handleKeyEvent, true);
    document.addEventListener('contextmenu', handleContextMenu, true);
    document.addEventListener('dragstart', handleDragStart, true);
    document.addEventListener('copy', handleCopyOrCut, true);
    document.addEventListener('cut', handleCopyOrCut, true);

    return () => {
      clearTempTimer();
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyEvent, true);
      window.removeEventListener('keyup', handleKeyEvent, true);
      document.removeEventListener('contextmenu', handleContextMenu, true);
      document.removeEventListener('dragstart', handleDragStart, true);
      document.removeEventListener('copy', handleCopyOrCut, true);
      document.removeEventListener('cut', handleCopyOrCut, true);
      root.removeAttribute('data-capture-protected');
      root.removeAttribute('data-capture-obscured');
    };
  }, [isProtected]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (isProtected && isObscured) {
      root.setAttribute('data-capture-obscured', 'true');
    } else {
      root.removeAttribute('data-capture-obscured');
    }
  }, [isObscured, isProtected]);

  if (!isProtected || !isObscured || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      data-capture-shield="true"
      data-testid="capture-protection-shield"
      aria-hidden="true"
      className="fixed inset-0 z-[9999] bg-black select-none"
    />,
    document.body,
  );
};
