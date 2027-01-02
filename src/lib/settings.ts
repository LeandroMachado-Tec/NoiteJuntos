import { useSyncExternalStore } from 'react';
import { sanitizeDisplayName } from './format';

/** Preferências locais de acessibilidade (salvas apenas neste dispositivo). */
export const SETTINGS_STORAGE_KEY = 'noitejuntos:settings';
export const NAME_STORAGE_KEY = 'noitejuntos:nome';

export const MIN_FONT_SCALE = 1;
export const MAX_FONT_SCALE = 2;

export type ColorBlindFilter = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia' | 'achromatopsia';

export const COLOR_BLIND_FILTERS: readonly ColorBlindFilter[] = [
  'none',
  'protanopia',
  'deuteranopia',
  'tritanopia',
  'achromatopsia',
];

export interface AccessibilitySettings {
  /** Escala do texto: 1 = 100%, até 2 = 200%. */
  fontScale: number;
  highContrast: boolean;
  reduceMotion: boolean;
  underlineLinks: boolean;
  readableSpacing: boolean;
  reduceTransparency: boolean;
  largeFocus: boolean;
  readableFont: boolean;
  colorBlind: ColorBlindFilter;
}

export const DEFAULT_SETTINGS: AccessibilitySettings = Object.freeze({
  fontScale: 1,
  highContrast: false,
  reduceMotion: false,
  underlineLinks: false,
  readableSpacing: false,
  reduceTransparency: false,
  largeFocus: false,
  readableFont: false,
  colorBlind: 'none',
});

function clampFontScale(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const clamped = Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, value));
  return Math.round(clamped * 100) / 100;
}

/** Valida e normaliza qualquer objeto vindo do armazenamento local. */
export function normalizeSettings(raw: unknown): AccessibilitySettings {
  const data = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawScale = typeof data.fontScale === 'number' ? data.fontScale : 1;
  const colorBlind = COLOR_BLIND_FILTERS.includes(data.colorBlind as ColorBlindFilter)
    ? (data.colorBlind as ColorBlindFilter)
    : 'none';
  return {
    fontScale: clampFontScale(rawScale),
    highContrast: data.highContrast === true,
    reduceMotion: data.reduceMotion === true,
    underlineLinks: data.underlineLinks === true,
    readableSpacing: data.readableSpacing === true,
    reduceTransparency: data.reduceTransparency === true,
    largeFocus: data.largeFocus === true,
    readableFont: data.readableFont === true,
    colorBlind,
  };
}

function setDataFlag(root: HTMLElement, key: string, value: string | null): void {
  if (value === null) delete root.dataset[key];
  else root.dataset[key] = value;
}

/** Aplica as preferências ao documento (atributos em <html> + escala de fonte). */
export function applySettings(settings: AccessibilitySettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.fontSize = `${Math.round(settings.fontScale * 100)}%`;
  setDataFlag(root, 'contrast', settings.highContrast ? 'high' : null);
  setDataFlag(root, 'reduceMotion', settings.reduceMotion ? 'true' : null);
  setDataFlag(root, 'underlineLinks', settings.underlineLinks ? 'true' : null);
  setDataFlag(root, 'readableSpacing', settings.readableSpacing ? 'true' : null);
  setDataFlag(root, 'reduceTransparency', settings.reduceTransparency ? 'true' : null);
  setDataFlag(root, 'largeFocus', settings.largeFocus ? 'true' : null);
  setDataFlag(root, 'readableFont', settings.readableFont ? 'true' : null);
  setDataFlag(root, 'colorblind', settings.colorBlind === 'none' ? null : settings.colorBlind);
}

type Listener = () => void;

const settingsListeners = new Set<Listener>();
const nameListeners = new Set<Listener>();

let cachedSettings: AccessibilitySettings | null = null;
let nameLoaded = false;
let cachedName = '';
let storageBound = false;

function notify(listeners: Set<Listener>): void {
  listeners.forEach((listener) => listener());
}

function readSettingsFromStorage(): AccessibilitySettings {
  if (typeof window === 'undefined') return normalizeSettings(null);
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    return normalizeSettings(raw ? (JSON.parse(raw) as unknown) : null);
  } catch {
    return normalizeSettings(null);
  }
}

export function getSettings(): AccessibilitySettings {
  if (!cachedSettings) cachedSettings = readSettingsFromStorage();
  return cachedSettings;
}

function readNameFromStorage(): string {
  if (typeof window === 'undefined') return '';
  try {
    return sanitizeDisplayName(window.localStorage.getItem(NAME_STORAGE_KEY) ?? '');
  } catch {
    return '';
  }
}

export function getStoredDisplayName(): string {
  if (!nameLoaded) {
    cachedName = readNameFromStorage();
    nameLoaded = true;
  }
  return cachedName;
}

function bindStorageSync(): void {
  if (storageBound || typeof window === 'undefined') return;
  storageBound = true;
  window.addEventListener('storage', (event) => {
    if (event.key === SETTINGS_STORAGE_KEY) {
      cachedSettings = null;
      const next = getSettings();
      applySettings(next);
      notify(settingsListeners);
    } else if (event.key === NAME_STORAGE_KEY) {
      cachedName = sanitizeDisplayName(event.newValue ?? '');
      nameLoaded = true;
      notify(nameListeners);
    }
  });
}

/** Aplica as preferências salvas antes do primeiro render. */
export function initSettings(): void {
  bindStorageSync();
  applySettings(getSettings());
}

export function updateSettings(patch: Partial<AccessibilitySettings>): AccessibilitySettings {
  const next = normalizeSettings({ ...getSettings(), ...patch });
  cachedSettings = next;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // armazenamento indisponível: mantém só em memória
  }
  applySettings(next);
  notify(settingsListeners);
  return next;
}

export function resetSettings(): AccessibilitySettings {
  return updateSettings({ ...DEFAULT_SETTINGS });
}

function subscribeSettings(listener: Listener): () => void {
  settingsListeners.add(listener);
  bindStorageSync();
  return () => {
    settingsListeners.delete(listener);
  };
}

export function useSettings() {
  const settings = useSyncExternalStore(subscribeSettings, getSettings, getSettings);
  return { settings, update: updateSettings, reset: resetSettings };
}

/** Salva o nome local do usuário (sanitizado) e avisa quem estiver ouvindo. */
export function saveDisplayName(value: string): string {
  const clean = sanitizeDisplayName(value);
  bindStorageSync();
  if (nameLoaded && clean === cachedName) return clean;
  cachedName = clean;
  nameLoaded = true;
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(NAME_STORAGE_KEY, clean);
  } catch {
    // armazenamento indisponível: mantém só em memória
  }
  notify(nameListeners);
  return clean;
}

function subscribeDisplayName(listener: Listener): () => void {
  nameListeners.add(listener);
  bindStorageSync();
  return () => {
    nameListeners.delete(listener);
  };
}

const emptyServerSnapshot = () => '';

export function useStoredDisplayName(): string {
  return useSyncExternalStore(subscribeDisplayName, getStoredDisplayName, emptyServerSnapshot);
}
