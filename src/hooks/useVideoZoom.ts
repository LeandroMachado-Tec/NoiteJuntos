import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import {
  clampScale,
  IDENTITY_ZOOM,
  normalizeZoom,
  stepZoom,
  zoomAtPoint,
  zoomPercent,
  type ZoomState,
} from '../lib/zoom';

interface Point {
  x: number;
  y: number;
}

interface SingleGesture {
  kind: 'single';
  pointerId: number;
  startX: number;
  startY: number;
  startOffsetX: number;
  startOffsetY: number;
  moved: boolean;
}

interface PinchGesture {
  kind: 'pinch';
  startDist: number;
  startScale: number;
  startOffsetX: number;
  startOffsetY: number;
  startMidX: number;
  startMidY: number;
  moved: boolean;
}

type Gesture = SingleGesture | PinchGesture;

interface UseVideoZoomOptions {
  containerRef: RefObject<HTMLElement | null>;
  /** Ativo apenas em tela cheia com o cadeado aberto. */
  active: boolean;
  /** Em tela cheia? Ao sair, o zoom volta para 100%. */
  fullscreen: boolean;
  /** Muda quando chega uma transmissão nova; reinicia em 100%. */
  resetKey?: unknown;
  /** Chamado em qualquer interação para reexibir os controles. */
  onInteract?: () => void;
}

const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_DISTANCE = 32;
const DRAG_THRESHOLD = 8;
const DOUBLE_TAP_ZOOM = 2;

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') return performance.now();
  return Date.now();
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('button, a, input, select, textarea, label, [role="button"], [data-no-zoom]'));
}

/**
 * Zoom estilo YouTube para a transmissão em tela cheia:
 * - pinça com dois dedos (ou Ctrl/roda do mouse) amplia e reduz;
 * - um dedo (ou arrastar o mouse) move a imagem quando ampliada;
 * - toque duplo alterna 100% ↔ 200% no ponto tocado;
 * - botões +/− e teclado (+/−/0) também funcionam.
 *
 * Quando `active` é falso (tela cheia fechada ou cadeado fechado), os gestos
 * são ignorados e os controles somem; o zoom existente é mantido ao trancar e
 * volta a 100% ao sair da tela cheia ou quando a transmissão muda.
 */
export function useVideoZoom({ containerRef, active, fullscreen, resetKey, onInteract }: UseVideoZoomOptions) {
  const [zoom, setZoom] = useState<ZoomState>(IDENTITY_ZOOM);
  const [gesturing, setGesturing] = useState(false);
  const zoomRef = useRef<ZoomState>(IDENTITY_ZOOM);
  const activeRef = useRef(active);
  const onInteractRef = useRef(onInteract);
  const pointersRef = useRef<Map<number, Point>>(new Map());
  const gestureRef = useRef<Gesture | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  activeRef.current = active;
  onInteractRef.current = onInteract;

  const commit = useCallback((next: ZoomState) => {
    const current = zoomRef.current;
    if (current.scale === next.scale && current.x === next.x && current.y === next.y) return;
    zoomRef.current = next;
    setZoom(next);
  }, []);

  const reset = useCallback(() => {
    lastTapRef.current = null;
    commit(IDENTITY_ZOOM);
  }, [commit]);

  const measure = useCallback(() => {
    const el = containerRef.current;
    if (!el) return { width: 0, height: 0 };
    const rect = el.getBoundingClientRect();
    return {
      width: rect.width || el.clientWidth || 0,
      height: rect.height || el.clientHeight || 0,
    };
  }, [containerRef]);

  // Volta a 100% ao sair da tela cheia.
  useEffect(() => {
    if (!fullscreen) {
      reset();
      setGesturing(false);
      pointersRef.current.clear();
      gestureRef.current = null;
    }
  }, [fullscreen, reset]);

  // Volta a 100% quando uma nova transmissão começa.
  useEffect(() => {
    reset();
  }, [resetKey, reset]);

  // Ao trancar/destrancar, descarta gestos em andamento (sem perder o zoom).
  useEffect(() => {
    pointersRef.current.clear();
    gestureRef.current = null;
    lastTapRef.current = null;
    setGesturing(false);
  }, [active]);

  const zoomIn = useCallback(() => {
    if (!activeRef.current) return;
    const { width, height } = measure();
    commit(stepZoom(zoomRef.current, 1, width, height));
    onInteractRef.current?.();
  }, [commit, measure]);

  const zoomOut = useCallback(() => {
    if (!activeRef.current) return;
    const { width, height } = measure();
    commit(stepZoom(zoomRef.current, -1, width, height));
    onInteractRef.current?.();
  }, [commit, measure]);

  // Roda do mouse (ou Ctrl+roda em alguns navegadores): zoom no ponto do cursor.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !active) return;
    const onWheel = (event: WheelEvent) => {
      if (!activeRef.current) return;
      event.preventDefault();
      onInteractRef.current?.();
      const rect = el.getBoundingClientRect();
      const px = event.clientX - (rect.left + rect.width / 2);
      const py = event.clientY - (rect.top + rect.height / 2);
      const current = zoomRef.current;
      const factor = Math.exp(-event.deltaY * 0.0015);
      commit(zoomAtPoint(current, current.scale * factor, px, py, rect.width, rect.height));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [active, commit, containerRef]);

  // Teclado: + / - / 0 quando o zoom está ativo.
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
      }
      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        zoomIn();
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        zoomOut();
      } else if (event.key === '0') {
        event.preventDefault();
        reset();
        onInteractRef.current?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, reset, zoomIn, zoomOut]);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (!activeRef.current) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (isInteractiveTarget(event.target)) return;

      const el = event.currentTarget;
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        // captura indisponível neste ponteiro
      }

      const points = pointersRef.current;
      points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      onInteractRef.current?.();

      if (points.size === 1) {
        gestureRef.current = {
          kind: 'single',
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          startOffsetX: zoomRef.current.x,
          startOffsetY: zoomRef.current.y,
          moved: false,
        };
        return;
      }

      if (points.size === 2) {
        const [a, b] = [...points.values()];
        const rect = el.getBoundingClientRect();
        const midX = (a.x + b.x) / 2 - (rect.left + rect.width / 2);
        const midY = (a.y + b.y) / 2 - (rect.top + rect.height / 2);
        const current = zoomRef.current;
        gestureRef.current = {
          kind: 'pinch',
          startDist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
          startScale: current.scale,
          startOffsetX: current.x,
          startOffsetY: current.y,
          startMidX: midX,
          startMidY: midY,
          moved: true,
        };
        lastTapRef.current = null;
        setGesturing(true);
      }
    },
    [measure],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (!activeRef.current) return;
      const points = pointersRef.current;
      const point = points.get(event.pointerId);
      if (!point) return;
      point.x = event.clientX;
      point.y = event.clientY;
      const gesture = gestureRef.current;
      if (!gesture) return;

      const el = event.currentTarget;
      const rect = el.getBoundingClientRect();
      const width = rect.width || el.clientWidth || 0;
      const height = rect.height || el.clientHeight || 0;

      if (points.size >= 2) {
        if (gesture.kind !== 'pinch') return;
        const [a, b] = [...points.values()];
        const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
        const midX = (a.x + b.x) / 2 - (rect.left + width / 2);
        const midY = (a.y + b.y) / 2 - (rect.top + height / 2);
        const scale = clampScale(gesture.startScale * (dist / gesture.startDist));
        const ratio = scale / clampScale(gesture.startScale);
        const x = midX - (gesture.startMidX - gesture.startOffsetX) * ratio;
        const y = midY - (gesture.startMidY - gesture.startOffsetY) * ratio;
        commit(normalizeZoom({ scale, x, y }, width, height));
        return;
      }

      if (gesture.kind !== 'single' || gesture.pointerId !== event.pointerId) return;
      const dx = event.clientX - gesture.startX;
      const dy = event.clientY - gesture.startY;
      if (!gesture.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
        gesture.moved = true;
        setGesturing(true);
      }
      if (!gesture.moved) return;
      const current = zoomRef.current;
      if (current.scale <= 1) return;
      commit(
        normalizeZoom(
          { scale: current.scale, x: gesture.startOffsetX + dx, y: gesture.startOffsetY + dy },
          width,
          height,
        ),
      );
    },
    [commit],
  );

  const finishPointer = useCallback(
    (event: ReactPointerEvent<HTMLElement>, cancelled: boolean) => {
      const points = pointersRef.current;
      const tracked = points.get(event.pointerId);
      if (!tracked) return;
      points.delete(event.pointerId);
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // captura já liberada
      }

      const gesture = gestureRef.current;
      if (gesture?.kind === 'pinch') {
        if (points.size === 1) {
          // Continua arrastando com o dedo que ficou na tela.
          const [remainingId, remaining] = [...points.entries()][0];
          const current = zoomRef.current;
          gestureRef.current = {
            kind: 'single',
            pointerId: remainingId,
            startX: remaining.x,
            startY: remaining.y,
            startOffsetX: current.x,
            startOffsetY: current.y,
            moved: true,
          };
        } else {
          gestureRef.current = null;
          setGesturing(false);
        }
        lastTapRef.current = null;
        return;
      }

      if (points.size > 0) return;

      const single = gesture?.kind === 'single' ? gesture : null;
      gestureRef.current = null;
      setGesturing(false);
      if (cancelled || !single || single.moved) {
        lastTapRef.current = null;
        return;
      }

      // Toque simples: guarda para detectar toque duplo.
      const now = nowMs();
      const last = lastTapRef.current;
      if (last && now - last.time <= DOUBLE_TAP_MS && Math.hypot(event.clientX - last.x, event.clientY - last.y) <= DOUBLE_TAP_DISTANCE) {
        lastTapRef.current = null;
        const el = event.currentTarget;
        const rect = el.getBoundingClientRect();
        const width = rect.width || el.clientWidth || 0;
        const height = rect.height || el.clientHeight || 0;
        const px = event.clientX - (rect.left + width / 2);
        const py = event.clientY - (rect.top + height / 2);
        const current = zoomRef.current;
        if (current.scale > 1.01) {
          commit(IDENTITY_ZOOM);
        } else {
          commit(zoomAtPoint(current, DOUBLE_TAP_ZOOM, px, py, width, height));
        }
        onInteractRef.current?.();
      } else {
        lastTapRef.current = { time: now, x: event.clientX, y: event.clientY };
      }
    },
    [commit],
  );

  const onPointerUp = useCallback((event: ReactPointerEvent<HTMLElement>) => finishPointer(event, false), [finishPointer]);
  const onPointerCancel = useCallback((event: ReactPointerEvent<HTMLElement>) => finishPointer(event, true), [finishPointer]);

  const percent = zoomPercent(zoom.scale);
  const mediaStyle: CSSProperties = {
    transform: `translate3d(${zoom.x}px, ${zoom.y}px, 0) scale(${zoom.scale})`,
  };

  return {
    zoom,
    percent,
    isZoomed: zoom.scale > 1.001,
    gesturing,
    mediaStyle,
    zoomIn,
    zoomOut,
    reset,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
  };
}
