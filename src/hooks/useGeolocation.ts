import { useCallback, useEffect, useRef, useState } from 'react';
import { haversineKm, roundCoordsTo001 } from '../lib/geo';
import { Coordinates } from '../types';

export type GeolocationStatus = 'idle' | 'loading' | 'granted' | 'denied' | 'unsupported' | 'error';
export type GeolocationPermissionState = 'unknown' | 'granted' | 'prompt' | 'denied';

export interface RequestLocationOptions {
  /** When true, automatic background probes stay quiet if permission is denied instead of surfacing an error state. */
  silent?: boolean;
}

const MOVEMENT_THRESHOLD_KM = 0.25;

export function useGeolocation() {
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [status, setStatus] = useState<GeolocationStatus>('idle');
  const [permissionState, setPermissionState] = useState<GeolocationPermissionState>('unknown');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const coordsRef = useRef<Coordinates | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const commitCoords = useCallback((rawLat: number, rawLng: number) => {
    const next = roundCoordsTo001({ lat: rawLat, lng: rawLng });
    const prev = coordsRef.current;
    if (prev && haversineKm(prev, next) < MOVEMENT_THRESHOLD_KM) {
      return;
    }
    coordsRef.current = next;
    setCoords(next);
  }, []);

  const stopWatching = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof window !== 'undefined' &&
      'geolocation' in navigator &&
      typeof navigator.geolocation.clearWatch === 'function'
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const startWatching = useCallback(() => {
    if (
      watchIdRef.current !== null ||
      typeof window === 'undefined' ||
      !('geolocation' in navigator) ||
      typeof navigator.geolocation.watchPosition !== 'function'
    ) {
      return;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        commitCoords(position.coords.latitude, position.coords.longitude);
        setStatus('granted');
        setPermissionState('granted');
        setErrorMessage(null);
      },
      () => {
        // Keep last good coordinates if a background watch tick transiently fails
      },
      {
        enableHighAccuracy: false,
        timeout: 12000,
        maximumAge: 60 * 1000,
      },
    );
  }, [commitCoords]);

  const requestLocation = useCallback(
    (options?: RequestLocationOptions) => {
      const silent = Boolean(options?.silent);
      if (typeof window === 'undefined' || !('geolocation' in navigator)) {
        if (!silent) {
          setStatus('unsupported');
          setErrorMessage('Location services are not available in this browser.');
        }
        return;
      }

      if (!silent) {
        setStatus('loading');
        setErrorMessage(null);
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          commitCoords(position.coords.latitude, position.coords.longitude);
          setStatus('granted');
          setPermissionState('granted');
          setErrorMessage(null);
          startWatching();
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            setPermissionState('denied');
            if (!silent) {
              setStatus('denied');
              setErrorMessage(
                'Location permission was declined. Pick your city or neighborhood below to see distances.',
              );
            }
          } else if (err.code === err.TIMEOUT) {
            if (!silent) {
              setStatus('error');
              setErrorMessage(
                'Could not determine your location in time. Try again or pick your city or neighborhood.',
              );
            }
          } else if (!silent) {
            setStatus('error');
            setErrorMessage('Could not read your device location right now.');
          }
        },
        {
          enableHighAccuracy: false,
          timeout: 8000,
          maximumAge: 5 * 60 * 1000,
        },
      );
    },
    [commitCoords, startWatching],
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) return;

    let cancelled = false;
    let permStatus: PermissionStatus | null = null;
    const handlePermChange = () => {
      if (cancelled || !permStatus) return;
      if (permStatus.state === 'granted') {
        setPermissionState('granted');
        requestLocation({ silent: true });
      } else if (permStatus.state === 'denied') {
        setPermissionState('denied');
        stopWatching();
      } else {
        setPermissionState('prompt');
      }
    };

    const permissionsApi = (navigator as Navigator & { permissions?: Permissions }).permissions;
    if (permissionsApi && typeof permissionsApi.query === 'function') {
      permissionsApi
        .query({ name: 'geolocation' as PermissionName })
        .then((res) => {
          if (cancelled) return;
          permStatus = res;
          if (res.state === 'granted') {
            setPermissionState('granted');
            requestLocation({ silent: true });
          } else if (res.state === 'denied') {
            setPermissionState('denied');
          } else {
            setPermissionState('prompt');
          }
          res.addEventListener?.('change', handlePermChange);
        })
        .catch(() => {
          // Permissions API unsupported or rejected; ignore silently
        });
    }

    return () => {
      cancelled = true;
      permStatus?.removeEventListener?.('change', handlePermChange);
      stopWatching();
    };
  }, [requestLocation, stopWatching]);

  const clearLocation = useCallback(() => {
    stopWatching();
    coordsRef.current = null;
    setCoords(null);
    setStatus('idle');
    setErrorMessage(null);
  }, [stopWatching]);

  return {
    coords,
    status,
    permissionState,
    errorMessage,
    requestLocation,
    clearLocation,
  };
}
