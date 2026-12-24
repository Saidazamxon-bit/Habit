import { AnimatePresence } from 'framer-motion';
import * as m from 'framer-motion/m';
import { dismissToast, useToast } from '../services/toast';

export function Toast() {
  const t = useToast();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] px-4" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 10px)' }} aria-live="polite">
      <AnimatePresence mode="wait">
        {t && (
          <m.div
            key={t.id}
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.2 }}
            role={t.kind === 'error' ? 'alert' : 'status'}
            className="column pointer-events-auto flex min-h-12 items-center gap-3 rounded-2xl border border-line bg-elevated px-4 text-[14px]"
            onClick={() => !t.action && dismissToast()}
          >
            <span className={`size-2 shrink-0 rounded-full ${t.kind === 'error' ? 'bg-danger' : 'bg-accent-soft'}`} />
            <span className="flex-1 py-3">{t.text}</span>
            {t.action && (
              <button
                type="button"
                className="press min-h-11 px-1 font-semibold text-accent-soft"
                onClick={() => {
                  dismissToast();
                  t.action!.run();
                }}
              >
                {t.action.label}
              </button>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
