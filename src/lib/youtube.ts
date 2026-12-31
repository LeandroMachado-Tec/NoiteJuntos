const QUALITY_LABELS: Record<string, string> = {
  highres: 'Highres (acima de 1080p)',
  hd2160: '2160p (4K)',
  hd1440: '1440p (2K)',
  hd1080: '1080p (Full HD)',
  hd720: '720p (HD)',
  large: '480p',
  medium: '360p',
  small: '240p',
  tiny: '144p',
};

const QUALITY_RANKS: Record<string, number> = {
  highres: 9,
  hd2160: 8,
  hd1440: 7,
  hd1080: 6,
  hd720: 5,
  large: 4,
  medium: 3,
  small: 2,
  tiny: 1,
};

export function youtubeQualityLabel(level: string): string {
  const key = level.trim().toLowerCase();
  if (!key || key === 'auto' || key === 'default') return 'Automática';
  return QUALITY_LABELS[key] ?? key.toUpperCase();
}

/** Ordena da maior para a menor qualidade e remove duplicatas/vazios. */
export function sortYouTubeQualities(levels: readonly string[]): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const raw of levels) {
    if (typeof raw !== 'string') continue;
    const level = raw.trim();
    if (!level) continue;
    const key = level.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(level);
  }
  return unique.sort((a, b) => {
    const rankA = QUALITY_RANKS[a.toLowerCase()] ?? 0;
    const rankB = QUALITY_RANKS[b.toLowerCase()] ?? 0;
    if (rankA !== rankB) return rankB - rankA;
    return a.localeCompare(b);
  });
}

export function formatPlaybackRate(rate: number): string {
  const safe = Number.isFinite(rate) && rate > 0 ? rate : 1;
  const text = Number.isInteger(safe) ? String(safe) : String(Number(safe.toFixed(2)));
  return `${text}×`;
}

export function captionLanguageName(code: string): string {
  const trimmed = code.trim();
  if (!trimmed) return 'Idioma';
  try {
    const names = new Intl.DisplayNames(['pt-BR'], { type: 'language' });
    const name = names.of(trimmed);
    if (name && name.toLowerCase() !== trimmed.toLowerCase()) return name;
  } catch {
    // ambiente sem Intl.DisplayNames
  }
  return trimmed.toUpperCase();
}

export function captionTrackLabel(track: {
  languageCode: string;
  name?: string;
  kind?: string;
}): string {
  const rawName = (track.name ?? '').trim();
  const base =
    rawName && rawName.toLowerCase() !== track.languageCode.toLowerCase()
      ? rawName
      : captionLanguageName(track.languageCode);
  return track.kind === 'asr' ? `${base} (automática)` : base;
}
