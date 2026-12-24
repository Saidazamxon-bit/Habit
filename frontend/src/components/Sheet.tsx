import { AnimatePresence, useDragControls } from 'framer-motion';
import * as m from 'framer-motion/m';
import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Several sheets can be stacked (habit → edit → confirm); the page unlocks when the last one closes. */
const stack: symbol[] = [];
function pushSheet(id: symbol) {
  stack.push(id);
  document.documentElement.dataset.sheet = '';
  document.getElementById('root')!.inert = true;
}
function popSheet(id: symbol) {
  stack.splice(stack.indexOf(id), 1);
  if (stack.length === 0) {
    delete document.documentElement.dataset.sheet;
    document.getElementById('root')!.inert = false;
  }
}

/** Height covered by the on-screen keyboard; iOS does not shrink the layout viewport for it. */
function trackKeyboard() {
  const vv = window.visualViewport;
  if (!vv) return;
  const update = () => {
    const covered = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    document.documentElement.style.setProperty('--keyboard', `${covered > 80 ? covered : 0}px`);
  };
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
}
trackKeyboard();

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  /** stays visible under the scrolling content */
  footer?: ReactNode;
  children: ReactNode;
}

export function Sheet({ open, ...rest }: Props) {
  return createPortal(<AnimatePresence>{open && <Panel key="sheet" {...rest} />}</AnimatePresence>, document.body);
}

function Panel({ onClose, title, footer, children }: Omit<Props, 'open'>) {
  const drag = useDragControls();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const id = Symbol();
    const before = document.activeElement as HTMLElement | null;
    pushSheet(id);
    panel.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stack.at(-1) === id) close.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      popSheet(id);
      window.removeEventListener('keydown', onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end">
      <m.div
        className="absolute inset-0 bg-black/60"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
      />
      <m.div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="column relative flex flex-col rounded-t-[28px] border border-b-0 border-line bg-bg2 outline-none"
        style={{ maxHeight: 'calc(100dvh - env(safe-area-inset-top) - 12px)', paddingBottom: 'var(--keyboard, 0px)' }}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 420, damping: 42, mass: 0.9 }}
        drag="y"
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.8 }}
        onDragEnd={(_, i) => (i.offset.y > 110 || i.velocity.y > 600) && onClose()}
      >
        <div className="shrink-0 touch-none px-5 pt-2.5" onPointerDown={(e) => !(e.target as Element).closest('button') && drag.start(e)}>
          <div className="mx-auto h-1 w-9 rounded-full bg-line" />
          <div className="flex min-h-14 items-center justify-between gap-3">
            <h2 className="min-w-0 truncate text-[19px] font-semibold">{title}</h2>
            <button type="button" aria-label="Yopish" onClick={onClose} className="press -mr-1.5 grid size-11 shrink-0 place-items-center">
              <span className="grid size-8 place-items-center rounded-full bg-elevated text-sub">
                <X className="size-4" />
              </span>
            </button>
          </div>
        </div>
        <div
          className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1"
          style={{ paddingBottom: footer ? 16 : 'calc(env(safe-area-inset-bottom) + 24px)' }}
        >
          {children}
        </div>
        {footer && (
          <div className="shrink-0 border-t border-line px-5 pt-3" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 16px)' }}>
            {footer}
          </div>
        )}
      </m.div>
    </div>
  );
}
