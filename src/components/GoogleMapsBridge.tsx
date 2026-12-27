import React, { useEffect, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  getGoogleMapsApiKey,
  registerGooglePlacesLibrary,
} from '../lib/placesSearch/googlePlacesProvider';

const PlacesLibraryRegistrar: React.FC = () => {
  const placesLib = useMapsLibrary('places');

  useEffect(() => {
    registerGooglePlacesLibrary(placesLib);
    return () => {
      registerGooglePlacesLibrary(null);
    };
  }, [placesLib]);

  return null;
};

export const GoogleMapsBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const apiKey = getGoogleMapsApiKey();
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  const banner = quotaExceeded ? (
    <div
      role="status"
      className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm"
    >
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  if (!apiKey) {
    return (
      <>
        {banner}
        {children}
      </>
    );
  }

  return (
    <APIProvider apiKey={apiKey} language="en" region="KE">
      <PlacesLibraryRegistrar />
      {banner}
      {children}
    </APIProvider>
  );
};
