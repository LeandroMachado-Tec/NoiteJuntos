import { useCallback, useEffect, useRef, useState } from 'react';

export interface ControlsVisibility {
  /** Controles embaixo (volume, tela cheia, etc.) */
  visible: boolean;
  /** Está trancado? Quando true, controles embaixo somem. */
  locked: boolean;
  /** O cadeado no canto esquerdo está visível? */
  lockVisible: boolean;
  show: () => void;
  hide: () => void;
  toggleLock: () => void;
  lock: () => void;
  unlock: () => void;
}

/**
 * Gerencia auto-hide de controles e cadeado de travamento em tela cheia.
 *
 * - Após `autoHideMs` (padrão 2s) sem interação, o cadeado some e, se não
 *   estiver trancado, os controles embaixo também somem.
 * - Qualquer toque na tela re-exibe o cadeado e reinicia o timer.
 * - Trancando: controles embaixo somem, cadeado fica (por 2s).
 * - Destrancando: controles embaixo voltam, cadeado fica (por 2s).
 */
export function useControlsVisibility(autoHideMs = 2000): ControlsVisibility {
  const [visible, setVisible] = useState(true);
  const [locked, setLocked] = useState(false);
  const [lockVisible, setLockVisible] = useState(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const schedule = useCallback(() => {
    clear();
    timerRef.current = setTimeout(() => {
      setLockVisible(false);
      if (!locked) setVisible(false);
    }, autoHideMs);
  }, [clear, locked, autoHideMs]);

  const show = useCallback(() => {
    clear();
    setLockVisible(true);
    if (!locked) setVisible(true);
    schedule();
  }, [clear, locked, schedule]);

  const hide = useCallback(() => {
    clear();
    setLockVisible(false);
    setVisible(false);
  }, [clear]);

  const lock = useCallback(() => {
    clear();
    setLocked(true);
    setVisible(false);
    setLockVisible(true);
    schedule();
  }, [clear, schedule]);

  const unlock = useCallback(() => {
    setLocked(false);
    setVisible(true);
    setLockVisible(true);
    schedule();
  }, [schedule]);

  const toggleLock = useCallback(() => {
    if (locked) unlock(); else lock();
  }, [locked, lock, unlock]);

  useEffect(() => {
    schedule();
    return () => clear();
  }, [schedule, clear]);

  return { visible, locked, lockVisible, show, hide, toggleLock, lock, unlock };
}
