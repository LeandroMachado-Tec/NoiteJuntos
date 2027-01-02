import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope';
import '@fontsource-variable/newsreader';
import '@fontsource-variable/newsreader/wght-italic.css';
import './styles/index.css';
import App from './App';
import { initSettings } from './lib/settings';

// Aplica fonte/acessibilidade salvas antes do primeiro render para evitar piscar.
initSettings();

const container = document.getElementById('root');
if (!container) {
  throw new Error('Elemento #root não encontrado.');
}

createRoot(container).render(<App />);
