/**
 * Captura de tela com degradação progressiva.
 *
 * Nem todo navegador aceita os mesmos parâmetros em `getDisplayMedia`:
 * - Chrome/Edge (desktop) aceitam vídeo com frameRate + áudio da tela;
 * - Firefox em algumas plataformas e o Safari recusam `audio: true` com
 *   TypeError/NotSupportedError (não há captura de áudio do sistema);
 * - alguns navegadores rejeitam constraints de frameRate.
 *
 * Por isso tentamos, nesta ordem: (1) vídeo com frameRate + áudio, (2) vídeo
 * simples + áudio e (3) só vídeo. Erros de permissão/cancelamento nunca são
 * repetidos — só faz sentido tentar de novo quando o navegador recusou os
 * ajustes pedidos.
 *
 * No app Android (Capacitor) o WebView não tem `getDisplayMedia`; nesse caso
 * usamos a captura nativa (MediaProjection + AudioPlaybackCapture) exposta por
 * `nativeScreenCapture.ts`, que devolve um MediaStream comum.
 */
import { acquireNativeDisplayStream, isNativeScreenCaptureAvailable } from './nativeScreenCapture';

export interface DisplayCaptureAttempt {
  video: boolean | MediaTrackConstraints;
  audio: boolean;
}

export const DISPLAY_CAPTURE_ATTEMPTS: readonly DisplayCaptureAttempt[] = [
  { video: { frameRate: { ideal: 30, max: 60 } }, audio: true },
  { video: true, audio: true },
  { video: true, audio: false },
];

export interface DisplayCaptureResult {
  stream: MediaStream;
  /** true quando o navegador só permitiu capturar a tela sem o áudio dela. */
  audioUnavailable: boolean;
  /** Aviso específico (ex.: Android sem áudio do sistema capturável). */
  audioWarning?: string;
}

const RETRYABLE_DISPLAY_ERRORS = new Set([
  'TypeError',
  'NotSupportedError',
  'OverconstrainedError',
  'ConstraintNotSatisfiedError',
]);

/** Erros que indicam "ajustes recusados" e valem uma nova tentativa mais simples. */
export function shouldRetryDisplayCapture(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const name = (error as { name?: unknown }).name;
  return typeof name === 'string' && RETRYABLE_DISPLAY_ERRORS.has(name);
}

export type GetDisplayMedia = (constraints?: DisplayMediaStreamOptions) => Promise<MediaStream>;

/** Existe algum caminho de captura de tela neste dispositivo (nativo ou navegador)? */
export function isDisplayCaptureSupported(): boolean {
  if (isNativeScreenCaptureAvailable()) return true;
  return typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function';
}

/** Caminho do navegador: `navigator.mediaDevices.getDisplayMedia` com degradação. */
export async function acquireDisplayStream(getDisplayMedia?: GetDisplayMedia): Promise<DisplayCaptureResult> {
  const request: GetDisplayMedia =
    getDisplayMedia ??
    ((constraints) => {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        throw Object.assign(new Error('getDisplayMedia indisponível'), { name: 'NotSupportedError' });
      }
      return navigator.mediaDevices.getDisplayMedia(constraints);
    });

  let lastError: unknown;
  for (let index = 0; index < DISPLAY_CAPTURE_ATTEMPTS.length; index += 1) {
    const attempt = DISPLAY_CAPTURE_ATTEMPTS[index];
    try {
      const stream = await request({
        video: attempt.video,
        audio: attempt.audio,
      } as DisplayMediaStreamOptions);
      return { stream, audioUnavailable: !attempt.audio };
    } catch (error) {
      lastError = error;
      const isLast = index === DISPLAY_CAPTURE_ATTEMPTS.length - 1;
      if (isLast || !shouldRetryDisplayCapture(error)) throw error;
    }
  }
  throw lastError;
}

/**
 * Ponto de entrada usado pelo compartilhamento de tela: usa a captura nativa
 * quando está no app Android e cai para o navegador no resto dos casos.
 * `prewarmedAudio` é o AudioContext criado dentro do gesto do clique.
 */
export async function acquireDisplayCapture(prewarmedAudio?: AudioContext | null): Promise<DisplayCaptureResult> {
  if (isNativeScreenCaptureAvailable()) {
    const native = await acquireNativeDisplayStream(prewarmedAudio ?? null);
    return {
      stream: native.stream,
      audioUnavailable: native.audioUnavailable,
      ...(native.audioWarning ? { audioWarning: native.audioWarning } : {}),
    };
  }
  return acquireDisplayStream();
}
