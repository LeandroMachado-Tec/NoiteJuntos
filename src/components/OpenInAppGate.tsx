import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Smartphone } from 'lucide-react';
import { buildAppInviteUrl } from '../lib/format';

/** Verdadeiro apenas no navegador Android (fora do app nativo). */
export function canOpenInAndroidApp(): boolean {
  if (Capacitor.isNativePlatform()) return false;
  if (Capacitor.getPlatform() !== 'web') return false;
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
}

/**
 * Mostrado antes de entrar na sala quando um convite é aberto no navegador
 * Android: oferece abrir no app instalado (esquema `noitejuntos://`) ou
 * continuar no navegador. Fica antes do join para o navegador não ocupar a
 * vaga da sala com uma sessão anônima diferente da do app.
 */
export function OpenInAppGate({ code, onContinue }: { code: string; onContinue: () => void }) {
  const [tried, setTried] = useState(false);

  return (
    <section className="panel status-card" aria-labelledby="open-app-title">
      <span className="status-card__icon" aria-hidden="true">
        <Smartphone size={28} />
      </span>
      <h1 id="open-app-title">Entrar pelo aplicativo?</h1>
      <p>
        Você abriu um convite do Noite Juntos. Se o aplicativo está instalado neste celular, entre por ele — ou
        continue no navegador.
      </p>
      <div className="button-row button-row--center">
        <a
          className="btn btn--primary"
          href={buildAppInviteUrl(code)}
          onClick={() => setTried(true)}
        >
          <Smartphone size={17} aria-hidden="true" />
          Abrir no aplicativo
        </a>
        <button type="button" className="btn btn--secondary" onClick={onContinue}>
          Continuar no navegador
        </button>
      </div>
      {tried && <p className="muted">Se o aplicativo não abrir, toque em “Continuar no navegador”.</p>}
    </section>
  );
}
