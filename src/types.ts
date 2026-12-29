export type Mode = 'watch' | 'screen' | 'link';

export type MediaProvider = 'direct' | 'youtube' | 'vimeo';
export type LinkProvider = MediaProvider | 'external';

export type RoomRole = 'host' | 'guest';

export interface RoomAccess {
  id: string;
  inviteCode: string;
  ownerId: string;
  title: string | null;
  role: RoomRole;
  expiresAt: string;
  joinedAt: string;
}

export interface PresencePayload {
  userId: string;
  name: string;
  role: RoomRole;
  joinedAt: number;
  sessionId: string;
  onlineAt: number;
}

export interface MediaSelection {
  provider: MediaProvider;
  providerId?: string;
  providerHash?: string;
  title: string;
  url: string;
  sharedById?: string;
  sharedByName?: string;
}

export interface LinkSelection {
  provider: LinkProvider;
  providerId?: string;
  providerHash?: string;
  providerLabel: string;
  title: string;
  url: string;
  sharedById: string;
  sharedByName: string;
  sharedAt: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  authorName: string;
  text: string;
  sentAt: number;
}

export type ConnectionStatus =
  | 'waiting'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected';
