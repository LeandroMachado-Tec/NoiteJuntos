import { Check, Crown, LoaderCircle, UserRound, WifiOff } from 'lucide-react';
import type { ConnectionStatus, PresencePayload } from '../types';

interface ParticipantsProps {
  selfId: string;
  selfName: string;
  users: PresencePayload[];
  connection: ConnectionStatus;
  partnerLost: boolean;
  lastPartnerName: string | null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Participants({
  selfId,
  selfName,
  users,
  connection,
  partnerLost,
  lastPartnerName,
}: ParticipantsProps) {
  const self = users.find((user) => user.userId === selfId) ?? null;
  const other = users.find((user) => user.userId !== selfId) ?? null;
  const partnerWaiting = !other && (partnerLost || connection === 'connecting' || connection === 'reconnecting');
  const partnerName = other?.name ?? lastPartnerName ?? 'A outra pessoa';

  return (
    <ul className="participants" aria-label="Participantes da sala">
      <li className="participant">
        <span className="avatar avatar--self" aria-hidden="true">
          {initials(selfName)}
        </span>
        <span className="participant__text">
          <span className="participant__name">
            {selfName}
            <span className="participant__you"> (você)</span>
          </span>
          <span className="participant__meta">
            <Check size={13} aria-hidden="true" />
            {self?.role === 'host' || !self ? 'Anfitrião da sala' : 'Na sala'}
          </span>
        </span>
      </li>

      {other ? (
        <li className="participant">
          <span className="avatar avatar--partner" aria-hidden="true">
            {initials(other.name)}
          </span>
          <span className="participant__text">
            <span className="participant__name">
              {other.name}
              {other.role === 'host' && (
                <span className="participant__crown" title="Anfitrião">
                  <Crown size={13} aria-hidden="true" />
                  <span className="sr-only">Anfitrião</span>
                </span>
              )}
            </span>
            <span className="participant__meta participant__meta--online">
              <span className="dot dot--online" aria-hidden="true" />
              Na sala
            </span>
          </span>
        </li>
      ) : (
        <li className="participant participant--empty">
          <span className="avatar avatar--empty" aria-hidden="true">
            {connection === 'reconnecting' || connection === 'connecting' ? (
              <LoaderCircle className="spin" size={18} />
            ) : connection === 'disconnected' ? (
              <WifiOff size={18} />
            ) : (
              <UserRound size={18} />
            )}
          </span>
          <span className="participant__text">
            <span className="participant__name">{partnerWaiting ? partnerName : 'Vaga livre'}</span>
            <span className="participant__meta">
              {connection === 'disconnected'
                ? 'Sem conexão com a sala'
                : partnerWaiting
                  ? 'Reconectando…'
                  : 'Aguardando a outra pessoa entrar'}
            </span>
          </span>
        </li>
      )}
    </ul>
  );
}
