import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AboutPage } from './pages/AboutPage';
import { CompatibleLinksPage } from './pages/CompatibleLinksPage';
import { HomePage } from './pages/HomePage';
import { RoomPage } from './pages/RoomPage';
import { ColorBlindFilters } from './components/ColorBlindFilters';
import { UpdateProvider } from './components/UpdateProvider';
import { listenForInviteLinks } from './lib/deepLinks';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

/** Abre a sala quando o app é iniciado ou ativado por um link de convite. */
function DeepLinkHandler() {
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;

    void listenForInviteLinks((code) => {
      if (!cancelled) navigate(`/sala/${code}`);
    }).then((cleanup) => {
      if (cancelled) cleanup();
      else dispose = cleanup;
    });

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [navigate]);

  return null;
}

/**
 * HashRouter: as rotas ficam depois de `#` (ex.: /#/sala/<codigo>), então o
 * GitHub Pages entrega o index.html mesmo em links profundos e recarregamentos,
 * e o código do convite não aparece em logs de requisição HTTP.
 */
export default function App() {
  return (
    <UpdateProvider>
      <HashRouter>
        <ColorBlindFilters />
        <ScrollToTop />
        <DeepLinkHandler />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/sobre" element={<AboutPage />} />
          <Route path="/links-compativeis" element={<CompatibleLinksPage />} />
          <Route path="/sala/:code" element={<RoomPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </UpdateProvider>
  );
}
