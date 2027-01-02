import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Download, ExternalLink, LoaderCircle, X } from 'lucide-react';
import { parseReleaseNotes } from '../lib/appMeta';
import type { UpdateCheckResult } from '../lib/appUpdater';

interface UpdateModalProps {
  open: boolean;
  info: UpdateCheckResult | null;
  downloading: boolean;
  installLaunched: boolean;
  progress: number;
  error: string | null;
  onUpdate: () => void;
  onClose: () => void;
  onOpenRelease: () => void;
}

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export function UpdateModal({
  open,
  info,
  downloading,
  installLaunched,
  progress,
  error,
  onUpdate,
  onClose,
  onOpenRelease,
}: UpdateModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const downloadingRef = useRef(downloading);
  onCloseRef.current = onClose;
  downloadingRef.current = downloading;

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 40);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (!downloadingRef.current) onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusables = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => !el.hasAttribute('disabled') && !el.hasAttribute('hidden'),
      );
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !dialog.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [open]);

  if (!open || !info || typeof document === 'undefined') return null;

  const notes = parseReleaseNotes(info.notes);
  const percent = Math.max(0, Math.min(100, Math.round(progress)));

  const content = (
    <div
      className="modal-backdrop update-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !downloading) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="modal update-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-title"
        aria-describedby="update-desc"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          ref={closeRef}
          type="button"
          className="icon-btn modal__close"
          onClick={onClose}
          disabled={downloading}
          aria-label="Fechar aviso de atualização"
        >
          <X size={20} aria-hidden="true" />
        </button>

        <span className="modal__icon modal__icon--accent" aria-hidden="true">
          <Download size={24} />
        </span>
        <h2 id="update-title">Nova versão disponível</h2>
        <p id="update-desc" className="update-modal__versions">
          <span className="update-badge">Versão {info.latestVersion}</span>
          <span>Você tem a {info.currentVersion}</span>
        </p>

        {notes.length > 0 ? (
          <div className="update-notes" aria-label="Novidades desta versão">
            {notes.map((entry, index) =>
              entry.kind === 'heading' ? (
                <h3 key={index}>{entry.text}</h3>
              ) : entry.kind === 'bullet' ? (
                <p key={index} className="update-notes__bullet">
                  {entry.text}
                </p>
              ) : (
                <p key={index}>{entry.text}</p>
              ),
            )}
          </div>
        ) : (
          <p>Melhorias e correções para o app.</p>
        )}

        {downloading && (
          <div className="update-progress">
            <div
              className="update-progress__track"
              role="progressbar"
              aria-label="Baixando atualização"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <div className="update-progress__bar" style={{ width: `${percent}%` }} />
            </div>
            <span className="update-progress__label">Baixando… {percent}%</span>
          </div>
        )}

        {installLaunched && (
          <p className="update-modal__ok" role="status">
            <CheckCircle2 size={17} aria-hidden="true" />
            Instalador aberto. Siga as instruções do Android para concluir a atualização.
          </p>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <p className="field__help update-modal__help">
          O APK é baixado direto das Releases do GitHub. O Android vai pedir sua confirmação antes de instalar a nova
          versão.
        </p>

        <div className="button-row update-modal__actions">
          {installLaunched ? (
            <button type="button" className="btn btn--primary" onClick={onClose}>
              Fechar
            </button>
          ) : (
            <>
              <button type="button" className="btn btn--primary" onClick={onUpdate} disabled={downloading}>
                {downloading ? (
                  <LoaderCircle className="spin" size={18} aria-hidden="true" />
                ) : (
                  <Download size={18} aria-hidden="true" />
                )}
                {downloading ? 'Baixando…' : error ? 'Tentar novamente' : 'Atualizar agora'}
              </button>
              <button type="button" className="btn btn--ghost" onClick={onClose} disabled={downloading}>
                Depois
              </button>
            </>
          )}
          {error && !downloading && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={onOpenRelease}>
              <ExternalLink size={16} aria-hidden="true" />
              Abrir no GitHub
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
