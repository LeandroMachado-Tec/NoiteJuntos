import { describe, expect, it } from 'vitest';
import { compareVersions, isNewerVersion, normalizeVersionTag, parseReleaseNotes } from './appMeta';

describe('appMeta', () => {
  it('extrai a versão de tags e nomes de release', () => {
    expect(normalizeVersionTag('v3.5.2')).toBe('3.5.2');
    expect(normalizeVersionTag('NoiteJuntos 3.6')).toBe('3.6');
    expect(normalizeVersionTag('3.5.10')).toBe('3.5.10');
    expect(normalizeVersionTag('sem número')).toBe('');
    expect(normalizeVersionTag(null)).toBe('');
  });

  it('compara versões numericamente (não em ordem alfabética)', () => {
    expect(compareVersions('3.5.2', '3.5.1')).toBeGreaterThan(0);
    expect(compareVersions('3.5.10', '3.5.9')).toBeGreaterThan(0);
    expect(compareVersions('3.6', '3.5.9')).toBeGreaterThan(0);
    expect(compareVersions('3.5.1', '3.5.1')).toBe(0);
    expect(compareVersions('3.5', '3.5.1')).toBeLessThan(0);
    expect(isNewerVersion('v3.5.2', '3.5.1')).toBe(true);
    expect(isNewerVersion('v3.5.1', '3.5.1')).toBe(false);
  });

  it('transforma a nota de versão em linhas legíveis', () => {
    const entries = parseReleaseNotes(
      '### Novidades\n- **Atualização** pelo GitHub\n- Zoom em tela cheia\n\nTexto com [link](https://exemplo.com).',
    );
    expect(entries).toEqual([
      { kind: 'heading', text: 'Novidades' },
      { kind: 'bullet', text: 'Atualização pelo GitHub' },
      { kind: 'bullet', text: 'Zoom em tela cheia' },
      { kind: 'paragraph', text: 'Texto com link.' },
    ]);
    expect(parseReleaseNotes('')).toEqual([]);
  });
});
