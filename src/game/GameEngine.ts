import * as THREE from 'three';
import { ARENAS } from '../data/arenas.ts';
import { getPaintHex, randomBotCosmetics } from '../data/cosmetics.ts';
import { getCauseInfo } from '../data/weapons.ts';
import { NetClient } from '../net/NetClient.ts';
import type {
  AppScreen,
  ArenaDef,
  ArenaId,
  CosmeticLoadout,
  DeathOverlayInfo,
  GameMode,
  HudSnapshot,
  KartSyncState,
  MatchStanding,
  NetServerMessage,
  RoomStatePayload,
  SmashFeedEntry,
  TeamId,
  WeaponId,
} from '../types.ts';
import { getAssetStats } from './AssetLoader.ts';
import { AudioManager } from './AudioManager.ts';
import { BotAI } from './BotAI.ts';
import { CombatSystem } from './CombatSystem.ts';
import { KartEntity, KART_CONSTANTS, type KartInput } from './KartEntity.ts';
import { buildArenaWorld, buildShowcasePedestal, type ArenaBuildResult } from './MeshFactory.ts';
import { ModeManager } from './ModeManager.ts';
import { pointHitsSolid, sampleGround } from './Physics.ts';
import type { ProfileStore } from './ProfileStore.ts';
import { buildOutdoorEnvironment } from './SkyAndEnv.ts';

const MATCH_DURATION = 180;
const BOT_NAMES = ['Biscuit', 'Waffles', 'Turbo', 'Mochi', 'Pebble', 'Ziggy', 'Bumper'];

export interface MinimapFrame {
  halfW: number;
  halfD: number;
  karts: Array<{ x: number; z: number; color: string; isMe: boolean; alive: boolean; team: TeamId | null }>;
  boxes: Array<{ x: number; z: number }>;
  objectives: Array<{ x: number; z: number; color: string; kind: 'flag' | 'crown' | 'gem' }>;
}

declare global {
  interface Window {
    __qaRecorder?: {
      start: () => boolean;
      stopAndDownload: (filename?: string) => Promise<{ ok: boolean; bytes: number; mime: string }>;
      isRecording: () => boolean;
    };
    __qaState?: () => Record<string, unknown>;
    __qaGrantWeapon?: (w: WeaponId) => void;
    __qaTriggerRingOut?: () => void;
    __qaTriggerSmash?: () => void;
    __qaAssetStats?: () => { loaded: number; failed: number; keys: string[] };
  }
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private profile: ProfileStore;
  private audio: AudioManager;
  private net: NetClient;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;

  private screen: AppScreen = 'lobby';
  private arenaId: ArenaId = 'sunny-fort';
  private gameMode: GameMode = 'ffa';
  private arena: ArenaDef = ARENAS['sunny-fort'];
  private arenaVisual: ArenaBuildResult | null = null;
  private showcaseGroup: THREE.Group;
  private showcaseKart: KartEntity | null = null;
  private garageOpen = false;

  private combat: CombatSystem | null = null;
  private modeManager: ModeManager | null = null;
  private karts: KartEntity[] = [];
  private botAIs = new Map<string, BotAI>();
  private myKart: KartEntity | null = null;

  private isMultiplayer = false;
  private wasHost = false;
  private matchTimeRemaining = MATCH_DURATION;
  private lastShadowExtent = 0;
  private feed: SmashFeedEntry[] = [];
  private bannerText: string | null = null;
  private bannerSub: string | null = null;
  private bannerTone: 'smash' | 'streak' | 'medal' | 'info' = 'info';
  private bannerTimer = 0;
  private hitFlash = 0;
  private shakeAmount = 0;

  private heldKeys = new Set<string>();
  private touchInput: KartInput = { throttle: 0, steer: 0, drift: false, fire: false };
  private chargeRatio = 0;
  private wasCharging = false;
  private prevFireHeld = false;
  private camBank = 0;

  private rafId = 0;
  private lastTs = 0;
  private elapsed = 0;
  private netSendTimer = 0;
  private hudEmitTimer = 0;
  private exhaustTimer = 0;
  private fpsSamples = 60;
  private camPos = new THREE.Vector3(0, 14, -22);
  private camLook = new THREE.Vector3(0, 2, 0);

  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private lastRecorderMime = 'video/webm';

  onScreenChange?: (screen: AppScreen) => void;
  onHudUpdate?: (snap: HudSnapshot, minimap: MinimapFrame) => void;
  onRoomUpdate?: (room: RoomStatePayload | null, isHost: boolean, error?: string) => void;
  onMatchResults?: (
    standings: MatchStanding[],
    rewards: { xpEarned: number; coinsEarned: number; leveledUp: boolean },
    winnerLabel: string
  ) => void;

  constructor(canvas: HTMLCanvasElement, profile: ProfileStore) {
    this.canvas = canvas;
    this.profile = profile;
    this.audio = new AudioManager(profile.get().muted);
    this.net = new NetClient();

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.environmentIntensity = 0.78;
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 560);
    this.scene.environment = buildOutdoorEnvironment(this.renderer);

    // High-contrast sunlit daylight lighting for crisp dark shadows!
    const hemi = new THREE.HemisphereLight(0xbbe6ff, 0x457d34, 0.48);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff0c8, 2.1);
    this.sunLight.position.set(48, 74, 38);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 8;
    this.sunLight.shadow.camera.far = 210;
    const sc = 64;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.045;
    this.sunLight.shadow.radius = 2.2;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const fill = new THREE.DirectionalLight(0x9bd2ff, 0.28);
    fill.position.set(-48, 30, -52);
    this.scene.add(fill);

    this.showcaseGroup = new THREE.Group();
    this.showcaseGroup.add(buildShowcasePedestal());
    this.showcaseGroup.position.set(0, 4.85, 0);
    this.scene.add(this.showcaseGroup);

    this.loadArena(this.arenaId);
    this.rebuildShowcaseKart();
    this.wireNetworkCallbacks();
    this.bindEvents();
    this.exposeQaHooks();

    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private exposeQaHooks(): void {
    window.__qaRecorder = {
      start: () => {
        try {
          if (this.mediaRecorder && this.mediaRecorder.state === 'recording') return true;
          const stream = this.canvas.captureStream(24);
          const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
            ? 'video/webm;codecs=vp8'
            : 'video/webm';
          this.lastRecorderMime = mime;
          this.recordedChunks = [];
          const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
          rec.ondataavailable = (ev) => {
            if (ev.data.size > 0) this.recordedChunks.push(ev.data);
          };
          rec.start(250);
          this.mediaRecorder = rec;
          return true;
        } catch {
          return false;
        }
      },
      isRecording: () => this.mediaRecorder?.state === 'recording',
      stopAndDownload: (filename = 'qa-gameplay.webm') =>
        new Promise((resolve) => {
          const rec = this.mediaRecorder;
          if (!rec || rec.state !== 'recording') {
            resolve({ ok: false, bytes: 0, mime: this.lastRecorderMime });
            return;
          }
          rec.onstop = () => {
            const blob = new Blob(this.recordedChunks, { type: this.lastRecorderMime });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 4000);
            resolve({ ok: blob.size > 0, bytes: blob.size, mime: this.lastRecorderMime });
          };
          rec.stop();
        }),
    };

    window.__qaGrantWeapon = (w: WeaponId) => {
      this.myKart?.equipWeapon(w);
    };
    window.__qaTriggerRingOut = () => {
      if (this.myKart && this.combat) {
        this.combat.triggerRingOut(this.myKart, this.karts, this.elapsed);
      }
    };
    window.__qaTriggerSmash = () => {
      const target = this.karts.find((k) => k.isBot && k.alive);
      if (target && this.myKart && this.combat) {
        this.combat.applyDamage(target, this.myKart, 200, 'rockets', 0, 12, 0, this.elapsed);
      }
    };
    window.__qaAssetStats = () => getAssetStats();

    window.__qaState = () => {
      const botSpeeds = this.karts
        .filter((k) => k.isBot && k.alive)
        .map((b) => Math.round(Math.abs(b.speed) * 3.1));
      return {
        screen: this.screen,
        arena: this.arenaId,
        mode: this.gameMode,
        fps: Math.round(this.fpsSamples),
        glbLoaded: getAssetStats().loaded,
        timeRemaining: Math.round(this.matchTimeRemaining),
        myAlive: this.myKart?.alive ?? false,
        myHp: this.myKart?.hp ?? 0,
        mySpeedKmh: this.myKart ? Math.round(Math.abs(this.myKart.speed) * 3.1) : 0,
        myPos: this.myKart
          ? [Number(this.myKart.x.toFixed(1)), Number(this.myKart.y.toFixed(1)), Number(this.myKart.z.toFixed(1))]
          : null,
        myGrounded: this.myKart?.grounded ?? false,
        myOnIce: this.myKart?.onIce ?? false,
        myWeapon: this.myKart?.weapon ?? null,
        myWeaponArmed: this.myKart?.weaponArmed ?? false,
        myStarLeft: Number((this.myKart?.starLeft ?? 0).toFixed(2)),
        mySpikyLeft: Number((this.myKart?.spikyLeft ?? 0).toFixed(2)),
        myChargeRatio: Number(this.chargeRatio.toFixed(2)),
        myCarryingFlag: this.myKart?.carryingFlag ?? null,
        myHasCrown: this.myKart?.hasCrown ?? false,
        myGems: this.myKart?.gems ?? 0,
        mySmashes: this.myKart?.smashes ?? 0,
        myDeaths: this.myKart?.deaths ?? 0,
        botSpeeds,
        aliveCount: this.karts.filter((k) => k.alive).length,
      };
    };
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    const unlock = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private handleResize = (): void => {
    this.camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }
    this.heldKeys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.heldKeys.clear();
  };

  private wireNetworkCallbacks(): void {
    this.net.onWelcome = (_id, room) => {
      this.isMultiplayer = true;
      this.wasHost = this.net.isHost();
      this.arenaId = room.arenaId;
      this.gameMode = room.mode ?? 'ffa';
      this.loadArena(room.arenaId);
      this.setScreen('room-wait');
      this.onRoomUpdate?.(room, this.net.isHost());
    };
    this.net.onRoomState = (room) => {
      const nowHost = this.net.isHost();
      if (this.screen === 'playing' && !this.wasHost && nowHost) {
        // Host migration mid-match: take over simulating all AI bots seamlessly!
        for (const k of this.karts) {
          if (k.isBot) {
            k.isRemote = false;
            if (!this.botAIs.has(k.id)) this.botAIs.set(k.id, new BotAI());
          }
        }
      }
      this.wasHost = nowHost;
      if (room.arenaId !== this.arenaId && this.screen === 'room-wait') {
        this.arenaId = room.arenaId;
        this.loadArena(room.arenaId);
      }
      if (room.mode) this.gameMode = room.mode;
      if (room.phase === 'waiting' && this.screen !== 'lobby' && this.screen !== 'room-wait') {
        this.cleanupMatch();
        this.setScreen('room-wait');
      }
      this.onRoomUpdate?.(room, nowHost);
    };
    this.net.onMatchStarted = (room) => {
      this.startMultiplayerMatch(room);
    };
    this.net.onError = (msg) => {
      this.onRoomUpdate?.(this.net.room, this.net.isHost(), msg);
    };
    this.net.onDisconnect = () => {
      if (this.isMultiplayer) {
        this.isMultiplayer = false;
        this.cleanupMatch();
        this.setScreen('lobby');
        this.onRoomUpdate?.(null, false, 'Disconnected from room.');
      }
    };
    this.net.onMessage = (msg) => this.handleNetMessage(msg);
  }

  private setScreen(s: AppScreen): void {
    this.screen = s;
    this.showcaseGroup.visible = s === 'lobby' || s === 'room-wait';
    if (s === 'lobby' || s === 'room-wait' || s === 'results') {
      this.updateShadowTarget(0, this.showcaseGroup.position.y, 0, 26);
    }
    this.audio.updateEngine(0, false, false);
    this.onScreenChange?.(s);
  }

  getArenaId(): ArenaId {
    return this.arenaId;
  }

  getGameMode(): GameMode {
    return this.gameMode;
  }

  setArena(id: ArenaId): void {
    this.arenaId = id;
    this.loadArena(id);
    if (this.isMultiplayer && this.net.isHost()) {
      this.net.send({ type: 'update-settings', arenaId: id, mode: this.gameMode });
    }
  }

  setMode(mode: GameMode): void {
    this.gameMode = mode;
    if (this.isMultiplayer && this.net.isHost()) {
      this.net.send({ type: 'update-settings', arenaId: this.arenaId, mode });
    }
  }

  setGarageOpen(open: boolean): void {
    this.garageOpen = open;
  }

  setMuted(muted: boolean): void {
    this.profile.setMuted(muted);
    this.audio.setMuted(muted);
  }

  setTouchInput(input: Partial<KartInput>): void {
    this.touchInput = { ...this.touchInput, ...input };
  }

  refreshProfileCosmetics(): void {
    this.rebuildShowcaseKart();
    if (this.isMultiplayer && this.net.isConnected()) {
      const p = this.profile.get();
      this.net.send({ type: 'update-cosmetics', name: p.name, cosmetics: p.equipped });
    }
  }

  playPrizeSound(): void {
    this.audio.unlock();
    this.audio.playPrizeSpin();
  }

  private loadArena(id: ArenaId): void {
    if (this.arenaVisual) {
      this.arenaVisual.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (!obj.userData.sharedGeo) obj.geometry?.dispose();
          const m = obj.material;
          if (Array.isArray(m)) m.forEach((x) => x.dispose());
          else m.dispose();
        }
      });
      this.scene.remove(this.arenaVisual.group);
    }
    this.arena = ARENAS[id];
    this.scene.fog = new THREE.Fog(this.arena.fogColor, 125, 310);
    this.scene.background = new THREE.Color(this.arena.skyHorizon);
    this.arenaVisual = buildArenaWorld(this.arena);
    this.scene.add(this.arenaVisual.group);

    const centerH =
      this.arena.id === 'sunny-fort'
        ? 4.85
        : this.arena.id === 'speedway'
        ? 3.85
        : this.arena.id === 'sky-arena'
        ? 2.85
        : 0.08;
    this.showcaseGroup.position.set(0, centerH, 0);
    // Snap camera immediately on arena load so frame 0 never clips under terrain!
    if (this.screen === 'lobby' || this.screen === 'room-wait') {
      this.camera.position.set(0, centerH + 3.4, 8.8);
      this.camera.lookAt(0, centerH + 1.05, 0);
    }
    this.updateShadowTarget(0, centerH, 0, 26);
  }

  private updateShadowTarget(tx: number, ty: number, tz: number, halfExtent: number): void {
    const texel = (halfExtent * 2) / 2048;
    const sx = Math.round(tx / texel) * texel;
    const sz = Math.round(tz / texel) * texel;
    if (halfExtent !== this.lastShadowExtent) {
      this.lastShadowExtent = halfExtent;
      this.sunLight.shadow.camera.left = -halfExtent;
      this.sunLight.shadow.camera.right = halfExtent;
      this.sunLight.shadow.camera.top = halfExtent;
      this.sunLight.shadow.camera.bottom = -halfExtent;
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }
    this.sunLight.target.position.set(sx, ty, sz);
    this.sunLight.position.set(sx + 48, ty + 76, sz + 38);
  }

  private rebuildShowcaseKart(): void {
    if (this.showcaseKart) {
      this.showcaseGroup.remove(this.showcaseKart.rig.root);
    }
    const p = this.profile.get();
    this.showcaseKart = new KartEntity('showcase', p.name, p.equipped, {
      isMe: true,
      isBot: false,
      isRemote: false,
    });
    this.showcaseKart.rig.nameSprite.visible = false;
    this.showcaseKart.rig.hpBarBg.visible = false;
    this.showcaseKart.squash = 0.84;
    this.showcaseKart.rig.root.position.set(0, 0.04, 0);
    this.showcaseGroup.add(this.showcaseKart.rig.root);
  }

  startSoloMatch(): void {
    this.audio.unlock();
    this.isMultiplayer = false;
    if (this.net.isConnected()) this.net.disconnect(true);
    this.beginMatch(this.arenaId, this.gameMode, true, []);
  }

  createRoom(code: string): void {
    this.audio.unlock();
    const p = this.profile.get();
    this.net.connect(code, p.name, p.equipped, this.arenaId, this.gameMode);
  }

  joinRoom(code: string): void {
    this.audio.unlock();
    const p = this.profile.get();
    this.net.connect(code, p.name, p.equipped);
  }

  updateRoomSettings(arenaId: ArenaId, mode: GameMode, fillBots: boolean): void {
    if (this.isMultiplayer && this.net.isHost()) {
      this.arenaId = arenaId;
      this.gameMode = mode;
      this.loadArena(arenaId);
      this.net.send({ type: 'update-settings', arenaId, mode, fillBots });
    }
  }

  hostStartMatch(fillBots: boolean): void {
    if (this.isMultiplayer && this.net.isHost()) {
      this.net.send({ type: 'start-match', arenaId: this.arenaId, mode: this.gameMode, fillBots });
    }
  }

  leaveRoom(): void {
    this.isMultiplayer = false;
    this.net.disconnect(true);
    this.cleanupMatch();
    this.setScreen('lobby');
    this.onRoomUpdate?.(null, false);
  }

  returnToLobby(): void {
    this.cleanupMatch();
    if (this.isMultiplayer && this.net.isHost()) {
      this.net.send({ type: 'return-lobby' });
      this.setScreen('room-wait');
    } else if (this.isMultiplayer) {
      this.leaveRoom();
    } else {
      this.setScreen('lobby');
    }
  }

  playAgain(): void {
    if (this.isMultiplayer) {
      if (this.net.isHost() && this.net.room) {
        this.hostStartMatch(this.net.room.fillBots);
      } else {
        this.cleanupMatch();
        this.setScreen('room-wait');
      }
    } else {
      this.startSoloMatch();
    }
  }

  private startMultiplayerMatch(room: RoomStatePayload): void {
    this.isMultiplayer = true;
    this.arenaId = room.arenaId;
    this.gameMode = room.mode ?? 'ffa';
    this.beginMatch(room.arenaId, this.gameMode, room.fillBots, room.members);
  }

  private showBanner(title: string, sub: string | null, tone: 'smash' | 'streak' | 'medal' | 'info', dur = 2.0): void {
    this.bannerText = title;
    this.bannerSub = sub;
    this.bannerTone = tone;
    this.bannerTimer = dur;
  }

  private beginMatch(
    arenaId: ArenaId,
    mode: GameMode,
    fillBots: boolean,
    roomMembers: Array<{ id: string; name: string; cosmetics: CosmeticLoadout }>
  ): void {
    this.cleanupMatch();
    this.arenaId = arenaId;
    this.gameMode = mode;
    this.loadArena(arenaId);
    this.matchTimeRemaining = MATCH_DURATION;
    this.feed = [];
    this.hitFlash = 0;
    this.showBanner(
      mode === 'ctf' ? 'CAPTURE THE FLAG' : mode === 'hat' ? 'HAT HOLDER' : mode === 'gems' ? 'GEM COLLECTOR' : 'GO!',
      mode === 'ctf' ? 'Red vs Blue · First to 3 flags' : mode === 'hat' ? 'Claim the gold crown!' : mode === 'gems' ? 'Grab & hold crystal gems!' : null,
      'info',
      mode === 'ffa' ? 0.95 : 1.55
    );

    this.modeManager = new ModeManager(this.scene, this.arena, mode, this.audio);
    this.modeManager.onModeBanner = (t, s) => this.showBanner(t, s, 'medal', 2.2);
    this.modeManager.onEarlyWin = () => {
      const standings = this.getStandings();
      if (this.isMultiplayer) this.net.send({ type: 'match-end', standings });
      this.finishMatch(standings);
    };

    this.combat = new CombatSystem(this.scene, this.arena, this.audio);
    this.combat.onFeed = (entry, medal) => {
      this.feed = [entry, ...this.feed].slice(0, 4);
      if (medal) this.showBanner(medal.title, medal.sub, medal.tone, 2.2);
    };
    this.combat.onKartSmashed = (victim) => {
      this.modeManager?.onKartSmashed(victim);
    };
    this.combat.onShake = (amt) => {
      this.shakeAmount = Math.max(this.shakeAmount, amt);
    };
    this.combat.onHitFlash = () => {
      this.hitFlash = 0.72;
    };
    this.combat.onBoxPickup = (boxIndex, pickerId) => {
      if (this.isMultiplayer) this.net.send({ type: 'box-pickup', boxIndex, pickerId });
    };
    this.combat.onFireBroadcast = (ownerId, weapon, x, y, z, yaw, speed, seq, vy) => {
      if (this.isMultiplayer) this.net.send({ type: 'fire', ownerId, weapon, x, y, z, yaw, speed, seq, vy });
    };
    this.combat.onHitBroadcast = (victimId, attackerId, damage, weapon, kx, ky, kz) => {
      if (this.isMultiplayer) this.net.send({ type: 'hit', victimId, attackerId, damage, weapon, kx, ky, kz });
    };
    this.combat.onLocalSmash = (attackerId, victimId, weapon) => {
      if (this.isMultiplayer) this.net.send({ type: 'smash', attackerId, victimId, weapon });
    };

    const p = this.profile.get();
    const myId = this.isMultiplayer && this.net.yourId ? this.net.yourId : 'local-me';
    let idx = 0;

    const addKart = (kart: KartEntity) => {
      const team = kart.team;
      let sp = this.arena.spawns[idx % this.arena.spawns.length];
      if (mode === 'ctf' && team) {
        const base = team === 'red' ? this.arena.ctfBases.red : this.arena.ctfBases.blue;
        const sideOffset = ((idx % 4) - 1.5) * 8;
        sp = { x: base.x + (team === 'red' ? 10 : -10), y: base.y, z: base.z + sideOffset, yaw: team === 'red' ? Math.PI / 2 : -Math.PI / 2 };
      }
      idx++;
      kart.spawnAt(sp.x, sp.y, sp.z, sp.yaw);
      this.scene.add(kart.rig.root);
      this.karts.push(kart);
    };

    if (this.isMultiplayer && roomMembers.length > 0) {
      roomMembers.forEach((m, mi) => {
        const isMe = m.id === myId;
        const team: TeamId | null = mode === 'ctf' ? (mi % 2 === 0 ? 'red' : 'blue') : null;
        const kart = new KartEntity(m.id, m.name, m.cosmetics, { isMe, isBot: false, isRemote: !isMe, team });
        addKart(kart);
        if (isMe) this.myKart = kart;
      });
    } else {
      const me = new KartEntity(myId, p.name, p.equipped, {
        isMe: true,
        isBot: false,
        isRemote: false,
        team: mode === 'ctf' ? 'red' : null,
      });
      addKart(me);
      this.myKart = me;
    }

    const isBotHost = !this.isMultiplayer || this.net.isHost();
    if (fillBots) {
      const needed = Math.max(0, 8 - this.karts.length);
      for (let i = 0; i < needed; i++) {
        const bId = `bot-${i}`;
        const team: TeamId | null = mode === 'ctf' ? (this.karts.length % 2 === 0 ? 'red' : 'blue') : null;
        const bot = new KartEntity(bId, BOT_NAMES[i % BOT_NAMES.length], randomBotCosmetics(i + 1), {
          isMe: false,
          isBot: true,
          isRemote: !isBotHost,
          team,
        });
        addKart(bot);
        if (isBotHost) this.botAIs.set(bId, new BotAI());
      }
    }

    if (this.myKart) {
      this.camPos.set(
        this.myKart.x - Math.sin(this.myKart.yaw) * 10.6,
        this.myKart.y + 6.2,
        this.myKart.z - Math.cos(this.myKart.yaw) * 10.6
      );
      this.camLook.set(
        this.myKart.x + Math.sin(this.myKart.yaw) * 4.6,
        this.myKart.y + 1.85,
        this.myKart.z + Math.cos(this.myKart.yaw) * 4.6
      );
    }

    this.setScreen('playing');
    this.emitHud();
  }

  private cleanupMatch(): void {
    this.combat?.clear();
    this.combat = null;
    this.modeManager?.clear();
    this.modeManager = null;
    for (const k of this.karts) this.scene.remove(k.rig.root);
    this.karts = [];
    this.botAIs.clear();
    this.myKart = null;
    this.heldKeys.clear();
    this.audio.updateEngine(0, false, false);
  }

  private handleNetMessage(msg: NetServerMessage): void {
    if (msg.type === 'player-left') {
      const idx = this.karts.findIndex((k) => k.id === msg.id);
      if (idx >= 0) {
        const leftKart = this.karts[idx];
        this.modeManager?.onKartSmashed(leftKart);
        this.scene.remove(leftKart.rig.root);
        this.karts.splice(idx, 1);
      }
      return;
    }
    if (this.screen !== 'playing' || !this.combat) return;

    if (msg.type === 'state') {
      const k = this.karts.find((item) => item.id === msg.state.id);
      if (k && k.isRemote) k.applySyncState(msg.state, this.net.isHost());
    } else if (msg.type === 'bots-state' && !this.net.isHost()) {
      this.matchTimeRemaining = msg.timeRemaining;
      for (const bState of msg.bots) {
        const k = this.karts.find((item) => item.id === bState.id);
        if (k && k.isRemote) k.applySyncState(bState, false);
      }
    } else if (msg.type === 'mode-state' && !this.net.isHost()) {
      this.modeManager?.applySyncPayload(msg.payload, this.karts);
    } else if (msg.type === 'fire') {
      if (msg.weapon === 'star' || msg.weapon === 'spiky') {
        const owner = this.karts.find((k) => k.id === msg.ownerId);
        if (owner) {
          owner.weapon = msg.weapon;
          owner.weaponArmed = true;
          owner.activateBuffWeapon();
        }
      } else {
        this.combat.spawnProjectile(msg.ownerId, msg.weapon, msg.x, msg.y, msg.z, msg.yaw, msg.speed, true, msg.vy);
      }
    } else if (msg.type === 'box-pickup') {
      this.combat.markBoxPicked(msg.boxIndex);
    } else if (msg.type === 'hit') {
      const victim = this.karts.find((k) => k.id === msg.victimId);
      const attacker = this.karts.find((k) => k.id === msg.attackerId) ?? null;
      if (victim) {
        this.combat.applyDamage(victim, attacker, msg.damage, msg.weapon, msg.kx, msg.ky, msg.kz, this.elapsed, true);
      }
    } else if (msg.type === 'match-end') {
      this.finishMatch(msg.standings);
    }
  }

  private readLocalInput(): KartInput {
    let throttle = this.touchInput.throttle;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) throttle = 1;
    else if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) throttle = -1;

    let steer = this.touchInput.steer;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) steer = -1;
    else if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) steer = 1;

    const drift =
      this.touchInput.drift ||
      this.heldKeys.has('ShiftLeft') ||
      this.heldKeys.has('ShiftRight') ||
      this.heldKeys.has('KeyE');
    const fire = this.touchInput.fire || this.heldKeys.has('Space') || this.heldKeys.has('KeyF');

    return { throttle, steer, drift, fire };
  }

  private getStandings(): MatchStanding[] {
    return [...this.karts]
      .sort((a, b) => {
        if (this.gameMode === 'hat' || this.gameMode === 'gems') {
          if (b.modeScore !== a.modeScore) return b.modeScore - a.modeScore;
        }
        if (b.smashes !== a.smashes) return b.smashes - a.smashes;
        return a.deaths - b.deaths;
      })
      .map((k) => ({
        id: k.id,
        name: k.name,
        smashes: k.smashes,
        deaths: k.deaths,
        modeScore: this.gameMode === 'ffa' ? k.smashes : k.modeScore,
        team: k.team,
        isPlayer: k.isMe,
        isBot: k.isBot,
        color: getPaintHex(k.cosmetics.paint),
        driver: k.cosmetics.driver,
      }));
  }

  private finishMatch(overrideStandings?: MatchStanding[]): void {
    const standings = overrideStandings ?? this.getStandings();
    const myRank = Math.max(1, standings.findIndex((s) => s.id === this.myKart?.id) + 1);
    const mySmashes = this.myKart?.smashes ?? 0;
    const myDeaths = this.myKart?.deaths ?? 0;
    const rewards = this.profile.recordMatch(myRank, mySmashes, myDeaths);
    let winnerLabel = standings[0] ? `${standings[0].name} Wins!` : 'Match Finished';
    if (this.gameMode === 'ctf' && this.modeManager) {
      winnerLabel =
        this.modeManager.redScore > this.modeManager.blueScore
          ? `Red Team Wins (${this.modeManager.redScore}-${this.modeManager.blueScore})`
          : this.modeManager.blueScore > this.modeManager.redScore
          ? `Blue Team Wins (${this.modeManager.blueScore}-${this.modeManager.redScore})`
          : `Draw (${this.modeManager.redScore}-${this.modeManager.blueScore})`;
    }
    this.audio.updateEngine(0, false, false);
    this.audio.playSmash();
    this.setScreen('results');
    this.onMatchResults?.(standings, rewards, winnerLabel);
  }

  private emitHud(): void {
    if (!this.myKart || !this.combat) return;

    let deathOverlay: DeathOverlayInfo | null = null;
    if (!this.myKart.alive) {
      const killer = this.myKart.lastKillerId
        ? this.karts.find((k) => k.id === this.myKart?.lastKillerId)
        : null;
      const cause = this.myKart.lastKillerWeapon;
      const info = getCauseInfo(cause);
      const isSelfKill = !killer || killer.id === this.myKart.id;
      deathOverlay = {
        killerName: !isSelfKill ? killer.name : cause === 'ringout' ? 'The Clouds' : 'Your Own Blast',
        weapon: cause,
        quip: info.deathQuip,
        respawnLeft: Math.max(0, this.myKart.respawnTimer),
        respawnTotal: KART_CONSTANTS.respawnTime,
      };
    }

    const snap: HudSnapshot = {
      timeRemaining: Math.max(0, this.matchTimeRemaining),
      myHp: Math.ceil(this.myKart.hp),
      myMaxHp: KART_CONSTANTS.maxHp,
      mySmashes: this.myKart.smashes,
      myDeaths: this.myKart.deaths,
      myWeapon: this.myKart.weapon,
      myWeaponArmed: this.myKart.weaponArmed,
      myAmmo: this.myKart.ammo,
      myWeaponTimeLeft: this.myKart.weaponTimeLeft,
      myWeaponMaxTime: this.myKart.weaponMaxTime,
      myChargeRatio: this.chargeRatio,
      driftLevel: this.myKart.driftLevel,
      onIce: this.myKart.onIce,
      respawnLeft: this.myKart.alive ? 0 : Math.max(0, this.myKart.respawnTimer),
      speedKmh: Math.round(Math.abs(this.myKart.speed) * 3.1),
      standings: this.getStandings().slice(0, 5),
      feed: this.feed,
      bannerText: this.bannerTimer > 0 ? this.bannerText : null,
      bannerSub: this.bannerTimer > 0 ? this.bannerSub : null,
      bannerTone: this.bannerTone,
      hitFlash: this.hitFlash,
      roomCode: this.isMultiplayer && this.net.room ? this.net.room.code : null,
      playerCount: this.karts.length,
      deathOverlay,
      modeHud: {
        mode: this.gameMode,
        redScore: this.modeManager?.redScore ?? 0,
        blueScore: this.modeManager?.blueScore ?? 0,
        carryingFlag: this.myKart.carryingFlag,
        crownHolderName: this.modeManager?.getCrownHolderName(this.karts) ?? null,
        myTeam: this.myKart.team,
        myScore: this.gameMode === 'ffa' ? this.myKart.smashes : this.myKart.modeScore,
        scoreLabel:
          this.gameMode === 'hat' ? 'pts' : this.gameMode === 'gems' ? 'gems' : this.gameMode === 'ctf' ? 'caps' : 'smashes',
      },
    };

    const minimap: MinimapFrame = {
      halfW: this.arena.halfW,
      halfD: this.arena.halfD,
      karts: this.karts.map((k) => ({
        x: k.x,
        z: k.z,
        color: getPaintHex(k.cosmetics.paint),
        isMe: k.isMe,
        alive: k.alive,
        team: k.team,
      })),
      boxes: this.combat.getAvailableBoxPositions().map((b) => ({ x: b.x, z: b.z })),
      objectives: this.modeManager?.getObjectiveMinimapMarkers(this.karts) ?? [],
    };
    this.onHudUpdate?.(snap, minimap);
  }

  private loop = (ts: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.elapsed += dt;
    this.fpsSamples = this.fpsSamples * 0.92 + (1 / dt) * 0.08;

    if (this.arenaVisual) {
      this.arenaVisual.clouds.rotation.y += dt * 0.012;
      for (const bt of this.arenaVisual.boostTextures) bt.offset.x -= dt * 1.4;
      this.arenaVisual.flags.forEach((f, i) => {
        f.rotation.y = Math.sin(this.elapsed * 3.2 + i) * 0.22;
      });
    }

    if (this.screen === 'lobby' || this.screen === 'room-wait' || this.screen === 'results') {
      const drawerOpen = this.garageOpen || this.screen === 'room-wait';
      const basePos = this.showcaseGroup.position;
      const isNarrow = window.innerWidth < 760;
      const targetAngle =
        this.arena.id === 'speedway' ? -0.45 + Math.sin(this.elapsed * 0.22) * 0.2 : this.elapsed * 0.26;
      const dist = isNarrow ? 10.6 : drawerOpen ? 9.6 : 8.8;
      const camH = isNarrow ? 3.9 : 3.4;

      const camSpot = new THREE.Vector3(
        basePos.x + Math.sin(targetAngle) * dist,
        basePos.y + camH,
        basePos.z + Math.cos(targetAngle) * dist
      );
      const lookSpot = new THREE.Vector3(basePos.x, basePos.y + (isNarrow ? 0.6 : 1.05), basePos.z);

      if (drawerOpen && !isNarrow) {
        const forward = new THREE.Vector3().subVectors(lookSpot, camSpot).normalize();
        const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
        lookSpot.addScaledVector(right, 2.35);
        camSpot.addScaledVector(right, 1.9);
      }

      this.camera.fov += (55 - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
      this.camera.position.lerp(camSpot, Math.min(1, dt * 4.5));
      this.camera.lookAt(lookSpot);
      if (this.showcaseKart) {
        this.showcaseKart.rig.root.rotation.y =
          this.arena.id === 'speedway' ? Math.PI * 0.2 + this.elapsed * 0.35 : -this.elapsed * 0.32;
        this.showcaseKart.syncMesh(dt);
      }
      this.renderer.render(this.scene, this.camera);
      return;
    }

    const canDecideHits = !this.isMultiplayer || this.net.isHost();
    if (canDecideHits) {
      this.matchTimeRemaining -= dt;
      if (this.matchTimeRemaining <= 0) {
        this.matchTimeRemaining = 0;
        const standings = this.getStandings();
        if (this.isMultiplayer) this.net.send({ type: 'match-end', standings });
        this.finishMatch(standings);
        return;
      }
    }

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt * 2.8);
    if (this.shakeAmount > 0) this.shakeAmount = Math.max(0, this.shakeAmount - dt * 4.5);
    this.exhaustTimer += dt;

    const availableBoxes = this.combat?.getAvailableBoxPositions() ?? [];
    for (const k of this.karts) {
      if (k.isRemote) {
        k.applyRemoteInterpolation(dt);
        k.syncMesh(dt);
        k.rig.hpBarBg.quaternion.copy(this.camera.quaternion);
        continue;
      }

      if (!k.alive) {
        k.respawnTimer -= dt;
        if (k.respawnTimer <= 0) {
          let sp = this.arena.spawns[Math.floor(Math.random() * this.arena.spawns.length)];
          if (this.gameMode === 'ctf' && k.team) {
            const base = k.team === 'red' ? this.arena.ctfBases.red : this.arena.ctfBases.blue;
            sp = {
              x: base.x + (k.team === 'red' ? 12 : -12),
              y: base.y,
              z: base.z + (Math.random() - 0.5) * 16,
              yaw: k.team === 'red' ? Math.PI / 2 : -Math.PI / 2,
            };
          }
          k.spawnAt(sp.x, sp.y, sp.z, sp.yaw);
        }
        continue;
      }

      const objTarget = k.isBot ? this.modeManager?.getBotObjective(k, this.karts) ?? null : null;
      const input = k.isMe
        ? this.readLocalInput()
        : this.botAIs.get(k.id)?.computeInput(dt, k, this.karts, availableBoxes, this.arena, objTarget) ?? {
            throttle: 0,
            steer: 0,
            drift: false,
            fire: false,
          };

      const step = k.stepPhysics(dt, input, this.arena);
      if (step.fellIntoVoid && this.combat) {
        this.combat.triggerRingOut(k, this.karts, this.elapsed);
        continue;
      }
      if (step.justBoosted && k.isMe) this.audio.playBoost();
      if (step.justLanded && this.combat) this.combat.emitLandingDust(k.x, k.y, k.z);
      if (step.driftSparks && this.combat && Math.random() < 0.72) this.combat.emitDriftSparks(k);
      if (step.iceSpray && this.combat && Math.random() < 0.55) this.combat.emitIceSpray(k);
      if (this.exhaustTimer > 0.14 && Math.abs(k.speed) > 8 && k.grounded && this.combat && Math.random() < 0.4) {
        this.combat.emitExhaustPuff(k);
      }

      // Hold-to-charge catapult for player's Lob-Grenuke (supports quick-tap + hold during cooldown)!
      if (k.isMe && this.combat) {
        if (k.weapon === 'grenuke' && k.carryingFlag === null) {
          if (input.fire) {
            this.wasCharging = true;
            this.chargeRatio = Math.min(1, this.chargeRatio + dt * 0.95);
          } else if (this.wasCharging && k.weaponCooldown <= 0) {
            this.combat.fireFromKart(k, true, Math.max(0.08, this.chargeRatio));
            this.wasCharging = false;
            this.chargeRatio = 0;
          }
          this.combat.updateChargeArc(k, this.wasCharging ? this.chargeRatio : 0);
        } else {
          this.wasCharging = false;
          this.chargeRatio = 0;
          this.combat.updateChargeArc(null, 0);
          if (input.fire) this.combat.fireFromKart(k, true, 0);
        }
        this.prevFireHeld = input.fire;
      } else if (input.fire && this.combat) {
        this.combat.fireFromKart(k, true, 0.35);
      }

      k.syncMesh(dt);
      k.rig.hpBarBg.quaternion.copy(this.camera.quaternion);
    }
    if (this.exhaustTimer > 0.14) this.exhaustTimer = 0;
    void this.prevFireHeld;

    this.combat?.update(dt, this.elapsed, this.karts, canDecideHits);
    this.modeManager?.update(dt, this.elapsed, this.karts, canDecideHits);

    // Camera: Follow player OR smooth Kill-Cam toward killer! + dynamic shadow frustum!
    if (this.myKart) {
      this.audio.updateEngine(
        Math.abs(this.myKart.speed) / KART_CONSTANTS.topSpeed,
        this.myKart.driftDir !== 0 || this.myKart.onIce,
        this.myKart.alive
      );

      this.updateShadowTarget(this.myKart.x, this.myKart.y, this.myKart.z, 58);

      const targetFov = this.myKart.boostTimer > 0 ? 66 : 58 + Math.min(4.5, Math.abs(this.myKart.speed) * 0.12);
      const fovDiff = targetFov - this.camera.fov;
      if (Math.abs(fovDiff) > 0.05) {
        this.camera.fov += fovDiff * Math.min(1, dt * 6);
        this.camera.updateProjectionMatrix();
      }

      if (!this.myKart.alive) {
        // Kill-Cam smoothly tracks killer (clamped cleanly inside arena walls!)
        const killer = this.myKart.lastKillerId
          ? this.karts.find((k) => k.id === this.myKart?.lastKillerId && k.alive)
          : null;
        const focusX = killer ? killer.x : this.myKart.x;
        const focusY = killer ? killer.y + 1.5 : Math.max(0, this.myKart.y) + 1.5;
        const focusZ = killer ? killer.z : this.myKart.z;
        let kcX = focusX + Math.sin(this.elapsed * 0.65) * 14;
        let kcZ = focusZ + Math.cos(this.elapsed * 0.65) * 14;
        if (!this.arena.openVoid) {
          kcX = Math.max(-this.arena.halfW + 3, Math.min(this.arena.halfW - 3, kcX));
          kcZ = Math.max(-this.arena.halfD + 3, Math.min(this.arena.halfD - 3, kcZ));
        }
        const kcG = sampleGround(this.arena, kcX, kcZ, focusY + 12).y;
        const desiredCam = new THREE.Vector3(kcX, Math.max(kcG + 4.2, focusY + 7.5), kcZ);
        this.camPos.lerp(desiredCam, Math.min(1, dt * 4.2));
        this.camLook.lerp(new THREE.Vector3(focusX, focusY, focusZ), Math.min(1, dt * 6));
      } else {
        // Closer, punchy Smash Karts chase camera with wall/obstacle pullback!
        const fx = Math.sin(this.myKart.yaw);
        const fz = Math.cos(this.myKart.yaw);
        const camDist = this.myKart.boostTimer > 0 ? 12.2 : 10.6;
        let desiredX = this.myKart.x - fx * camDist;
        let desiredZ = this.myKart.z - fz * camDist;
        if (!this.arena.openVoid) {
          desiredX = Math.max(-this.arena.halfW + 2.5, Math.min(this.arena.halfW - 2.5, desiredX));
          desiredZ = Math.max(-this.arena.halfD + 2.5, Math.min(this.arena.halfD - 2.5, desiredZ));
        }
        // Pull camera slightly closer if an obstacle blocks the sightline behind kart
        for (const frac of [0.55, 0.78]) {
          const px = this.myKart.x - fx * camDist * frac;
          const pz = this.myKart.z - fz * camDist * frac;
          if (pointHitsSolid(this.arena, px, this.myKart.y + 3.2, pz, 0.8, true)) {
            desiredX = this.myKart.x - fx * camDist * Math.max(0.42, frac - 0.14);
            desiredZ = this.myKart.z - fz * camDist * Math.max(0.42, frac - 0.14);
            break;
          }
        }
        const gAtCam = sampleGround(this.arena, desiredX, desiredZ, this.myKart.y + 10).y;
        const desiredY = Math.max(gAtCam + 3.2, this.myKart.y + 6.2);

        this.camPos.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), Math.min(1, dt * 7.2));
        this.camLook.lerp(
          new THREE.Vector3(this.myKart.x + fx * 4.6, this.myKart.y + 1.85, this.myKart.z + fz * 4.6),
          Math.min(1, dt * 11)
        );
      }

      const sx = (Math.random() - 0.5) * this.shakeAmount;
      const sy = (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
      this.camera.lookAt(this.camLook);
      this.camBank += (-this.myKart.steer * 0.032 * Math.min(1, Math.abs(this.myKart.speed) / 18) - this.camBank) * Math.min(1, dt * 8);
      this.camera.rotation.z += this.camBank;
    }

    if (this.isMultiplayer && this.net.isConnected()) {
      this.netSendTimer += dt;
      if (this.netSendTimer >= 0.05) {
        this.netSendTimer = 0;
        if (this.myKart) this.net.send({ type: 'state', state: this.myKart.toSyncState() });
        if (this.net.isHost()) {
          const bots: KartSyncState[] = this.karts.filter((k) => k.isBot).map((b) => b.toSyncState());
          this.net.send({ type: 'bots-state', bots, timeRemaining: this.matchTimeRemaining });
          if (this.modeManager) {
            this.net.send({ type: 'mode-state', payload: this.modeManager.toSyncPayload(this.karts) });
          }
        }
      }
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.065) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    this.renderer.render(this.scene, this.camera);
  };

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.net.disconnect(true);
    this.audio.dispose();
    this.renderer.dispose();
  }
}
