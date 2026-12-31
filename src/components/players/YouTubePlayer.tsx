import { useEffect, useMemo, useRef } from 'react';
import type { MediaSelection } from '../../types';
import { sortYouTubeQualities } from '../../lib/youtube';
import type {
  PlayerCallbacks,
  WatchAdapter,
  YouTubeCaptionTrack,
  YouTubeController,
  YouTubePlayerSettings,
} from './types';

interface YouTubePlayerLike {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  setVolume(volume: number): void;
  mute(): void;
  unMute(): void;
  destroy(): void;
  getPlaybackRate?(): number;
  setPlaybackRate?(suggestedRate: number): void;
  getAvailablePlaybackRates?(): number[];
  getAvailableQualityLevels?(): string[];
  getPlaybackQuality?(): string;
  setPlaybackQuality?(suggestedQuality: string): void;
  setPlaybackQualityRange?(minQuality: string, maxQuality: string): void;
  loadModule?(module: string): void;
  unloadModule?(module: string): void;
  getOption?(module: string, option: string): unknown;
  setOption?(module: string, option: string, value: unknown): void;
}

interface YouTubeApi {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YouTubePlayerLike }) => void;
        onStateChange?: (event: { data: number; target: YouTubePlayerLike }) => void;
        onError?: (event: { data: number; target: YouTubePlayerLike }) => void;
        onApiChange?: (event: { target: YouTubePlayerLike }) => void;
      };
    },
  ) => YouTubePlayerLike;
}

type YouTubeWindow = Window & {
  YT?: YouTubeApi;
  onYouTubeIframeAPIReady?: () => void;
};

function safeCall<T>(fn: () => T, fallback: T): T {
  try {
    const value = fn();
    return value === undefined || value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

let apiPromise: Promise<YouTubeApi> | null = null;

function loadYouTubeApi(): Promise<YouTubeApi> {
  const win = window as YouTubeWindow;
  if (win.YT?.Player) return Promise.resolve(win.YT);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise<YouTubeApi>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-noite-juntos-yt]');
    const script = existing ?? document.createElement('script');
    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      apiPromise = null;
      reject(new Error('timeout'));
    }, 15_000);

    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      const api = (window as YouTubeWindow).YT;
      if (api?.Player) resolve(api);
      else {
        apiPromise = null;
        reject(new Error('api indisponível'));
      }
    };

    const previous = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      previous?.();
      finish();
    };

    if (existing) {
      if (win.YT?.Player) finish();
      return;
    }

    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.dataset.noiteJuntosYt = 'true';
    script.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      apiPromise = null;
      script.remove();
      reject(new Error('falha ao carregar a API do YouTube'));
    };
    document.head.appendChild(script);
  });

  return apiPromise;
}

function youtubeErrorMessage(code: number): string {
  switch (code) {
    case 2:
      return 'O identificador do vídeo do YouTube é inválido.';
    case 5:
      return 'O player HTML5 do YouTube encontrou um erro. Tente novamente.';
    case 100:
      return 'Este vídeo foi removido, é privado ou não está disponível.';
    case 101:
    case 150:
      return 'O dono deste vídeo não permite a reprodução incorporada. Abra no YouTube ou usem o compartilhamento de tela.';
    default:
      return 'Não foi possível reproduzir este vídeo do YouTube.';
  }
}

interface YouTubePlayerProps {
  media: MediaSelection;
  callbacks: PlayerCallbacks;
  onControllerChange?: (controller: YouTubeController | null) => void;
}

export function YouTubePlayer({ media, callbacks, onControllerChange }: YouTubePlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayerLike | null>(null);
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;
  const onControllerChangeRef = useRef(onControllerChange);
  onControllerChangeRef.current = onControllerChange;

  const adapter = useMemo<WatchAdapter>(
    () => ({
      getPosition: () => playerRef.current?.getCurrentTime() ?? 0,
      getDuration: () => playerRef.current?.getDuration() ?? 0,
      isPaused: () => (playerRef.current?.getPlayerState() ?? 2) !== 1,
      play: () => playerRef.current?.playVideo(),
      pause: () => playerRef.current?.pauseVideo(),
      seek: (position: number) => playerRef.current?.seekTo(Math.max(0, position), true),
      setVolume: (volume: number, muted: boolean) => {
        const player = playerRef.current;
        if (!player) return;
        player.setVolume(Math.round(Math.min(1, Math.max(0, volume)) * 100));
        if (muted) player.mute();
        else player.unMute();
      },
      getPlaybackRate: () => safeCall(() => playerRef.current?.getPlaybackRate?.() ?? 1, 1),
      setPlaybackRate: (rate: number) => {
        safeCall(() => playerRef.current?.setPlaybackRate?.(rate), undefined);
      },
    }),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    let player: YouTubePlayerLike | null = null;
    let hostElement: HTMLDivElement | null = null;
    let pollTimer: number | null = null;
    let lastDuration = 0;
    let publishedController = false;
    let activeTarget: YouTubePlayerLike | null = null;
    let preferredQuality = 'auto';
    let captionsWanted = false;
    let preferredCaptionLanguage: string | null = null;
    let captionTracks: YouTubeCaptionTrack[] = [];

    const stopPolling = () => {
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    // A IFrame API do YouTube não tem um evento contínuo de progresso como o
    // `timeupdate` do <video>. Sem consultar o player periodicamente, o
    // contador de tempo e a barra de progresso ficam parados na tela.
    const startPolling = (target: YouTubePlayerLike) => {
      if (pollTimer !== null) return;
      pollTimer = window.setInterval(() => {
        if (cancelled) return;
        let position = 0;
        let duration = 0;
        try {
          position = target.getCurrentTime();
          duration = target.getDuration();
        } catch {
          return;
        }
        if (Number.isFinite(duration) && duration > 0 && Math.abs(duration - lastDuration) > 0.01) {
          lastDuration = duration;
          callbacksRef.current.onDuration(duration);
        }
        if (Number.isFinite(position) && position >= 0) {
          callbacksRef.current.onTimeUpdate(position, lastDuration);
        }
      }, 250);
    };

    const readCaptionTracks = (target: YouTubePlayerLike): YouTubeCaptionTrack[] => {
      const raw = safeCall<unknown>(() => target.getOption?.('captions', 'tracklist'), null);
      if (!Array.isArray(raw)) return captionTracks;
      const parsed: YouTubeCaptionTrack[] = [];
      const seen = new Set<string>();
      for (const item of raw) {
        if (!item || typeof item !== 'object') continue;
        const record = item as Record<string, unknown>;
        const languageCode = typeof record.languageCode === 'string' ? record.languageCode.trim() : '';
        if (!languageCode || seen.has(languageCode)) continue;
        const rawName =
          typeof record.name === 'string'
            ? record.name.trim()
            : typeof record.languageName === 'string'
              ? record.languageName.trim()
              : '';
        const track: YouTubeCaptionTrack = { languageCode, name: rawName || languageCode };
        if (typeof record.kind === 'string' && record.kind) track.kind = record.kind;
        seen.add(languageCode);
        parsed.push(track);
      }
      captionTracks = parsed;
      return captionTracks;
    };

    const readCurrentCaptionLanguage = (target: YouTubePlayerLike): string | null => {
      const raw = safeCall<unknown>(() => target.getOption?.('captions', 'track'), null);
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
      const code = (raw as Record<string, unknown>).languageCode;
      return typeof code === 'string' && code.trim() ? code.trim() : null;
    };

    const enableCaptions = (target: YouTubePlayerLike, languageCode: string | null) => {
      safeCall(() => target.loadModule?.('captions'), undefined);
      if (languageCode) {
        safeCall(() => target.setOption?.('captions', 'track', { languageCode }), undefined);
      } else {
        safeCall(() => target.setOption?.('captions', 'track', {}), undefined);
      }
    };

    const pickCaptionLanguage = (target: YouTubePlayerLike): string => {
      if (preferredCaptionLanguage) return preferredCaptionLanguage;
      readCaptionTracks(target);
      if (captionTracks.length > 0) return captionTracks[0].languageCode;
      const navLang = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'pt';
      return navLang.split('-')[0] || 'pt';
    };

    const buildController = (target: YouTubePlayerLike): YouTubeController => ({
      getSettings(): YouTubePlayerSettings {
        const current = activeTarget ?? target;
        const rawQualities = safeCall<unknown>(() => current.getAvailableQualityLevels?.(), []);
        const availableQualities = sortYouTubeQualities(
          Array.isArray(rawQualities)
            ? rawQualities.filter((level): level is string => typeof level === 'string')
            : [],
        );
        const rawCurrentQuality = safeCall<unknown>(() => current.getPlaybackQuality?.(), '');
        const currentQuality = typeof rawCurrentQuality === 'string' ? rawCurrentQuality : '';

        readCaptionTracks(current);
        const captionLanguage = readCurrentCaptionLanguage(current);
        const tracks =
          captionLanguage && !captionTracks.some((track) => track.languageCode === captionLanguage)
            ? [...captionTracks, { languageCode: captionLanguage, name: captionLanguage }]
            : captionTracks.slice();

        const rawRates = safeCall<unknown>(() => current.getAvailablePlaybackRates?.(), []);
        const rates = Array.isArray(rawRates)
          ? Array.from(
              new Set(
                rawRates.filter(
                  (rate): rate is number => typeof rate === 'number' && Number.isFinite(rate) && rate > 0,
                ),
              ),
            ).sort((a, b) => a - b)
          : [];
        const rawRate = safeCall<unknown>(() => current.getPlaybackRate?.(), 1);
        const playbackRate =
          typeof rawRate === 'number' && Number.isFinite(rawRate) && rawRate > 0 ? rawRate : 1;

        return {
          availableQualities,
          currentQuality,
          preferredQuality,
          captionTracks: tracks,
          captionsEnabled: captionsWanted || Boolean(captionLanguage),
          captionLanguage: captionLanguage ?? (captionsWanted ? preferredCaptionLanguage : null),
          availablePlaybackRates: rates.length > 0 ? rates : [1],
          playbackRate,
        };
      },
      setQuality(quality: string) {
        preferredQuality = quality && quality !== 'auto' ? quality : 'auto';
        const level = preferredQuality === 'auto' ? 'default' : preferredQuality;
        const current = activeTarget ?? target;
        safeCall(() => current.setPlaybackQuality?.(level), undefined);
        if (level !== 'default') {
          safeCall(() => current.setPlaybackQualityRange?.(level, level), undefined);
        }
      },
      setCaptionsEnabled(enabled: boolean) {
        const current = activeTarget ?? target;
        captionsWanted = enabled;
        if (enabled) {
          const language = pickCaptionLanguage(current);
          preferredCaptionLanguage = language;
          enableCaptions(current, language);
        } else {
          safeCall(() => current.setOption?.('captions', 'track', {}), undefined);
          safeCall(() => current.unloadModule?.('captions'), undefined);
        }
      },
      setCaptionLanguage(languageCode: string) {
        const code = languageCode.trim();
        if (!code) return;
        const current = activeTarget ?? target;
        preferredCaptionLanguage = code;
        captionsWanted = true;
        enableCaptions(current, code);
      },
    });

    callbacksRef.current.onBuffering(true);

    void loadYouTubeApi()
      .then((api) => {
        if (cancelled || !containerRef.current) return;
        hostElement = document.createElement('div');
        hostElement.className = 'player-media';
        containerRef.current.appendChild(hostElement);

        player = new api.Player(hostElement, {
          videoId: media.providerId ?? '',
          host: 'https://www.youtube-nocookie.com',
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            modestbranding: 1,
            rel: 0,
            playsinline: 1,
            enablejsapi: 1,
            iv_load_policy: 3,
            fs: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              const target = event.target;
              activeTarget = target;
              playerRef.current = target;
              startPolling(target);
              callbacksRef.current.onBuffering(false);
              const duration = target.getDuration();
              if (Number.isFinite(duration) && duration > 0) lastDuration = duration;
              callbacksRef.current.onDuration(duration);
              const controller = buildController(target);
              publishedController = true;
              onControllerChangeRef.current?.(controller);
              safeCall(() => target.loadModule?.('captions'), undefined);
              readCaptionTracks(target);
              callbacksRef.current.onReady(adapter);
            },
            onStateChange: (event) => {
              if (cancelled) return;
              const target = event.target;
              startPolling(target);
              const position = target.getCurrentTime();
              if (event.data === 1) {
                callbacksRef.current.onBuffering(false);
                callbacksRef.current.onPlayState(true, position);
              } else if (event.data === 2) {
                callbacksRef.current.onPlayState(false, position);
              } else if (event.data === 3) {
                callbacksRef.current.onBuffering(true);
              } else if (event.data === 0) {
                const duration = target.getDuration();
                callbacksRef.current.onPlayState(false, duration);
                callbacksRef.current.onEnded(duration);
              } else if (event.data === 5 || event.data === -1) {
                callbacksRef.current.onBuffering(false);
              }
            },
            onApiChange: (event) => {
              if (cancelled) return;
              const target = event.target ?? activeTarget;
              if (!target) return;
              readCaptionTracks(target);
              if (captionsWanted) {
                const language = preferredCaptionLanguage ?? pickCaptionLanguage(target);
                preferredCaptionLanguage = language;
                enableCaptions(target, language);
              }
            },
            onError: (event) => {
              if (cancelled) return;
              callbacksRef.current.onBuffering(false);
              callbacksRef.current.onError(youtubeErrorMessage(event.data));
            },
          },
        });
      })
      .catch(() => {
        if (cancelled) return;
        callbacksRef.current.onBuffering(false);
        callbacksRef.current.onError(
          'Não foi possível carregar o player oficial do YouTube. Verifique a conexão, bloqueadores de conteúdo ou abra o link diretamente.',
        );
      });

    return () => {
      cancelled = true;
      stopPolling();
      playerRef.current = null;
      activeTarget = null;
      if (publishedController) {
        publishedController = false;
        onControllerChangeRef.current?.(null);
      }
      try {
        player?.destroy();
      } catch {
        // player já removido
      }
      if (hostElement?.parentNode) hostElement.parentNode.removeChild(hostElement);
    };
  }, [adapter, media.providerId]);

  return <div ref={containerRef} className="player-embed-host" aria-label={`Player do YouTube: ${media.title}`} />;
}
