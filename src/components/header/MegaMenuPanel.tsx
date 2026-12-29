import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { DropdownConfig, DropdownKey, MenuItemLink, getPanelWidth } from './menuConfig';
import { aiIllustrationAlt } from '../../lib/placeInfo';

interface MegaMenuPanelProps {
  activeDropdown: DropdownKey | null;
  activeConfig: DropdownConfig | null;
  activePreviewItem: MenuItemLink | null;
  panelLeft: number;
  panelWidth: number;
  prefersReducedMotion: boolean;
  dataSaver: boolean;
  canHover?: boolean;
  onCancelClose: () => void;
  onCloseImmediate: () => void;
  onHoverItem: (id: string) => void;
}

export const MegaMenuPanel: React.FC<MegaMenuPanelProps> = ({
  activeDropdown,
  activeConfig,
  activePreviewItem,
  panelLeft,
  panelWidth,
  prefersReducedMotion,
  dataSaver,
  canHover = true,
  onCancelClose,
  onCloseImmediate,
  onHoverItem,
}) => {
  const resolvedWidth = activeDropdown ? panelWidth || getPanelWidth(activeDropdown) : 0;
  const [failedUrls, setFailedUrls] = React.useState<Record<string, boolean>>({});
  const previewUrl = activePreviewItem?.imageUrl.trim() || '';
  const showPreviewImage = !dataSaver && Boolean(previewUrl) && !failedUrls[previewUrl];

  return (
    <AnimatePresence>
      {activeDropdown && activeConfig && (
        <motion.div
          id="header-mega-menu"
          role="region"
          aria-label={`${activeConfig.ctaLabel} submenu`}
          onMouseEnter={() => {
            if (canHover) onCancelClose();
          }}
          initial={
            prefersReducedMotion
              ? false
              : { opacity: 0, y: -6, scale: 0.98, x: panelLeft, width: resolvedWidth }
          }
          animate={{
            opacity: 1,
            y: 0,
            scale: 1,
            x: panelLeft,
            width: resolvedWidth,
          }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6, scale: 0.98 }}
          transition={{
            x: { type: 'spring', stiffness: 420, damping: 34 },
            width: { type: 'spring', stiffness: 420, damping: 34 },
            opacity: { duration: 0.16 },
            scale: { duration: 0.16 },
          }}
          style={{ left: 0 }}
          className="hidden md:block absolute top-full pt-2.5 z-40 max-w-[calc(100%-32px)]"
        >
          <div className="bg-white text-[#172119] rounded-2xl shadow-[0_26px_70px_rgba(0,0,0,0.3)] border border-black/10 p-4 lg:p-5 flex items-stretch justify-between gap-4 lg:gap-5 overflow-hidden">
            <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
              <div
                className={`grid gap-3.5 lg:gap-5 ${
                  activeConfig.columns.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {activeConfig.columns.map((col, colIdx) => (
                  <div key={colIdx} className="flex flex-col gap-1 min-w-0">
                    {col.heading && (
                      <span className="font-mono text-[12px] leading-[16px] text-[#4D594F] px-2.5 pb-1">
                        {col.heading}
                      </span>
                    )}
                    <div className="flex flex-col gap-0.5">
                      {col.items.map((item) => {
                        const isItemActive = activePreviewItem?.id === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => {
                              if (canHover) onHoverItem(item.id);
                            }}
                            onFocus={() => onHoverItem(item.id)}
                            onClick={() => {
                              onCloseImmediate();
                              item.action();
                            }}
                            className={`w-full min-h-[44px] flex items-center text-left px-2.5 py-2 rounded-lg font-title text-[13px] lg:text-[14px] leading-[18px] lg:leading-[20px] transition-colors cursor-pointer whitespace-nowrap ${
                              isItemActive
                                ? 'bg-[#E4EFDC] text-[#1B4D26]'
                                : 'text-[#172119] hover:bg-[#F7F6F2] hover:text-[#1B4D26]'
                            }`}
                          >
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2.5 border-t border-black/10">
                <button
                  type="button"
                  onClick={() => {
                    onCloseImmediate();
                    activeConfig.onCta();
                  }}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-label text-[13px] text-[#1B4D26] hover:bg-[#E4EFDC] transition-colors cursor-pointer"
                >
                  <span>{activeConfig.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {activePreviewItem && (
              <button
                type="button"
                data-no-glass="true"
                onClick={() => {
                  onCloseImmediate();
                  activePreviewItem.action();
                }}
                className="group relative w-[184px] lg:w-[220px] min-h-[200px] self-stretch rounded-xl overflow-hidden bg-[#172119] shrink-0 text-left cursor-pointer border border-black/10"
              >
                {showPreviewImage && activePreviewItem ? (
                  <AnimatePresence mode="wait">
                    <motion.img
                      key={previewUrl}
                      src={previewUrl}
                      alt={aiIllustrationAlt(`preview for ${activePreviewItem.previewTitle}`)}
                      width={450}
                      height={380}
                      loading="eager"
                      decoding="async"
                      onError={() =>
                        setFailedUrls((prev) => ({ ...prev, [previewUrl]: true }))
                      }
                      initial={prefersReducedMotion ? false : { opacity: 0.45, scale: 1.03 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0.45 }}
                      transition={{ duration: 0.22 }}
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                    />
                  </AnimatePresence>
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#243226] via-[#1B4D26] to-[#141A15]" aria-hidden="true" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-3 flex items-end justify-between gap-2 text-white">
                  <div className="min-w-0">
                    <p className="font-title text-[13px] leading-[17px] font-semibold truncate">
                      {activePreviewItem.previewTitle}
                    </p>
                    <p className="font-mono text-[12px] leading-[16px] text-white/90 truncate">
                      {activePreviewItem.previewMeta}
                    </p>
                  </div>
                  <span
                    className="w-7 h-7 rounded-full bg-white text-[#172119] flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform"
                    aria-hidden="true"
                  >
                    <ArrowRight className="w-[15px] h-[15px]" />
                  </span>
                </div>
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
