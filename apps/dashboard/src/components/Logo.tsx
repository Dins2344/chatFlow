/** Two lines of an answer, one traced to the point it came from. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="8" className="fill-primary-600" />
        <path d="M8 10.5h9M8 16h5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        <path
          d="M13 16c6 0 3.5 6.5 8.5 6.5"
          className="stroke-signal"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="23" cy="22.5" r="2.8" className="fill-signal" />
      </svg>
      <span className="font-display text-lg font-semibold text-surface-50">ChatFlow</span>
    </span>
  );
}
