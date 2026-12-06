import React from 'react';
import { Info } from 'lucide-react';
import { isBackendEnabled } from '../lib/dataService';

export const DemoModeBanner: React.FC = () => {
  if (isBackendEnabled()) return null;

  return (
    <div
      role="status"
      className="w-full bg-light-surface-container text-light-on-surface border-b border-light-outline-variant px-4 py-1.5 text-center"
    >
      <p className="inline-flex items-center justify-center gap-1.5 font-label text-label-sm sm:text-label-md text-light-on-surface-variant">
        <Info className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
        <span>Demo mode — data stays on this device</span>
      </p>
    </div>
  );
};
