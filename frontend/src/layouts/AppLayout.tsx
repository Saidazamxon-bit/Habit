import * as m from 'framer-motion/m';
import { ChartNoAxesColumn, CloudOff, ListChecks, Settings, Target, Wallet, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { navigate, type Tab } from '../hooks/useRoute';
import { BACKEND } from '../services/config';
import { useStore } from '../services/store';

const TABS: { to: Tab; label: string; icon: LucideIcon }[] = [
  { to: '/', label: 'Bugun', icon: ListChecks },
  { to: '/statistika', label: 'Statistika', icon: ChartNoAxesColumn },
  { to: '/maqsadlar', label: 'Maqsadlar', icon: Target },
  ...(BACKEND ? [] : [{ to: '/moliya' as const, label: 'Moliya', icon: Wallet }]),
  { to: '/sozlamalar', label: 'Sozlamalar', icon: Settings },
];

export function AppLayout({ tab, children }: { tab: Tab; children: ReactNode }) {
  const offline = useStore((s) => s.sync === 'offline');
  const pending = useStore((s) => s.pending);
  return (
    <div className="column min-h-dvh sm:border-x sm:border-line">
      {/* keeps the status bar and Dynamic Island readable while content scrolls beneath */}
      <div className="status-bar fixed inset-x-0 top-0 z-30" style={{ height: 'env(safe-area-inset-top)' }} />
      <main className="px-4 sm:px-5" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 14px)', paddingBottom: 'calc(max(env(safe-area-inset-bottom) - 12px, 12px) + 86px)' }}>
        {offline && (
          <p role="status" className="mb-3 flex items-center gap-2.5 rounded-2xl border border-line bg-card px-4 py-2.5 text-[13px] text-sub">
            <CloudOff className="size-4 shrink-0" aria-hidden />
            {pending > 0 ? `Oflayn rejim. ${pending} ta o‘zgarish ulanish tiklangach yuboriladi.` : 'Oflayn rejim. O‘zgarishlar qurilmada saqlanadi.'}
          </p>
        )}
        {children}
      </main>
      {/* The floating glass tab bar of current iPhones: a capsule just above the home indicator. */}
      <nav aria-label="Asosiy bo‘limlar" className="tab-fade pointer-events-none fixed inset-x-0 bottom-0 z-40 pt-8" style={{ paddingBottom: 'max(env(safe-area-inset-bottom) - 12px, 12px)' }}>
        <div className="column px-3 min-[360px]:px-4">
          <div className="tab-bar pointer-events-auto flex rounded-full p-1">
            {TABS.map(({ to, label, icon: Icon }) => {
              const active = to === tab;
              return (
                <button
                  key={to}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    if (active) window.scrollTo({ top: 0, behavior: 'smooth' });
                    navigate(to);
                  }}
                  className={`press relative flex h-13.5 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full transition-colors duration-200 ${active ? 'text-accent-soft' : 'text-sub'}`}
                >
                  {active && <m.span layoutId="tab" className="tab-pill absolute inset-0 rounded-full" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <Icon className="relative size-6" strokeWidth={active ? 2.3 : 1.9} aria-hidden />
                  <span className="relative text-[10px] font-semibold">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </div>
  );
}
