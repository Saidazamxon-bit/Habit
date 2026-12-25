import { Smartphone, X } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { isStandalone } from '../services/push';
import { Lazily } from '../pages/TodayPage';

const InstallGuide = lazy(() => import('./InstallGuide'));
const KEY = 'habit-install-hidden';

/** Shown on phones while HABIT is still a browser page: only the installed app reliably opens offline. */
export function InstallCard() {
  const [shown, setShown] = useState(() => !isStandalone() && matchMedia('(pointer: coarse)').matches && !localStorage.getItem(KEY));
  const [guide, setGuide] = useState(false);
  return (
    <>
      {shown && (
        <div className="card mb-3 flex items-center">
          <button type="button" onClick={() => setGuide(true)} className="press flex min-w-0 flex-1 items-center gap-3.5 py-4 pl-4 text-left">
            <Smartphone className="size-6 shrink-0 text-accent-soft" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">Ilova qilib o‘rnatish</span>
              <span className="block text-[13px] text-sub">Bosh ekrandan ochiladi, internetsiz ishlaydi</span>
            </span>
          </button>
          <button
            type="button"
            aria-label="Taklifni yopish"
            className="press grid size-13 shrink-0 place-items-center text-muted"
            onClick={() => {
              localStorage.setItem(KEY, '1');
              setShown(false);
            }}
          >
            <X className="size-4" />
          </button>
        </div>
      )}
      <Suspense>
        <Lazily when={guide}>
          <InstallGuide open={guide} onClose={() => setGuide(false)} />
        </Lazily>
      </Suspense>
    </>
  );
}
