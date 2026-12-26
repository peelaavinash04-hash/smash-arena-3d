import type {
  ArenaId,
  CosmeticLoadout,
  GameMode,
  NetClientMessage,
  NetServerMessage,
  RoomStatePayload,
} from '../types.ts';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let out = '';
  for (let i = 0; i < 5; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return out;
}

export class NetClient {
  private ws: WebSocket | null = null;
  yourId: string | null = null;
  room: RoomStatePayload | null = null;

  onWelcome?: (yourId: string, room: RoomStatePayload) => void;
  onRoomState?: (room: RoomStatePayload) => void;
  onMatchStarted?: (room: RoomStatePayload, startTime: number) => void;
  onMessage?: (msg: NetServerMessage) => void;
  onError?: (err: string) => void;
  onDisconnect?: () => void;

  connect(codeRaw: string, name: string, cosmetics: CosmeticLoadout, arenaId?: ArenaId, mode?: GameMode): void {
    this.disconnect(true);
    const code = codeRaw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (code.length < 3) {
      this.onError?.('Enter a valid room code (at least 3 characters).');
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/room/${encodeURIComponent(code)}`;

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.addEventListener('open', () => {
        this.send({ type: 'join', name, cosmetics, arenaId, mode });
      });

      ws.addEventListener('message', (evt) => {
        let msg: NetServerMessage;
        try {
          msg = JSON.parse(String(evt.data)) as NetServerMessage;
        } catch {
          return;
        }
        if (msg.type === 'welcome') {
          this.yourId = msg.yourId;
          this.room = msg.room;
          this.onWelcome?.(msg.yourId, msg.room);
        } else if (msg.type === 'room-state') {
          this.room = msg.room;
          this.onRoomState?.(msg.room);
        } else if (msg.type === 'match-started') {
          this.room = msg.room;
          this.onMatchStarted?.(msg.room, msg.startTime);
        } else if (msg.type === 'error') {
          this.onError?.(msg.message);
        } else {
          this.onMessage?.(msg);
        }
      });

      ws.addEventListener('error', () => {
        this.onError?.('Could not reach the multiplayer room server.');
      });

      ws.addEventListener('close', () => {
        if (this.ws === ws) {
          this.ws = null;
          this.onDisconnect?.();
        }
      });
    } catch {
      this.onError?.('Failed to open WebSocket connection.');
    }
  }

  send(msg: NetClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  isHost(): boolean {
    return Boolean(this.yourId && this.room && this.room.hostId === this.yourId);
  }

  disconnect(silent = false): void {
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      old.close();
    }
    this.yourId = null;
    this.room = null;
    if (!silent) this.onDisconnect?.();
  }
}
