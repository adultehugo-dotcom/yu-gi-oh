import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  activateMillenniumPower,
  advancePhase,
  createInitialDuelState,
  declareAttack,
  detachXyzMaterial,
  endTurn,
  playSpellOrTrap,
  projectDuelStateForGuest,
  resolveChainResponse,
  specialSummonFromExtraDeck,
  summonMonster,
  toggleMonsterPosition,
} from './src/game/duelEngine';
import { ArenaSkinId, DuelState, MillenniumPowerId } from './src/game/types';
import {
  runDeckSynergyMatch,
  runSmartCardSearch,
  runTacticalWebResearch,
} from './src/server/aiDeckEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// In-memory LRU cache & in-flight deduplication for official & community Yu-Gi-Oh! cropped card artwork
const cardArtCache = new Map<string, { buf: Buffer; contentType: string }>();
const cardArtInFlight = new Map<string, Promise<{ buf: Buffer; contentType: string } | null>>();
const fanCardArtCache = new Map<string, { buf: Buffer; contentType: string }>();
const fanCardArtInFlight = new Map<string, Promise<{ buf: Buffer; contentType: string } | null>>();
const MAX_ART_CACHE = 400;

// 100% Real Internet-Sourced Yu-Gi-Oh! card illustrations for the 10 FanCards (zero AI-generated local files)
const FANCARD_WEB_ART_MAP: Record<string, string> = {
  fan_chronos_dragon: 'https://images.ygoprodeck.com/images/cards_cropped/34408491.jpg',
  fan_pharaoh_shadow: 'https://images.ygoprodeck.com/images/cards_cropped/21208154.jpg',
  fan_cyber_valkyrie: 'https://images.ygoprodeck.com/images/cards_cropped/77625948.jpg',
  fan_kuriboh_emperor: 'https://images.ygoprodeck.com/images/cards_cropped/10000030.jpg',
  fan_exodia_necros_prime: 'https://images.ygoprodeck.com/images/cards_cropped/13893596.jpg',
  fan_crimson_nova_wyvern: 'https://images.ygoprodeck.com/images/cards_cropped/19959742.jpg',
  fan_astral_knight: 'https://images.ygoprodeck.com/images/cards_cropped/97268402.jpg',
  fan_eclipse_leviathan: 'https://images.ygoprodeck.com/images/cards_cropped/10000040.jpg',
  fan_sanctuary_eternity: 'https://images.ygoprodeck.com/images/cards_cropped/48130397.jpg',
  fan_mirror_of_destiny: 'https://images.ygoprodeck.com/images/cards_cropped/64631466.jpg',
};

// Verified royalty-free non-brass electronic soundtracks & realistic physical card/energy SFX web assets (100% zero trumpets/horns)
const AUDIO_ASSET_MAP: Record<string, string> = {
  music_menu: 'https://assets.mixkit.co/music/1020/1020.mp3',
  music_player_turn: 'https://assets.mixkit.co/music/689/689.mp3',
  music_opponent_turn: 'https://assets.mixkit.co/music/670/670.mp3',
  music_calm: 'https://assets.mixkit.co/music/614/614.mp3',
  music_battle: 'https://assets.mixkit.co/music/678/678.mp3',
  music_clutch: 'https://assets.mixkit.co/music/225/225.mp3',
  music_epic_colosseum: 'https://assets.mixkit.co/music/689/689.mp3',
  music_epic_overdrive: 'https://assets.mixkit.co/music/678/678.mp3',
  music_epic_shadow: 'https://assets.mixkit.co/music/670/670.mp3',
  music_epic_gods: 'https://assets.mixkit.co/music/225/225.mp3',
  music_epic_kaiba: 'https://assets.mixkit.co/music/615/615.mp3',
  music_epic_apocalypse: 'https://assets.mixkit.co/music/628/628.mp3',
  sfx_mob_counter_tick: 'https://assets.mixkit.co/active_storage/sfx/2579/2579-preview.mp3',
  sfx_ui_click: 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3',
  sfx_turn_shift: 'https://assets.mixkit.co/active_storage/sfx/1492/1492-preview.mp3',
  sfx_zipper: 'https://assets.mixkit.co/active_storage/sfx/2153/2153-preview.mp3',
  sfx_power_up: 'https://assets.mixkit.co/active_storage/sfx/2121/2121-preview.mp3',
  sfx_pack_tear: 'https://assets.mixkit.co/active_storage/sfx/2153/2153-preview.mp3',
  sfx_card_slam: 'https://assets.mixkit.co/active_storage/sfx/2770/2770-preview.mp3',
  sfx_clash: 'https://assets.mixkit.co/active_storage/sfx/2771/2771-preview.mp3',
  sfx_heavy_punch: 'https://assets.mixkit.co/active_storage/sfx/2780/2780-preview.mp3',
  sfx_lp_tick: 'https://assets.mixkit.co/active_storage/sfx/2579/2579-preview.mp3',
  sfx_sword: 'https://assets.mixkit.co/active_storage/sfx/1485/1485-preview.mp3',
  sfx_explosion: 'https://assets.mixkit.co/active_storage/sfx/2782/2782-preview.mp3',
  sfx_lightning: 'https://assets.mixkit.co/active_storage/sfx/1704/1704-preview.mp3',
  sfx_glass: 'https://assets.mixkit.co/active_storage/sfx/759/759-preview.mp3',
  sfx_magic: 'https://assets.mixkit.co/active_storage/sfx/2350/2350-preview.mp3',
  sfx_laser: 'https://assets.mixkit.co/active_storage/sfx/1287/1287-preview.mp3',
  sfx_cinematic_hit: 'https://assets.mixkit.co/active_storage/sfx/1492/1492-preview.mp3',
  sfx_card_flip: 'https://assets.mixkit.co/active_storage/sfx/3175/3175-preview.mp3',
  sfx_card_draw: 'https://assets.mixkit.co/active_storage/sfx/2002/2002-preview.mp3',
  sfx_trap_alert: 'https://assets.mixkit.co/active_storage/sfx/1714/1714-preview.mp3',
  sfx_pack_boom: 'https://assets.mixkit.co/active_storage/sfx/1688/1688-preview.mp3',
  sfx_victory: 'https://assets.mixkit.co/active_storage/sfx/2638/2638-preview.mp3',
  sfx_defeat: 'https://assets.mixkit.co/active_storage/sfx/1688/1688-preview.mp3',
  sfx_crystal_chime: 'https://assets.mixkit.co/active_storage/sfx/2350/2350-preview.mp3',
  sfx_critical_beep: 'https://assets.mixkit.co/active_storage/sfx/2580/2580-preview.mp3',
  sfx_mystic_rumble: 'https://assets.mixkit.co/active_storage/sfx/1688/1688-preview.mp3',
  sfx_card_slide: 'https://assets.mixkit.co/active_storage/sfx/2003/2003-preview.mp3',
  sfx_electric_surge: 'https://assets.mixkit.co/active_storage/sfx/1714/1714-preview.mp3',
  sfx_holo_curtain: 'https://assets.mixkit.co/active_storage/sfx/2580/2580-preview.mp3',
  sfx_lightning_blast: 'https://assets.mixkit.co/active_storage/sfx/2601/2601-preview.mp3',
  sfx_magic_sweep: 'https://assets.mixkit.co/active_storage/sfx/2638/2638-preview.mp3',
};
const audioAssetCache = new Map<string, { buf: Buffer; contentType: string }>();

interface ConnectedClient {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
  playerName: string;
  deck: string[];
  extraDeck: string[];
  arenaSkin: ArenaSkinId;
}

interface MultiplayerRoom {
  roomCode: string;
  hostId: string;
  guestId: string | null;
  hostName: string;
  createdAt: number;
  state: DuelState | null;
}

const clients = new Map<string, ConnectedClient>();
const rooms = new Map<string, MultiplayerRoom>();
let quickMatchQueue: string[] = [];
let clientSeq = 1;

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `DUEL-${suffix}`;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getOpenRoomsList() {
  return Array.from(rooms.values())
    .filter((r) => r.guestId === null && r.state === null)
    .map((r) => ({
      roomCode: r.roomCode,
      hostName: r.hostName,
      playersCount: 1,
      createdAt: r.createdAt,
    }));
}

function broadcastOpenRooms(): void {
  const openRooms = getOpenRoomsList();
  for (const c of clients.values()) {
    sendJson(c.ws, { type: 'ROOMS_UPDATE', openRooms });
  }
}

function projectStateForClient(state: DuelState, isHost: boolean): DuelState {
  if (isHost) return state;
  return projectDuelStateForGuest(state);
}

function startRoomDuel(room: MultiplayerRoom): void {
  const host = clients.get(room.hostId);
  const guest = room.guestId ? clients.get(room.guestId) : undefined;
  if (!host || !guest) return;

  room.state = createInitialDuelState({
    playerName: host.playerName,
    playerDeck: host.deck,
    playerExtraDeck: host.extraDeck,
    opponentName: guest.playerName,
    opponentTitle: 'Duelliste en Ligne',
    opponentDeck: guest.deck,
    opponentExtraDeck: guest.extraDeck,
    mode: 'MULTIPLAYER',
    arenaSkin: host.arenaSkin,
  });

  sendJson(host.ws, {
    type: 'DUEL_START',
    roomCode: room.roomCode,
    state: projectStateForClient(room.state, true),
  });
  sendJson(guest.ws, {
    type: 'DUEL_START',
    roomCode: room.roomCode,
    state: projectStateForClient(room.state, false),
  });
  broadcastOpenRooms();
}

function broadcastRoomState(room: MultiplayerRoom): void {
  if (!room.state) return;
  const host = clients.get(room.hostId);
  const guest = room.guestId ? clients.get(room.guestId) : undefined;
  if (host) {
    sendJson(host.ws, {
      type: 'DUEL_STATE',
      roomCode: room.roomCode,
      state: projectStateForClient(room.state, true),
    });
  }
  if (guest) {
    sendJson(guest.ws, {
      type: 'DUEL_STATE',
      roomCode: room.roomCode,
      state: projectStateForClient(room.state, false),
    });
  }
}

async function bootstrap() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      connectedPlayers: clients.size,
      activeRooms: rooms.size,
      cachedCardArts: cardArtCache.size,
      cachedFanCardArts: fanCardArtCache.size,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    });
  });

  // =========================================================================
  // SERVER-SIDE GEMINI AI ROUTES (gemini-embedding-2 & gemini-4-hydrogen)
  // =========================================================================
  app.post('/api/ai/smart-search', async (req, res) => {
    try {
      const { query, imageBase64, imageMimeType, topK } = req.body ?? {};
      const result = await runSmartCardSearch({
        query,
        imageBase64,
        imageMimeType,
        topK,
      });
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erreur lors de la recherche sémantique Gemini.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/deck-synergy', async (req, res) => {
    try {
      const deckCardIds = Array.isArray(req.body?.deckCardIds)
        ? (req.body.deckCardIds as string[])
        : [];
      const topK = typeof req.body?.topK === 'number' ? req.body.topK : 8;
      const result = await runDeckSynergyMatch(deckCardIds, topK);
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erreur lors du calcul des synergies de deck.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/meta-research', async (req, res) => {
    try {
      const topic = String(req.body?.topic ?? '');
      const activeDeckIds = Array.isArray(req.body?.activeDeckIds)
        ? (req.body.activeDeckIds as string[])
        : [];
      const result = await runTacticalWebResearch({ topic, activeDeckIds });
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erreur lors de la recherche Web stratégique Gemini.';
      res.status(500).json({ error: message });
    }
  });

  /**
   * Same-origin caching proxy for real Internet-sourced FanCard illustrations.
   */
  app.get('/api/fancard-art/:cardId', async (req, res) => {
    const cardId = String(req.params.cardId ?? '').trim();
    const upstreamUrl = FANCARD_WEB_ART_MAP[cardId];
    if (!upstreamUrl) {
      res.status(404).send('Unknown FanCard ID');
      return;
    }

    const cached = fanCardArtCache.get(cardId);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached.buf);
      return;
    }

    let pending = fanCardArtInFlight.get(cardId);
    if (!pending) {
      pending = (async () => {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 9000);
          const upstream = await fetch(upstreamUrl, {
            signal: controller.signal,
            headers: { 'User-Agent': 'YuGiOhHoloNexus/3.0' },
          });
          clearTimeout(timeout);
          if (!upstream.ok) return null;
          const arrayBuf = await upstream.arrayBuffer();
          const buf = Buffer.from(arrayBuf);
          const contentType = upstream.headers.get('content-type') || 'image/jpeg';
          fanCardArtCache.set(cardId, { buf, contentType });
          return { buf, contentType };
        } catch {
          return null;
        } finally {
          fanCardArtInFlight.delete(cardId);
        }
      })();
      fanCardArtInFlight.set(cardId, pending);
    }

    const result = await pending;
    if (!result) {
      res.status(502).send('FanCard web artwork fetch failed');
      return;
    }

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(result.buf);
  });

  /**
   * Same-origin caching proxy for real official Yu-Gi-Oh! cropped card illustrations.
   * Avoids CORS issues so artwork can be rendered cleanly both in 2D cards and 3D Three.js textures.
   */
  app.get('/api/card-art/:passcode', async (req, res) => {
    const passcode = String(req.params.passcode ?? '').trim();
    if (!/^\d{4,10}$/.test(passcode)) {
      res.status(400).send('Invalid card passcode');
      return;
    }

    const cached = cardArtCache.get(passcode);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached.buf);
      return;
    }

    let pending = cardArtInFlight.get(passcode);
    if (!pending) {
      pending = (async () => {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 9000);
          const upstream = await fetch(
            `https://images.ygoprodeck.com/images/cards_cropped/${passcode}.jpg`,
            {
              signal: controller.signal,
              headers: { 'User-Agent': 'YuGiOhHoloNexus/3.0' },
            }
          );
          clearTimeout(timeout);

          if (!upstream.ok) return null;

          const arrayBuf = await upstream.arrayBuffer();
          const buf = Buffer.from(arrayBuf);
          const contentType = upstream.headers.get('content-type') || 'image/jpeg';

          if (cardArtCache.size >= MAX_ART_CACHE) {
            const firstKey = cardArtCache.keys().next().value;
            if (firstKey) cardArtCache.delete(firstKey);
          }
          cardArtCache.set(passcode, { buf, contentType });
          return { buf, contentType };
        } catch {
          return null;
        } finally {
          cardArtInFlight.delete(passcode);
        }
      })();
      cardArtInFlight.set(passcode, pending);
    }

    const result = await pending;
    if (!result) {
      res.status(502).send('Card artwork fetch failed');
      return;
    }

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(result.buf);
  });

  /**
   * Same-origin caching proxy for verified royalty-free orchestral music & realistic SFX assets.
   * Supports HTTP Range requests so HTML5 Audio streams smoothly without CORS issues.
   */
  app.get('/api/audio-asset/:soundKey', async (req, res) => {
    const soundKey = String(req.params.soundKey ?? '').trim();
    const upstreamUrl = AUDIO_ASSET_MAP[soundKey];
    if (!upstreamUrl) {
      res.status(404).send('Unknown audio asset');
      return;
    }

    const sendAudioBuffer = (buf: Buffer, contentType: string) => {
      res.setHeader('Content-Type', contentType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      const rangeHeader = req.headers.range;
      if (rangeHeader && rangeHeader.startsWith('bytes=')) {
        const [startStr, endStr] = rangeHeader.replace('bytes=', '').split('-');
        const start = Number.parseInt(startStr, 10) || 0;
        const end = endStr ? Math.min(buf.length - 1, Number.parseInt(endStr, 10)) : buf.length - 1;
        if (start >= 0 && start <= end && end < buf.length) {
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${buf.length}`);
          res.setHeader('Content-Length', String(end - start + 1));
          res.send(buf.subarray(start, end + 1));
          return;
        }
      }
      res.setHeader('Content-Length', String(buf.length));
      res.send(buf);
    };

    const cached = audioAssetCache.get(soundKey);
    if (cached) {
      sendAudioBuffer(cached.buf, cached.contentType);
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      const upstream = await fetch(upstreamUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'YuGiOhHoloNexus/3.0' },
      });
      clearTimeout(timeout);

      if (!upstream.ok) {
        res.status(502).send('Upstream audio unavailable');
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
      audioAssetCache.set(soundKey, { buf, contentType });
      sendAudioBuffer(buf, contentType);
    } catch {
      res.status(502).send('Audio fetch failed');
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const id = `duelist_${clientSeq++}`;
    const client: ConnectedClient = {
      id,
      ws,
      roomCode: null,
      playerName: 'Duelliste',
      deck: [],
      extraDeck: [],
      arenaSkin: 'millennium_gold',
    };
    clients.set(id, client);

    sendJson(ws, {
      type: 'CONNECTED',
      clientId: id,
      openRooms: getOpenRoomsList(),
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type ?? '');

      if (type === 'CREATE_ROOM') {
        client.playerName = String(msg.playerName ?? msg.name ?? 'Duelliste').slice(0, 24);
        client.deck = Array.isArray(msg.deck) ? (msg.deck as string[]) : [];
        client.extraDeck = Array.isArray(msg.extraDeck) ? (msg.extraDeck as string[]) : [];
        client.arenaSkin = (msg.arenaSkin as ArenaSkinId) ?? 'millennium_gold';

        const roomCode = generateRoomCode();
        rooms.set(roomCode, {
          roomCode,
          hostId: id,
          guestId: null,
          hostName: client.playerName,
          createdAt: Date.now(),
          state: null,
        });
        client.roomCode = roomCode;
        sendJson(ws, { type: 'ROOM_CREATED', roomCode, code: roomCode });
        broadcastOpenRooms();
        return;
      }

      if (type === 'JOIN_ROOM') {
        const roomCode = String(msg.roomCode ?? msg.code ?? '').trim().toUpperCase();
        const room = rooms.get(roomCode);
        if (!room) {
          sendJson(ws, { type: 'ERROR', message: `Salon "${roomCode}" introuvable.` });
          return;
        }
        if (room.guestId !== null || room.hostId === id) {
          sendJson(ws, { type: 'ERROR', message: 'Ce salon est déjà complet ou est le vôtre.' });
          return;
        }
        client.playerName = String(msg.playerName ?? msg.name ?? 'Duelliste').slice(0, 24);
        client.deck = Array.isArray(msg.deck) ? (msg.deck as string[]) : [];
        client.extraDeck = Array.isArray(msg.extraDeck) ? (msg.extraDeck as string[]) : [];
        client.arenaSkin = (msg.arenaSkin as ArenaSkinId) ?? 'millennium_gold';
        client.roomCode = roomCode;
        room.guestId = id;
        startRoomDuel(room);
        return;
      }

      if (type === 'QUICK_MATCH') {
        client.playerName = String(msg.playerName ?? msg.name ?? 'Duelliste').slice(0, 24);
        client.deck = Array.isArray(msg.deck) ? (msg.deck as string[]) : [];
        client.extraDeck = Array.isArray(msg.extraDeck) ? (msg.extraDeck as string[]) : [];
        client.arenaSkin = (msg.arenaSkin as ArenaSkinId) ?? 'millennium_gold';

        quickMatchQueue = quickMatchQueue.filter((qid) => qid !== id && clients.has(qid));
        if (quickMatchQueue.length > 0) {
          const opponentId = quickMatchQueue.shift()!;
          const opponent = clients.get(opponentId);
          if (opponent) {
            const roomCode = generateRoomCode();
            const room: MultiplayerRoom = {
              roomCode,
              hostId: opponentId,
              guestId: id,
              hostName: opponent.playerName,
              createdAt: Date.now(),
              state: null,
            };
            rooms.set(roomCode, room);
            opponent.roomCode = roomCode;
            client.roomCode = roomCode;
            startRoomDuel(room);
            return;
          }
        }

        quickMatchQueue.push(id);
        sendJson(ws, { type: 'MATCH_QUEUED', position: quickMatchQueue.length });
        return;
      }

      if (type === 'DUEL_ACTION' || type === 'ACTION') {
        if (!client.roomCode) return;
        const room = rooms.get(client.roomCode);
        if (!room || !room.state) return;

        const who: 'player' | 'opponent' = room.hostId === id ? 'player' : 'opponent';
        const action = (msg.action ?? {}) as Record<string, unknown>;
        const actionType = String(action.type ?? '');

        let next = room.state;
        if (actionType === 'SUMMON') {
          next = summonMonster(
            room.state,
            who,
            String(action.handInstanceId ?? ''),
            action.position === 'DEF' ? 'DEF' : 'ATK',
            Boolean(action.faceDown),
            Array.isArray(action.tributeSlotIndices) ? (action.tributeSlotIndices as number[]) : [],
            typeof action.preferredZoneIndex === 'number' ? action.preferredZoneIndex : undefined
          );
        } else if (actionType === 'PLAY_SPELL_TRAP') {
          next = playSpellOrTrap(
            room.state,
            who,
            String(action.handInstanceId ?? ''),
            Boolean(action.setFaceDown),
            typeof action.preferredZoneIndex === 'number' ? action.preferredZoneIndex : undefined
          );
        } else if (actionType === 'EXTRA_SUMMON') {
          next = specialSummonFromExtraDeck(
            room.state,
            who,
            String(action.extraInstanceId ?? ''),
            typeof action.preferredZoneIndex === 'number' ? action.preferredZoneIndex : undefined
          );
        } else if (actionType === 'DETACH_XYZ') {
          next = detachXyzMaterial(room.state, who, Number(action.slotIndex ?? 0));
        } else if (actionType === 'MILLENNIUM_POWER') {
          const powerId: MillenniumPowerId =
            action.powerId === 'SOLID_VISION_OVERDRIVE'
              ? 'SOLID_VISION_OVERDRIVE'
              : 'DESTINY_DRAW';
          next = activateMillenniumPower(
            room.state,
            who,
            powerId,
            typeof action.preferredCardId === 'string' ? action.preferredCardId : undefined
          );
        } else if (actionType === 'RESOLVE_CHAIN') {
          next = resolveChainResponse(
            room.state,
            typeof action.trapSlotIndex === 'number' ? action.trapSlotIndex : null
          );
        } else if (actionType === 'TOGGLE_POS') {
          next = toggleMonsterPosition(room.state, who, Number(action.slotIndex ?? 0));
        } else if (actionType === 'ATTACK') {
          const target =
            action.targetSlotIdx === 'DIRECT' ? 'DIRECT' : Number(action.targetSlotIdx ?? 0);
          next = declareAttack(room.state, who, Number(action.attackerSlotIdx ?? 0), target);
        } else if (actionType === 'ADVANCE_PHASE' && room.state.activePlayer === who) {
          next = advancePhase(room.state);
        } else if (actionType === 'END_TURN' && room.state.activePlayer === who) {
          next = endTurn(room.state);
        }

        if (next !== room.state) {
          room.state = next;
          broadcastRoomState(room);
        }
      }
    });

    ws.on('close', () => {
      clients.delete(id);
      quickMatchQueue = quickMatchQueue.filter((qid) => qid !== id);
      if (client.roomCode) {
        const room = rooms.get(client.roomCode);
        if (room) {
          const otherId = room.hostId === id ? room.guestId : room.hostId;
          if (otherId) {
            const other = clients.get(otherId);
            if (other) {
              other.roomCode = null;
              sendJson(other.ws, {
                type: 'OPPONENT_LEFT',
                message: 'Votre adversaire s’est déconnecté.',
              });
            }
          }
          rooms.delete(client.roomCode);
          broadcastOpenRooms();
        }
      }
    });
  });

  const fs = await import('fs');
  const zlib = await import('zlib');
  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const gzipCache = new Map<string, Buffer>();

  // Iframe-friendly headers for AI Studio mobile & desktop preview (including Brave Shields)
  app.use((_req, res, next) => {
    res.removeHeader('X-Frame-Options');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  });

  // Serve /src/assets directly for plain image requests, but NEVER intercept Vite module imports (?import/?url/?raw/?inline)
  const srcAssetsDir = path.resolve(__dirname, 'src/assets');
  if (fs.existsSync(srcAssetsDir)) {
    const assetsStatic = express.static(srcAssetsDir, {
      maxAge: '7d',
    });
    app.use('/src/assets', (req, res, next) => {
      if (
        'import' in req.query ||
        'url' in req.query ||
        'raw' in req.query ||
        'inline' in req.query
      ) {
        next();
        return;
      }
      assetsStatic(req, res, next);
    });
  }

  if (fs.existsSync(distIndex)) {
    // Serve gzip-compressed JS/CSS bundles from dist/ so mobile 5G preview loads in ~300 KB (3 requests total)
    // instead of 55+ unbundled Vite dev requests that trigger Cloud Run rate limits
    app.get('/assets/:file', (req, res, next) => {
      const fileName = path.basename(String(req.params.file ?? ''));
      const fullPath = path.join(distDir, 'assets', fileName);
      if (!fs.existsSync(fullPath)) {
        next();
        return;
      }
      const ext = path.extname(fileName).toLowerCase();
      if (ext === '.js' || ext === '.css') {
        const contentType =
          ext === '.js' ? 'application/javascript; charset=utf-8' : 'text/css; charset=utf-8';
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('Vary', 'Accept-Encoding');

        const acceptEncoding = String(req.headers['accept-encoding'] ?? '');
        if (acceptEncoding.includes('gzip')) {
          let compressed = gzipCache.get(fullPath);
          if (!compressed) {
            const raw = fs.readFileSync(fullPath);
            compressed = zlib.gzipSync(raw, { level: 6 });
            gzipCache.set(fullPath, compressed);
          }
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Content-Length', String(compressed.length));
          res.send(compressed);
          return;
        }
      }
      next();
    });

    app.use(
      express.static(distDir, {
        maxAge: '1h',
      })
    );

    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(distIndex);
    });
  } else if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, watch: null },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Yu-Gi-Oh! Holo-Nexus server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap();
