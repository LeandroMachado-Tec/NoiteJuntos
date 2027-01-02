import { Link } from 'react-router-dom';
import {
  Accessibility,
  ArrowRight,
  Clock,
  Link2,
  ListVideo,
  Lock,
  MessageCircle,
  MonitorUp,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Tv,
  Users,
} from 'lucide-react';
import { ReleaseHighlights } from '../components/ReleaseHighlights';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';

const MODES = [
  {
    icon: Tv,
    title: 'Vídeo sincronizado',
    text: 'Play, pausa, avanço e velocidade em sincronia para YouTube, Vimeo e arquivos de mídia diretos. Dá para montar uma fila, votar para pular e rever o histórico da sala. No YouTube, qualidade e legendas são escolhidas só no seu dispositivo.',
    tone: 'amber',
  },
  {
    icon: MonitorUp,
    title: 'Compartilhar tela',
    text: 'Uma pessoa transmite a aba, a janela ou a tela inteira ao vivo por WebRTC, com áudio da tela e microfone opcionais. No app Android, a captura é nativa e inclui o áudio do sistema. Em tela cheia, com o cadeado aberto, há zoom de 100% a 400%.',
    tone: 'violet',
  },
  {
    icon: Link2,
    title: 'Escolher um link',
    text: 'Combine um vídeo ou um site e abram cada um no seu navegador. Links suportados abrem no player sincronizado; os demais viram um cartão com o botão “Abrir link”.',
    tone: 'teal',
  },
];

const PRINCIPLES = [
  {
    icon: Lock,
    title: 'Privacidade em primeiro lugar',
    text: 'A sala é privada, tem no máximo duas pessoas e usa um convite numérico de 10 dígitos que expira em 12 horas. Não é preciso criar conta: cada pessoa recebe uma sessão anônima. Os Ajustes ficam salvos somente no seu dispositivo.',
  },
  {
    icon: Server,
    title: 'A mídia não passa por um servidor nosso',
    text: 'O Supabase Realtime transporta apenas presença, sinalização e eventos pequenos. Vídeo, tela e áudio viajam direto de um dispositivo ao outro (ou por um TURN que você configurar), tanto no navegador quanto no app Android.',
  },
  {
    icon: ShieldCheck,
    title: 'Sem atalhos duvidosos',
    text: 'O app não raspa sites, não contorna DRM, paywall, login ou bloqueio de incorporação, não lê iframes de outras origens e não usa proxies. Cada um usa o acesso legítimo que já tem.',
  },
  {
    icon: Sparkles,
    title: 'Leve e direto no navegador',
    text: 'O site é estático e funciona sem instalar nada. O chat, a fila e o histórico ficam na sala e somem quando ela é encerrada ou expira. Quem preferir pode usar o app opcional para Android.',
  },
  {
    icon: Accessibility,
    title: 'Acessibilidade e nome do seu jeito',
    text: 'O menu Ajustes reúne tamanho do texto de 100% a 200%, alto contraste, menos animações e transparência, links sublinhados, fonte e espaçamento de leitura fácil, filtro de cores para daltonismo e foco de teclado reforçado. Também dá para trocar o nome exibido na sala.',
  },
  {
    icon: RefreshCw,
    title: 'App Android atualizado pelo GitHub',
    text: 'Cada versão do APK é publicada nas Releases do GitHub com o número dela e um resumo das novidades. No app Android, basta abrir: ele verifica se há versão nova, baixa o APK e abre a instalação com a sua confirmação.',
  },
];

export function AboutPage() {
  return (
    <div className="page info-page">
      <SiteHeader subtitle="sobre o projeto" />

      <main className="info-main">
        <section className="info-hero" aria-labelledby="about-title">
          <span className="eyebrow">
            <Sparkles size={15} aria-hidden="true" />
            Sobre o projeto
          </span>
          <h1 id="about-title">
            A tela é pequena.
            <br />
            <em>A noite é de vocês dois.</em>
          </h1>
          <p>
            O Noite Juntos é um cantinho privado na internet para duas pessoas assistirem juntas, cada uma na sua
            casa. Funciona direto no navegador, sem cadastro e sem complicação: você cria a sala, manda o convite
            e combina o que vão ver. No Android, há também um app opcional com atualização pelo GitHub.
          </p>
        </section>

        <section className="info-grid info-grid--3" aria-label="Destaques do Noite Juntos">
          <article className="panel feature-card">
            <span className="section-icon" aria-hidden="true">
              <Users size={20} />
            </span>
            <h2>Feito para dois</h2>
            <p>Uma sala privada com duas vagas: o anfitrião e um convidado. Ninguém mais entra sem o código.</p>
          </article>
          <article className="panel feature-card">
            <span className="section-icon section-icon--violet" aria-hidden="true">
              <Clock size={20} />
            </span>
            <h2>Convite de 10 dígitos</h2>
            <p>Código numérico aleatório que expira em 12 horas. O anfitrião pode encerrar a sala quando quiser.</p>
          </article>
          <article className="panel feature-card">
            <span className="section-icon section-icon--teal" aria-hidden="true">
              <MessageCircle size={20} />
            </span>
            <h2>Tudo na mesma sala</h2>
            <p>Vídeo sincronizado, compartilhamento de tela, escolha de link, fila, histórico, chat, zoom em tela cheia e Ajustes de acessibilidade em um só lugar.</p>
          </article>
        </section>

        <section className="panel info-panel" aria-labelledby="about-modes-title">
          <div className="section-heading">
            <span className="section-icon" aria-hidden="true">
              <ListVideo size={20} />
            </span>
            <div>
              <h2 id="about-modes-title">Três jeitos de assistir juntos</h2>
              <p>Vocês podem trocar de modo a qualquer momento, sem sair da sala.</p>
            </div>
          </div>

          <div className="info-grid info-grid--3 info-grid--nested">
            {MODES.map((mode) => {
              const Icon = mode.icon;
              return (
                <article key={mode.title} className="feature-card feature-card--plain">
                  <span className={`section-icon section-icon--${mode.tone} section-icon--sm`} aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <h3>{mode.title}</h3>
                  <p>{mode.text}</p>
                </article>
              );
            })}
          </div>

          <p className="info-panel__more">
            Quer saber exatamente quais links tocam em sincronia?{' '}
            <Link to="/links-compativeis">Veja a lista de links compatíveis</Link>.
          </p>
        </section>

        <ReleaseHighlights />

        <section className="info-section" aria-labelledby="about-principles-title">
          <div className="section-title">
            <h2 id="about-principles-title">Como o app pensa</h2>
            <p>Privacidade, transparência e respeito ao conteúdo de quem criou o vídeo.</p>
          </div>
          <div className="info-grid info-grid--2">
            {PRINCIPLES.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="panel feature-card">
                  <span className="section-icon section-icon--sm" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="panel info-panel info-panel--cta" aria-labelledby="about-cta-title">
          <div>
            <h2 id="about-cta-title">Pronto para a próxima noite?</h2>
            <p>
              Crie uma sala privada, compartilhe o código de 10 dígitos com quem você quer e escolha o primeiro
              vídeo.
            </p>
          </div>
          <div className="button-row button-row--center">
            <Link to="/" className="btn btn--primary">
              <Sparkles size={18} aria-hidden="true" />
              Criar ou entrar em uma sala
            </Link>
            <Link to="/links-compativeis" className="btn btn--secondary">
              <Link2 size={18} aria-hidden="true" />
              Ver links compatíveis
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
