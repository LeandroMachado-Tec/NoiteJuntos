import { Link } from 'react-router-dom';

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label="Noite Juntos"
    >
      <defs>
        <linearGradient id="nj-brand-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#232a5c" />
          <stop offset="100%" stopColor="#0f1330" />
        </linearGradient>
        <linearGradient id="nj-brand-accent" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffd48a" />
          <stop offset="100%" stopColor="#ff9d6c" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill="url(#nj-brand-bg)" />
      <path
        d="M29.5 10.5a13.5 13.5 0 1 0 8.2 23.8A11.2 11.2 0 0 1 29.5 10.5Z"
        fill="url(#nj-brand-accent)"
      />
      <path d="M31.5 31.2 43 37.5l-11.5 6.3Z" fill="url(#nj-brand-accent)" transform="translate(-3 -3) scale(.82)" />
      <circle cx="18.5" cy="17" r="1.5" fill="#ffe9c4" opacity=".9" />
      <circle cx="37" cy="20" r="1.1" fill="#ffe9c4" opacity=".75" />
    </svg>
  );
}

export function Brand({ to = '/', subtitle }: { to?: string; subtitle?: string }) {
  return (
    <Link to={to} className="brand" aria-label="Noite Juntos — página inicial">
      <BrandMark />
      <span className="brand__text">
        <span className="brand__name">Noite Juntos</span>
        {subtitle && <span className="brand__sub">{subtitle}</span>}
      </span>
    </Link>
  );
}
