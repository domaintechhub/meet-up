import { useCallback, useEffect, useState } from 'react';
import {
  AUTH_EMAIL_COOLDOWN_MS,
  cooldownRemainingMs,
  startAuthEmailCooldown,
  type AuthEmailAction,
} from '../lib/authEmailCooldown';

export function useAuthEmailCooldown(action: AuthEmailAction) {
  const [remainingMs, setRemainingMs] = useState(() => cooldownRemainingMs(action));
  const active = remainingMs > 0;

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setRemainingMs(cooldownRemainingMs(action));
    }, 1000);
    return () => window.clearInterval(id);
  }, [action, active]);

  const start = useCallback(() => {
    startAuthEmailCooldown(action);
    setRemainingMs(AUTH_EMAIL_COOLDOWN_MS);
  }, [action]);

  return {
    remainingMs,
    remainingSeconds: Math.ceil(remainingMs / 1000),
    active,
    start,
  };
}
