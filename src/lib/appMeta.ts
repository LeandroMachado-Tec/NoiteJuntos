/** Informações públicas da versão e dos canais de publicação do app. */

export const GITHUB_REPO = 'LeandroMachado-Tec/NoiteJuntos';
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO}`;
export const RELEASES_URL = `${GITHUB_REPO_URL}/releases`;
export const LATEST_RELEASE_URL = `${RELEASES_URL}/latest`;
export const RELEASE_API_URL = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;

/** Versão do site (definida pelo Vite a partir do package.json). */
export const APP_VERSION =
  typeof __APP_VERSION__ === 'string' && __APP_VERSION__.trim() ? __APP_VERSION__.trim() : '0.0.0';

/** Extrai a versão numérica de uma tag ou nome de release (ex.: "v3.5.2" → "3.5.2"). */
export function normalizeVersionTag(value: string | null | undefined): string {
  if (!value) return '';
  const match = String(value).match(/\d+(?:\.\d+){0,3}/);
  return match ? match[0] : '';
}

function versionParts(version: string): number[] {
  const clean = normalizeVersionTag(version);
  if (!clean) return [0];
  const parts = clean.split('.').map((part) => Number.parseInt(part, 10) || 0);
  while (parts.length < 4) parts.push(0);
  return parts;
}

/** Compara duas versões: positivo se `a` for mais nova, negativo se mais antiga, 0 se iguais. */
export function compareVersions(a: string, b: string): number {
  const pa = versionParts(a);
  const pb = versionParts(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function isNewerVersion(latest: string, current: string): boolean {
  return compareVersions(latest, current) > 0;
}

export interface ReleaseNoteEntry {
  kind: 'heading' | 'bullet' | 'paragraph';
  text: string;
}

function cleanInlineMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .trim();
}

/** Converte o texto simples de uma nota de versão em linhas legíveis para o modal. */
export function parseReleaseNotes(body: string | null | undefined): ReleaseNoteEntry[] {
  if (!body) return [];
  const entries: ReleaseNoteEntry[] = [];
  for (const rawLine of String(body).replace(/\r\n/g, '\n').split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^#{1,6}\s+/.test(line)) {
      const text = cleanInlineMarkdown(line.replace(/^#{1,6}\s+/, ''));
      if (text) entries.push({ kind: 'heading', text });
      continue;
    }
    if (/^([-*]|\u2022)\s+/.test(line)) {
      const text = cleanInlineMarkdown(line.replace(/^([-*]|\u2022)\s+/, ''));
      if (text) entries.push({ kind: 'bullet', text });
      continue;
    }
    const text = cleanInlineMarkdown(line);
    if (text) entries.push({ kind: 'paragraph', text });
  }
  return entries;
}
