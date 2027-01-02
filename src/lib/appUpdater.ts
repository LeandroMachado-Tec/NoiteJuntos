import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/** Ponte JS → Android para verificar e instalar atualizações publicadas nas Releases do GitHub. */

export interface AppVersionInfo {
  versionName: string;
  versionCode: number;
}

export interface UpdateCheckResult {
  updateAvailable: boolean;
  currentVersion: string;
  currentVersionCode: number;
  latestVersion: string;
  releaseName: string;
  notes: string;
  apkUrl: string;
  apkName: string;
  apkSize: number;
  htmlUrl: string;
  publishedAt: string;
}

export interface DownloadProgress {
  percent: number;
  bytes: number;
  total: number;
}

interface AppUpdaterPlugin {
  getVersion(): Promise<AppVersionInfo>;
  checkForUpdate(): Promise<UpdateCheckResult>;
  downloadAndInstall(options: { url: string; version: string }): Promise<{ launched: boolean }>;
  openUrl(options: { url: string }): Promise<void>;
  addListener(
    eventName: 'downloadProgress',
    listener: (event: DownloadProgress) => void,
  ): Promise<PluginListenerHandle>;
}

export const AppUpdater = registerPlugin<AppUpdaterPlugin>('AppUpdater');

/** O verificador nativo só existe no app Android (no navegador não há APK para instalar). */
export function isNativeUpdaterAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

/** Abre um endereço externo no navegador do sistema (ou em uma nova aba, no site). */
export function openExternalUrl(url: string): void {
  if (isNativeUpdaterAvailable()) {
    void AppUpdater.openUrl({ url }).catch(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
    });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
