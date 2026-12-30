import express from 'express';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

type MapId = 'shroomland' | 'woodlands' | 'green_isles' | 'winter' | 'island';
const ALL_MAPS: MapId[] = ['shroomland', 'woodlands', 'green_isles', 'winter', 'island'];

interface PlayerRecord {
  id: string;
  name: string;
  skin: string;
  level: number;
  slotIndex: number;
  voteMapId: MapId | null;
  ws: WebSocket;
}

interface RoomRecord {
  code: string;
  name: string;
  status: 'lobby' | 'voting' | 'playing';
  hostId: string;
  players: PlayerRecord[];
  voteEndsAt: number | null;
  voteTimer: ReturnType<typeof setTimeout> | null;
  selectedMapId: MapId | null;
  seed: number;
  alliances: Array<{ aId: string; bId: string }>;
  pendingAlliance: { fromId: string; toId: string; fromName: string } | null;
}

const rooms = new Map<string, RoomRecord>();
const clientRoom = new Map<string, string>();
let nextClientSeq = 1;

function makeCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(out) ? makeCode() : out;
}

function sendJson(ws: WebSocket, data: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function getRoomSummaryList() {
  return Array.from(rooms.values())
    .filter((r) => r.players.length > 0 && r.status !== 'playing')
    .map((r) => ({
      code: r.code,
      name: r.name,
      playerCount: r.players.length,
      maxPlayers: 6,
      status: r.status,
      mapId: r.selectedMapId,
    }));
}

function serializeRoom(r: RoomRecord) {
  const voteCounts: Record<string, number> = {};
  for (const m of ALL_MAPS) voteCounts[m] = 0;
  for (const p of r.players) {
    if (p.voteMapId) voteCounts[p.voteMapId] = (voteCounts[p.voteMapId] ?? 0) + 1;
  }
  return {
    code: r.code,
    name: r.name,
    status: r.status,
    hostId: r.hostId,
    players: r.players.map((p) => ({
      id: p.id,
      name: p.name,
      skin: p.skin,
      level: p.level,
      slotIndex: p.slotIndex,
      voteMapId: p.voteMapId,
      isHost: p.id === r.hostId,
    })),
    voteCounts,
    voteEndsAt: r.voteEndsAt,
    selectedMapId: r.selectedMapId,
    seed: r.seed,
    alliances: r.alliances,
    pendingAlliance: r.pendingAlliance,
  };
}

function broadcastRoom(r: RoomRecord): void {
  const payload = { type: 'room_state', room: serializeRoom(r) };
  for (const p of r.players) sendJson(p.ws, payload);
}

function broadcastRoomList(wss: WebSocketServer): void {
  const payload = { type: 'rooms', rooms: getRoomSummaryList() };
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) sendJson(client, payload);
  }
}

function finalizeMapVote(r: RoomRecord, wss: WebSocketServer): void {
  if (r.voteTimer) {
    clearTimeout(r.voteTimer);
    r.voteTimer = null;
  }
  if (r.status === 'playing' || r.players.length === 0) return;

  const counts = new Map<MapId, number>();
  for (const p of r.players) {
    if (p.voteMapId) counts.set(p.voteMapId, (counts.get(p.voteMapId) ?? 0) + 1);
  }
  let bestCount = -1;
  let winners: MapId[] = [];
  for (const m of ALL_MAPS) {
    const c = counts.get(m) ?? 0;
    if (c > bestCount) {
      bestCount = c;
      winners = [m];
    } else if (c === bestCount) {
      winners.push(m);
    }
  }
  const chosen = bestCount > 0 ? winners[Math.floor(Math.random() * winners.length)] : ALL_MAPS[Math.floor(Math.random() * ALL_MAPS.length)];
  r.selectedMapId = chosen;
  r.status = 'playing';
  r.voteEndsAt = null;
  r.seed = Math.floor(1000 + Math.random() * 8999);
  const serialized = serializeRoom(r);
  for (const p of r.players) {
    sendJson(p.ws, {
      type: 'match_started',
      mapId: chosen,
      seed: r.seed,
      slotIndex: p.slotIndex,
      room: serialized,
    });
  }
  broadcastRoomList(wss);
}

function removeClientFromRoom(clientId: string, wss: WebSocketServer): void {
  const code = clientRoom.get(clientId);
  if (!code) return;
  clientRoom.delete(clientId);
  const r = rooms.get(code);
  if (!r) return;
  r.players = r.players.filter((p) => p.id !== clientId);
  r.alliances = r.alliances.filter((a) => a.aId !== clientId && a.bId !== clientId);
  if (r.pendingAlliance && (r.pendingAlliance.fromId === clientId || r.pendingAlliance.toId === clientId)) {
    r.pendingAlliance = null;
  }
  if (r.players.length === 0) {
    if (r.voteTimer) clearTimeout(r.voteTimer);
    rooms.delete(code);
  } else {
    if (r.hostId === clientId) r.hostId = r.players[0].id;
    broadcastRoom(r);
  }
  broadcastRoomList(wss);
}

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientId = `p_${nextClientSeq++}`;
    sendJson(ws, { type: 'connected', clientId });
    sendJson(ws, { type: 'rooms', rooms: getRoomSummaryList() });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');
      if (type === 'list_rooms') {
        sendJson(ws, { type: 'rooms', rooms: getRoomSummaryList() });
        return;
      }

      if (type === 'create_room') {
        removeClientFromRoom(clientId, wss);
        const pInfo = (msg.player || {}) as { name?: string; skin?: string; level?: number };
        const code = makeCode();
        const name = String(msg.roomName || `${pInfo.name || 'Komutan'}'ın Odası`).slice(0, 32);
        const room: RoomRecord = {
          code,
          name,
          status: 'lobby',
          hostId: clientId,
          players: [
            {
              id: clientId,
              name: String(pInfo.name || 'Komutan').slice(0, 18),
              skin: String(pInfo.skin || 'royal_blue'),
              level: Number(pInfo.level || 1),
              slotIndex: 0,
              voteMapId: null,
              ws,
            },
          ],
          voteEndsAt: null,
          voteTimer: null,
          selectedMapId: null,
          seed: Math.floor(1000 + Math.random() * 8999),
          alliances: [],
          pendingAlliance: null,
        };
        rooms.set(code, room);
        clientRoom.set(clientId, code);
        broadcastRoom(room);
        broadcastRoomList(wss);
        return;
      }

      if (type === 'join_room') {
        const code = String(msg.code || '').toUpperCase().trim();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'error', message: 'Oda bulunamadı.' });
          return;
        }
        if (room.players.length >= 6) {
          sendJson(ws, { type: 'error', message: 'Oda dolu (maksimum 6 oyuncu).' });
          return;
        }
        if (room.status === 'playing') {
          sendJson(ws, { type: 'error', message: 'Bu odada maç çoktan başladı.' });
          return;
        }
        removeClientFromRoom(clientId, wss);
        const pInfo = (msg.player || {}) as { name?: string; skin?: string; level?: number };
        const usedSlots = new Set(room.players.map((p) => p.slotIndex));
        let slotIndex = 0;
        while (usedSlots.has(slotIndex) && slotIndex < 6) slotIndex += 1;
        room.players.push({
          id: clientId,
          name: String(pInfo.name || 'Komutan').slice(0, 18),
          skin: String(pInfo.skin || 'royal_blue'),
          level: Number(pInfo.level || 1),
          slotIndex,
          voteMapId: null,
          ws,
        });
        clientRoom.set(clientId, code);
        broadcastRoom(room);
        broadcastRoomList(wss);
        return;
      }

      if (type === 'leave_room') {
        removeClientFromRoom(clientId, wss);
        return;
      }

      const code = clientRoom.get(clientId);
      const room = code ? rooms.get(code) : undefined;
      if (!room) return;

      if (type === 'start_voting' && room.hostId === clientId && room.status === 'lobby') {
        room.status = 'voting';
        room.voteEndsAt = Date.now() + 25_000;
        room.voteTimer = setTimeout(() => finalizeMapVote(room, wss), 25_000);
        broadcastRoom(room);
        broadcastRoomList(wss);
        return;
      }

      if (type === 'vote_map' && (room.status === 'voting' || room.status === 'lobby')) {
        const mapId = String(msg.mapId || '') as MapId;
        if (!ALL_MAPS.includes(mapId)) return;
        const player = room.players.find((p) => p.id === clientId);
        if (!player) return;
        player.voteMapId = mapId;
        broadcastRoom(room);
        // If everyone has voted during voting phase, launch promptly!
        if (room.status === 'voting' && room.players.every((p) => p.voteMapId !== null)) {
          finalizeMapVote(room, wss);
        }
        return;
      }

      if (type === 'start_match' && room.hostId === clientId && room.status !== 'playing') {
        finalizeMapVote(room, wss);
        return;
      }

      if (type === 'game_action' && room.status === 'playing') {
        const sender = room.players.find((p) => p.id === clientId);
        if (!sender) return;
        const payload = {
          type: 'peer_action',
          fromId: clientId,
          slotIndex: sender.slotIndex,
          action: msg.action ?? {},
        };
        for (const p of room.players) {
          if (p.id !== clientId) sendJson(p.ws, payload);
        }
        return;
      }

      if (type === 'alliance_propose') {
        const toId = String(msg.toId || '');
        const sender = room.players.find((p) => p.id === clientId);
        const target = room.players.find((p) => p.id === toId);
        if (!sender || !target || sender.id === target.id) return;
        room.pendingAlliance = { fromId: sender.id, toId: target.id, fromName: sender.name };
        broadcastRoom(room);
        return;
      }

      if (type === 'alliance_respond') {
        const accept = Boolean(msg.accept);
        if (room.pendingAlliance && room.pendingAlliance.toId === clientId) {
          if (accept) {
            room.alliances.push({ aId: room.pendingAlliance.fromId, bId: room.pendingAlliance.toId });
          }
          room.pendingAlliance = null;
          broadcastRoom(room);
        }
        return;
      }

      if (type === 'send_gold') {
        const toId = String(msg.toId || '');
        const amount = Math.max(0, Math.min(5000, Math.floor(Number(msg.amount || 0))));
        const sender = room.players.find((p) => p.id === clientId);
        const target = room.players.find((p) => p.id === toId);
        if (!sender || !target || amount <= 0) return;
        sendJson(target.ws, { type: 'gold_received', fromName: sender.name, amount });
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(clientId, wss);
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Kale Hakimiyeti sunucusu http://localhost:${PORT} adresinde hazır`);
  });
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
