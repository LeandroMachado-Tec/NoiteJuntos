/**
 * Captura de tela nativa no app Android (Capacitor).
 *
 * No Android o WebView não implementa `getDisplayMedia`. O plugin nativo
 * `ScreenCapture` usa MediaProjection + AudioPlaybackCapture para capturar a
 * tela e o áudio do sistema e entrega os quadros (JPEG) e o áudio (PCM s16le
 * mono) por um WebSocket local em 127.0.0.1. Aqui esses dados viram um
 * `MediaStream` comum, que o restante do app (WebRTC) já sabe enviar.
 *
 * Preferimos `MediaStreamTrackGenerator` + `VideoFrame`/`AudioData` (WebCodecs)
 * porque a geração dos quadros não depende de timers/throttling do WebView em
 * segundo plano. Em WebViews antigos caímos para canvas.captureStream() e
 * AudioContext.
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

interface ScreenCaptureStartResult {
  port: number;
  token: string;
  hasAudio: boolean;
  width: number;
  height: number;
  sampleRate: number;
}

interface ScreenCaptureStoppedEvent {
  reason: string;
}

interface ScreenCaptureNativePlugin {
  start(): Promise<ScreenCaptureStartResult>;
  stop(): Promise<void>;
  getStatus(): Promise<{
    running: boolean;
    port: number;
    hasAudio: boolean;
    width: number;
    height: number;
    sampleRate: number;
  }>;
  addListener(
    eventName: 'stopped',
    listener: (event: ScreenCaptureStoppedEvent) => void,
  ): Promise<PluginListenerHandle>;
  addListener(eventName: 'error', listener: (event: { message: string }) => void): Promise<PluginListenerHandle>;
}

const ScreenCapture = registerPlugin<ScreenCaptureNativePlugin>('ScreenCapture');

type TrackGenerator = MediaStreamTrack & {
  writable: WritableStream<VideoFrame | AudioData>;
};

type TrackGeneratorCtor = new (init: { kind: 'video' | 'audio' }) => TrackGenerator;

export interface NativeDisplayCaptureResult {
  stream: MediaStream;
  audioUnavailable: boolean;
  audioWarning: string | null;
}

const AUDIO_UNAVAILABLE_WARNING =
  'O áudio do sistema não pôde ser capturado agora (é preciso Android 10+, permissão de microfone e o app reproduzido precisa permitir a captura). A tela será transmitida sem o som do sistema; o microfone continua disponível no botão de voz.';

const WS_BINARY_VIDEO = 0x01;
const WS_BINARY_AUDIO = 0x02;
// Mantido para compatibilidade; o timeout real é definido dentro de connectNativeCapture.
// (constante removida: o timeout de conexão é definido localmente em connectNativeCapture)

function captureError(message: string): Error {
  return Object.assign(new Error(message), { name: 'ScreenCaptureError' });
}

function cancelledError(): Error {
  return Object.assign(new Error('O compartilhamento de tela foi cancelado.'), { name: 'NotAllowedError' });
}

export function isNativeScreenCaptureAvailable(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export async function acquireNativeDisplayStream(
  prewarmedAudio?: AudioContext | null,
): Promise<NativeDisplayCaptureResult> {
  if (!isNativeScreenCaptureAvailable()) {
    throw Object.assign(new Error('Captura nativa de tela indisponível neste dispositivo.'), {
      name: 'NotSupportedError',
    });
  }

  let info: ScreenCaptureStartResult;
  try {
    info = await ScreenCapture.start();
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === 'CANCELLED') throw cancelledError();
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'Não foi possível iniciar o compartilhamento de tela no aparelho.';
    throw captureError(message);
  }

  try {
    return await connectNativeCapture(info, prewarmedAudio ?? null);
  } catch (error) {
    void ScreenCapture.stop().catch(() => undefined);
    throw error;
  }
}

async function connectNativeCapture(
  info: ScreenCaptureStartResult,
  prewarmedAudio: AudioContext | null,
): Promise<NativeDisplayCaptureResult> {
  const TrackGeneratorValue = (window as unknown as { MediaStreamTrackGenerator?: TrackGeneratorCtor })
    .MediaStreamTrackGenerator;
  const canUseVideoGenerator = typeof TrackGeneratorValue === 'function' && typeof VideoFrame === 'function';
  const canUseAudioGenerator = typeof TrackGeneratorValue === 'function' && typeof AudioData === 'function';

  let cleanedUp = false;
  let nativeStopRequested = false;
  let endedDispatched = false;
  let videoBusy = false;
  let opened = false;
  let listeners: PluginListenerHandle[] = [];
  let ws: WebSocket | null = null;

  // ------------------------------------------------------------------
  // Faixa de vídeo
  // ------------------------------------------------------------------
  let videoTrack: MediaStreamTrack;
  let videoWriter: WritableStreamDefaultWriter<VideoFrame> | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let canvasCtx: CanvasRenderingContext2D | null = null;
  let canvasStream: MediaStream | null = null;

  if (canUseVideoGenerator) {
    const generator = new TrackGeneratorValue({ kind: 'video' });
    videoTrack = generator;
    videoWriter = (generator.writable as WritableStream<VideoFrame>).getWriter();
  } else {
    canvas = document.createElement('canvas');
    canvas.width = Math.max(2, info.width);
    canvas.height = Math.max(2, info.height);
    canvasCtx = canvas.getContext('2d', { alpha: false });
    const captured = canvas.captureStream(15);
    canvasStream = captured;
    const track = captured.getVideoTracks()[0];
    if (!track || !canvasCtx) {
      captured.getTracks().forEach((item) => item.stop());
      throw captureError('Não foi possível preparar a captura de vídeo da tela neste aparelho.');
    }
    videoTrack = track;
  }

  // ------------------------------------------------------------------
  // Faixa de áudio (áudio do sistema capturado pelo MediaProjection)
  // ------------------------------------------------------------------
  const sampleRate = info.sampleRate > 0 ? info.sampleRate : 48000;
  const nativeHasAudio = Boolean(info.hasAudio);
  let audioTrack: MediaStreamTrack | null = null;
  let audioWriter: WritableStreamDefaultWriter<AudioData> | null = null;
  let audioDestination: MediaStreamAudioDestinationNode | null = null;
  let audioContext: AudioContext | null = null;
  let ownedAudioContext: AudioContext | null = null;
  let audioScheduleTime = 0;
  let audioTimestampUs = 0;
  let audioChain: Promise<void> = Promise.resolve();

  if (nativeHasAudio) {
    if (canUseAudioGenerator) {
      const generator = new TrackGeneratorValue({ kind: 'audio' });
      audioTrack = generator;
      audioWriter = (generator.writable as WritableStream<AudioData>).getWriter();
    } else {
      const AudioCtor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      const ctx = prewarmedAudio ?? (AudioCtor ? new AudioCtor() : null);
      if (ctx) {
        if (!prewarmedAudio) ownedAudioContext = ctx;
        audioContext = ctx;
        if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
        audioDestination = ctx.createMediaStreamDestination();
        audioTrack = audioDestination.stream.getAudioTracks()[0] ?? null;
      }
    }
  }

  const audioUnavailable = !audioTrack;
  const audioWarning = audioUnavailable ? AUDIO_UNAVAILABLE_WARNING : null;

  const stream = new MediaStream(audioTrack ? [videoTrack, audioTrack] : [videoTrack]);

  // ------------------------------------------------------------------
  // Ciclo de vida / limpeza
  // ------------------------------------------------------------------
  const originalVideoStop = videoTrack.stop.bind(videoTrack);
  const originalAudioStop = audioTrack ? audioTrack.stop.bind(audioTrack) : null;

  function stopWriters() {
    const vw = videoWriter;
    videoWriter = null;
    if (vw) void vw.abort().catch(() => undefined);
    const aw = audioWriter;
    audioWriter = null;
    if (aw) void aw.abort().catch(() => undefined);
  }

  function teardown(stopNative: boolean) {
    if (cleanedUp) return;
    cleanedUp = true;

    for (const handle of listeners) {
      void handle.remove().catch(() => undefined);
    }
    listeners = [];

    const socket = ws;
    ws = null;
    if (socket) {
      socket.onopen = null;
      socket.onerror = null;
      socket.onmessage = null;
      socket.onclose = null;
      try {
        socket.close();
      } catch {
        // já fechado
      }
    }

    stopWriters();
    try {
      originalVideoStop();
    } catch {
      // já parada
    }
    if (originalAudioStop) {
      try {
        originalAudioStop();
      } catch {
        // já parada
      }
    }
    if (canvasStream) {
      canvasStream.getTracks().forEach((track) => {
        if (track !== videoTrack) {
          try {
            track.stop();
          } catch {
            // já parada
          }
        }
      });
    }
    if (audioDestination) {
      audioDestination.stream.getTracks().forEach((track) => {
        if (track !== audioTrack) {
          try {
            track.stop();
          } catch {
            // já parada
          }
        }
      });
    }
    if (ownedAudioContext) {
      const ctx = ownedAudioContext;
      ownedAudioContext = null;
      void ctx.close().catch(() => undefined);
    }
    if (stopNative && !nativeStopRequested) {
      nativeStopRequested = true;
      void ScreenCapture.stop().catch(() => undefined);
    }
  }

  // Quando o app/usePeerMedia chama track.stop() (botão "Parar" ou troca de modo),
  // avisamos o serviço nativo para liberar MediaProjection, áudio e notificação.
  videoTrack.stop = () => {
    try {
      originalVideoStop();
    } catch {
      // já parada
    }
    teardown(true);
  };
  if (audioTrack && originalAudioStop) {
    audioTrack.stop = () => {
      try {
        originalAudioStop();
      } catch {
        // já parada
      }
      teardown(true);
    };
  }

  function dispatchEnded() {
    if (endedDispatched) return;
    endedDispatched = true;
    try {
      videoTrack.dispatchEvent(new Event('ended'));
    } catch {
      // sem listeners
    }
  }

  // Encerrado pelo sistema (botão "Parar" da notificação/barra de status, tela
  // bloqueada etc.) ou pelo serviço nativo.
  function handleExternalStop() {
    if (cleanedUp) return;
    nativeStopRequested = true;
    dispatchEnded();
    // Se o usePeerMedia não estava ouvindo (corrida), garante a limpeza.
    teardown(false);
  }

  // ------------------------------------------------------------------
  // WebSocket local
  // ------------------------------------------------------------------
  function handleVideoFrame(buffer: ArrayBuffer) {
    if (cleanedUp || videoBusy) return;
    if (buffer.byteLength < 2) return;
    const jpeg = buffer.slice(1);
    videoBusy = true;
    void (async () => {
      let bitmap: ImageBitmap | null = null;
      try {
        bitmap = await createImageBitmap(new Blob([jpeg], { type: 'image/jpeg' }));
        if (cleanedUp) return;
        if (videoWriter) {
          const frame = new VideoFrame(bitmap, { timestamp: Math.round(performance.now() * 1000) });
          try {
            await videoWriter.write(frame);
          } finally {
            frame.close();
          }
        } else if (canvas && canvasCtx) {
          if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) {
            canvas.width = bitmap.width;
            canvas.height = bitmap.height;
          }
          canvasCtx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        }
      } catch {
        // quadro inválido ou faixa já encerrada: o próximo quadro tenta de novo
      } finally {
        bitmap?.close();
        videoBusy = false;
      }
    })();
  }

  function handleAudioPacket(buffer: ArrayBuffer) {
    if (cleanedUp || buffer.byteLength <= 4) return;
    const sampleCount = (buffer.byteLength - 4) >> 1;
    if (sampleCount <= 0) return;

    if (audioWriter) {
      const samples = new Int16Array(sampleCount);
      samples.set(new Int16Array(buffer, 4, sampleCount));
      const timestamp = audioTimestampUs;
      audioTimestampUs += Math.round((sampleCount / sampleRate) * 1_000_000);
      let data: AudioData;
      try {
        data = new AudioData({
          format: 's16',
          sampleRate,
          numberOfFrames: sampleCount,
          numberOfChannels: 1,
          timestamp,
          data: samples,
        });
      } catch {
        return;
      }
      audioChain = audioChain.then(async () => {
        const writer = audioWriter;
        if (!writer || cleanedUp) {
          try {
            data.close();
          } catch {
            // já fechado
          }
          return;
        }
        try {
          await writer.write(data);
        } catch {
          // faixa encerrada
        } finally {
          try {
            data.close();
          } catch {
            // já fechado
          }
        }
      });
      return;
    }

    if (audioDestination && audioContext) {
      const pcm = new Int16Array(buffer, 4, sampleCount);
      const audioBuffer = audioContext.createBuffer(1, sampleCount, sampleRate);
      const channel = audioBuffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i += 1) channel[i] = pcm[i] / 32768;
      const source = audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioDestination);
      const now = audioContext.currentTime;
      if (audioScheduleTime < now + 0.02) audioScheduleTime = now + 0.08;
      source.start(audioScheduleTime);
      audioScheduleTime += audioBuffer.duration;
    }
  }

  function handleMessage(event: MessageEvent) {
    if (cleanedUp) return;
    const data: unknown = event.data;
    if (typeof data === 'string') {
      // hello / resize / status: os próprios quadros carregam as dimensões.
      return;
    }
    if (!(data instanceof ArrayBuffer) || data.byteLength < 1) return;
    const kind = new Uint8Array(data, 0, 1)[0];
    if (kind === WS_BINARY_VIDEO) handleVideoFrame(data);
    else if (kind === WS_BINARY_AUDIO) handleAudioPacket(data);
  }

  // ------------------------------------------------------------------
  // Listeners do plugin (encerramento pelo sistema) + conexão
  // ------------------------------------------------------------------
  try {
    const handles = await Promise.all([
      ScreenCapture.addListener('stopped', () => {
        handleExternalStop();
      }),
      ScreenCapture.addListener('error', () => {
        handleExternalStop();
      }),
    ]);
    listeners = handles;
  } catch {
    // Sem listeners do plugin, o fechamento do WebSocket ainda detecta o fim.
  }

  if (cleanedUp) {
    return { stream, audioUnavailable, audioWarning };
  }

  const socket = new WebSocket(
    `ws://127.0.0.1:${Math.floor(info.port)}/?token=${encodeURIComponent(info.token)}`,
  );
  socket.binaryType = 'arraybuffer';
  socket.onmessage = handleMessage;
  ws = socket;

  const WS_CONNECT_TIMEOUT_MS_LOCAL = 10_000;
  const MAX_CONNECT_ATTEMPTS = 3;

  await new Promise<void>((resolve, reject) => {
    let attempts = 0;
    let settled = false;
    let currentTimer: ReturnType<typeof setTimeout> | null = null;

    function attempt() {
      attempts += 1;
      currentTimer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        if (socket) {
          try {
            socket.close();
          } catch {
            // já fechado
          }
        }
        if (attempts >= MAX_CONNECT_ATTEMPTS) {
          reject(captureError('Tempo esgotado ao conectar ao serviço de captura de tela do aparelho.'));
        } else {
          // Aguarda um pouco e tenta reabrir o socket.
          setTimeout(() => {
            if (settled) return;
            try {
              const retrySocket = new WebSocket(
                `ws://127.0.0.1:${Math.floor(info.port)}/?token=${encodeURIComponent(info.token)}`,
              );
              retrySocket.binaryType = 'arraybuffer';
              retrySocket.onmessage = handleMessage;
              ws = retrySocket;
              attachSocket(retrySocket);
              attempt();
            } catch {
              reject(captureError('Não foi possível reconectar ao serviço de captura de tela.'));
            }
          }, 800);
        }
      }, WS_CONNECT_TIMEOUT_MS_LOCAL) as unknown as ReturnType<typeof setTimeout>;
    }

    function attachSocket(sock: WebSocket) {
      sock.onopen = () => {
        if (settled) return;
        settled = true;
        if (currentTimer) {
          window.clearTimeout(currentTimer as unknown as ReturnType<typeof setTimeout>);
          currentTimer = null;
        }
        opened = true;
        ws = sock;
        resolve();
      };
      sock.onerror = () => {
        if (settled) return;
        // O onclose cuidará do retry/erro.
      };
      sock.onclose = () => {
        if (settled || opened) {
          // Se já abriu e depois fechou, trata como parada externa.
          if (opened && !settled) {
            settled = true;
            if (currentTimer) {
              window.clearTimeout(currentTimer);
              currentTimer = null;
            }
            handleExternalStop();
          }
          return;
        }
        if (!settled) attempt();
      };
    }

    attachSocket(socket);
    attempt();
  }).catch((error: unknown) => {
    teardown(true);
    throw error;
  });

  return { stream, audioUnavailable, audioWarning };
}
