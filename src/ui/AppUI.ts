import { ARENA_LIST, GAME_MODES } from '../data/arenas.ts';
import { CHASSIS_LIST, DRIVERS, getPaintHex, HATS, PAINTS, PRIZE_COST, WHEELS } from '../data/cosmetics.ts';
import { WEAPONS } from '../data/weapons.ts';
import type { GameEngine, MinimapFrame } from '../game/GameEngine.ts';
import { xpForNextLevel, type ProfileStore } from '../game/ProfileStore.ts';
import type { BeforeInstallPromptEvent } from '../main.ts';
import { generateRoomCode } from '../net/NetClient.ts';
import type {
  AppScreen,
  ArenaId,
  CosmeticItem,
  CosmeticLoadout,
  GameMode,
  HudSnapshot,
  KillCause,
  MatchStanding,
  RoomStatePayload,
} from '../types.ts';

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function weaponIconSvg(weapon: KillCause | null, size = 38): string {
  if (!weapon) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none"><rect x="6" y="6" width="24" height="24" rx="6" fill="#fff" fill-opacity="0.28" stroke="#fff" stroke-width="2.5"/><text x="18" y="24" text-anchor="middle" fill="#fff" font-size="18" font-weight="900">?</text></svg>`;
  }
  if (weapon === 'rockets') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 40 40"><path d="M20 4 L29 18 L24 18 L24 31 L16 31 L16 18 L11 18 Z" fill="#F04E4E" stroke="#1B2432" stroke-width="2.5"/><rect x="15" y="28" width="10" height="6" rx="2" fill="#F7BE26" stroke="#1B2432" stroke-width="2"/></svg>`;
  }
  if (weapon === 'mg') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 40 40"><rect x="6" y="15" width="28" height="10" rx="3" fill="#F7BE26" stroke="#1B2432" stroke-width="2.5"/><circle cx="32" cy="20" r="3" fill="#1B2432"/><rect x="10" y="24" width="7" height="10" rx="2" fill="#5A677A" stroke="#1B2432" stroke-width="2"/></svg>`;
  }
  if (weapon === 'nuke') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 40 40"><circle cx="20" cy="22" r="11" fill="#3D4657" stroke="#1B2432" stroke-width="2.5"/><path d="M13 13 L27 13 L24 8 L16 8 Z" fill="#F7BE26" stroke="#1B2432" stroke-width="2"/><circle cx="20" cy="22" r="4" fill="#F7BE26"/></svg>`;
  }
  if (weapon === 'grenuke') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 40 40"><circle cx="20" cy="23" r="10" fill="#47BA45" stroke="#1B2432" stroke-width="2.5"/><rect x="16" y="8" width="8" height="6" rx="2" fill="#3D4657" stroke="#1B2432" stroke-width="2"/></svg>`;
  }
  if (weapon === 'spiky') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 40 40"><polygon points="20,4 24,13 34,11 28,20 34,29 24,27 20,36 16,27 6,29 12,20 6,11 16,13" fill="#5A677A" stroke="#1B2432" stroke-width="2.5"/><circle cx="20" cy="20" r="5" fill="#F04E4E" stroke="#1B2432" stroke-width="2"/></svg>`;
  }
  if (weapon === 'star') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 40 40"><polygon points="20,4 25,14 36,16 28,24 30,35 20,29 10,35 12,24 4,16 15,14" fill="#F7BE26" stroke="#1B2432" stroke-width="2.5"/></svg>`;
  }
  if (weapon === 'ringout') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 40 40"><path d="M10 26 Q20 6 30 26" fill="none" stroke="#36A3F7" stroke-width="4" stroke-linecap="round"/><circle cx="20" cy="26" r="5" fill="#F7BE26" stroke="#1B2432" stroke-width="2"/></svg>`;
  }
  if (weapon === 'ram') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 40 40"><polygon points="6,20 18,10 18,16 34,16 34,24 18,24 18,30" fill="#F04E4E" stroke="#1B2432" stroke-width="2.5"/></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40"><ellipse cx="20" cy="25" rx="13" ry="7" fill="#3B4354" stroke="#1B2432" stroke-width="2.5"/><circle cx="20" cy="19" r="5" fill="#F04E4E" stroke="#1B2432" stroke-width="2"/></svg>`;
}

export class AppUI {
  private root: HTMLElement;
  private engine: GameEngine;
  private profile: ProfileStore;

  private screen: AppScreen = 'lobby';
  private showMpModal = false;
  private showGarage = false;
  private showPrize = false;
  private showCredits = false;
  private installPrompt: BeforeInstallPromptEvent | null = null;
  private garageSlot: keyof CosmeticLoadout = 'chassis';
  private prizeMessage: string | null = null;
  private lastPrizeItem: CosmeticItem | null = null;

  private roomState: RoomStatePayload | null = null;
  private isRoomHost = false;
  private roomError: string | null = null;
  private roomCodeDraft = '';

  private resultsStandings: MatchStanding[] = [];
  private resultsRewards = { xpEarned: 0, coinsEarned: 0, leveledUp: false };
  private resultsWinnerLabel = 'Match Finished';

  private minimapCanvas: HTMLCanvasElement | null = null;
  private hudRefs: {
    timer: HTMLElement;
    modePill: HTMLElement;
    board: HTMLElement;
    feed: HTMLElement;
    banner: HTMLElement;
    deathCard: HTMLElement;
    weaponSlot: HTMLElement;
    hpFill: HTMLElement;
    speedText: HTMLElement;
    driftText: HTMLElement;
    flash: HTMLElement;
  } | null = null;

  private hasTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

  constructor(root: HTMLElement, engine: GameEngine, profile: ProfileStore) {
    this.root = root;
    this.engine = engine;
    this.profile = profile;

    this.engine.onScreenChange = (s) => {
      this.screen = s;
      if (s !== 'lobby') {
        this.showGarage = false;
        this.showPrize = false;
        this.showMpModal = false;
        this.engine.setGarageOpen(false);
      }
      this.render();
    };
    this.engine.onRoomUpdate = (room, isHost, error) => {
      this.roomState = room;
      this.isRoomHost = isHost;
      this.roomError = error ?? null;
      if (this.screen === 'room-wait' || this.showMpModal || error) this.render();
    };
    this.engine.onMatchResults = (standings, rewards, winnerLabel) => {
      this.resultsStandings = standings;
      this.resultsRewards = rewards;
      this.resultsWinnerLabel = winnerLabel;
      this.render();
    };
    this.engine.onHudUpdate = (snap, minimap) => this.updateHud(snap, minimap);

    this.render();
  }

  setInstallPrompt(ev: BeforeInstallPromptEvent): void {
    this.installPrompt = ev;
    if (this.screen === 'lobby') this.render();
  }

  private isTouchVisible(): boolean {
    const mode = this.profile.get().touchControls;
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    return this.hasTouch;
  }

  private render(): void {
    this.hudRefs = null;
    this.minimapCanvas = null;

    if (this.screen === 'lobby') this.renderLobby();
    else if (this.screen === 'room-wait') this.renderRoomWait();
    else if (this.screen === 'playing') this.renderHudShell();
    else if (this.screen === 'results') this.renderResults();
  }

  private renderLobby(): void {
    const p = this.profile.get();
    const xpPct = Math.min(100, Math.round((p.xp / xpForNextLevel(p.level)) * 100));
    const currentArena = this.engine.getArenaId();
    const currentMode = this.engine.getGameMode();

    this.root.innerHTML = `
      <div class="lobby-screen">
        <div class="lobby-top">
          <h1 class="brand-mark">Smash <span class="brand-accent">Arena</span> 3D</h1>
          <div class="card profile-bar">
            <input id="player-name" class="name-input" maxlength="14" value="${this.escapeHtml(p.name)}" aria-label="Player name" />
            <div class="stat-chip">
              <span>Lv ${p.level}</span>
              <div class="xp-track"><div class="xp-fill" style="width:${xpPct}%"></div></div>
            </div>
            <div class="stat-chip">${p.coins} Coins</div>
            <button id="mute-btn" class="btn btn-sm" aria-label="Toggle audio">${p.muted ? 'Sound Off' : 'Sound On'}</button>
          </div>
        </div>

        ${
          this.showGarage
            ? ''
            : `
        <div class="lobby-bottom">
          <div class="selector-strip">
            ${GAME_MODES.map(
              (m) => `<button class="pill-btn ${m.id === currentMode ? 'mode-sel' : ''}" data-mode="${m.id}">${m.name}</button>`
            ).join('')}
          </div>
          <div class="selector-strip">
            ${ARENA_LIST.map(
              (a) => `<button class="pill-btn ${a.id === currentArena ? 'selected' : ''}" data-arena="${a.id}">${a.name}</button>`
            ).join('')}
          </div>
          <div class="action-row">
            <button id="btn-solo" class="btn btn-play">Play Solo</button>
            <button id="btn-mp" class="btn btn-blue">Multiplayer</button>
            <button id="btn-garage" class="btn btn-gold">Garage</button>
            <button id="btn-prize" class="btn btn-coral">Prize Machine</button>
          </div>
          <div class="lobby-footer-row">
            <div class="controls-note">WASD / Arrows Drive · Shift Drift · Hold Space for Grenuke Arc</div>
            ${this.installPrompt ? `<button id="install-pwa-btn" class="btn btn-sm btn-gold">Install App</button>` : ''}
            <button id="credits-btn" class="btn btn-sm">Credits</button>
          </div>
        </div>`
        }
      </div>
      ${this.showMpModal ? this.buildMpModalHtml() : ''}
      ${this.showGarage ? this.buildGarageHtml() : ''}
      ${this.showPrize ? this.buildPrizeHtml() : ''}
      ${this.showCredits ? this.buildCreditsHtml() : ''}
    `;

    this.bindLobbyEvents();
  }

  private buildMpModalHtml(): string {
    return `
      <div class="modal-backdrop">
        <div class="card modal-panel">
          <div class="modal-header">
            <h2 class="modal-title">Multiplayer Room</h2>
            <button class="btn btn-sm" id="close-mp">Close</button>
          </div>
          ${this.roomError ? `<div class="error-text">${this.escapeHtml(this.roomError)}</div>` : ''}
          <button id="create-room-btn" class="btn btn-play" style="width:100%">Create Private Room</button>
          <div style="display:flex;gap:10px;align-items:center">
            <input id="join-code-input" class="code-input" maxlength="8" placeholder="CODE" value="${this.escapeHtml(this.roomCodeDraft)}" aria-label="Room code" />
            <button id="join-room-btn" class="btn btn-blue">Join Room</button>
          </div>
          <div style="font-size:0.88rem;font-weight:700;color:#4a5568">
            Share the 5-letter room code with friends to play up to 8 racers together across any arena or mode.
          </div>
        </div>
      </div>
    `;
  }

  private buildGarageHtml(): string {
    const p = this.profile.get();
    const listMap: Record<keyof CosmeticLoadout, CosmeticItem[]> = {
      chassis: CHASSIS_LIST,
      driver: DRIVERS,
      hat: HATS,
      paint: PAINTS,
      wheels: WHEELS,
    };
    const items = listMap[this.garageSlot];
    const unlockedSet = new Set<string>(p.unlocked[this.garageSlot]);
    const equippedId = p.equipped[this.garageSlot] ?? (this.garageSlot === 'chassis' ? 'turbo' : 'classic');
    const tabs: Array<{ id: keyof CosmeticLoadout; label: string }> = [
      { id: 'chassis', label: 'Kart' },
      { id: 'driver', label: 'Driver' },
      { id: 'hat', label: 'Hat' },
      { id: 'paint', label: 'Paint' },
      { id: 'wheels', label: 'Wheels' },
    ];

    return `
      <div class="card garage-drawer">
        <div class="modal-header">
          <h2 class="modal-title">Garage</h2>
          <button class="btn btn-sm" id="close-garage">Done</button>
        </div>
        <div class="tab-row">
          ${tabs
            .map(
              (t) =>
                `<button class="tab-btn ${this.garageSlot === t.id ? 'active' : ''}" data-slot="${t.id}">${t.label}</button>`
            )
            .join('')}
        </div>
        <div class="item-grid">
          ${items
            .map((item) => {
              const unlocked = unlockedSet.has(item.id);
              const equipped = equippedId === item.id;
              return `
                <button class="cosmetic-card ${equipped ? 'equipped' : ''} ${unlocked ? '' : 'locked'}" data-cosmetic="${item.id}" ${unlocked ? '' : 'disabled'}>
                  <div class="cosmetic-swatch" style="background:${item.swatch ?? '#e2e8f0'}">${unlocked ? (equipped ? 'ON' : '') : 'LOCK'}</div>
                  <span>${item.name}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  private buildCreditsHtml(): string {
    return `
      <div class="modal-backdrop">
        <div class="card modal-panel">
          <div class="modal-header">
            <h2 class="modal-title">Credits</h2>
            <button class="btn btn-sm" id="close-credits">Close</button>
          </div>
          <div class="prize-result" style="text-align:left;line-height:1.58;font-size:0.84rem">
            <strong>Karts &amp; Vehicles:</strong> Turbo Kart (Mario-Kart-3.js), Go Kart (Poly by Google, CC-BY 3.0), Sportster (Chris Tarello, CC-BY 3.0), Sports Car (Quaternius, CC0), Banana Car (Felipe Lujan-Bear, CC-BY 3.0), GT Supercar (Alexander Schick, CC-BY 3.0)<br />
            <strong>Weapons &amp; Props:</strong> Missile (Jarlan Perez, CC-BY 3.0), Bomb/Crate/Explosives/Trees/Rock (Quaternius, CC0), Frag Grenade (Pichuliru, CC0), Spike Mine (Aaron Clifford, CC-BY 3.0), Minigun (Thardoc, CC-BY 3.0), Cannon/Crown/Cabin (Poly by Google, CC-BY 3.0), Castle (jeremy, CC-BY 3.0)<br />
            <strong>Arena Kits:</strong> KayKit Dungeon Remastered (CC0), Kenney Car Kit Debris/Cones (CC0), Stadium Props (builtbyhand/mario-kart)<br />
            <strong>Engine:</strong> Three.js (MIT), Draco Loader, Web Audio API &amp; Cloudflare Workers Durable Objects
          </div>
        </div>
      </div>
    `;
  }

  private buildPrizeHtml(): string {
    const p = this.profile.get();
    return `
      <div class="modal-backdrop">
        <div class="card modal-panel" style="text-align:center">
          <div class="modal-header">
            <h2 class="modal-title">Prize Machine</h2>
            <button class="btn btn-sm" id="close-prize">Close</button>
          </div>
          <div class="prize-capsule">?</div>
          <div style="font-weight:900;font-size:1.05rem">${p.coins} Coins Available</div>
          ${
            this.lastPrizeItem
              ? `<div class="prize-result">Unlocked <strong>${this.escapeHtml(this.lastPrizeItem.name)}</strong> (${this.lastPrizeItem.slot})</div>`
              : this.prizeMessage
              ? `<div class="prize-result">${this.escapeHtml(this.prizeMessage)}</div>`
              : ''
          }
          <button id="spin-prize-btn" class="btn btn-gold" style="width:100%" ${p.coins < PRIZE_COST ? 'disabled' : ''}>
            Open Capsule (${PRIZE_COST} Coins)
          </button>
        </div>
      </div>
    `;
  }

  private bindLobbyEvents(): void {
    const nameInput = this.root.querySelector<HTMLInputElement>('#player-name');
    nameInput?.addEventListener('change', () => {
      this.profile.setName(nameInput.value);
      this.engine.refreshProfileCosmetics();
    });
    this.root.querySelector('#mute-btn')?.addEventListener('click', () => {
      this.engine.setMuted(!this.profile.get().muted);
      this.render();
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.setMode(btn.dataset.mode as GameMode);
        this.render();
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-arena]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.setArena(btn.dataset.arena as ArenaId);
        this.render();
      });
    });
    this.root.querySelector('#btn-solo')?.addEventListener('click', () => this.engine.startSoloMatch());
    this.root.querySelector('#btn-mp')?.addEventListener('click', () => {
      this.showGarage = false;
      this.showPrize = false;
      this.engine.setGarageOpen(false);
      this.roomError = null;
      this.showMpModal = true;
      this.render();
    });
    this.root.querySelector('#btn-garage')?.addEventListener('click', () => {
      this.showMpModal = false;
      this.showPrize = false;
      this.showGarage = !this.showGarage;
      this.engine.setGarageOpen(this.showGarage);
      this.render();
    });
    this.root.querySelector('#btn-prize')?.addEventListener('click', () => {
      this.showMpModal = false;
      this.showGarage = false;
      this.engine.setGarageOpen(false);
      this.lastPrizeItem = null;
      this.prizeMessage = null;
      this.showPrize = true;
      this.render();
    });

    this.root.querySelector('#install-pwa-btn')?.addEventListener('click', async () => {
      if (!this.installPrompt) return;
      await this.installPrompt.prompt();
      this.installPrompt = null;
      this.render();
    });
    this.root.querySelector('#credits-btn')?.addEventListener('click', () => {
      this.showCredits = true;
      this.render();
    });
    this.root.querySelector('#close-credits')?.addEventListener('click', () => {
      this.showCredits = false;
      this.render();
    });

    this.root.querySelector('#close-mp')?.addEventListener('click', () => {
      this.showMpModal = false;
      this.render();
    });
    this.root.querySelector('#create-room-btn')?.addEventListener('click', () => {
      this.roomError = null;
      this.engine.createRoom(generateRoomCode());
    });
    const codeInput = this.root.querySelector<HTMLInputElement>('#join-code-input');
    codeInput?.addEventListener('input', () => {
      this.roomCodeDraft = codeInput.value.toUpperCase();
    });
    this.root.querySelector('#join-room-btn')?.addEventListener('click', () => {
      this.roomError = null;
      this.engine.joinRoom(codeInput?.value ?? this.roomCodeDraft);
    });

    this.root.querySelector('#close-garage')?.addEventListener('click', () => {
      this.showGarage = false;
      this.engine.setGarageOpen(false);
      this.render();
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.garageSlot = btn.dataset.slot as keyof CosmeticLoadout;
        this.render();
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-cosmetic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.profile.equip(this.garageSlot, btn.dataset.cosmetic! as never);
        this.engine.refreshProfileCosmetics();
        this.render();
      });
    });

    this.root.querySelector('#close-prize')?.addEventListener('click', () => {
      this.showPrize = false;
      this.render();
    });
    this.root.querySelector('#spin-prize-btn')?.addEventListener('click', () => {
      this.engine.playPrizeSound();
      const res = this.profile.spinPrizeMachine();
      if (!res.ok) {
        this.lastPrizeItem = null;
        this.prizeMessage = res.reason ?? 'Cannot spin.';
      } else if (res.duplicate) {
        this.lastPrizeItem = null;
        this.prizeMessage = `All cosmetics unlocked! Refunded +${res.coinsRefunded} coins.`;
      } else if (res.item) {
        this.lastPrizeItem = res.item;
        this.prizeMessage = null;
        this.profile.equip(res.item.slot, res.item.id as never);
        this.engine.refreshProfileCosmetics();
      }
      this.render();
    });
  }

  private renderRoomWait(): void {
    const room = this.roomState;
    if (!room) {
      this.root.innerHTML = `<div class="room-wait-overlay"><div class="card room-wait-card"><h2>Connecting...</h2></div></div>`;
      return;
    }
    this.root.innerHTML = `
      <div class="room-wait-overlay">
        <div class="card room-wait-card">
          <div class="modal-header">
            <h2 class="modal-title">Battle Room</h2>
            <button id="leave-room-btn" class="btn btn-sm btn-coral">Leave</button>
          </div>
          <div class="room-code-box">
            <span class="room-code-value">${this.escapeHtml(room.code)}</span>
            <button id="copy-code-btn" class="btn btn-sm">Copy Code</button>
          </div>
          <div class="member-list">
            ${room.members
              .map(
                (m) => `
                <div class="member-row">
                  <span><span class="swatch-dot" style="background:${getPaintHex(m.cosmetics.paint)}"></span>${this.escapeHtml(m.name)}</span>
                  <span>${m.isHost ? 'Host' : 'Ready'}</span>
                </div>`
              )
              .join('')}
          </div>
          ${
            this.isRoomHost
              ? `
                <div class="selector-strip">
                  ${GAME_MODES.map(
                    (m) => `<button class="pill-btn ${m.id === room.mode ? 'mode-sel' : ''}" data-room-mode="${m.id}">${m.short}</button>`
                  ).join('')}
                </div>
                <div class="selector-strip">
                  ${ARENA_LIST.map(
                    (a) => `<button class="pill-btn ${a.id === room.arenaId ? 'selected' : ''}" data-room-arena="${a.id}">${a.name}</button>`
                  ).join('')}
                </div>
                <label class="toggle-line">
                  <span>Fill empty slots with AI bots</span>
                  <input type="checkbox" id="bots-toggle" ${room.fillBots ? 'checked' : ''} />
                </label>
                <button id="start-room-btn" class="btn btn-play" style="width:100%">Start Match</button>
              `
              : `<div class="toggle-line"><span>Waiting for host (${room.members.length}/8)</span></div>`
          }
        </div>
      </div>
    `;

    this.root.querySelector('#leave-room-btn')?.addEventListener('click', () => this.engine.leaveRoom());
    this.root.querySelector('#copy-code-btn')?.addEventListener('click', () => {
      void navigator.clipboard?.writeText(room.code);
      const b = this.root.querySelector('#copy-code-btn');
      if (b) b.textContent = 'Copied';
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-room-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.updateRoomSettings(room.arenaId, btn.dataset.roomMode as GameMode, room.fillBots);
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-room-arena]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.updateRoomSettings(btn.dataset.roomArena as ArenaId, room.mode, room.fillBots);
      });
    });
    this.root.querySelector('#bots-toggle')?.addEventListener('change', (e) => {
      this.engine.updateRoomSettings(room.arenaId, room.mode, (e.target as HTMLInputElement).checked);
    });
    this.root.querySelector('#start-room-btn')?.addEventListener('click', () => {
      this.engine.hostStartMatch(room.fillBots);
    });
  }

  private renderHudShell(): void {
    const showTouch = this.isTouchVisible();
    const ctrlStyle = this.profile.get().mobileControlStyle ?? 'arrows';
    const autoGas = this.profile.get().mobileAutoGas ?? true;
    this.root.innerHTML = `
      <div class="hud-layer">
        <div class="hit-flash" id="hud-flash" style="opacity:0"></div>
        <div class="hud-top-left">
          <div class="hud-top-left-row">
            <button id="hud-exit" class="btn btn-sm">Menu</button>
            <button id="hud-mute" class="btn btn-sm">${this.profile.get().muted ? 'Muted' : 'Audio'}</button>
            <button id="hud-touch" class="btn btn-sm">${showTouch ? 'Touch On' : 'Touch Off'}</button>
          </div>
          ${
            showTouch
              ? `<div class="hud-top-left-row hud-touch-opts">
                   <button id="hud-ctrl-style" class="btn btn-sm">${ctrlStyle === 'arrows' ? 'Arrows' : 'Stick'}</button>
                   <button id="hud-autogas" class="btn btn-sm">${autoGas ? 'Auto Gas' : 'Manual'}</button>
                 </div>`
              : ''
          }
        </div>
        <div class="hud-top-center">
          <div class="hud-timer" id="hud-timer">3:00</div>
          <div id="hud-mode-pill" class="hud-mode-pill">0 Smashes</div>
        </div>
        <div class="hud-top-right">
          <div class="board" id="hud-board"></div>
          <div class="feed-list" id="hud-feed"></div>
        </div>
        <div class="hud-banner" id="hud-banner" style="display:none"></div>
        <div class="card death-card" id="hud-death" style="display:none"></div>
        <canvas class="hud-minimap" id="hud-minimap" width="132" height="132"></canvas>
        <div class="hud-bottom-center">
          <div class="weapon-slot" id="hud-weapon"></div>
          <div class="vitals-box">
            <div class="hp-track"><div class="hp-fill" id="hud-hp-fill" style="width:100%"></div></div>
            <div class="vitals-meta">
              <span id="hud-speed">0 km/h</span>
              <span id="hud-drift"></span>
            </div>
          </div>
        </div>
        ${
          showTouch
            ? `
          <div class="touch-layer">
            ${
              ctrlStyle === 'arrows'
                ? `<div class="touch-arrows" id="touch-arrows">
                     <button class="touch-arrow-btn" id="touch-left" aria-label="Steer Left">&#9664;</button>
                     <button class="touch-arrow-btn" id="touch-right" aria-label="Steer Right">&#9654;</button>
                   </div>`
                : `<div class="touch-joystick" id="touch-joy"><div class="touch-knob" id="touch-knob"></div></div>`
            }
            <div class="touch-right-pad">
              <button class="touch-btn brake" id="touch-brake" aria-label="Brake or Reverse">BRAKE</button>
              <button class="touch-btn drift" id="touch-drift" aria-label="Drift">DRIFT</button>
              ${autoGas ? `<span></span>` : `<button class="touch-btn gas" id="touch-gas" aria-label="Accelerate">GAS</button>`}
              <button class="touch-btn" id="touch-fire" aria-label="Fire or hold to charge">FIRE</button>
            </div>
          </div>`
            : ''
        }
      </div>
    `;

    this.hudRefs = {
      timer: this.root.querySelector('#hud-timer')!,
      modePill: this.root.querySelector('#hud-mode-pill')!,
      board: this.root.querySelector('#hud-board')!,
      feed: this.root.querySelector('#hud-feed')!,
      banner: this.root.querySelector('#hud-banner')!,
      deathCard: this.root.querySelector('#hud-death')!,
      weaponSlot: this.root.querySelector('#hud-weapon')!,
      hpFill: this.root.querySelector('#hud-hp-fill')!,
      speedText: this.root.querySelector('#hud-speed')!,
      driftText: this.root.querySelector('#hud-drift')!,
      flash: this.root.querySelector('#hud-flash')!,
    };
    this.minimapCanvas = this.root.querySelector('#hud-minimap');

    this.root.querySelector('#hud-exit')?.addEventListener('click', () => this.engine.returnToLobby());
    this.root.querySelector('#hud-mute')?.addEventListener('click', () => {
      this.engine.setMuted(!this.profile.get().muted);
      const b = this.root.querySelector('#hud-mute');
      if (b) b.textContent = this.profile.get().muted ? 'Muted' : 'Audio';
    });
    this.root.querySelector('#hud-touch')?.addEventListener('click', () => {
      this.profile.setTouchControls(this.isTouchVisible() ? 'off' : 'on');
      this.render();
    });
    this.root.querySelector('#hud-ctrl-style')?.addEventListener('click', () => {
      const next = this.profile.get().mobileControlStyle === 'arrows' ? 'joystick' : 'arrows';
      this.profile.setMobileControlStyle(next);
      this.render();
    });
    this.root.querySelector('#hud-autogas')?.addEventListener('click', () => {
      this.profile.setMobileAutoGas(!this.profile.get().mobileAutoGas);
      this.render();
    });

    if (showTouch) this.bindTouchControls();
  }

  private bindTouchControls(): void {
    const autoGas = this.profile.get().mobileAutoGas ?? true;
    const ctrlStyle = this.profile.get().mobileControlStyle ?? 'arrows';
    let braking = false;
    let manualGas = false;
    const syncThrottle = () => {
      if (braking) this.engine.setTouchInput({ throttle: -1 });
      else if (autoGas || manualGas) this.engine.setTouchInput({ throttle: 1 });
      else this.engine.setTouchInput({ throttle: 0 });
    };
    syncThrottle();

    if (ctrlStyle === 'arrows') {
      const btnL = this.root.querySelector<HTMLElement>('#touch-left');
      const btnR = this.root.querySelector<HTMLElement>('#touch-right');
      let leftHeld = false;
      let rightHeld = false;
      const syncSteer = () => {
        this.engine.setTouchInput({ steer: (rightHeld ? 1 : 0) - (leftHeld ? 1 : 0) });
        btnL?.classList.toggle('pressed', leftHeld);
        btnR?.classList.toggle('pressed', rightHeld);
      };
      btnL?.addEventListener('pointerdown', (e) => { e.preventDefault(); leftHeld = true; syncSteer(); });
      btnL?.addEventListener('pointerup', () => { leftHeld = false; syncSteer(); });
      btnL?.addEventListener('pointerleave', () => { leftHeld = false; syncSteer(); });
      btnL?.addEventListener('pointercancel', () => { leftHeld = false; syncSteer(); });

      btnR?.addEventListener('pointerdown', (e) => { e.preventDefault(); rightHeld = true; syncSteer(); });
      btnR?.addEventListener('pointerup', () => { rightHeld = false; syncSteer(); });
      btnR?.addEventListener('pointerleave', () => { rightHeld = false; syncSteer(); });
      btnR?.addEventListener('pointercancel', () => { rightHeld = false; syncSteer(); });
    } else {
      const joy = this.root.querySelector<HTMLElement>('#touch-joy');
      const knob = this.root.querySelector<HTMLElement>('#touch-knob');
      let joyId: number | null = null;
      if (joy && knob) {
        const updateJoy = (cx0: number, cy0: number) => {
          const rect = joy.getBoundingClientRect();
          const dx = Math.max(-44, Math.min(44, cx0 - (rect.left + rect.width / 2)));
          const dy = Math.max(-44, Math.min(44, cy0 - (rect.top + rect.height / 2)));
          knob.style.transform = `translate(${dx}px, ${dy}px)`;
          this.engine.setTouchInput({ steer: dx / 44 });
          if (!autoGas) {
            this.engine.setTouchInput({ throttle: dy < -10 ? 1 : dy > 18 ? -1 : 0.7 });
          }
        };
        joy.addEventListener('pointerdown', (e) => {
          joyId = e.pointerId;
          joy.setPointerCapture(e.pointerId);
          updateJoy(e.clientX, e.clientY);
        });
        joy.addEventListener('pointermove', (e) => {
          if (e.pointerId === joyId) updateJoy(e.clientX, e.clientY);
        });
        const reset = () => {
          joyId = null;
          knob.style.transform = 'translate(0px, 0px)';
          this.engine.setTouchInput({ steer: 0 });
          syncThrottle();
        };
        joy.addEventListener('pointerup', reset);
        joy.addEventListener('pointercancel', reset);
      }
    }

    const brakeBtn = this.root.querySelector('#touch-brake');
    brakeBtn?.addEventListener('pointerdown', (e) => { e.preventDefault(); braking = true; brakeBtn.classList.add('pressed'); syncThrottle(); });
    const releaseBrake = () => { braking = false; brakeBtn?.classList.remove('pressed'); syncThrottle(); };
    brakeBtn?.addEventListener('pointerup', releaseBrake);
    brakeBtn?.addEventListener('pointercancel', releaseBrake);
    brakeBtn?.addEventListener('pointerleave', releaseBrake);

    const gasBtn = this.root.querySelector('#touch-gas');
    gasBtn?.addEventListener('pointerdown', (e) => { e.preventDefault(); manualGas = true; gasBtn.classList.add('pressed'); syncThrottle(); });
    const releaseGas = () => { manualGas = false; gasBtn?.classList.remove('pressed'); syncThrottle(); };
    gasBtn?.addEventListener('pointerup', releaseGas);
    gasBtn?.addEventListener('pointercancel', releaseGas);

    const driftBtn = this.root.querySelector('#touch-drift');
    driftBtn?.addEventListener('pointerdown', (e) => { e.preventDefault(); driftBtn.classList.add('pressed'); this.engine.setTouchInput({ drift: true }); });
    const releaseDrift = () => { driftBtn?.classList.remove('pressed'); this.engine.setTouchInput({ drift: false }); };
    driftBtn?.addEventListener('pointerup', releaseDrift);
    driftBtn?.addEventListener('pointercancel', releaseDrift);

    const fireBtn = this.root.querySelector('#touch-fire');
    fireBtn?.addEventListener('pointerdown', (e) => { e.preventDefault(); fireBtn.classList.add('pressed'); this.engine.setTouchInput({ fire: true }); });
    const releaseFire = () => { fireBtn?.classList.remove('pressed'); this.engine.setTouchInput({ fire: false }); };
    fireBtn?.addEventListener('pointerup', releaseFire);
    fireBtn?.addEventListener('pointercancel', releaseFire);
  }

  private updateHud(snap: HudSnapshot, minimap: MinimapFrame): void {
    const r = this.hudRefs;
    if (!r) return;

    r.timer.textContent = formatClock(snap.timeRemaining);
    const mh = snap.modeHud;
    if (mh.mode === 'ctf') {
      r.modePill.className = 'hud-ctf';
      r.modePill.innerHTML = `<span class="ctf-r">RED ${mh.redScore}</span><span>·</span><span class="ctf-b">BLUE ${mh.blueScore}</span>`;
    } else if (mh.mode === 'hat') {
      r.modePill.className = 'hud-mode-pill';
      r.modePill.textContent = mh.crownHolderName ? `Crown: ${mh.crownHolderName}` : 'Grab Crown!';
    } else if (mh.mode === 'gems') {
      r.modePill.className = 'hud-mode-pill';
      r.modePill.textContent = `${mh.myScore} Gems`;
    } else {
      r.modePill.className = 'hud-mode-pill';
      r.modePill.textContent = `${snap.mySmashes} Smash${snap.mySmashes === 1 ? '' : 'es'}`;
    }

    r.flash.style.opacity = String(snap.hitFlash);

    const hpPct = Math.max(0, Math.min(100, Math.round((snap.myHp / snap.myMaxHp) * 100)));
    r.hpFill.style.width = `${hpPct}%`;
    r.hpFill.style.background = hpPct > 55 ? '#3ac44e' : hpPct > 28 ? '#f5be26' : '#f04e4e';
    r.speedText.textContent = `${snap.speedKmh} km/h`;
    r.driftText.textContent = snap.onIce
      ? 'ICE'
      : snap.driftLevel === 2
      ? 'SUPER'
      : snap.driftLevel === 1
      ? 'BOOST'
      : snap.roomCode
      ? `ROOM ${snap.roomCode}`
      : '';

    if (snap.bannerText) {
      r.banner.style.display = 'block';
      r.banner.className = `hud-banner ${snap.bannerTone}`;
      r.banner.innerHTML = `<div class="banner-title">${this.escapeHtml(snap.bannerText)}</div>${
        snap.bannerSub ? `<div class="banner-sub">${this.escapeHtml(snap.bannerSub)}</div>` : ''
      }`;
    } else {
      r.banner.style.display = 'none';
    }

    if (snap.deathOverlay) {
      const d = snap.deathOverlay;
      const pct = Math.max(0, Math.min(100, (d.respawnLeft / d.respawnTotal) * 100));
      r.deathCard.style.display = 'flex';
      r.deathCard.innerHTML = `
        <div class="death-head">${weaponIconSvg(d.weapon, 26)}<span>${this.escapeHtml(d.killerName)}</span></div>
        <div class="death-quip">${this.escapeHtml(d.quip)}</div>
        <div class="respawn-track"><div class="respawn-fill" style="width:${pct}%"></div></div>
        <div style="font-size:0.8rem;font-weight:900">Respawning in ${d.respawnLeft.toFixed(1)}s</div>
      `;
    } else {
      r.deathCard.style.display = 'none';
    }

    if (mh.carryingFlag) {
      r.weaponSlot.className = 'weapon-slot locked';
      r.weaponSlot.innerHTML = `<div class="weapon-label" style="font-size:0.74rem;text-align:center">FLAG<br>LOCKED</div>`;
    } else {
      r.weaponSlot.className = 'weapon-slot';
      const wDef = snap.myWeapon ? WEAPONS[snap.myWeapon] : null;
      const badge = wDef
        ? snap.myWeaponArmed
          ? 'USE'
          : wDef.duration > 0
          ? `${snap.myWeaponTimeLeft.toFixed(0)}s`
          : `${snap.myAmmo}`
        : '';
      const pct = Math.round(snap.myChargeRatio * 360);
      const ring = snap.myChargeRatio > 0.02
        ? `<div class="weapon-charge-ring" style="background:conic-gradient(#f7be26 ${pct}deg, transparent 0deg)"></div>`
        : '';
      const label = wDef
        ? snap.myWeaponArmed
          ? 'READY'
          : snap.myWeapon === 'grenuke' && snap.myChargeRatio > 0.02
          ? 'HOLD'
          : wDef.shortName
        : '';
      r.weaponSlot.innerHTML = `
        ${ring}
        ${weaponIconSvg(snap.myWeapon, 33)}
        ${label ? `<div class="weapon-label">${label}</div>` : ''}
        ${badge ? `<div class="weapon-ammo">${badge}</div>` : ''}
      `;
      const fireBtn = this.root.querySelector('#touch-fire');
      if (fireBtn) {
        fireBtn.textContent = snap.myWeapon === 'grenuke' ? 'HOLD' : snap.myWeaponArmed ? 'USE' : 'FIRE';
      }
    }

    r.board.innerHTML = snap.standings
      .map(
        (s, i) => `
        <div class="board-row ${s.isPlayer ? 'me' : ''}">
          <span>${i + 1}. ${this.escapeHtml(s.name.slice(0, 10))}</span>
          <span>${mh.mode === 'hat' || mh.mode === 'gems' ? s.modeScore : s.smashes}</span>
        </div>`
      )
      .join('');

    r.feed.innerHTML = snap.feed
      .map(
        (f) =>
          `<div class="feed-item">${weaponIconSvg(f.weapon, 16)}<span>${this.escapeHtml(f.killerName)} ${this.escapeHtml(f.verb)} ${this.escapeHtml(f.victimName)}</span></div>`
      )
      .join('');

    this.drawMinimap(minimap);
  }

  private drawMinimap(frame: MinimapFrame): void {
    const c = this.minimapCanvas;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#d9ecd2';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#92b386';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    const toX = (x: number) => ((x + frame.halfW) / (frame.halfW * 2)) * (w - 16) + 8;
    const toY = (z: number) => ((z + frame.halfD) / (frame.halfD * 2)) * (h - 16) + 8;

    ctx.fillStyle = '#2896f0';
    for (const b of frame.boxes) ctx.fillRect(toX(b.x) - 2.5, toY(b.z) - 2.5, 5, 5);

    for (const o of frame.objectives) {
      ctx.fillStyle = o.color;
      ctx.beginPath();
      ctx.arc(toX(o.x), toY(o.z), o.kind === 'flag' ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#1b2432';
      ctx.stroke();
    }

    for (const k of frame.karts) {
      if (!k.alive) continue;
      ctx.beginPath();
      ctx.arc(toX(k.x), toY(k.z), k.isMe ? 5.8 : 4, 0, Math.PI * 2);
      ctx.fillStyle = k.isMe ? '#f7be26' : k.team === 'red' ? '#e54242' : k.team === 'blue' ? '#2986eb' : k.color;
      ctx.fill();
      ctx.lineWidth = k.isMe ? 2.5 : 1.5;
      ctx.strokeStyle = '#1b2432';
      ctx.stroke();
    }
  }

  private renderResults(): void {
    const [p1, p2, p3] = this.resultsStandings;
    this.root.innerHTML = `
      <div class="results-overlay">
        <div class="card results-card">
          <div class="modal-header">
            <h2 class="modal-title">${this.escapeHtml(this.resultsWinnerLabel)}</h2>
            <button id="res-lobby" class="btn btn-sm">Lobby</button>
          </div>
          <div class="podium-row">
            <div class="podium-col">${p2 ? `2nd<br>${this.escapeHtml(p2.name)}<br>${p2.modeScore} pts` : '-'}</div>
            <div class="podium-col first">${p1 ? `1st<br>${this.escapeHtml(p1.name)}<br>${p1.modeScore} pts` : '-'}</div>
            <div class="podium-col">${p3 ? `3rd<br>${this.escapeHtml(p3.name)}<br>${p3.modeScore} pts` : '-'}</div>
          </div>
          <div class="reward-strip">
            <div class="stat-chip">+${this.resultsRewards.xpEarned} XP</div>
            <div class="stat-chip">+${this.resultsRewards.coinsEarned} Coins</div>
            ${this.resultsRewards.leveledUp ? `<div class="stat-chip" style="background:#f7be26">Level Up!</div>` : ''}
          </div>
          <table class="standings-table">
            <thead><tr><th>#</th><th>Racer</th><th>Score</th><th>Smashes</th><th>Deaths</th></tr></thead>
            <tbody>
              ${this.resultsStandings
                .map(
                  (s, i) => `
                  <tr class="${s.isPlayer ? 'me' : ''}">
                    <td>${i + 1}</td>
                    <td><span class="swatch-dot" style="background:${s.team === 'red' ? '#e54242' : s.team === 'blue' ? '#2986eb' : s.color}"></span>${this.escapeHtml(s.name)}</td>
                    <td>${s.modeScore}</td>
                    <td>${s.smashes}</td>
                    <td>${s.deaths}</td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
          <div class="action-row">
            <button id="res-again" class="btn btn-play">Play Again</button>
            <button id="res-back" class="btn btn-gold">Back to Lobby</button>
          </div>
        </div>
      </div>
    `;
    this.root.querySelector('#res-again')?.addEventListener('click', () => this.engine.playAgain());
    this.root.querySelector('#res-back')?.addEventListener('click', () => this.engine.returnToLobby());
    this.root.querySelector('#res-lobby')?.addEventListener('click', () => this.engine.returnToLobby());
  }

  private escapeHtml(str: string): string {
    return str
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }
}
