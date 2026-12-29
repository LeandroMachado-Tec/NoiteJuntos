/**
 * Mistura, no dispositivo de quem compartilha, o áudio da tela/aba e o
 * microfone em UMA única faixa de áudio. Assim o receptor recebe um só stream
 * (sem duplicação de áudio) e o microfone pode ser silenciado sem renegociar
 * a conexão WebRTC.
 */
export class OutgoingMediaMixer {
  readonly stream: MediaStream;
  readonly hasDisplayAudio: boolean;
  private readonly ctx: AudioContext;
  private readonly destination: MediaStreamAudioDestinationNode;
  private readonly displayNodes: AudioNode[] = [];
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micGain: GainNode | null = null;
  private micMuted = true;
  private closed = false;

  constructor(displayStream: MediaStream, existingContext?: AudioContext) {
    const videoTracks = displayStream.getVideoTracks();
    const displayAudioTracks = displayStream.getAudioTracks();
    if (videoTracks.length === 0) {
      throw new Error('Nenhuma tela foi selecionada.');
    }

    // Reaproveita o AudioContext criado durante o clique quando possível. Se o
    // contexto chegar suspenso (o seletor de tela demorou e o gesto expirou),
    // ainda tentamos retomá-lo; o mixer continua funcionando assim que o
    // navegador permitir.
    this.ctx = existingContext ?? new AudioContext();
    this.destination = this.ctx.createMediaStreamDestination();
    this.hasDisplayAudio = displayAudioTracks.length > 0;

    for (const track of displayAudioTracks) {
      const source = this.ctx.createMediaStreamSource(new MediaStream([track]));
      const gain = this.ctx.createGain();
      gain.gain.value = 0.9;
      source.connect(gain);
      gain.connect(this.destination);
      this.displayNodes.push(source, gain);
    }

    // Mesmo sem áudio da tela, a faixa de saída existe (silenciosa) e pode
    // receber o microfone depois, sem precisar recriar a conexão.
    this.stream = new MediaStream([...videoTracks, ...this.destination.stream.getAudioTracks()]);
    this.resume();
  }

  /** Tenta retomar o contexto de áudio; chamar também dentro de gestos do usuário. */
  resume(): void {
    if (this.closed) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
  }

  get micTrack(): MediaStreamTrack | null {
    return this.micStream?.getAudioTracks()[0] ?? null;
  }

  /** Pede o microfone (getUserMedia) e conecta ao mix. */
  async enableMic(muted: boolean): Promise<MediaStreamTrack> {
    if (this.closed) throw new Error('O compartilhamento já foi encerrado.');
    if (this.micStream) {
      this.setMicMuted(muted);
      const existing = this.micTrack;
      if (existing) return existing;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw Object.assign(new Error('Microfone não suportado neste navegador.'), { name: 'NotSupportedError' });
    }

    // Chamado antes do await: se o contexto ainda estiver suspenso, este é o
    // momento (gesto do clique) em que o navegador permite retomá-lo.
    this.resume();

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });

    if (this.closed) {
      stream.getTracks().forEach((track) => track.stop());
      throw new Error('O compartilhamento já foi encerrado.');
    }

    const track = stream.getAudioTracks()[0];
    if (!track) {
      stream.getTracks().forEach((t) => t.stop());
      throw Object.assign(new Error('Nenhum microfone disponível.'), { name: 'NotFoundError' });
    }

    const source = this.ctx.createMediaStreamSource(stream);
    const gain = this.ctx.createGain();
    gain.gain.value = muted ? 0 : 1;
    source.connect(gain);
    gain.connect(this.destination);
    this.micStream = stream;
    this.micSource = source;
    this.micGain = gain;
    this.micMuted = muted;
    void this.ctx.resume().catch(() => undefined);
    return track;
  }

  setMicMuted(muted: boolean): void {
    this.micMuted = muted;
    if (this.micGain && !this.closed) {
      const now = this.ctx.currentTime;
      this.micGain.gain.cancelScheduledValues(now);
      this.micGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.015);
      if (!muted) this.resume();
    }
  }

  isMicMuted(): boolean {
    return this.micMuted;
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    try {
      this.micSource?.disconnect();
      this.micGain?.disconnect();
      this.displayNodes.forEach((node) => node.disconnect());
    } catch {
      // nós já desconectados
    }
    this.micStream?.getTracks().forEach((track) => track.stop());
    this.micStream = null;
    this.micSource = null;
    this.micGain = null;
    this.stream.getAudioTracks().forEach((track) => track.stop());
    void this.ctx.close().catch(() => undefined);
  }
}
