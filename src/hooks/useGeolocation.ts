import { useCallback, useState } from 'react';
import { roundCoordsTo001 } from '../lib/geo';
import { Coordinates } from '../types';

export type GeolocationStatus = 'idle' | 'loading' | 'granted' | 'denied' | 'unsupported' | 'error';

export function useGeolocation() {
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [status, setStatus] = useState<GeolocationStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const requestLocation = useCallback(() => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setStatus('unsupported');
      setErrorMessage('Location services are not available in this browser.');
      return;
    }

    setStatus('loading');
    setErrorMessage(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords(
          roundCoordsTo001({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          }),
        );
        setStatus('granted');
        setErrorMessage(null);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setStatus('denied');
          setErrorMessage(
            'Location permission was declined. Pick your city or neighborhood below to see distances.',
          );
        } else if (err.code === err.TIMEOUT) {
          setStatus('error');
          setErrorMessage(
            'Could not determine your location in time. Try again or pick your city or neighborhood.',
          );
        } else {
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
  }, []);

  const clearLocation = useCallback(() => {
    setCoords(null);
    setStatus('idle');
    setErrorMessage(null);
  }, []);

  return {
    coords,
    status,
    errorMessage,
    requestLocation,
    clearLocation,
  };
}
