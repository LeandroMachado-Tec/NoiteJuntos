import { describe, expect, it } from 'vitest';
import {
  captionTrackLabel,
  formatPlaybackRate,
  sortYouTubeQualities,
  youtubeQualityLabel,
} from './youtube';

describe('opções do YouTube', () => {
  it('ordena qualidades da maior para a menor e remove duplicatas', () => {
    expect(sortYouTubeQualities(['medium', 'hd1080', 'tiny', 'hd1080', '', 'hd720'])).toEqual([
      'hd1080',
      'hd720',
      'medium',
      'tiny',
    ]);
  });

  it('dá rótulos legíveis para qualidades conhecidas e desconhecidas', () => {
    expect(youtubeQualityLabel('auto')).toBe('Automática');
    expect(youtubeQualityLabel('hd1080')).toBe('1080p (Full HD)');
    expect(youtubeQualityLabel('custom')).toBe('CUSTOM');
  });

  it('formata velocidades e legendas automáticas', () => {
    expect(formatPlaybackRate(1)).toBe('1×');
    expect(formatPlaybackRate(1.25)).toBe('1.25×');
    expect(formatPlaybackRate(0)).toBe('1×');
    expect(captionTrackLabel({ languageCode: 'pt', name: 'Português', kind: 'asr' })).toBe(
      'Português (automática)',
    );
  });
});
