import type { ReactNode } from 'react';

interface Props {
  /** 0–100 */
  value: number;
  size: number;
  stroke: number;
  color?: string;
  children?: ReactNode;
  label?: string;
}

export function ProgressRing({ value, size, stroke, color = 'var(--accent)', children, label }: Props) {
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - value / 100)}
          // a zero-length dash with round caps would still draw a dot
          opacity={value > 0 ? 1 : 0}
          style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s' }}
        />
      </svg>
      <div className="relative">{children}</div>
    </div>
  );
}
