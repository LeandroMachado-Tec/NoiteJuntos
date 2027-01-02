import { describe, expect, it } from 'vitest';
import {
  clampOffset,
  clampScale,
  IDENTITY_ZOOM,
  MAX_ZOOM,
  normalizeZoom,
  stepZoom,
  zoomAtPoint,
  zoomPercent,
} from './zoom';

describe('zoom', () => {
  it('limita a escala entre 100% e 400%', () => {
    expect(clampScale(0.5)).toBe(1);
    expect(clampScale(2.5)).toBe(2.5);
    expect(clampScale(9)).toBe(MAX_ZOOM);
    expect(clampScale(Number.NaN)).toBe(1);
  });

  it('volta para a posição central quando a escala é 100%', () => {
    expect(normalizeZoom({ scale: 1, x: 80, y: -40 }, 800, 600)).toEqual(IDENTITY_ZOOM);
    expect(zoomAtPoint({ scale: 2, x: 100, y: 50 }, 1, 150, 80, 800, 600)).toEqual(IDENTITY_ZOOM);
  });

  it('limita o deslocamento para o conteúdo não sair do quadro', () => {
    expect(clampOffset(9999, -9999, 2, 800, 600)).toEqual({ x: 400, y: -300 });
    expect(clampOffset(9999, 9999, 1, 800, 600)).toEqual({ x: 0, y: 0 });
    expect(clampOffset(10, 10, 2, 0, 0)).toEqual({ x: 0, y: 0 });
  });

  it('mantém o ponto sob o cursor fixo ao ampliar', () => {
    // Ponto a 100px à esquerda do centro, com quadro 800x600, escala 1 -> 2.
    const next = zoomAtPoint(IDENTITY_ZOOM, 2, -100, 0, 800, 600);
    expect(next.scale).toBe(2);
    expect(next.x).toBe(100);
    expect(next.y).toBe(0);
  });

  it('dá passos de 25% e avança/volta simetricamente', () => {
    const once = stepZoom(IDENTITY_ZOOM, 1, 800, 600);
    expect(once.scale).toBe(1.25);
    expect(stepZoom(once, -1, 800, 600).scale).toBe(1);
    expect(stepZoom({ scale: 4, x: 0, y: 0 }, 1, 800, 600).scale).toBe(4);
    expect(stepZoom(IDENTITY_ZOOM, -1, 800, 600).scale).toBe(1);
  });

  it('formata a porcentagem arredondada', () => {
    expect(zoomPercent(1)).toBe(100);
    expect(zoomPercent(1.256)).toBe(126);
    expect(zoomPercent(4)).toBe(400);
  });
});
