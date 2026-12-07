import React from 'react';
import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import { isDemoMode } from '../lib/appMode';

export const DemoModeBanner: React.FC = () => {
  if (!isDemoMode) return null;

  return (
    <div
      role="status"
      className="w-full bg-light-surface-container text-light-on-surface border-b border-light-outline-variant px-4 py-1.5 text-center"
    >
      <p className="inline-flex flex-wrap items-center justify-center gap-1.5 font-label text-label-sm sm:text-label-md text-light-on-surface-variant">
        <Info className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
        <span>Preview mode — changes stay on this device</span>
        {import.meta.env.DEV && (
          <Link
            to="/setup"
            className="ml-1 underline underline-offset-2 text-light-primary hover:opacity-80"
          >
            Setup status
          </Link>
        )}
      </p>
    </div>
  );
};
