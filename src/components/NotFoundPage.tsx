import React from 'react';
import { Link } from 'react-router-dom';
import { Coffee, Compass, Users } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin py-16 flex flex-col items-center justify-center text-center gap-5 focus:outline-none"
    >
      <div className="w-14 h-14 rounded-2xl bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center text-light-primary">
        <Compass className="w-7 h-7" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-2 max-w-md">
        <p className="font-mono text-mono-sm text-light-tertiary">404 · Page not found</p>
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
          This corner table isn&rsquo;t on our map yet
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          The page you followed might have moved or the link has a typo. Jump back in to see neighbors free for coffee or open tables nearby.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link
          to="/"
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors font-label text-label-lg"
        >
          <Coffee className="w-4 h-4" aria-hidden="true" />
          <span>Back home</span>
        </Link>
        <Link
          to="/browse"
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors font-label text-label-lg"
        >
          <Users className="w-4 h-4" aria-hidden="true" />
          <span>Browse people</span>
        </Link>
      </div>
    </main>
  );
};
