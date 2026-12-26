import http from 'node:http';
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.RELAY_PORT || 8787);
const MAX_MEMBERS = 8;
const VALID_ARENAS = new Set(['sunny-fort', 'speedway', 'snowpark', 'sky-arena']);
const VALID_MODES = new Set(['ffa', 'ctf', 'hat', 'gems']);

const rooms = new Map();

function sanitizeCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

function getOrCreateRoom(code) {
  let room = rooms.get(code);
  if (!room) {
    room = {
      code,
      hostId: '',
      arenaId: 'sunny-fort',
      mode: 'ffa',
      fillBots: true,
      phase: 'waiting',
      members: new Map(),
    };
    rooms.set(code, room);
  }
  return room;
}

function serializeRoom(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    arenaId: room.arenaId,
    mode: room.mode,
    fillBots: room.fillBots,
    phase: room.phase,
    startedAt: room.startedAt,
    members: Array.from(room.members.values()).map((m) => ({
      id: m.id,
      name: m.name,
      cosmetics: m.cosmetics,
      isHost: m.id === room.hostId,
    })),
  };
}

function sendJson(ws, payload) {
  if (ws.readyState === 1) ws.send(JSON.stringify(payload));
}

function broadcast(room, payload, excludeId = null) {
  const raw = JSON.stringify(payload);
  for (const [id, m] of room.members) {
    if (excludeId && id === excludeId) continue;
    if (m.ws.readyState === 1) m.ws.send(raw);
  }
}

const server = http.createServer((req, res) => {
  if (req.url === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, mode: 'local-relay', activeRooms: rooms.size }));
    return;
  }
  res.writeHead(404);
  res.end('Not found');
});

const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const url = new URL(request.url || '/', `http://127.0.0.1:${PORT}`);
  const match = url.pathname.match(/^\/ws\/room\/([A-Za-z0-9_-]+)/);
  if (!match) {
    socket.destroy();
    return;
  }
  const code = sanitizeCode(match[1]);
  if (code.length < 3) {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, code);
  });
});

wss.on('connection', (ws, code) => {
  const room = getOrCreateRoom(code);
  const memberId = `p-${crypto.randomBytes(4).toString('hex')}`;
  let joined = false;

  ws.on('message', (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }

    if (msg.type === 'join') {
      if (room.members.size >= MAX_MEMBERS && !room.members.has(memberId)) {
        sendJson(ws, { type: 'error', message: 'Room is full (8/8 players).' });
        ws.close();
        return;
      }
      if (room.members.size === 0) {
        room.hostId = memberId;
        if (VALID_ARENAS.has(msg.arenaId)) room.arenaId = msg.arenaId;
        if (VALID_MODES.has(msg.mode)) room.mode = msg.mode;
        room.phase = 'waiting';
      }
      room.members.set(memberId, {
        id: memberId,
        name: String(msg.name || 'Racer').slice(0, 14),
        cosmetics: msg.cosmetics,
        ws,
      });
      joined = true;
      sendJson(ws, { type: 'welcome', yourId: memberId, room: serializeRoom(room) });
      broadcast(room, { type: 'room-state', room: serializeRoom(room) }, memberId);
      return;
    }

    if (!joined) return;

    if (msg.type === 'update-cosmetics') {
      const m = room.members.get(memberId);
      if (m) {
        m.name = String(msg.name || m.name).slice(0, 14);
        m.cosmetics = msg.cosmetics;
        broadcast(room, { type: 'room-state', room: serializeRoom(room) });
      }
      return;
    }

    if (msg.type === 'update-settings' && memberId === room.hostId) {
      if (VALID_ARENAS.has(msg.arenaId)) room.arenaId = msg.arenaId;
      if (VALID_MODES.has(msg.mode)) room.mode = msg.mode;
      if (typeof msg.fillBots === 'boolean') room.fillBots = msg.fillBots;
      broadcast(room, { type: 'room-state', room: serializeRoom(room) });
      return;
    }

    if (msg.type === 'start-match' && memberId === room.hostId) {
      if (VALID_ARENAS.has(msg.arenaId)) room.arenaId = msg.arenaId;
      if (VALID_MODES.has(msg.mode)) room.mode = msg.mode;
      if (typeof msg.fillBots === 'boolean') room.fillBots = msg.fillBots;
      room.phase = 'playing';
      room.startedAt = Date.now();
      broadcast(room, { type: 'match-started', room: serializeRoom(room), startTime: room.startedAt });
      return;
    }

    if (msg.type === 'return-lobby' && memberId === room.hostId) {
      room.phase = 'waiting';
      broadcast(room, { type: 'room-state', room: serializeRoom(room) });
      return;
    }

    if (
      msg.type === 'state' ||
      msg.type === 'bots-state' ||
      msg.type === 'mode-state' ||
      msg.type === 'fire' ||
      msg.type === 'hit' ||
      msg.type === 'smash' ||
      msg.type === 'box-pickup' ||
      msg.type === 'match-end'
    ) {
      broadcast(room, msg, memberId);
    }
  });

  ws.on('close', () => {
    if (!joined) return;
    room.members.delete(memberId);
    if (room.members.size === 0) {
      rooms.delete(code);
      return;
    }
    if (room.hostId === memberId) {
      room.hostId = room.members.keys().next().value;
    }
    broadcast(room, { type: 'player-left', id: memberId });
    broadcast(room, { type: 'room-state', room: serializeRoom(room) });
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[relay] Local WebSocket room relay listening on http://127.0.0.1:${PORT}`);
});
