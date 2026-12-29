import { useCallback, useEffect, useRef, useState } from 'react';

export interface ControlsVisibility {
  visible: boolean;
  locked: boolean;
  show: () => void;
  hide: () => void;
  toggleLock: () => void;
  lock: () => void;
  unlock: () => void;
}

/**
 * Gerencia auto-hide de controles em tela cheia.
 *
 * - Após `autoHideMs` (padrão 3s) sem interação, os controles somem —
 *   a menos que estejam trancados (`locked`).
 * - Qualquer toque/clique na tela re-exibe e reinicia o timer.
 * - Ao trancar, os controles nunca somem sozinhos; ao destravar,
 *   o timer é retomado.
 */
export function useControlsVisibility(autoHideMs = 3000): ControlsVisibility {
  const [visible, setVisible] = useState(true);
  const [locked, setLocked] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const schedule = useCallback(() => {
    clear();
    if (locked || !visible) return;
    timerRef.current = setTimeout(() => setVisible(false), autoHideMs);
  }, [clear, locked, visible, autoHideMs]);

  const show = useCallback(() => {
    clear();
    setVisible(true);
    if (!locked) schedule();
  }, [clear, locked, schedule]);

  const hide = useCallback(() => {
    clear();
    setVisible(false);
  }, [clear]);

  const lock = useCallback(() => {
    clear();
    setLocked(true);
    setVisible(true);
  }, [clear]);

  const unlock = useCallback(() => {
    setLocked(false);
    schedule();
  }, [schedule]);

  const toggleLock = useCallback(() => {
    if (locked) unlock(); else lock();
  }, [locked, lock, unlock]);

  useEffect(() => {
    schedule();
    return () => clear();
  }, [schedule, clear]);

  return { visible, locked, show, hide, toggleLock, lock, unlock };
}
