/** Logo Jala Cloud — "jala tebar": jaring ikan yang sedang ditebar. */
export function JalaMark({ className = "h-8 w-auto" }: { className?: string }) {
  return (
    <svg viewBox="0 8 64 48" className={className} role="img" aria-label="Jala Cloud">
      <g fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
        <path d="M32 14L3.66 37.79M32 14L16.35 47.52M32 14V51M32 14L47.65 47.52M32 14L60.34 37.79" />
        <path d="M21.35 22.94A13.9 13.9 0 0 0 42.65 22.94M12.54 30.33A25.4 25.4 0 0 0 51.46 30.33M3.66 37.79A37 37 0 0 0 60.34 37.79" />
      </g>
      <g fill="currentColor">
        <circle cx="32" cy="14" r="4.5" />
        <circle cx="3.66" cy="37.79" r="3" />
        <circle cx="16.35" cy="47.52" r="3" />
        <circle cx="32" cy="51" r="3" />
        <circle cx="47.65" cy="47.52" r="3" />
        <circle cx="60.34" cy="37.79" r="3" />
      </g>
    </svg>
  );
}

/** Logo lengkap: ikon + tulisan "jalacloud" */
export function JalaLogo({
  markClassName = "h-8 w-auto",
  showText = true,
  textClassName = "text-xl",
}: {
  markClassName?: string;
  showText?: boolean;
  textClassName?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <JalaMark className={`${markClassName} shrink-0 text-brand`} />
      {showText && (
        <span className={`${textClassName} font-semibold tracking-tight text-ink`}>
          jala<span className="text-brand">cloud</span>
        </span>
      )}
    </span>
  );
}
