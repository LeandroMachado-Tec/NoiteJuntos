import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { RoomPage } from './pages/RoomPage';

/**
 * HashRouter: as rotas ficam depois de `#` (ex.: /#/sala/<codigo>), então o
 * GitHub Pages entrega o index.html mesmo em links profundos e recarregamentos,
 * e o código do convite não aparece em logs de requisição HTTP.
 */
export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/sala/:code" element={<RoomPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
