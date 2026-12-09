import { DuelState } from '../game/types';

export interface OpenRoomInfo {
  roomCode: string;
  hostName: string;
  playersCount: number;
  createdAt: number;
}

export type ServerMessage =
  | { type: 'CONNECTED'; clientId: string; openRooms: OpenRoomInfo[] }
  | { type: 'ROOMS_UPDATE'; openRooms: OpenRoomInfo[] }
  | { type: 'ROOM_CREATED'; roomCode: string }
  | { type: 'MATCH_QUEUED'; position: number }
  | { type: 'DUEL_START'; roomCode: string; state: DuelState }
  | { type: 'DUEL_STATE'; roomCode: string; state: DuelState }
  | { type: 'OPPONENT_LEFT'; message: string }
  | { type: 'ERROR'; message: string };

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<(msg: ServerMessage) => void>();
  private statusListeners = new Set<(connected: boolean) => void>();
  private reconnectTimer: number | null = null;
  private intentionalClose = false;
  public connected = false;

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.intentionalClose = false;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.connected = true;
        this.statusListeners.forEach((cb) => cb(true));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as ServerMessage;
          this.listeners.forEach((cb) => cb(msg));
        } catch {
          // Ignore malformed message
        }
      };

      ws.onclose = () => {
        this.connected = false;
        this.statusListeners.forEach((cb) => cb(false));
        this.ws = null;
        if (!this.intentionalClose) {
          this.reconnectTimer = window.setTimeout(() => this.connect(), 2000);
        }
      };

      ws.onerror = () => {
        // Error handled by onclose reconnect flow
      };
    } catch {
      this.connected = false;
      this.statusListeners.forEach((cb) => cb(false));
    }
  }

  public disconnect(): void {
    this.intentionalClose = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
    this.connected = false;
  }

  public send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public onMessage(cb: (msg: ServerMessage) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public onStatus(cb: (connected: boolean) => void): () => void {
    this.statusListeners.add(cb);
    cb(this.connected);
    return () => this.statusListeners.delete(cb);
  }
}

export const multiplayerClient = new MultiplayerClient();
