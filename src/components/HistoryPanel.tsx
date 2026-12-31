import { History } from 'lucide-react';
import type { MediaSelection } from '../types';
import type { RoomSession } from '../hooks/useRoomSession';
import { mediaKey } from '../lib/queue';

interface HistoryPanelProps {
  session: RoomSession;
}

function providerName(media: MediaSelection): string {
  if (media.provider === 'youtube') return 'YouTube';
  if (media.provider === 'vimeo') return 'Vimeo';
  return 'Mídia direta';
}

function formatWatchedAt(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(timestamp);
  } catch {
    return '';
  }
}

export function HistoryPanel({ session }: HistoryPanelProps) {
  const { history } = session;
  const currentKey = mediaKey(session.media);

  return (
    <section className="panel side-panel history-panel" aria-labelledby="history-title">
      <header className="side-panel__head">
        <h2 id="history-title">
          <History size={16} aria-hidden="true" /> Vistos na sala
        </h2>
        <span className="pill pill--soft">
          {history.length} {history.length === 1 ? 'vídeo' : 'vídeos'}
        </span>
      </header>
      <p className="history-panel__hint">
        Histórico de vídeos sincronizados vistos nesta sala. Fica guardado enquanto a sala existir e some quando
        ela for encerrada.
      </p>

      {history.length === 0 ? (
        <p className="history-empty">
          Nenhum vídeo sincronizado visto ainda. Quando um vídeo começar a tocar no modo Vídeo, ele aparece aqui.
        </p>
      ) : (
        <ol className="history-list">
          {history.map((item, index) => {
            const isCurrent = currentKey !== '' && item.mediaKey === currentKey;
            return (
              <li key={item.mediaKey} className={`history-item${isCurrent ? ' is-current' : ''}`}>
                <span className="history-item__pos" aria-hidden="true">
                  {index + 1}
                </span>
                <div className="history-item__info">
                  <strong title={item.media.title}>{item.media.title}</strong>
                  <span>
                    {providerName(item.media)} · visto por {item.watchedByName}
                    {formatWatchedAt(item.watchedAt) ? ` às ${formatWatchedAt(item.watchedAt)}` : ''}
                  </span>
                  {isCurrent && <span className="history-item__now">Tocando agora</span>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
