import { Link } from 'react-router-dom';
import appIcon from '../assets/app-icon.png';

/** Marca do cabeçalho: usa o mesmo ícone do APK (a rosa azul no espaço). */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <img
      className="brand-mark"
      src={appIcon}
      width={size}
      height={size}
      alt=""
      draggable={false}
    />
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
