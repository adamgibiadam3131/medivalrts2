import type { MapId } from './types';

export interface OnlinePlayer {
  id: string;
  name: string;
  skin: string;
  level: number;
  slotIndex: number;
  voteMapId: MapId | null;
  isHost: boolean;
}

export interface RoomSummary {
  code: string;
  name: string;
  playerCount: number;
  maxPlayers: number;
  status: 'lobby' | 'voting' | 'playing';
  mapId: MapId | null;
}

export interface RoomState {
  code: string;
  name: string;
  status: 'lobby' | 'voting' | 'playing';
  hostId: string;
  players: OnlinePlayer[];
  voteCounts: Record<string, number>;
  voteEndsAt: number | null;
  selectedMapId: MapId | null;
  seed: number;
  alliances: Array<{ aId: string; bId: string }>;
  pendingAlliance: { fromId: string; toId: string; fromName: string } | null;
}

export type NetEvent =
  | { type: 'connected'; clientId: string }
  | { type: 'disconnected' }
  | { type: 'rooms'; rooms: RoomSummary[] }
  | { type: 'room_state'; room: RoomState }
  | { type: 'match_started'; mapId: MapId; seed: number; slotIndex: number; room: RoomState }
  | { type: 'peer_action'; fromId: string; slotIndex: number; action: Record<string, unknown> }
  | { type: 'gold_received'; fromName: string; amount: number }
  | { type: 'error'; message: string };

export class RTSNetClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<(ev: NetEvent) => void>();
  public clientId: string | null = null;
  private connected = false;
  private reconnectTimer: number | null = null;

  subscribe(fn: (ev: NetEvent) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(ev: NetEvent): void {
    for (const fn of this.listeners) fn(ev);
  }

  isConnected(): boolean {
    return this.connected && this.ws?.readyState === WebSocket.OPEN;
  }

  connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    try {
      const ws = new WebSocket(url);
      this.ws = ws;
      ws.onopen = () => {
        this.connected = true;
      };
      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as NetEvent;
          if (msg.type === 'connected') this.clientId = msg.clientId;
          this.emit(msg);
        } catch {
          // ignore malformed messages
        }
      };
      ws.onclose = () => {
        this.connected = false;
        this.ws = null;
        this.emit({ type: 'disconnected' });
        if (this.reconnectTimer === null) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            this.connect();
          }, 2200);
        }
      };
      ws.onerror = () => {
        ws.close();
      };
    } catch {
      this.connected = false;
    }
  }

  disconnect(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
    this.connected = false;
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  listRooms(): void {
    this.send({ type: 'list_rooms' });
  }

  createRoom(roomName: string, player: { name: string; skin: string; level: number }): void {
    this.send({ type: 'create_room', roomName, player });
  }

  joinRoom(code: string, player: { name: string; skin: string; level: number }): void {
    this.send({ type: 'join_room', code: code.trim().toUpperCase(), player });
  }

  leaveRoom(): void {
    this.send({ type: 'leave_room' });
  }

  startVoting(): void {
    this.send({ type: 'start_voting' });
  }

  voteMap(mapId: MapId): void {
    this.send({ type: 'vote_map', mapId });
  }

  startMatchNow(): void {
    this.send({ type: 'start_match' });
  }

  sendAction(action: Record<string, unknown>): void {
    this.send({ type: 'game_action', action });
  }

  proposeAlliance(toId: string): void {
    this.send({ type: 'alliance_propose', toId });
  }

  respondAlliance(accept: boolean): void {
    this.send({ type: 'alliance_respond', accept });
  }

  sendGold(toId: string, amount: number): void {
    this.send({ type: 'send_gold', toId, amount });
  }
}
