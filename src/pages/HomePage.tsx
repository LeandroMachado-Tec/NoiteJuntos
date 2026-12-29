import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Link2,
  LoaderCircle,
  Lock,
  MessageCircle,
  MonitorUp,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Tv,
  Users,
} from 'lucide-react';
import { Brand } from '../components/Brand';
import { ConfigNotice } from '../components/ConfigNotice';
import { ThemeToggle } from '../components/ThemeToggle';
import { appEnv } from '../lib/env';
import { getSupabase } from '../lib/supabase';
import { ensureAnonymousSession } from '../services/auth';
import { createRoom, joinRoom, RoomAccessError } from '../services/rooms';
import { friendlyAuthError } from '../lib/errors';
import { normalizeInviteCode } from '../lib/format';

export function HomePage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [joinInput, setJoinInput] = useState('');
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);

  const configured = appEnv.configured;

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setCreateError(null);
    setBusy('create');
    try {
      const supabase = getSupabase();
      await ensureAnonymousSession(supabase);
      const cleanTitle = title.replace(/\s+/g, ' ').trim().slice(0, 80);
      const access = await createRoom(supabase, cleanTitle || undefined);
      navigate(`/sala/${access.inviteCode}`);
    } catch (error) {
      if (error instanceof RoomAccessError) setCreateError(error.message);
      else setCreateError(friendlyAuthError(error));
    } finally {
      setBusy(null);
    }
  }

  async function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setJoinError(null);
    const code = normalizeInviteCode(joinInput);
    if (!code) {
      setJoinError('Código inválido. Cole o código de 24 caracteres ou o link completo do convite.');
      return;
    }
    setBusy('join');
    try {
      const supabase = getSupabase();
      await ensureAnonymousSession(supabase);
      const access = await joinRoom(supabase, code);
      navigate(`/sala/${access.inviteCode}`);
    } catch (error) {
      if (error instanceof RoomAccessError) setJoinError(error.message);
      else setJoinError(friendlyAuthError(error));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="page home-page">
      <header className="topbar">
        <Brand subtitle="assistir juntos, à distância" />
        <ThemeToggle />
      </header>

      <main className="home-main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__glow" aria-hidden="true" />
          <span className="eyebrow">
            <Sparkles size={15} aria-hidden="true" />
            Feito para duas pessoas
          </span>
          <h1 id="hero-title">
            A tela é pequena.
            <br />
            <em>A noite é de vocês dois.</em>
          </h1>
          <p className="hero__lead">
            Assistam juntos, cada um na sua casa: vídeo sincronizado, compartilhamento de tela ou um link
            escolhido a dois. Sem instalar nada, sem cadastro e com uma sala privada só de vocês.
          </p>
          <ul className="hero__points" aria-label="Destaques">
            <li>
              <Lock size={16} aria-hidden="true" />
              Sala privada com convite aleatório
            </li>
            <li>
              <Users size={16} aria-hidden="true" />
              No máximo 2 pessoas
            </li>
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              Mídia ao vivo direto entre vocês (WebRTC)
            </li>
          </ul>
        </section>

        {!configured ? (
          <ConfigNotice />
        ) : (
          <section className="home-actions" aria-label="Criar ou entrar em uma sala">
            <form className="panel action-card action-card--create" onSubmit={handleCreate} noValidate>
              <div className="section-heading">
                <span className="section-icon" aria-hidden="true">
                  <Plus size={20} />
                </span>
                <div>
                  <h2>Começar uma noite</h2>
                  <p>Crie uma sala e receba um link para chamar a outra pessoa.</p>
                </div>
              </div>

              <label className="field">
                <span className="field__label">Nome da noite (opcional)</span>
                <input
                  className="input"
                  type="text"
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    if (createError) setCreateError(null);
                  }}
                  placeholder="Ex.: Sexta de filme"
                  maxLength={80}
                  autoComplete="off"
                />
              </label>

              {createError && (
                <p className="form-error" role="alert">
                  {createError}
                </p>
              )}

              <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={busy !== null}>
                {busy === 'create' ? (
                  <LoaderCircle className="spin" size={19} aria-hidden="true" />
                ) : (
                  <Sparkles size={19} aria-hidden="true" />
                )}
                {busy === 'create' ? 'Preparando a sala…' : 'Criar sala privada'}
              </button>
              <p className="field__help">
                O convite expira em 12 horas e só funciona para duas pessoas. O anfitrião pode encerrar a sala
                quando quiser.
              </p>
            </form>

            <form className="panel action-card action-card--join" onSubmit={handleJoin} noValidate>
              <div className="section-heading">
                <span className="section-icon section-icon--violet" aria-hidden="true">
                  <ArrowRight size={20} />
                </span>
                <div>
                  <h2>Entrar com convite</h2>
                  <p>Recebeu um código ou link? Cole aqui para entrar na sala.</p>
                </div>
              </div>

              <label className="field">
                <span className="field__label">Código ou link do convite</span>
                <input
                  className="input"
                  type="text"
                  value={joinInput}
                  onChange={(event) => {
                    setJoinInput(event.target.value);
                    if (joinError) setJoinError(null);
                  }}
                  placeholder="Cole o código ou o link completo"
                  maxLength={400}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={Boolean(joinError)}
                />
              </label>

              {joinError && (
                <p className="form-error" role="alert">
                  {joinError}
                </p>
              )}

              <button type="submit" className="btn btn--secondary btn--block btn--lg" disabled={busy !== null}>
                {busy === 'join' ? (
                  <LoaderCircle className="spin" size={19} aria-hidden="true" />
                ) : (
                  <Users size={19} aria-hidden="true" />
                )}
                {busy === 'join' ? 'Entrando na sala…' : 'Entrar na sala'}
              </button>
              <p className="field__help">
                Ao entrar, você ocupa a segunda vaga. Se já houver duas pessoas, a sala estará cheia.
              </p>
            </form>
          </section>
        )}

        <section className="modes-overview" aria-labelledby="modes-title">
          <div className="section-title">
            <h2 id="modes-title">Três jeitos de assistir juntos</h2>
            <p>Vocês podem trocar de modo a qualquer momento, sem sair da sala.</p>
          </div>
          <div className="mode-cards">
            <article className="mode-card">
              <span className="mode-card__icon mode-card__icon--amber" aria-hidden="true">
                <Tv size={22} />
              </span>
              <h3>Vídeo sincronizado</h3>
              <p>
                Cada um reproduz o próprio vídeo, e play, pausa e avanço ficam em sincronia. Funciona com links
                diretos de mídia, YouTube e Vimeo pelos players oficiais.
              </p>
            </article>
            <article className="mode-card">
              <span className="mode-card__icon mode-card__icon--violet" aria-hidden="true">
                <MonitorUp size={22} />
              </span>
              <h3>Compartilhar tela</h3>
              <p>
                Uma pessoa transmite a aba, a janela ou a tela inteira ao vivo, com áudio e microfone opcionais.
                A mídia viaja direto entre os dispositivos por WebRTC.
              </p>
            </article>
            <article className="mode-card">
              <span className="mode-card__icon mode-card__icon--teal" aria-hidden="true">
                <Link2 size={22} />
              </span>
              <h3>Escolher um link</h3>
              <p>
                Combine um site e abram o link cada um no seu navegador. Em sites externos, o app avisa com
                honestidade: não há como sincronizar o player deles.
              </p>
            </article>
          </div>
        </section>

        <section className="home-notes" aria-label="Privacidade, limites e chat">
          <article className="note-card">
            <span className="note-card__icon" aria-hidden="true">
              <Lock size={19} />
            </span>
            <div>
              <h3>Privacidade em primeiro lugar</h3>
              <p>
                O Supabase Realtime transporta apenas presença, sinalização e eventos pequenos. Vídeo, tela e
                áudio nunca passam por um servidor nosso: vão direto de um navegador ao outro, ou por um TURN
                que você configurar.
              </p>
            </div>
          </article>
          <article className="note-card">
            <span className="note-card__icon" aria-hidden="true">
              <ShieldCheck size={19} />
            </span>
            <div>
              <h3>Sem atalhos duvidosos</h3>
              <p>
                O app não raspa sites, não contorna DRM, paywall ou bloqueio de incorporação e não guarda nem
                retransmite filmes e séries. Cada pessoa usa o acesso legítimo que já tem.
              </p>
            </div>
          </article>
          <article className="note-card">
            <span className="note-card__icon" aria-hidden="true">
              <MessageCircle size={19} />
            </span>
            <div>
              <h3>Chat opcional</h3>
              <p>
                Um chat de texto simples acompanha a sala para combinar volume, pausas e a próxima escolha. As
                mensagens ficam só na sessão e não são salvas em banco.
              </p>
            </div>
          </article>
        </section>
      </main>

      <footer className="site-footer">
        <span className="brand__name">Noite Juntos</span>
        <span>
          Site estático para GitHub Pages · <Play size={12} aria-hidden="true" /> feito para assistir a dois
        </span>
      </footer>
    </div>
  );
}
