import React from 'react';
import { Link } from 'react-router-dom';

interface LegalPageProps {
  title: string;
  kicker?: string;
  children: React.ReactNode;
}

/** Shared shell for policy pages. Content provided by callers; marked draft. */
export const LegalPage: React.FC<LegalPageProps> = ({ title, kicker = 'Legal', children }) => {
  return (
    <main id="main-content" tabIndex={-1} className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-page-margin pt-6 pb-12 md:pt-10 md:pb-16 focus:outline-none">
      <div className="w-full max-w-[760px] mx-auto flex flex-col gap-6">
        <div>
          <Link to="/" className="font-label text-label-md text-light-primary hover:text-light-tertiary">← Back home</Link>
          <p className="mt-4 font-mono text-mono-sm text-light-tertiary">{kicker}</p>
          <h1 className="mt-2 font-headline text-headline-lg text-light-on-surface">{title}</h1>
        </div>
        <div className="flex flex-col gap-4 font-body text-body-md text-light-on-surface-variant leading-relaxed [&_h2]:mt-4 [&_h2]:font-title [&_h2]:text-title-lg [&_h2]:text-light-on-surface [&_h3]:mt-2 [&_h3]:font-title [&_h3]:text-title-md [&_h3]:text-light-on-surface [&_ul]:list-disc [&_ul]:pl-6 [&_li]:my-1 [&_a]:text-light-primary [&_a]:underline">
          {children}
        </div>
        <footer className="mt-6 border-t border-light-outline-variant pt-4 font-body text-body-sm text-light-on-surface-variant">
          Contact: <a href="mailto:thirdplacecoffeeke@gmail.com">thirdplacecoffeeke@gmail.com</a>.
          ThirdPlace Kenya · Governed by the laws of Kenya (exclusive jurisdiction of the courts of Kenya).
          Related: <Link to="/privacy">Privacy</Link>, <Link to="/terms">Terms</Link>, <Link to="/safety">Safety</Link>, <Link to="/contact">Contact</Link>.
        </footer>
      </div>
    </main>
  );
};
