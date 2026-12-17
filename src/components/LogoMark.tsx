type LogoMarkProps = {
  className?: string;
};

/** Ofoq "horizon" mark: a rising sun over the horizon line. */
export function LogoMark({ className = 'h-9 w-9' }: LogoMarkProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#14666b" />
      <path
        d="M14 38a18 18 0 0 1 36 0"
        fill="none"
        stroke="#fff"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="32" cy="38" r="6" fill="#f25c3b" />
      <path d="M12 46h40" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
