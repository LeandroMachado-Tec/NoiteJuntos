export interface WatchAdapter {
  getPosition(): number;
  getDuration(): number;
  isPaused(): boolean;
  play(): void | Promise<void>;
  pause(): void;
  seek(position: number): void;
  setVolume(volume: number, muted: boolean): void;
  /** Opcional: usado apenas em players que suportam velocidade (YouTube). */
  getPlaybackRate?(): number;
  /** Opcional: usado apenas em players que suportam velocidade (YouTube). */
  setPlaybackRate?(rate: number): void;
}

export interface PlayerCallbacks {
  onReady: (adapter: WatchAdapter) => void;
  onPlayState: (playing: boolean, position: number) => void;
  onSeeked: (position: number) => void;
  onTimeUpdate: (position: number, duration: number) => void;
  onDuration: (duration: number) => void;
  onBuffering: (buffering: boolean) => void;
  onEnded: (position: number) => void;
  onError: (message: string) => void;
  onSurfaceClick?: () => void;
}

export interface YouTubeCaptionTrack {
  languageCode: string;
  name: string;
  /** `asr` indica legenda automática gerada pelo YouTube, quando informado. */
  kind?: string;
}

export interface YouTubePlayerSettings {
  availableQualities: string[];
  /** Qualidade que o player está usando agora (informativa; o YouTube decide). */
  currentQuality: string;
  /** Qualidade escolhida pela pessoa ("auto" ou um nível do YouTube). */
  preferredQuality: string;
  captionTracks: YouTubeCaptionTrack[];
  captionsEnabled: boolean;
  captionLanguage: string | null;
  availablePlaybackRates: number[];
  playbackRate: number;
}

export interface YouTubeController {
  getSettings(): YouTubePlayerSettings;
  setQuality(quality: string): void;
  setCaptionsEnabled(enabled: boolean): void;
  setCaptionLanguage(languageCode: string): void;
}
