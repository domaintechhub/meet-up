import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Share2 } from 'lucide-react';
import { buildWhatsAppShareUrl, canUseNativeShare, copyToClipboard } from '../lib/share';

interface ShareButtonProps {
  title: string;
  text: string;
  url?: string;
  onNotify?: (message: string) => void;
}

export const ShareButton: React.FC<ShareButtonProps> = ({ title, text, url, onNotify }) => {
  const [showFallbackMenu, setShowFallbackMenu] = useState(false);
  const [copied, setCopied] = useState(false);

  const shareUrl = url || (typeof window !== 'undefined' ? window.location.href : 'https://thirdplace.ke');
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

  return (
    <div className="relative inline-flex flex-col items-start">
      <button
        type="button"
        onClick={handleShareClick}
        aria-expanded={showFallbackMenu}
        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer font-label text-label-md"
      >
        <Share2 className="w-4 h-4 text-light-primary" aria-hidden="true" />
        <span>Share</span>
      </button>

      {showFallbackMenu && (
        <div
          role="region"
          aria-label="Share options"
          className="mt-2 p-2.5 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-lg flex flex-wrap items-center gap-2 z-20"
        >
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setShowFallbackMenu(false)}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#128C7E] text-white hover:opacity-95 transition-opacity font-label text-label-md whitespace-nowrap"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md whitespace-nowrap cursor-pointer"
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
