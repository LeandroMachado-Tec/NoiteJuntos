import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, MAX_FONT_SCALE, MIN_FONT_SCALE, normalizeSettings } from './settings';

describe('normalizeSettings', () => {
  it('usa os padrões quando não há dados válidos', () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings('inválido')).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({ colorBlind: 'outra-coisa' }).colorBlind).toBe('none');
  });

  it('limita a escala de fonte entre 100% e 200%', () => {
    expect(normalizeSettings({ fontScale: 1.35 }).fontScale).toBe(1.35);
    expect(normalizeSettings({ fontScale: 0.2 }).fontScale).toBe(MIN_FONT_SCALE);
    expect(normalizeSettings({ fontScale: 9 }).fontScale).toBe(MAX_FONT_SCALE);
    expect(normalizeSettings({ fontScale: Number.NaN }).fontScale).toBe(1);
  });

  it('aceita filtros de daltonismo conhecidos e ignora valores inválidos', () => {
    expect(normalizeSettings({ colorBlind: 'protanopia' }).colorBlind).toBe('protanopia');
    expect(normalizeSettings({ colorBlind: 'achromatopsia' }).colorBlind).toBe('achromatopsia');
    expect(normalizeSettings({ colorBlind: 123 }).colorBlind).toBe('none');
  });

  it('só ativa flags booleanas quando o valor é true', () => {
    const result = normalizeSettings({
      highContrast: true,
      reduceMotion: 'sim',
      underlineLinks: 1,
      readableSpacing: true,
    });
    expect(result.highContrast).toBe(true);
    expect(result.readableSpacing).toBe(true);
    expect(result.reduceMotion).toBe(false);
    expect(result.underlineLinks).toBe(false);
    expect(result.reduceTransparency).toBe(false);
    expect(result.largeFocus).toBe(false);
    expect(result.readableFont).toBe(false);
  });
});
