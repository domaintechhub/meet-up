import React from 'react';
import { Compass } from 'lucide-react';
import { useT } from '../../contexts/AppPreferencesContext';
import { isBackendEnabled } from '../../lib/dataService';

interface MapSearchPromptProps {
  query: string;
  onSearchMap: () => void;
  compact?: boolean;
}

export const MapSearchPrompt: React.FC<MapSearchPromptProps> = ({
  query,
  onSearchMap,
  compact = false,
}) => {
  const t = useT();
  const demoMode = !isBackendEnabled();

  return (
    <div
      className={`bg-light-surface-container-low border border-light-outline-variant rounded-xl ${
        compact ? 'p-4' : 'p-5'
      } flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Compass className="w-5 h-5 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-title text-title-sm text-light-on-surface">
            {t('places.promptTitle')}
          </p>
          {demoMode && (
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              {t('places.demoNotice')}
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onSearchMap}
        className="min-h-[42px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md cursor-pointer shrink-0 transition-colors"
      >
        {t('places.promptButton', { query: query.trim() })}
      </button>
    </div>
  );
};
