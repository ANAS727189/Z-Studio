// The Z from z-studio-new.jpg, as shapes.
const Logo = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 290 292" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="logo-shadow" x1="0.9" y1="0" x2="0.5" y2="1">
        <stop offset="0" stopColor="#464a86" />
        <stop offset="1" stopColor="#1c96e8" />
      </linearGradient>
    </defs>
    <path d="M270 28 L112 226 Q108 258 128 258 L260 264" fill="none" stroke="url(#logo-shadow)" strokeWidth="38" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M26 26 H228 L30 266 H90" fill="none" stroke="#212940" strokeWidth="72" strokeLinejoin="round" />
    <path d="M26 26 H218 L30 266 H90" fill="none" stroke="#f5f7fb" strokeWidth="50" strokeLinecap="round" strokeLinejoin="round" />
    <ellipse cx="29" cy="28" rx="29" ry="21" fill="#f7685e" />
  </svg>
);

export default Logo;
