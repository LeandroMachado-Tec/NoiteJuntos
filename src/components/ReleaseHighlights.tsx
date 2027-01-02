import { useId } from 'react';
import {
  Accessibility,
  Download,
  ExternalLink,
  MonitorUp,
  RefreshCw,
  Sparkles,
  ZoomIn,
} from 'lucide-react';
import { APP_VERSION, LATEST_RELEASE_URL, RELEASES_URL } from '../lib/appMeta';

const HIGHLIGHTS = [
  {
    icon: RefreshCw,
    tone: 'amber',
    title: 'Atualização pelo GitHub',
    text: 'O app Android verifica ao abrir se há uma versão nova publicada nas Releases do GitHub, baixa o APK e abre a instalação. Você confirma antes de instalar e não precisa procurar o arquivo por conta própria.',
  },
  {
    icon: Accessibility,
    tone: 'violet',
    title: 'Ajustes de acessibilidade e nome',
    text: 'No menu Ajustes, aumente o tamanho do texto, ative alto contraste, reduza animações, sublinhe links, use fonte de leitura fácil, escolha filtro de cores para daltonismo e mude o seu nome na sala.',
  },
  {
    icon: ZoomIn,
    tone: 'teal',
    title: 'Zoom em tela cheia',
    text: 'Na transmissão em tela cheia, com o cadeado aberto, use pinça, toque duplo, roda do mouse ou os botões − e + para ampliar de 100% até 400%. O zoom volta ao normal quando a transmissão muda.',
  },
  {
    icon: MonitorUp,
    tone: 'amber',
    title: 'Tela e áudio no Android',
    text: 'O app Android compartilha a tela com áudio do sistema e microfone opcionais, e os links de convite abrem direto no app. Em tela cheia, os controles podem ser trancados para não aparecerem sem querer.',
  },
];

export function ReleaseHighlights() {
  const titleId = useId();

  return (
    <section className="info-section release-highlights" aria-labelledby={titleId}>
      <div className="section-title">
        <span className="eyebrow eyebrow--small">
          <Sparkles size={13} aria-hidden="true" />
          Versão atual {APP_VERSION}
        </span>
        <h2 id={titleId}>O que chegou de novo</h2>
        <p>Resumo simples dos recursos e melhorias desta versão, no site e no app Android.</p>
      </div>

      <div className="info-grid info-grid--2">
        {HIGHLIGHTS.map((item) => {
          const Icon = item.icon;
          return (
            <article key={item.title} className="panel feature-card">
              <span className={`section-icon section-icon--${item.tone} section-icon--sm`} aria-hidden="true">
                <Icon size={18} />
              </span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          );
        })}
      </div>

      <div className="button-row button-row--center release-highlights__actions">
        <a className="btn btn--primary" href={LATEST_RELEASE_URL} target="_blank" rel="noopener noreferrer">
          <Download size={18} aria-hidden="true" />
          Baixar app Android (APK)
        </a>
        <a className="btn btn--secondary" href={RELEASES_URL} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={17} aria-hidden="true" />
          Todas as versões no GitHub
        </a>
      </div>
      <p className="release-highlights__note">
        Cada versão é publicada nas Releases do GitHub com o número dela e um resumo das novidades.
      </p>
    </section>
  );
}
