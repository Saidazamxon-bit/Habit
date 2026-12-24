/** The ring-and-check mark; the same drawing is used for the app icons (scripts/make-icons.mjs). */
export function BrandMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      <path d="M41.2 17.1A18.5 18.5 0 1 1 33.2 7.98" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" />
      <path d="m15.5 24.5 6.3 6.3L38.5 13" stroke="var(--fg)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
