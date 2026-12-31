import { useEffect, useRef, useState } from 'react';
import { ExternalLink, MonitorPlay, SlidersHorizontal, X } from 'lucide-react';
import type { YouTubeController, YouTubePlayerSettings } from './players/types';
import {
  captionTrackLabel,
  formatPlaybackRate,
  sortYouTubeQualities,
  youtubeQualityLabel,
} from '../lib/youtube';

const PANEL_ID = 'youtube-settings-panel';

interface YouTubeSettingsMenuProps {
  controller: YouTubeController | null;
  ready: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
  mediaUrl: string;
}

function settingsKey(settings: YouTubePlayerSettings | null): string {
  return settings ? JSON.stringify(settings) : '';
}

export function YouTubeSettingsMenu({
  controller,
  ready,
  open,
  onOpenChange,
  playbackRate,
  onPlaybackRateChange,
  mediaUrl,
}: YouTubeSettingsMenuProps) {
  const [settings, setSettings] = useState<YouTubePlayerSettings | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Lê o estado do player ao abrir e enquanto o painel estiver aberto, para
  // refletir mudanças que o próprio YouTube faz (qualidade, faixas de legenda).
  useEffect(() => {
    if (!controller) {
      setSettings(null);
      return;
    }
    const pull = () => {
      const next = controller.getSettings();
      setSettings((previous) => (previous && settingsKey(previous) === settingsKey(next) ? previous : next));
    };
    pull();
    if (!open) return;
    const timer = window.setInterval(pull, 650);
    return () => window.clearInterval(timer);
  }, [controller, open]);

  // Fecha o painel se o player for recriado, falhar ou ficar indisponível.
  useEffect(() => {
    if (open && (!controller || !ready)) onOpenChange(false);
  }, [open, controller, ready, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && !rootRef.current?.contains(target)) onOpenChange(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onOpenChange(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => panelRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  const refresh = () => {
    if (controller) setSettings(controller.getSettings());
  };

  const levels = settings ? sortYouTubeQualities(settings.availableQualities) : [];
  const preferredQuality = settings?.preferredQuality ?? 'auto';
  if (preferredQuality !== 'auto' && !levels.includes(preferredQuality)) levels.unshift(preferredQuality);

  const tracks = settings?.captionTracks ?? [];
  const captionValue =
    settings?.captionLanguage && tracks.some((track) => track.languageCode === settings.captionLanguage)
      ? settings.captionLanguage
      : tracks[0]?.languageCode ?? '';

  const rates = settings?.availablePlaybackRates?.length
    ? settings.availablePlaybackRates.slice()
    : [1];
  if (!rates.some((rate) => Math.abs(rate - playbackRate) < 0.001)) {
    rates.push(playbackRate);
    rates.sort((a, b) => a - b);
  }

  return (
    <div className="yt-menu" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`icon-btn yt-menu__toggle${open ? ' icon-btn--active' : ''}`}
        aria-expanded={open}
        aria-controls={PANEL_ID}
        aria-haspopup="dialog"
        aria-label="Opções do YouTube"
        title={
          controller && ready
            ? 'Opções do YouTube: qualidade, legendas e velocidade'
            : 'Opções do YouTube (carregando o player…)'
        }
        disabled={!controller || !ready}
        onClick={() => onOpenChange(!open)}
      >
        <SlidersHorizontal size={20} aria-hidden="true" />
      </button>

      <div
        ref={panelRef}
        id={PANEL_ID}
        className="yt-menu__panel"
        role="dialog"
        aria-label="Opções do YouTube"
        tabIndex={-1}
        hidden={!open}
        onDoubleClick={(event) => event.stopPropagation()}
      >
        <div className="yt-menu__head">
          <span className="yt-menu__title">
            <MonitorPlay size={18} aria-hidden="true" />
            Opções do YouTube
          </span>
          <button
            type="button"
            className="yt-menu__close"
            onClick={() => onOpenChange(false)}
            aria-label="Fechar opções do YouTube"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {!settings ? (
          <p className="yt-menu__hint">Carregando opções do player…</p>
        ) : (
          <>
            <section className="yt-menu__section" aria-labelledby="yt-quality-label">
              <div className="yt-menu__row">
                <label className="yt-menu__label" id="yt-quality-label" htmlFor="yt-quality-select">
                  Qualidade do vídeo
                </label>
                <span className="yt-scope yt-scope--local">Só neste dispositivo</span>
              </div>
              <select
                id="yt-quality-select"
                className="input yt-menu__select"
                value={preferredQuality}
                disabled={!controller}
                onChange={(event) => {
                  controller?.setQuality(event.target.value);
                  refresh();
                }}
              >
                <option value="auto">Automática (recomendada)</option>
                {levels.map((level) => (
                  <option key={level} value={level}>
                    {youtubeQualityLabel(level)}
                  </option>
                ))}
              </select>
              <p className="yt-menu__hint">
                {settings.currentQuality ? `Qualidade atual: ${youtubeQualityLabel(settings.currentQuality)}. ` : ''}
                O YouTube pode ajustar a qualidade sozinho conforme a conexão e o tamanho do player.
              </p>
            </section>

            <section className="yt-menu__section" aria-labelledby="yt-captions-label">
              <div className="yt-menu__row">
                <span className="yt-menu__label" id="yt-captions-label">
                  Legendas (CC)
                </span>
                <span className="yt-scope yt-scope--local">Só neste dispositivo</span>
              </div>
              <div className="yt-menu__caption-row">
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.captionsEnabled}
                  aria-labelledby="yt-captions-label"
                  className={`yt-switch${settings.captionsEnabled ? ' is-on' : ''}`}
                  onClick={() => {
                    controller?.setCaptionsEnabled(!settings.captionsEnabled);
                    refresh();
                  }}
                >
                  <span className="yt-switch__thumb" aria-hidden="true" />
                </button>
                <span className="yt-menu__caption-state">
                  {settings.captionsEnabled ? 'Ligadas' : 'Desligadas'}
                </span>
                {tracks.length > 0 && (
                  <select
                    className="input yt-menu__select yt-menu__select--lang"
                    aria-label="Idioma das legendas"
                    value={captionValue}
                    disabled={!controller}
                    onChange={(event) => {
                      controller?.setCaptionLanguage(event.target.value);
                      refresh();
                    }}
                  >
                    {tracks.map((track) => (
                      <option key={track.languageCode} value={track.languageCode}>
                        {captionTrackLabel(track)}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <p className="yt-menu__hint">
                {tracks.length > 0
                  ? 'Cada pessoa escolhe as suas legendas. O idioma e as faixas disponíveis dependem do vídeo.'
                  : 'Cada pessoa escolhe as suas legendas. Se o vídeo não listar idiomas, tentamos o idioma do seu navegador; faixas automáticas podem não aparecer.'}
              </p>
            </section>

            <section className="yt-menu__section" aria-labelledby="yt-speed-label">
              <div className="yt-menu__row">
                <span className="yt-menu__label" id="yt-speed-label">
                  Velocidade de reprodução
                </span>
                <span className="yt-scope yt-scope--sync">Para os dois</span>
              </div>
              <div className="yt-speed" role="group" aria-labelledby="yt-speed-label">
                {rates.map((rate) => {
                  const active = Math.abs(rate - playbackRate) < 0.001;
                  return (
                    <button
                      key={rate}
                      type="button"
                      className={`yt-speed__option${active ? ' is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => onPlaybackRateChange(rate)}
                    >
                      {formatPlaybackRate(rate)}
                    </button>
                  );
                })}
              </div>
              <p className="yt-menu__hint">
                A velocidade muda no player dos dois para manter o vídeo sincronizado. O player pode limitar as
                opções conforme o vídeo.
              </p>
            </section>

            <div className="yt-menu__footer">
              <a className="yt-menu__link" href={mediaUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={14} aria-hidden="true" />
                Abrir no YouTube
              </a>
              <p className="yt-menu__legend">
                <span className="yt-scope yt-scope--local">Só neste dispositivo</span> qualidade e legendas.
                <span className="yt-scope yt-scope--sync">Para os dois</span> velocidade.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
