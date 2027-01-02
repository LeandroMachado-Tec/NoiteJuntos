import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { APP_VERSION, LATEST_RELEASE_URL, RELEASES_URL } from '../lib/appMeta';
import {
  AppUpdater,
  isNativeUpdaterAvailable,
  openExternalUrl,
  type UpdateCheckResult,
} from '../lib/appUpdater';
import { UpdateModal } from './UpdateModal';

export type UpdateCheckState = 'idle' | 'checking' | 'available' | 'latest' | 'error';

interface UpdateContextValue {
  nativeAvailable: boolean;
  currentVersion: string;
  currentVersionCode: number;
  info: UpdateCheckResult | null;
  checkState: UpdateCheckState;
  checking: boolean;
  downloading: boolean;
  installLaunched: boolean;
  progress: number;
  error: string | null;
  modalOpen: boolean;
  checkForUpdate: () => Promise<UpdateCheckResult | null>;
  startUpdate: () => Promise<void>;
  closeModal: () => void;
  openReleasePage: (url?: string) => void;
}

const UpdateContext = createContext<UpdateContextValue | null>(null);

const AUTO_CHECK_DELAY_MS = 1500;
const SILENT_ERROR = 'Não foi possível verificar atualizações agora. Tente novamente.';

export function UpdateProvider({ children }: { children: ReactNode }) {
  const nativeAvailable = isNativeUpdaterAvailable();
  const [currentVersion, setCurrentVersion] = useState(APP_VERSION);
  const [currentVersionCode, setCurrentVersionCode] = useState(0);
  const [info, setInfo] = useState<UpdateCheckResult | null>(null);
  const [checkState, setCheckState] = useState<UpdateCheckState>('idle');
  const [downloading, setDownloading] = useState(false);
  const [installLaunched, setInstallLaunched] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const checkingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const checkForUpdate = useCallback(async (): Promise<UpdateCheckResult | null> => {
    if (!nativeAvailable || checkingRef.current) return null;
    checkingRef.current = true;
    setCheckState('checking');
    setError(null);
    try {
      const result = await AppUpdater.checkForUpdate();
      if (!mountedRef.current) return result;
      setInfo(result);
      if (result.currentVersion) setCurrentVersion(result.currentVersion);
      if (result.currentVersionCode) setCurrentVersionCode(result.currentVersionCode);
      if (result.updateAvailable) {
        setCheckState('available');
        setInstallLaunched(false);
        setProgress(0);
        setModalOpen(true);
      } else {
        setCheckState('latest');
      }
      return result;
    } catch {
      if (mountedRef.current) {
        setCheckState('error');
        setError(SILENT_ERROR);
      }
      return null;
    } finally {
      checkingRef.current = false;
    }
  }, [nativeAvailable]);

  useEffect(() => {
    if (!nativeAvailable) return;
    let disposed = false;
    let disposeListener: (() => void) | undefined;

    void AppUpdater.getVersion()
      .then((version) => {
        if (disposed) return;
        if (version.versionName) setCurrentVersion(version.versionName);
        if (version.versionCode) setCurrentVersionCode(version.versionCode);
      })
      .catch(() => undefined);

    void AppUpdater.addListener('downloadProgress', (event) => {
      if (disposed) return;
      setProgress(Number.isFinite(event.percent) ? Math.max(0, Math.min(100, event.percent)) : 0);
    })
      .then((handle) => {
        if (disposed) void handle.remove();
        else disposeListener = () => void handle.remove();
      })
      .catch(() => undefined);

    const timer = window.setTimeout(() => {
      if (!disposed) void checkForUpdate();
    }, AUTO_CHECK_DELAY_MS);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      disposeListener?.();
    };
  }, [nativeAvailable, checkForUpdate]);

  const startUpdate = useCallback(async () => {
    if (!nativeAvailable || !info?.apkUrl || downloading) return;
    setDownloading(true);
    setInstallLaunched(false);
    setProgress(0);
    setError(null);
    try {
      await AppUpdater.downloadAndInstall({ url: info.apkUrl, version: info.latestVersion });
      if (!mountedRef.current) return;
      setInstallLaunched(true);
      setProgress(100);
    } catch (caught) {
      if (!mountedRef.current) return;
      const message =
        caught && typeof caught === 'object' && 'message' in caught && typeof caught.message === 'string'
          ? caught.message
          : 'Não foi possível baixar ou abrir o instalador. Tente novamente ou baixe pelo navegador.';
      setError(message || 'Não foi possível baixar ou abrir o instalador. Tente novamente ou baixe pelo navegador.');
    } finally {
      if (mountedRef.current) setDownloading(false);
    }
  }, [downloading, info, nativeAvailable]);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setInstallLaunched(false);
  }, []);

  const openReleasePage = useCallback(
    (url?: string) => {
      openExternalUrl(url || info?.htmlUrl || RELEASES_URL);
    },
    [info],
  );

  const value = useMemo<UpdateContextValue>(
    () => ({
      nativeAvailable,
      currentVersion,
      currentVersionCode,
      info,
      checkState,
      checking: checkState === 'checking',
      downloading,
      installLaunched,
      progress,
      error,
      modalOpen,
      checkForUpdate,
      startUpdate,
      closeModal,
      openReleasePage,
    }),
    [
      nativeAvailable,
      currentVersion,
      currentVersionCode,
      info,
      checkState,
      downloading,
      installLaunched,
      progress,
      error,
      modalOpen,
      checkForUpdate,
      startUpdate,
      closeModal,
      openReleasePage,
    ],
  );

  return (
    <UpdateContext.Provider value={value}>
      {children}
      <UpdateModal
        open={modalOpen}
        info={info}
        downloading={downloading}
        installLaunched={installLaunched}
        progress={progress}
        error={error}
        onUpdate={() => void startUpdate()}
        onClose={closeModal}
        onOpenRelease={() => openReleasePage(info?.htmlUrl || LATEST_RELEASE_URL)}
      />
    </UpdateContext.Provider>
  );
}

export function useUpdate(): UpdateContextValue {
  const context = useContext(UpdateContext);
  if (!context) throw new Error('useUpdate precisa estar dentro de <UpdateProvider>.');
  return context;
}
