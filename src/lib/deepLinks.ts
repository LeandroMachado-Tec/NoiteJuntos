import { App } from '@capacitor/app';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { normalizeInviteCode } from './format';

/** Extrai o código de convite de uma URL recebida pelo app (deep link). */
export function inviteCodeFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return normalizeInviteCode(url);
}

/**
 * Escuta links de convite que abrem o app nativo:
 *  - `noitejuntos://sala/<codigo>`
 *  - `https://leandromachado-tec.github.io/NoiteJuntos/#/sala/<codigo>` (App Link)
 *
 * Também verifica o link que iniciou o app (cold start). Devolve uma função para
 * remover o listener. Em navegador comum não faz nada.
 */
export async function listenForInviteLinks(onCode: (code: string) => void): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) return () => {};

  let disposed = false;
  let handle: PluginListenerHandle | null = null;

  const emit = (url: string | undefined) => {
    if (disposed) return;
    const code = inviteCodeFromUrl(url);
    if (code) onCode(code);
  };

  try {
    const launch = await App.getLaunchUrl();
    emit(launch?.url);
  } catch {
    // sem link de inicialização
  }

  try {
    handle = await App.addListener('appUrlOpen', (event) => emit(event.url));
  } catch {
    // plugin indisponível
  }

  return () => {
    disposed = true;
    if (handle) void handle.remove();
  };
}
