import React from 'react';

interface HighlightTextProps {
  text: string;
  query: string;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const HighlightText: React.FC<HighlightTextProps> = ({ text, query }) => {
  const trimmed = query.trim();
  if (!trimmed || !text) return <>{text}</>;

  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, 'gi');
  const parts = text.split(regex);
  if (parts.length <= 1) return <>{text}</>;

  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === trimmed.toLowerCase() ? (
          <mark
            key={`${idx}-${part}`}
            className="rounded-sm px-0.5 text-inherit bg-[var(--color-accent-soft)] transition-[background-color] duration-[var(--theme-transition-duration,250ms)] ease-in-out motion-reduce:transition-none"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={`${idx}-${part}`}>{part}</React.Fragment>
        ),
      )}
    </>
  );
};
