import React from 'react';
import { Link } from 'react-router-dom';
import { Coffee, Database, Wrench } from 'lucide-react';
import { getMissingEnvVars, type AppModeEnv } from '../lib/appMode';

export const MaintenanceScreen: React.FC = () => {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen w-full bg-light-surface text-light-on-surface flex items-center justify-center px-6 py-12 focus:outline-none"
    >
      <section className="max-w-md w-full rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-8 text-center flex flex-col items-center gap-4 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-light-surface-container text-light-primary inline-flex items-center justify-center">
          <Coffee className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          We&apos;re getting things ready
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          ThirdPlace Kenya is briefly unavailable while we finish setting things up. Please check
          back in a few minutes.
        </p>
      </section>
    </main>
  );
};

export const DevSetupRequiredScreen: React.FC = () => {
  if (!import.meta.env.DEV) {
    return <MaintenanceScreen />;
  }

  const missing = getMissingEnvVars(import.meta.env as AppModeEnv);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen w-full bg-light-surface text-light-on-surface flex items-center justify-center px-6 py-12 focus:outline-none"
    >
      <section className="max-w-xl w-full rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-8 flex flex-col gap-5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-light-primary/12 text-light-primary inline-flex items-center justify-center shrink-0">
            <Wrench className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Setup required (dev only)
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Connect Supabase environment variables to test live auth, database storage, and admin
              access.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-4 space-y-2">
          <div className="flex items-center gap-2 font-label text-label-md text-light-on-surface">
            <Database className="w-4 h-4 text-light-primary" aria-hidden="true" />
            <span>Environment variables missing:</span>
          </div>
          {missing.length > 0 ? (
            <ul className="list-disc pl-5 font-mono text-[12px] text-light-on-surface-variant space-y-1">
              {missing.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          ) : (
            <p className="font-body text-body-sm text-light-tertiary">
              All core environment variables are present.
            </p>
          )}
        </div>

        <ol className="list-decimal pl-5 font-body text-body-sm text-light-on-surface-variant space-y-1.5">
          <li>
            Add <code className="font-mono text-[12px]">VITE_SUPABASE_URL</code>,{' '}
            <code className="font-mono text-[12px]">VITE_SUPABASE_ANON_KEY</code>, and{' '}
            <code className="font-mono text-[12px]">VITE_SITE_URL</code> to{' '}
            <code className="font-mono text-[12px]">.env.local</code>.
          </li>
          <li>
            Run <code className="font-mono text-[12px]">supabase/schema.sql</code> and migrations in
            your Supabase SQL Editor.
          </li>
          <li>Restart the Vite dev server so new env values are loaded.</li>
        </ol>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            to="/"
            className="min-h-[44px] inline-flex items-center justify-center px-5 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg"
          >
            Continue in local demo mode
          </Link>
        </div>
      </section>
    </main>
  );
};
