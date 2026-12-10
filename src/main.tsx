import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AppPreferencesProvider } from './contexts/AppPreferencesContext.tsx';
import { AuthProvider } from './contexts/AuthContext.tsx';
import { logMissingEnvVarsInDev, logProductionDemoModeWarning } from './lib/appMode.ts';
import './index.css';

logMissingEnvVarsInDev();
logProductionDemoModeWarning();

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <ErrorBoundary name="app">
      <AppPreferencesProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </AppPreferencesProvider>
    </ErrorBoundary>
  </BrowserRouter>,
);
