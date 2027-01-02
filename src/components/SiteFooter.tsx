import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import { APP_VERSION, RELEASES_URL } from '../lib/appMeta';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <span className="brand__name">Noite Juntos</span>
      <nav className="site-footer__links" aria-label="Links do site">
        <Link to="/">Início</Link>
        <Link to="/sobre">Sobre</Link>
        <Link to="/links-compativeis">Links compatíveis</Link>
        <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer">
          Versões e APK
        </a>
      </nav>
      <span>
        Site e app Android · versão {APP_VERSION} · <Play size={12} aria-hidden="true" /> feito para assistir a dois
      </span>
    </footer>
  );
}
