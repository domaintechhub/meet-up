import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Share2 } from 'lucide-react';
import {
  buildAbsoluteShareUrl,
  buildWhatsAppShareUrl,
  canUseNativeShare,
  copyToClipboard,
} from '../lib/share';

interface ShareButtonProps {
  title: string;
  text: string;
  url?: string;
  label?: string;
  variant?: 'default' | 'hero' | 'pill';
  align?: 'left' | 'right';
  onNotify?: (message: string) => void;
}

export const ShareButton: React.FC<ShareButtonProps> = ({
  title,
  text,
  url,
  label = 'Share',
  variant = 'default',
  align = 'left',
  onNotify,
}) => {
  const [showFallbackMenu, setShowFallbackMenu] = useState(false);
  const [copied, setCopied] = useState(false);

  const shareUrl = buildAbsoluteShareUrl(url);
  const payload = { title, text, url: shareUrl };
  const whatsappUrl = buildWhatsAppShareUrl(payload);

  const handleShareClick = async () => {
    if (canUseNativeShare()) {
      try {
        await navigator.share(payload);
        onNotify?.('Shared successfully.');
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        // If blocked inside iframe or unsupported, reveal fallback options
      }
    }
    setShowFallbackMenu((prev) => !prev);
  };

  const handleCopy = async () => {
    const ok = await copyToClipboard(shareUrl);
    if (ok) {
      setCopied(true);
      onNotify?.('Link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      onNotify?.('Could not copy link automatically. Copy it from the address bar.');
    }
  };

  const buttonClass =
    variant === 'hero'
      ? 'min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-sm text-white border border-white/40 transition-colors duration-state-change cursor-pointer font-label text-label-md whitespace-nowrap'
      : variant === 'pill'
        ? 'min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer font-label text-label-md whitespace-nowrap'
        : 'min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer font-label text-label-md whitespace-nowrap';

  const iconClass =
    variant === 'hero'
      ? 'w-4 h-4 text-white shrink-0'
      : 'w-4 h-4 text-light-primary shrink-0';

  return (
    <div className="relative inline-flex flex-col items-start">
      <button
        type="button"
        onClick={handleShareClick}
        aria-expanded={showFallbackMenu}
        className={buttonClass}
      >
        <Share2 className={iconClass} aria-hidden="true" />
        <span>{label}</span>
      </button>

      {showFallbackMenu && (
        <div
          role="region"
          aria-label="Share options"
          className={`absolute top-full mt-2 p-2.5 rounded-xl bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant shadow-xl flex items-center gap-2 z-30 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setShowFallbackMenu(false)}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#128C7E] text-white hover:opacity-95 transition-opacity font-label text-label-md whitespace-nowrap"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-light-tertiary" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>Copy link</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
