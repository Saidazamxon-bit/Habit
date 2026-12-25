import type { LucideIcon } from 'lucide-react';
import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { navigate, type Tab } from '../hooks/useRoute';

interface Item {
  to: Tab;
  label: string;
  icon: LucideIcon;
}

/**
 * Liquid-glass tab bar. A tap moves the lens to a tab; sliding a finger along the bar drags the
 * lens with it and opens the tab it is released on, as on current iPhones.
 */
export function TabBar({ items, tab }: { items: Item[]; tab: Tab }) {
  const bar = useRef<HTMLDivElement>(null);
  const start = useRef<{ id: number; x: number } | null>(null);
  const [pressed, setPressed] = useState(false);
  /** lens position in tabs (0 … n-1) while it follows the finger */
  const [drag, setDrag] = useState<number | null>(null);
  const current = items.findIndex((i) => i.to === tab);
  const position = drag ?? current;
  const lit = Math.round(position);

  const at = (x: number) => {
    const r = bar.current!.getBoundingClientRect();
    return Math.min(items.length - 1, Math.max(0, ((x - r.left) / r.width) * items.length - 0.5));
  };
  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return;
    start.current = { id: e.pointerId, x: e.clientX };
    setPressed(true);
  };
  const move = (e: PointerEvent) => {
    if (start.current?.id !== e.pointerId) return;
    // Captured only once it is clearly a slide, so that plain taps stay ordinary button clicks.
    if (drag === null) {
      if (Math.abs(e.clientX - start.current.x) < 8) return;
      bar.current!.setPointerCapture(e.pointerId);
    }
    setDrag(at(e.clientX));
  };
  const end = (e: PointerEvent, open: boolean) => {
    if (start.current?.id !== e.pointerId) return;
    if (open && drag !== null && lit !== current) navigate(items[lit].to);
    start.current = null;
    setPressed(false);
    setDrag(null);
  };

  return (
    <div
      ref={bar}
      className="tab-bar pointer-events-auto rounded-full p-1"
      data-pressed={pressed || undefined}
      data-drag={drag !== null || undefined}
      style={{ '--at': position, '--tabs': items.length } as CSSProperties}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => end(e, true)}
      onPointerCancel={(e) => end(e, false)}
      onPointerLeave={(e) => drag === null && end(e, false)}
    >
      <div className="relative flex">
        <span className="tab-lens" aria-hidden>
          {/* a new key restarts the wobble each time another tab is reached */}
          <span key={lit} className="tab-lens-glass" />
        </span>
        {items.map(({ to, label, icon: Icon }, i) => (
          <button
            key={to}
            type="button"
            aria-current={to === tab ? 'page' : undefined}
            onClick={() => {
              if (to === tab) window.scrollTo({ top: 0, behavior: 'smooth' });
              navigate(to);
            }}
            className={`relative flex h-13.5 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full transition-colors duration-200 ${i === lit ? 'text-accent-soft' : 'text-(--tab-idle)'}`}
          >
            <Icon className={`size-6 transition-transform duration-300 ${i === lit && pressed ? 'scale-112' : ''}`} strokeWidth={i === lit ? 2.3 : 1.9} aria-hidden />
            <span className="text-[10px] font-semibold">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
