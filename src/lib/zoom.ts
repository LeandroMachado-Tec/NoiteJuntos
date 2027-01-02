/** Matemática do zoom/pan da transmissão em tela cheia (independente do DOM). */

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
export const ZOOM_STEP = 0.25;

export interface ZoomState {
  scale: number;
  /** Deslocamento horizontal do conteúdo em px, relativo ao centro. */
  x: number;
  /** Deslocamento vertical do conteúdo em px, relativo ao centro. */
  y: number;
}

export const IDENTITY_ZOOM: ZoomState = Object.freeze({ scale: 1, x: 0, y: 0 });

export function clampScale(scale: number): number {
  if (!Number.isFinite(scale)) return MIN_ZOOM;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale));
}

/**
 * Mantém o conteúdo cobrindo o quadro: com escala s, o deslocamento máximo
 * em cada eixo é metade do tamanho do quadro multiplicado por (s - 1).
 */
export function clampOffset(
  x: number,
  y: number,
  scale: number,
  width: number,
  height: number,
): { x: number; y: number } {
  const s = clampScale(scale);
  const maxX = Math.max(0, (Math.max(0, width) * (s - 1)) / 2);
  const maxY = Math.max(0, (Math.max(0, height) * (s - 1)) / 2);
  return {
    x: Math.min(maxX, Math.max(-maxX, x)),
    y: Math.min(maxY, Math.max(-maxY, y)),
  };
}

export function normalizeZoom(state: ZoomState, width: number, height: number): ZoomState {
  const scale = clampScale(state.scale);
  if (scale <= 1) return { scale: 1, x: 0, y: 0 };
  const offset = clampOffset(state.x, state.y, scale, width, height);
  return { scale, x: offset.x, y: offset.y };
}

/**
 * Muda a escala mantendo fixo o ponto (px, py), medido em relação ao centro
 * do quadro, como no zoom por pinça ou pela roda do mouse.
 */
export function zoomAtPoint(
  state: ZoomState,
  nextScale: number,
  px: number,
  py: number,
  width: number,
  height: number,
): ZoomState {
  const scale = clampScale(nextScale);
  if (scale <= 1) return { scale: 1, x: 0, y: 0 };
  const ratio = scale / clampScale(state.scale);
  const x = px - (px - state.x) * ratio;
  const y = py - (py - state.y) * ratio;
  return normalizeZoom({ scale, x, y }, width, height);
}

/** Um passo de zoom (botões +/− e teclado), centralizado no quadro. */
export function stepZoom(
  state: ZoomState,
  direction: 1 | -1,
  width: number,
  height: number,
): ZoomState {
  const delta = direction * ZOOM_STEP;
  const next = Math.round((clampScale(state.scale) + delta) * 100) / 100;
  return zoomAtPoint(state, next, 0, 0, width, height);
}

export function zoomPercent(scale: number): number {
  return Math.round(clampScale(scale) * 100);
}
