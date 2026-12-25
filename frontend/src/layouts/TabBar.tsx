import type { LucideIcon } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { navigate, type Tab } from '../hooks/useRoute';

interface Item {
  to: Tab;
  label: string;
  icon: LucideIcon;
}

/**
 * Liquid-glass tab bar. A tap moves the lens to a tab; sliding a finger along the bar drags the
 * lens with it and opens the tab it is released on, as on current iPhones.
 *
 * Smoothness: while sliding, only the lens' transform is written, once per frame and past React.
 * React renders just when the lens reaches another tab. Settling is a CSS transition, which keeps
 * running even while the newly opened page is being built.
 */
export function TabBar({ items, tab }: { items: Item[]; tab: Tab }) {
  const bar = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const glass = useRef<HTMLSpanElement>(null);
  const current = items.findIndex((i) => i.to === tab);
  const [over, setOver] = useState<number | null>(null);
  const lit = over ?? current;
  const touch = useRef<{ id: number; x: number; left: number; width: number; dragging: boolean; target: number; pos: number; frame: number; time: number } | null>(null);

  const settle = (index: number) => {
    lens.current!.style.transform = `translate3d(${index * 100}%, 0, 0)`;
    glass.current!.style.transform = '';
  };
  useLayoutEffect(() => {
    if (!touch.current?.dragging) settle(current);
  }, [current]);
  useEffect(() => () => cancelAnimationFrame(touch.current?.frame ?? 0), []);

  const step = (now: number) => {
    const t = touch.current;
    if (!t?.dragging) return;
    const dt = Math.min(50, now - t.time);
    t.time = now;
    const moved = (t.target - t.pos) * (1 - Math.exp(-dt / 32));
    t.pos += moved;
    // Stretches with speed, like a drop.
    const stretch = Math.min(0.22, (Math.abs(moved) / Math.max(dt, 1)) * 18);
    lens.current!.style.transform = `translate3d(${t.pos * 100}%, 0, 0)`;
    glass.current!.style.transform = `scale(${1.08 + stretch}, ${1.08 - stretch * 0.6})`;
    t.frame = requestAnimationFrame(step);
  };

  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0 || touch.current) return;
    // Measured once, so that sliding never has to read the layout.
    const { left, width } = bar.current!.getBoundingClientRect();
    touch.current = { id: e.pointerId, x: e.clientX, left, width, dragging: false, target: current, pos: current, frame: 0, time: 0 };
    bar.current!.dataset.pressed = '';
  };
  const move = (e: PointerEvent) => {
    const t = touch.current;
    if (t?.id !== e.pointerId) return;
    if (!t.dragging) {
      // Captured only once it is clearly a slide, so that plain taps stay ordinary button clicks.
      if (Math.abs(e.clientX - t.x) < 6) return;
      t.dragging = true;
      t.time = performance.now();
      bar.current!.setPointerCapture(e.pointerId);
      bar.current!.dataset.drag = '';
      t.frame = requestAnimationFrame(step);
    }
    t.target = Math.min(items.length - 1, Math.max(0, ((e.clientX - t.left) / t.width) * items.length - 0.5));
    setOver(Math.round(t.target));
  };
  const end = (e: PointerEvent, open: boolean) => {
    const t = touch.current;
    if (t?.id !== e.pointerId) return;
    cancelAnimationFrame(t.frame);
    touch.current = null;
    delete bar.current!.dataset.pressed;
    delete bar.current!.dataset.drag;
    if (!t.dragging) return;
    const index = open ? Math.round(t.target) : current;
    settle(index);
    // The lens starts moving first; building the page must not hold it back.
    requestAnimationFrame(() =>
      setTimeout(() => {
        if (index !== current) navigate(items[index].to);
        setOver(null);
      }),
    );
  };

  return (
    <div
      ref={bar}
      className="tab-bar pointer-events-auto rounded-full p-1"
      style={{ '--tabs': items.length } as CSSProperties}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => end(e, true)}
      onPointerCancel={(e) => end(e, false)}
      onPointerLeave={(e) => !touch.current?.dragging && end(e, false)}
    >
      <div className="relative flex">
        <span ref={lens} className="tab-lens" aria-hidden>
          <span ref={glass} className="tab-lens-glass" />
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
            <Icon className="size-6" strokeWidth={i === lit ? 2.3 : 1.9} aria-hidden />
            <span className="text-[10px] font-semibold">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
