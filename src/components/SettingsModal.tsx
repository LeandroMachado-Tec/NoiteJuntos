import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import {
  Accessibility,
  Check,
  Download,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  UserRound,
  X,
} from 'lucide-react';
import { LATEST_RELEASE_URL, RELEASES_URL } from '../lib/appMeta';
import { useUpdate } from './UpdateProvider';
import {
  COLOR_BLIND_FILTERS,
  MAX_FONT_SCALE,
  MIN_FONT_SCALE,
  saveDisplayName,
  useSettings,
  useStoredDisplayName,
  type AccessibilitySettings,
  type ColorBlindFilter,
} from '../lib/settings';

interface SettingsModalProps {
  onClose: () => void;
}

const COLOR_BLIND_LABELS: Record<ColorBlindFilter, string> = {
  none: 'Sem filtro de cores',
  protanopia: 'Protanopia (dificuldade com vermelho)',
  deuteranopia: 'Deuteranopia (dificuldade com verde)',
  tritanopia: 'Tritanopia (dificuldade com azul e amarelo)',
  achromatopsia: 'Acromatopsia (escala de cinza)',
};

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ label, description, checked, onChange }: ToggleRowProps) {
  const id = useId();
  return (
    <li className="settings-toggle">
      <span className="settings-toggle__text">
        <strong id={`${id}-label`}>{label}</strong>
        <small id={`${id}-desc`}>{description}</small>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-desc`}
        className={`switch${checked ? ' is-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="switch__thumb" aria-hidden="true" />
      </button>
    </li>
  );
}

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export function SettingsModal({ onClose }: SettingsModalProps) {
  const { settings, update, reset } = useSettings();
  const {
    nativeAvailable,
    currentVersion,
    info: updateInfo,
    checkState,
    checking,
    error: updateError,
    checkForUpdate,
    openReleasePage,
  } = useUpdate();
  const storedName = useStoredDisplayName();
  const [name, setName] = useState(storedName);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 30);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusables = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => !el.hasAttribute('hidden') && el.getAttribute('aria-hidden') !== 'true',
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
  }, [onClose]);

  function handleNameChange(value: string) {
    const limited = value.slice(0, 24);
    setName(limited);
    saveDisplayName(limited);
  }

  function handleNameBlur() {
    const clean = name.replace(/\s+/g, ' ').trim().slice(0, 24);
    setName(clean);
    saveDisplayName(clean);
  }

  function toggle<K extends keyof AccessibilitySettings>(key: K, value: AccessibilitySettings[K]) {
    update({ [key]: value } as Partial<AccessibilitySettings>);
  }

  const fontPercent = Math.round(settings.fontScale * 100);
  const fontProgress = ((settings.fontScale - MIN_FONT_SCALE) / (MAX_FONT_SCALE - MIN_FONT_SCALE)) * 100;

  const content = (
    <div
      className="modal-backdrop settings-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="modal settings-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          ref={closeRef}
          type="button"
          className="icon-btn modal__close"
          onClick={onClose}
          aria-label="Fechar ajustes"
        >
          <X size={20} aria-hidden="true" />
        </button>

        <header className="settings-modal__head">
          <span className="modal__icon modal__icon--accent" aria-hidden="true">
            <SlidersHorizontal size={24} />
          </span>
          <div>
            <h2 id="settings-title">Ajustes</h2>
            <p>Preferências locais: ficam salvas apenas neste dispositivo.</p>
          </div>
        </header>

        <section className="settings-section" aria-labelledby="settings-name-title">
          <h3 id="settings-name-title">
            <UserRound size={16} aria-hidden="true" />
            Seu nome
          </h3>
          <label className="field" htmlFor="settings-name">
            <span className="field__label">Nome exibido na sala</span>
            <input
              id="settings-name"
              className="input"
              type="text"
              value={name}
              onChange={(event) => handleNameChange(event.target.value)}
              onBlur={handleNameBlur}
              maxLength={24}
              placeholder="Ex.: Ana"
              autoComplete="nickname"
              enterKeyHint="done"
            />
          </label>
          <p className="field__help">
            Aparece para a outra pessoa no chat e na lista de participantes. Se ficar em branco, usamos
            “Anfitrião” ou “Convidado”. O novo nome vale na hora para a sala atual.
          </p>
        </section>

        <section className="settings-section" aria-labelledby="settings-a11y-title">
          <h3 id="settings-a11y-title">
            <Accessibility size={16} aria-hidden="true" />
            Acessibilidade
          </h3>

          <div className="settings-range">
            <div className="settings-range__head">
              <label htmlFor="settings-font-scale">Tamanho do texto</label>
              <output htmlFor="settings-font-scale">{fontPercent}%</output>
            </div>
            <input
              id="settings-font-scale"
              type="range"
              className="volume-slider settings-range__slider"
              min={Math.round(MIN_FONT_SCALE * 100)}
              max={Math.round(MAX_FONT_SCALE * 100)}
              step={5}
              value={fontPercent}
              onChange={(event) => toggle('fontScale', Number(event.target.value) / 100)}
              aria-valuetext={`${fontPercent}%`}
              style={{ '--progress': `${fontProgress}%` } as CSSProperties}
            />
            <div className="settings-range__scale" aria-hidden="true">
              <span>100%</span>
              <span>200%</span>
            </div>
          </div>

          <label className="field" htmlFor="settings-colorblind">
            <span className="field__label">Filtro de cores (daltonismo)</span>
            <select
              id="settings-colorblind"
              className="input"
              value={settings.colorBlind}
              onChange={(event) => toggle('colorBlind', event.target.value as ColorBlindFilter)}
            >
              {COLOR_BLIND_FILTERS.map((filter) => (
                <option key={filter} value={filter}>
                  {COLOR_BLIND_LABELS[filter]}
                </option>
              ))}
            </select>
          </label>

          <ul className="settings-toggles">
            <ToggleRow
              label="Alto contraste"
              description="Reforça textos, bordas e fundos para melhor leitura."
              checked={settings.highContrast}
              onChange={(value) => toggle('highContrast', value)}
            />
            <ToggleRow
              label="Fonte de leitura fácil"
              description="Troca a fonte por uma sem serifa, mais simples e espaçada."
              checked={settings.readableFont}
              onChange={(value) => toggle('readableFont', value)}
            />
            <ToggleRow
              label="Espaçamento confortável"
              description="Aumenta o espaço entre letras, palavras e linhas."
              checked={settings.readableSpacing}
              onChange={(value) => toggle('readableSpacing', value)}
            />
            <ToggleRow
              label="Sublinhar links"
              description="Deixa todos os links sublinhados, mesmo fora do foco."
              checked={settings.underlineLinks}
              onChange={(value) => toggle('underlineLinks', value)}
            />
            <ToggleRow
              label="Reduzir animações"
              description="Desliga transições e animações de movimento."
              checked={settings.reduceMotion}
              onChange={(value) => toggle('reduceMotion', value)}
            />
            <ToggleRow
              label="Reduzir transparência"
              description="Usa fundos opacos e remove o desfoque atrás dos painéis."
              checked={settings.reduceTransparency}
              onChange={(value) => toggle('reduceTransparency', value)}
            />
            <ToggleRow
              label="Foco do teclado reforçado"
              description="Mostra um contorno maior e mais visível ao navegar pelo teclado."
              checked={settings.largeFocus}
              onChange={(value) => toggle('largeFocus', value)}
            />
          </ul>

          <p className="field__help settings-modal__note">
            Na tela cheia do compartilhamento de tela, com o cadeado aberto, use pinça, dois toques ou roda do
            mouse para dar zoom (100% a 400%).
          </p>
        </section>

        <section className="settings-section" aria-labelledby="settings-update-title">
          <h3 id="settings-update-title">
            <Smartphone size={16} aria-hidden="true" />
            Aplicativo e atualizações
          </h3>
          <div className="settings-version">
            <span className="settings-version__badge">Versão {currentVersion}</span>
            <span>{nativeAvailable ? 'App Android instalado' : 'Site aberto no navegador'}</span>
          </div>

          {nativeAvailable ? (
            <>
              <p className="field__help">
                O app verifica sozinho, ao abrir, se há uma versão nova publicada nas Releases do GitHub. O download
                e a instalação só acontecem com a sua confirmação.
              </p>
              {checkState === 'latest' && (
                <p className="settings-update-status" role="status">
                  Você está usando a versão mais recente.
                </p>
              )}
              {checkState === 'available' && updateInfo && (
                <p className="settings-update-status settings-update-status--available" role="status">
                  Nova versão {updateInfo.latestVersion} disponível.
                </p>
              )}
              {checkState === 'error' && updateError && (
                <p className="form-error" role="alert">
                  {updateError}
                </p>
              )}
              <div className="button-row settings-update-actions">
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => void checkForUpdate()}
                  disabled={checking}
                >
                  {checking ? (
                    <LoaderCircle className="spin" size={16} aria-hidden="true" />
                  ) : (
                    <RefreshCw size={16} aria-hidden="true" />
                  )}
                  {checking ? 'Verificando…' : 'Verificar atualização'}
                </button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => openReleasePage(RELEASES_URL)}>
                  <ExternalLink size={16} aria-hidden="true" />
                  Versões no GitHub
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="field__help">
                Para assistir e compartilhar a tela pelo celular Android, instale o app pelas Releases do GitHub. No
                app, as atualizações são baixadas e instaladas com a sua confirmação.
              </p>
              <div className="button-row settings-update-actions">
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => openReleasePage(LATEST_RELEASE_URL)}
                >
                  <Download size={16} aria-hidden="true" />
                  Baixar app Android (APK)
                </button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => openReleasePage(RELEASES_URL)}>
                  <ExternalLink size={16} aria-hidden="true" />
                  Versões no GitHub
                </button>
              </div>
            </>
          )}
        </section>

        <div className="settings-modal__footer">
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => reset()}>
            <RotateCcw size={16} aria-hidden="true" />
            Restaurar acessibilidade
          </button>
          <button type="button" className="btn btn--primary btn--sm" onClick={onClose}>
            <Check size={16} aria-hidden="true" />
            Concluir
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document === 'undefined' ? null : createPortal(content, document.body);
}
