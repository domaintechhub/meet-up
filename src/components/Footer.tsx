import React from 'react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-light-outline-variant bg-light-surface-container-low mt-8 pb-20 md:pb-0">
      <div className="max-w-[1280px] mx-auto px-gutter-md md:px-page-margin py-6 flex flex-col sm:flex-row items-center justify-between gap-2 sm:gap-gutter-md text-center sm:text-left">
        <p className="font-body text-body-sm text-light-on-surface-variant" data-design-text-token="body-sm">
          ThirdPlace · Kenyan neighborhood meetup directory for real-world hangouts
        </p>
        <p className="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">
          Nairobi, Mombasa &amp; Kisumu · Local beta
        </p>
      </div>
    </footer>
  );
};
