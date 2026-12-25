import { LazyMotion } from 'framer-motion';
import * as m from 'framer-motion/m';
import { CloudOff } from 'lucide-react';
import { lazy, Suspense, useEffect, useLayoutEffect } from 'react';
import { BrandMark } from './components/Brand';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Toast } from './components/Toast';
import { Button, EmptyState } from './components/ui';
import { useRoute, type Tab } from './hooks/useRoute';
import { AppLayout } from './layouts/AppLayout';
import TodayPage from './pages/TodayPage';
import { synchronize, useStore } from './services/store';

const loadStats = () => import('./pages/StatsPage');
const loadGoals = () => import('./pages/GoalsPage');
const loadFinance = () => import('./pages/FinancePage');
const loadSettings = () => import('./pages/SettingsPage');
const StatsPage = lazy(loadStats);
const GoalsPage = lazy(loadGoals);
const FinancePage = lazy(loadFinance);
const SettingsPage = lazy(loadSettings);
const AuthPage = lazy(() => import('./pages/AuthPage'));
const loadMotion = () => import('./utils/motion').then((x) => x.default);

export function App() {
  const phase = useStore((s) => s.phase);
  return (
    <LazyMotion features={loadMotion}>
      <ErrorBoundary>
        <Suspense fallback={<Splash />}>{phase === 'boot' ? <Splash /> : phase === 'guest' ? <AuthPage /> : <Main />}</Suspense>
      </ErrorBoundary>
      <Toast />
    </LazyMotion>
  );
}

function Main() {
  const { tab } = useRoute();
  const loaded = useStore((s) => s.data !== null);
  const error = useStore((s) => s.loadError);

  useLayoutEffect(() => {
    // braces matter: newer browsers return a promise here, which React would take for a cleanup function
    void window.scrollTo(0, 0);
  }, [tab]);
  useEffect(() => {
    // Fetch the other tabs once the first screen is calm, so switching is instant.
    const t = setTimeout(() => void Promise.allSettled([loadStats(), loadGoals(), loadFinance(), loadSettings()]), 1200);
    return () => clearTimeout(t);
  }, []);

  return (
    <AppLayout tab={tab}>
      {loaded ? (
        <Suspense fallback={<Skeleton />}>
          <m.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
            <Page tab={tab} />
          </m.div>
        </Suspense>
      ) : error ? (
        <div className="pt-24">
          <EmptyState icon={CloudOff} title="Yuklab bo‘lmadi" text={error}>
            <Button onClick={() => void synchronize(true)}>Qayta urinish</Button>
          </EmptyState>
        </div>
      ) : (
        <Skeleton />
      )}
    </AppLayout>
  );
}

function Page({ tab }: { tab: Tab }) {
  switch (tab) {
    case '/statistika':
      return <StatsPage />;
    case '/maqsadlar':
      return <GoalsPage />;
    case '/moliya':
      return <FinancePage />;
    case '/sozlamalar':
      return <SettingsPage query={location.search} />;
    default:
      return <TodayPage />;
  }
}

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center" role="status" aria-label="Yuklanmoqda">
      <BrandMark size={52} />
    </div>
  );
}

function Skeleton() {
  return (
    <div role="status" aria-label="Yuklanmoqda">
      <div className="skeleton h-9 w-52" />
      <div className="skeleton mt-6 h-38" />
      <div className="skeleton mt-3 h-26" />
      <div className="skeleton mt-10 h-19" />
      <div className="skeleton mt-2.5 h-19" />
      <div className="skeleton mt-2.5 h-19" />
    </div>
  );
}
