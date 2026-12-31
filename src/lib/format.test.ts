import { describe, expect, it } from 'vitest';
import { formatInviteCode, normalizeInviteCode } from './format';

const LEGACY_CODE = '0123456789abcdef01234567';

describe('normalizeInviteCode', () => {
  it('aceita código numérico de 10 dígitos, com ou sem separadores', () => {
    expect(normalizeInviteCode('1234567890')).toBe('1234567890');
    expect(normalizeInviteCode('12345-67890')).toBe('1234567890');
    expect(normalizeInviteCode('  12345 67890  ')).toBe('1234567890');
    expect(normalizeInviteCode('0000000000')).toBe('0000000000');
  });

  it('extrai o código de um link completo do convite', () => {
    expect(normalizeInviteCode('https://exemplo.github.io/NoiteJuntos/#/sala/12345-67890')).toBe('1234567890');
    expect(normalizeInviteCode('https://exemplo.github.io/NoiteJuntos/#/sala/1234567890')).toBe('1234567890');
  });

  it('aceita códigos legados de 24 hex em maiúsculas ou com separadores', () => {
    expect(normalizeInviteCode(LEGACY_CODE.toUpperCase())).toBe(LEGACY_CODE);
    expect(normalizeInviteCode('0123-4567-89AB-CDEF-0123-4567')).toBe(LEGACY_CODE);
    expect(normalizeInviteCode(`https://exemplo.github.io/NoiteJuntos/#/sala/${LEGACY_CODE}`)).toBe(LEGACY_CODE);
  });

  it('rejeita tamanhos e caracteres inválidos', () => {
    expect(normalizeInviteCode('')).toBeNull();
    expect(normalizeInviteCode('   ')).toBeNull();
    expect(normalizeInviteCode('123456789')).toBeNull();
    expect(normalizeInviteCode('12345678901')).toBeNull();
    expect(normalizeInviteCode('12345abcde')).toBeNull();
    expect(normalizeInviteCode('123456789a')).toBeNull();
    expect(normalizeInviteCode('0123456789abcdef0123456')).toBeNull();
  });
});

describe('formatInviteCode', () => {
  it('formata 10 dígitos em dois grupos de 5', () => {
    expect(formatInviteCode('1234567890')).toBe('12345-67890');
    expect(formatInviteCode('12345-67890')).toBe('12345-67890');
    expect(formatInviteCode('0000012345')).toBe('00000-12345');
  });

  it('mantém o formato legado em grupos de 4 para 24 hex', () => {
    expect(formatInviteCode(LEGACY_CODE)).toBe('0123-4567-89AB-CDEF-0123-4567');
  });
});
