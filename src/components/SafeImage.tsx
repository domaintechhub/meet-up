import React, { useEffect, useState } from 'react';
import { Coffee } from 'lucide-react';
import { usePreferences } from '../contexts/AppPreferencesContext';
import { sanitizeHttpUrl } from '../lib/validation';

interface SafeImageProps {
  src?: string;
  alt: string;
  width: number;
  height: number;
  eager?: boolean;
  className?: string;
  wrapperClassName?: string;
  fallbackInitials?: string;
  fallbackLabel?: string;
  draggable?: boolean;
  lowPriority?: boolean;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  width,
  height,
  eager = false,
  className = 'w-full h-full object-cover',
  wrapperClassName = 'relative w-full h-full overflow-hidden bg-light-surface-container',
  fallbackInitials,
  fallbackLabel,
  draggable,
  lowPriority = false,
}) => {
  const { dataSaver } = usePreferences();
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  const isRootRelativeAsset = Boolean(src && /^\/(?!\/)[^\s\\<>]+$/.test(src));
  const safeSrc =
    src?.startsWith('data:image/') || src?.startsWith('blob:') || isRootRelativeAsset
      ? src
      : sanitizeHttpUrl(src) ?? undefined;
  const showFallback = !safeSrc || errored || dataSaver;

  useEffect(() => {
    setLoaded(false);
    setErrored(false);
  }, [safeSrc]);

  return (
    <div className={wrapperClassName}>
      {!showFallback && !loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-light-surface-container-high animate-pulse motion-reduce:animate-none"
        />
      )}

      {showFallback ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-light-surface-container text-light-primary p-3 text-center">
          {fallbackInitials ? (
            <span className="font-title font-semibold text-title-lg text-light-on-surface">{fallbackInitials}</span>
          ) : (
            <Coffee className="w-6 h-6 text-light-on-surface" aria-hidden="true" />
          )}
          {fallbackLabel && (
            <span className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">
              {fallbackLabel}
            </span>
          )}
          {dataSaver && src && !fallbackInitials && !fallbackLabel && (
            <span className="font-mono text-[12px] leading-[16px] text-light-on-surface-variant">
              Data saver
            </span>
          )}
        </div>
      ) : (
        <img
          src={safeSrc}
          alt={alt}
          width={width}
          height={height}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          fetchPriority={eager ? 'high' : lowPriority ? 'low' : undefined}
          draggable={draggable}
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
          className={`${className} transition-opacity duration-200 motion-reduce:transition-none ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
};
