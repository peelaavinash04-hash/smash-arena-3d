import { DurableObject } from 'cloudflare:workers';

interface MemberAttachment {
  id: string;
  name: string;
  cosmetics: { driver: string; hat: string; paint: string; wheels: string; chassis?: string };
  joinedAt: number;
}

interface RoomMeta {
  code: string;
  hostId: string;
  arenaId: string;
  mode: string;
  fillBots: boolean;
  phase: 'waiting' | 'playing';
  startedAt?: number;
}

const MAX_MEMBERS = 8;
const VALID_ARENAS = new Set(['sunny-fort', 'speedway', 'snowpark', 'sky-arena']);
const VALID_MODES = new Set(['ffa', 'ctf', 'hat', 'gems']);

function sanitizeCosmetics(raw: unknown): MemberAttachment['cosmetics'] {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    driver: String(obj.driver || 'shiba').slice(0, 16),
    hat: String(obj.hat || 'helmet').slice(0, 16),
    paint: String(obj.paint || 'cherry').slice(0, 16),
    wheels: String(obj.wheels || 'classic').slice(0, 16),
    chassis: String(obj.chassis || 'turbo').slice(0, 16),
  };
}

export class MatchRoom extends DurableObject {
  private meta: RoomMeta = {
    code: 'ROOM',
    hostId: '',
    arenaId: 'sunny-fort',
    mode: 'ffa',
    fillBots: true,
    phase: 'waiting',
  };

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as never);
    this.ctx.blockConcurrencyWhile(async () => {
      const saved = await this.ctx.storage.get<RoomMeta>('meta');
      if (saved) this.meta = saved;
    });
  }

  private getSockets(excludeId?: string): Array<{ ws: WebSocket; data: MemberAttachment }> {
    const out: Array<{ ws: WebSocket; data: MemberAttachment }> = [];
    for (const ws of this.ctx.getWebSockets()) {
      const data = ws.deserializeAttachment() as MemberAttachment | null;
      if (data?.id && data.id !== excludeId) out.push({ ws, data });
    }
    out.sort((a, b) => a.data.joinedAt - b.data.joinedAt);
    return out;
  }

  private buildRoomPayload(excludeId?: string) {
    const list = this.getSockets(excludeId).filter((m) => m.data.name.length > 0);
    return {
      code: this.meta.code,
      hostId: this.meta.hostId,
      arenaId: this.meta.arenaId,
      mode: this.meta.mode,
      fillBots: this.meta.fillBots,
      phase: this.meta.phase,
      startedAt: this.meta.startedAt,
      members: list.map(({ data }) => ({
        id: data.id,
        name: data.name,
        cosmetics: data.cosmetics,
        isHost: data.id === this.meta.hostId,
      })),
    };
  }

  private broadcast(payload: unknown, excludeId?: string): void {
    const raw = JSON.stringify(payload);
    for (const { ws } of this.getSockets(excludeId)) {
      try {
        ws.send(raw);
      } catch {
        // Closed sockets handled by webSocketClose / webSocketError
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }
    const url = new URL(request.url);
    const match = url.pathname.match(/\/ws\/room\/([A-Za-z0-9_-]+)/);
    const code = (match?.[1] || 'ROOM').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    this.meta.code = code;

    if (this.getSockets().length >= MAX_MEMBERS) {
      return new Response('Room is full', { status: 409 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const id = `p-${crypto.randomUUID().slice(0, 8)}`;
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      id,
      name: '',
      cosmetics: sanitizeCosmetics({}),
      joinedAt: Date.now(),
    } satisfies MemberAttachment);

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(message) as Record<string, unknown>;
    } catch {
      return;
    }
    const att = ws.deserializeAttachment() as MemberAttachment | null;
    if (!att) return;

    if (msg.type === 'join') {
      att.name = String(msg.name || 'Racer').slice(0, 14);
      att.cosmetics = sanitizeCosmetics(msg.cosmetics);
      att.joinedAt = Date.now();
      ws.serializeAttachment(att);

      const joinedPeers = this.getSockets().filter((m) => m.data.name.length > 0);
      const nextMeta: RoomMeta = { ...this.meta };
      if (!nextMeta.hostId || !joinedPeers.some((m) => m.data.id === nextMeta.hostId)) {
        nextMeta.hostId = att.id;
        if (typeof msg.arenaId === 'string' && VALID_ARENAS.has(msg.arenaId)) nextMeta.arenaId = msg.arenaId;
        if (typeof msg.mode === 'string' && VALID_MODES.has(msg.mode)) nextMeta.mode = msg.mode;
        nextMeta.phase = 'waiting';
      }
      await this.ctx.storage.put('meta', nextMeta);
      this.meta = nextMeta;

      const roomPayload = this.buildRoomPayload();
      ws.send(JSON.stringify({ type: 'welcome', yourId: att.id, room: roomPayload }));
      this.broadcast({ type: 'room-state', room: roomPayload }, att.id);
      return;
    }

    if (!att.name) return; // Require join before any other message

    if (msg.type === 'update-cosmetics') {
      att.name = String(msg.name || att.name).slice(0, 14);
      att.cosmetics = sanitizeCosmetics(msg.cosmetics);
      ws.serializeAttachment(att);
      this.broadcast({ type: 'room-state', room: this.buildRoomPayload() });
      return;
    }

    if (msg.type === 'update-settings' && att.id === this.meta.hostId) {
      const nextMeta: RoomMeta = { ...this.meta };
      if (typeof msg.arenaId === 'string' && VALID_ARENAS.has(msg.arenaId)) nextMeta.arenaId = msg.arenaId;
      if (typeof msg.mode === 'string' && VALID_MODES.has(msg.mode)) nextMeta.mode = msg.mode;
      if (typeof msg.fillBots === 'boolean') nextMeta.fillBots = msg.fillBots;
      await this.ctx.storage.put('meta', nextMeta);
      this.meta = nextMeta;
      this.broadcast({ type: 'room-state', room: this.buildRoomPayload() });
      return;
    }

    if (msg.type === 'start-match' && att.id === this.meta.hostId) {
      const nextMeta: RoomMeta = { ...this.meta };
      if (typeof msg.arenaId === 'string' && VALID_ARENAS.has(msg.arenaId)) nextMeta.arenaId = msg.arenaId;
      if (typeof msg.mode === 'string' && VALID_MODES.has(msg.mode)) nextMeta.mode = msg.mode;
      if (typeof msg.fillBots === 'boolean') nextMeta.fillBots = msg.fillBots;
      nextMeta.phase = 'playing';
      nextMeta.startedAt = Date.now();
      await this.ctx.storage.put('meta', nextMeta);
      this.meta = nextMeta;
      this.broadcast({
        type: 'match-started',
        room: this.buildRoomPayload(),
        startTime: this.meta.startedAt,
      });
      return;
    }

    if (msg.type === 'return-lobby' && att.id === this.meta.hostId) {
      const nextMeta: RoomMeta = { ...this.meta, phase: 'waiting' };
      await this.ctx.storage.put('meta', nextMeta);
      this.meta = nextMeta;
      this.broadcast({ type: 'room-state', room: this.buildRoomPayload() });
      return;
    }

    // Host-only authoritative broadcasts
    if (msg.type === 'bots-state' || msg.type === 'mode-state' || msg.type === 'match-end') {
      if (att.id === this.meta.hostId) this.broadcast(msg, att.id);
      return;
    }

    if (
      msg.type === 'state' ||
      msg.type === 'fire' ||
      msg.type === 'hit' ||
      msg.type === 'smash' ||
      msg.type === 'box-pickup'
    ) {
      this.broadcast(msg, att.id);
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    try {
      ws.close(code, reason);
    } catch {}
    await this.handleLeave(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.handleLeave(ws);
  }

  private async handleLeave(ws: WebSocket): Promise<void> {
    const att = ws.deserializeAttachment() as MemberAttachment | null;
    if (!att) return;
    const remaining = this.getSockets(att.id).filter((m) => m.data.name.length > 0);
    if (remaining.length === 0) {
      const nextMeta: RoomMeta = { ...this.meta, hostId: '', phase: 'waiting' };
      await this.ctx.storage.put('meta', nextMeta);
      this.meta = nextMeta;
      return;
    }
    if (this.meta.hostId === att.id) {
      const nextMeta: RoomMeta = { ...this.meta, hostId: remaining[0].data.id };
      await this.ctx.storage.put('meta', nextMeta);
      this.meta = nextMeta;
    }
    this.broadcast({ type: 'player-left', id: att.id }, att.id);
    this.broadcast({ type: 'room-state', room: this.buildRoomPayload(att.id) }, att.id);
  }
}
