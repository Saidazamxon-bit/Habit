import * as m from 'framer-motion/m';
import { ChevronRight, LoaderCircle, type LucideIcon } from 'lucide-react';
import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import type { Weekday } from '../types';
import { ALL_DAYS, WEEKDAYS, WEEKDAYS_SHORT } from '../utils/date';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
  busy?: boolean;
}
export function Button({ variant = 'primary', busy, className = '', children, disabled, ...rest }: ButtonProps) {
  const look = {
    primary: 'bg-accent text-white',
    secondary: 'bg-elevated text-fg border border-line',
    danger: 'bg-danger/12 text-danger',
  }[variant];
  return (
    <button
      type="button"
      disabled={disabled || busy}
      className={`press flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl px-5 text-[16px] font-semibold disabled:opacity-45 ${look} ${className}`}
      {...rest}
    >
      {busy && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function IconButton({ icon: Icon, label, className = '', ...rest }: { icon: LucideIcon; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`press grid size-11 shrink-0 place-items-center rounded-full text-sub disabled:opacity-30 ${className}`}
      {...rest}
    >
      <Icon className="size-5" />
    </button>
  );
}

export function Field({ label, error, children }: { label: string; error?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-[13px] font-medium text-sub">
        {label}
      </label>
      {children(id)}
      {error && (
        <p role="alert" className="mt-2 text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputClass =
  'block w-full rounded-2xl border border-line bg-elevated px-4 text-fg outline-none transition-colors placeholder:text-muted focus:border-accent';

export function TextField({ label, error, ...rest }: { label: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label} error={error}>
      {(id) => <input id={id} aria-invalid={!!error} className={`${inputClass} h-13`} {...rest} />}
    </Field>
  );
}

export function TextArea({ label, value, onChange, maxLength, placeholder }: { label: string; value: string; onChange: (v: string) => void; maxLength: number; placeholder?: string }) {
  return (
    <Field label={label}>
      {(id) => (
        <textarea
          id={id}
          rows={2}
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputClass} field-sizing-content min-h-20 resize-none py-3.5`}
        />
      )}
    </Field>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-8 w-13 shrink-0 rounded-full transition-colors duration-200 before:absolute before:-inset-2 disabled:opacity-40 ${checked ? 'bg-accent' : 'bg-line'}`}
    >
      <span className={`absolute top-0.5 left-0.5 size-7 rounded-full bg-white shadow-sm transition-transform duration-200 ${checked ? 'translate-x-5' : ''}`} />
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-2xl border border-line bg-elevated p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`relative min-h-10 flex-1 rounded-xl px-1 text-[13px] font-medium transition-colors ${o.value === value ? 'text-white' : 'text-sub'}`}
        >
          {o.value === value && (
            <m.span layoutId={id} className="absolute inset-0 rounded-xl bg-accent" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function WeekdayPicker({ value, onChange, label }: { value: Weekday[]; onChange: (v: Weekday[]) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex justify-between gap-1.5">
      {ALL_DAYS.map((d) => {
        const on = value.includes(d);
        return (
          <button
            key={d}
            type="button"
            aria-pressed={on}
            aria-label={WEEKDAYS[d - 1]}
            // at least one day always stays selected
            onClick={() => (on ? value.length > 1 && onChange(value.filter((x) => x !== d)) : onChange([...value, d].sort()))}
            className={`press h-11 flex-1 rounded-xl text-[13px] font-medium transition-colors ${on ? 'bg-accent text-white' : 'bg-elevated text-sub'}`}
          >
            {WEEKDAYS_SHORT[d - 1]}
          </button>
        );
      })}
    </div>
  );
}

export function Stepper({ value, min, max, onChange, label, suffix }: { value: number; min: number; max: number; onChange: (v: number) => void; label: string; suffix: string }) {
  const step = (d: number) => onChange(Math.min(max, Math.max(min, value + d)));
  const btn = 'press grid size-11 place-items-center rounded-xl bg-line text-xl text-fg disabled:opacity-30';
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between rounded-2xl border border-line bg-elevated p-1.5">
      <button type="button" aria-label="Kamaytirish" className={btn} disabled={value <= min} onClick={() => step(-1)}>
        −
      </button>
      <span aria-live="polite" className="font-semibold tabular-nums">
        {value} <span className="font-normal text-sub">{suffix}</span>
      </span>
      <button type="button" aria-label="Ko‘paytirish" className={btn} disabled={value >= max} onClick={() => step(1)}>
        +
      </button>
    </div>
  );
}

export function ProgressBar({ value, color = 'var(--accent)' }: { value: number; color?: string }) {
  return (
    <div role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-line">
      <div
        className="h-full w-full origin-left rounded-full transition-transform duration-500 ease-out"
        style={{ background: color, transform: `translateX(${value - 100}%)` }}
      />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-10 text-center">
      <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-accent/12 text-accent-soft">
        <Icon className="size-6" />
      </span>
      <h3 className="text-[17px] font-semibold">{title}</h3>
      <p className="mt-1.5 max-w-72 text-[14px] leading-relaxed text-sub">{text}</p>
      {children && <div className="mt-5 w-full">{children}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="mb-5 flex min-h-12 items-center justify-between gap-3">
      <div>
        <h1 className="text-[28px] leading-tight font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[14px] text-sub">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function Row({ icon: Icon, label, value, onClick, danger, children }: { icon?: LucideIcon; label: string; value?: ReactNode; onClick?: () => void; danger?: boolean; children?: ReactNode }) {
  const inner = (
    <>
      {Icon && <Icon className={`size-5 shrink-0 ${danger ? 'text-danger' : 'text-accent-soft'}`} aria-hidden />}
      <span className={`min-w-0 flex-1 text-left text-[15px] ${danger ? 'text-danger' : ''}`}>{label}</span>
      {value !== undefined && <span className="max-w-[50%] truncate text-[14px] text-sub">{value}</span>}
      {children}
      {onClick && <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />}
    </>
  );
  const cls = 'flex min-h-14 w-full items-center gap-3 px-4';
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} transition-colors active:bg-elevated`}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export function Group({ title, note, children }: { title?: string; note?: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      {title && <h2 className="mb-2 px-1 text-[13px] font-medium text-sub">{title}</h2>}
      <div className="card divide-y divide-line overflow-hidden">{children}</div>
      {note && <p className="mt-2 px-1 text-[13px] leading-relaxed text-sub">{note}</p>}
    </section>
  );
}
