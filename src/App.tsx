import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  FastForward,
  Handshake,
  Home,
  Pause,
  Play,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CommandBar } from './components/CommandBar';
import { MainMenu } from './components/MainMenu';
import { MedievalSegmented, MedievalSlider, MedievalToggle } from './components/MedievalControls';
import { Minimap } from './components/Minimap';
import { TopHud } from './components/TopHud';
import { BASE_BUILDING_CAP, BASE_POP_CAP, CASTLE_MAX_HP, STARTING_BUILDERS, STARTING_GOLD } from './game/constants';
import { getCosmeticById, type CosmeticCategory } from './game/cosmetics';
import { RTSEngine } from './game/engine';
import { RTSNetClient, type RoomState, type RoomSummary } from './game/multiplayer';
import {
  ADMIN_KEY,
  adminGrantProfileRewards,
  adminUnlockAllCosmetics,
  awardMatchRewards,
  equipCosmetic,
  getSkinById,
  loadProfile,
  purchaseCosmetic,
  saveProfile,
  setAdminActive,
  unequipCosmetic,
  type PlayerProfile,
} from './game/profile';
import { loadSettings, saveSettings, type GameSettings } from './game/settings';
import type { MapId, UISnapshot } from './game/types';

function getEquippedColors(p: PlayerProfile) {
  return {
    soldierColor: getCosmeticById(p.equipped.soldier_skin)?.color ?? getSkinById(p.selectedSkin).primary,
    castleColor: getCosmeticById(p.equipped.castle_skin)?.color ?? '#2e5282',
    weaponColor: getCosmeticById(p.equipped.weapon_skin)?.color ?? '#bec7d1',
    bannerColor: getCosmeticById(p.equipped.banner)?.color ?? '#2563eb',
    vfxColor: getCosmeticById(p.equipped.vfx)?.color ?? '#fbbf24',
  };
}

const INITIAL_SNAPSHOT: UISnapshot = {
  phase: 'TITLE',
  mapId: 'island',
  gameMode: 'bot',
  gold: STARTING_GOLD,
  incomePerMin: 0,
  elapsedSec: 0,
  capUsed: 0,
  capMax: BASE_BUILDING_CAP,
  popUsed: STARTING_BUILDERS,
  popMax: BASE_POP_CAP,
  builderCount: STARTING_BUILDERS,
  armyCount: 0,
  kingAlive: true,
  medicCount: 0,
  knightCount: 0,
  enemyGold: 120,
  enemyCastlesAlive: 1,
  totalEnemyCastles: 1,
  windmillCount: 0,
  windmillLv2Count: 0,
  hutCount: 0,
  hutMax: 6,
  houseCount: 0,
  houseMax: 6,
  outpostCount: 0,
  playerCastleHp: CASTLE_MAX_HP,
  playerCastleMaxHp: CASTLE_MAX_HP,
  enemyCastleHp: CASTLE_MAX_HP,
  enemyCastleMaxHp: CASTLE_MAX_HP,
  buildMode: { kind: 'none' },
  muted: false,
  gameSpeed: 1,
  holdZActive: false,
  completedResearch: [],
  selectedUnitIds: [],
  selectedBuilderCount: 0,
  selectedTransportInfo: null,
  selectedUnitSummary: null,
  selectedBuilding: null,
  toast: null,
};

interface MatchRewardSummary {
  gainedCoins: number;
  gainedXp: number;
  leveledUp: boolean;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RTSEngine | null>(null);
  const netRef = useRef<RTSNetClient | null>(null);
  const profileRef = useRef<PlayerProfile>(loadProfile());
  const settingsRef = useRef<GameSettings>(loadSettings());
  const gameModeRef = useRef<'bot' | 'online'>('bot');
  const rewardAwardedRef = useRef(false);
  const marketToastSeqRef = useRef(1);

  const [snap, setSnap] = useState<UISnapshot>(INITIAL_SNAPSHOT);
  const [profile, setProfile] = useState<PlayerProfile>(profileRef.current);
  const [settings, setSettings] = useState<GameSettings>(settingsRef.current);
  const [fpsDisplay, setFpsDisplay] = useState<number>(60);
  const [connected, setConnected] = useState(false);
  const [clientId, setClientId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [currentRoom, setCurrentRoom] = useState<RoomState | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [lastReward, setLastReward] = useState<MatchRewardSummary | null>(null);
  const [allianceOpen, setAllianceOpen] = useState(false);
  const [inGameSettingsOpen, setInGameSettingsOpen] = useState(false);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);
  const [godMode, setGodMode] = useState(false);
  const [marketToast, setMarketToast] = useState<{ id: number; text: string; tone: 'good' | 'warn' } | null>(null);

  const activeSkinColor = getEquippedColors(profile).soldierColor;

  useEffect(() => {
    profileRef.current = profile;
    engineRef.current?.setCosmetics(getEquippedColors(profile));
  }, [profile]);

  useEffect(() => {
    settingsRef.current = settings;
    engineRef.current?.applySettings(settings);
  }, [settings]);

  useEffect(() => {
    if (!settings.showFps) return;
    const t = window.setInterval(() => {
      if (engineRef.current) setFpsDisplay(engineRef.current.getFps());
    }, 450);
    return () => window.clearInterval(t);
  }, [settings.showFps]);

  useEffect(() => {
    gameModeRef.current = snap.gameMode;
  }, [snap.gameMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!canvas || !overlayCanvas) return;
    const engine = new RTSEngine(canvas, overlayCanvas, (next) => setSnap(next));
    engineRef.current = engine;
    engine.setCosmetics(getEquippedColors(profileRef.current));
    engine.applySettings(settingsRef.current);
    engine.setActionCallback((action) => {
      if (gameModeRef.current === 'online') {
        netRef.current?.sendAction(action);
      }
    });
    engine.start();

    const net = new RTSNetClient();
    netRef.current = net;
    const unsub = net.subscribe((ev) => {
      if (ev.type === 'connected') {
        setConnected(true);
        setClientId(ev.clientId);
        setOnlineError(null);
      } else if (ev.type === 'disconnected') {
        setConnected(false);
      } else if (ev.type === 'rooms') {
        setRooms(ev.rooms);
      } else if (ev.type === 'room_state') {
        setCurrentRoom(ev.room);
        setOnlineError(null);
      } else if (ev.type === 'match_started') {
        setCurrentRoom(ev.room);
        setOnlineError(null);
        rewardAwardedRef.current = false;
        setLastReward(null);
        setAllianceOpen(false);
        engineRef.current?.startMatch({
          mode: 'online',
          mapId: ev.mapId,
          seed: ev.seed,
          slotIndex: ev.slotIndex,
          playerColor: getSkinById(profileRef.current.selectedSkin).primary,
        });
      } else if (ev.type === 'peer_action') {
        engineRef.current?.applyRemoteAction(ev.slotIndex, ev.action);
      } else if (ev.type === 'gold_received') {
        engineRef.current?.addGold(ev.amount, ev.fromName);
      } else if (ev.type === 'error') {
        setOnlineError(ev.message);
      }
    });
    net.connect();

    return () => {
      unsub();
      net.disconnect();
      netRef.current = null;
      engine.setActionCallback(null);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if ((snap.phase === 'VICTORY' || snap.phase === 'DEFEAT') && !rewardAwardedRef.current) {
      rewardAwardedRef.current = true;
      const result = awardMatchRewards(profileRef.current, snap.phase === 'VICTORY', snap.elapsedSec);
      profileRef.current = result.profile;
      setProfile(result.profile);
      setLastReward({
        gainedCoins: result.gainedCoins,
        gainedXp: result.gainedXp,
        leveledUp: result.leveledUp,
      });
    } else if (snap.phase === 'PLAYING' || snap.phase === 'TITLE') {
      rewardAwardedRef.current = false;
    }
  }, [snap.phase, snap.elapsedSec]);

  const handleUpdateName = useCallback((rawName: string) => {
    setProfile((prev) => {
      const next: PlayerProfile = { ...prev, name: rawName.slice(0, 18) };
      saveProfile(next);
      return next;
    });
  }, []);

  const handleUpdateAvatar = useCallback((dataUrl: string | null) => {
    setProfile((prev) => {
      const next: PlayerProfile = { ...prev, avatarDataUrl: dataUrl };
      saveProfile(next);
      return next;
    });
  }, []);

  const showMarketToast = useCallback((text: string, tone: 'good' | 'warn') => {
    marketToastSeqRef.current += 1;
    const id = marketToastSeqRef.current;
    setMarketToast({ id, text, tone });
    window.setTimeout(() => {
      setMarketToast((prev) => (prev && prev.id === id ? null : prev));
    }, 2800);
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next: GameSettings = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const handlePurchaseCosmetic = useCallback(
    (itemId: string) => {
      const res = purchaseCosmetic(profileRef.current, itemId);
      if (res.ok) {
        profileRef.current = res.profile;
        setProfile(res.profile);
        showMarketToast(res.message, 'good');
      } else {
        showMarketToast(res.message, 'warn');
      }
    },
    [showMarketToast]
  );

  const handleEquipCosmetic = useCallback(
    (itemId: string) => {
      const res = equipCosmetic(profileRef.current, itemId);
      if (res.ok) {
        profileRef.current = res.profile;
        setProfile(res.profile);
        showMarketToast(res.message, 'good');
      } else {
        showMarketToast(res.message, 'warn');
      }
    },
    [showMarketToast]
  );

  const handleUnequipCosmetic = useCallback(
    (category: CosmeticCategory) => {
      const next = unequipCosmetic(profileRef.current, category);
      profileRef.current = next;
      setProfile(next);
      showMarketToast('Varsayılan görünüme dönüldü.', 'good');
    },
    [showMarketToast]
  );

  const handleActivateAdminKey = useCallback((key: string): boolean => {
    if (key !== ADMIN_KEY) return false;
    const next = setAdminActive(profileRef.current, true);
    profileRef.current = next;
    setProfile(next);
    return true;
  }, []);

  const handleDeactivateAdmin = useCallback(() => {
    const next = setAdminActive(profileRef.current, false);
    profileRef.current = next;
    setProfile(next);
    setAdminPanelOpen(false);
    setGodMode(false);
    engineRef.current?.adminSetGodMode(false);
  }, []);

  const handleAdminUnlockAllCosmetics = useCallback(() => {
    const next = adminUnlockAllCosmetics(profileRef.current);
    profileRef.current = next;
    setProfile(next);
    showMarketToast('Tüm kozmetikler açıldı!', 'good');
  }, [showMarketToast]);

  const handleAdminGrantProfile = useCallback(
    (coins: number, xp: number) => {
      const next = adminGrantProfileRewards(profileRef.current, coins, xp);
      profileRef.current = next;
      setProfile(next);
      const parts: string[] = [];
      if (coins > 0) parts.push(`+${coins} Altın`);
      if (xp > 0) parts.push(`+${xp} XP`);
      showMarketToast(`Admin: ${parts.join(', ')} eklendi!`, 'good');
    },
    [showMarketToast]
  );

  const handleStartBotMatch = useCallback((mapId: MapId) => {
    rewardAwardedRef.current = false;
    setLastReward(null);
    engineRef.current?.startMatch({
      mode: 'bot',
      mapId,
      playerColor: getEquippedColors(profileRef.current).soldierColor,
    });
  }, []);

  const handleReturnToMenu = useCallback(() => {
    if (gameModeRef.current === 'online') {
      netRef.current?.leaveRoom();
      setCurrentRoom(null);
    }
    setAllianceOpen(false);
    setLastReward(null);
    engineRef.current?.resetWorld('TITLE');
  }, []);

  const handleRematch = useCallback(() => {
    rewardAwardedRef.current = false;
    setLastReward(null);
    engineRef.current?.startMatch({
      mode: 'bot',
      mapId: snap.mapId,
      playerColor: getEquippedColors(profileRef.current).soldierColor,
    });
  }, [snap.mapId]);

  const handleSendGold = useCallback((toId: string, amount: number) => {
    if (!engineRef.current?.spendGold(amount)) return;
    netRef.current?.sendGold(toId, amount);
  }, []);

  const handleAttachMinimap = useCallback((el: HTMLCanvasElement | null) => {
    engineRef.current?.attachMinimap(el);
  }, []);

  const handleJumpMinimap = useCallback((nx: number, ny: number) => {
    engineRef.current?.jumpCameraFromMinimap(nx, ny);
  }, []);

  const cursorClass =
    snap.buildMode.kind === 'build' || snap.buildMode.kind === 'spell'
      ? 'cursor-crosshair'
      : snap.buildMode.kind === 'move'
        ? 'cursor-pointer'
        : 'cursor-default';

  const otherOnlinePlayers =
    snap.gameMode === 'online' && currentRoom
      ? currentRoom.players.filter((p) => p.id !== clientId)
      : [];

  const pendingIncomingAlliance =
    snap.gameMode === 'online' &&
    currentRoom?.pendingAlliance &&
    currentRoom.pendingAlliance.toId === clientId
      ? currentRoom.pendingAlliance
      : null;

  const isAlliedWith = (otherId: string) =>
    Boolean(
      currentRoom?.alliances.some(
        (a) => (a.aId === clientId && a.bId === otherId) || (a.bId === clientId && a.aId === otherId)
      )
    );

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#1e3222]">
      <canvas ref={canvasRef} className={`block h-full w-full ${cursorClass}`} />
      <canvas ref={overlayCanvasRef} className="pointer-events-none fixed inset-0 h-full w-full" />

      {settings.showFps && (
        <div className="pointer-events-none fixed top-11 right-2.5 z-50 rounded border border-white/15 bg-black/75 px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-emerald-300">
          {fpsDisplay} FPS
        </div>
      )}

      {snap.phase !== 'TITLE' && (
        <>
          <TopHud
            snap={snap}
            playerColor={activeSkinColor}
            uiScale={settings.uiScale}
            settingsOpen={inGameSettingsOpen}
            onFocusPlayerCastle={() => engineRef.current?.focusOnCastle()}
            onFocusEnemyCastle={() => engineRef.current?.focusOnEnemyCastle()}
            onTogglePause={() => engineRef.current?.togglePause()}
            onToggleSpeed={() => engineRef.current?.toggleSpeed()}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onOpenSettings={() => setInGameSettingsOpen((v) => !v)}
            onReset={snap.gameMode === 'online' ? handleReturnToMenu : handleRematch}
          />

          <Minimap
            uiScale={settings.uiScale}
            onAttachCanvas={handleAttachMinimap}
            onJump={handleJumpMinimap}
            onResetCamera={() => engineRef.current?.resetCameraAngle()}
          />

          <CommandBar
            snap={snap}
            uiScale={settings.uiScale}
            onSelectBuildingToBuild={(t) => engineRef.current?.setBuildBuildingMode(t)}
            onTrainUnit={(u) => engineRef.current?.trainUnitFromSelected(u)}
            onUpgradeBuilding={() => engineRef.current?.upgradeSelectedBuilding()}
            onStartSpell={(s) => engineRef.current?.startSpellCast(s)}
            onStartResearch={(r) => engineRef.current?.startResearch(r)}
            onSetMoveMode={() => engineRef.current?.setMoveMode()}
            onStopUnits={() => engineRef.current?.stopSelectedUnits()}
            onSellUnits={() => engineRef.current?.sellSelectedUnits()}
            onInteract={() => engineRef.current?.interactSelectedUnits()}
            onLoadTransport={() => engineRef.current?.loadSelectedTransport()}
            onUnloadTransport={() => engineRef.current?.unloadSelectedTransport()}
            onSelectAllBuilders={() => engineRef.current?.selectAllBuilders()}
            onSelectAllArmy={() => engineRef.current?.selectAllArmy()}
            onSelectCastle={() => engineRef.current?.selectPlayerCastle()}
          />

          {inGameSettingsOpen && (
            <div className="rts-panel fixed top-11 right-2.5 z-40 flex w-64 flex-col gap-3 rounded-[4px] p-3.5 text-[11px] text-[#f2e8d5]">
              <div className="flex items-center justify-between border-b border-[#9a7a44]/35 pb-2">
                <span className="font-display text-xs font-bold tracking-wide text-[#ead098]">Hızlı Ayarlar</span>
                <button
                  type="button"
                  onClick={() => setInGameSettingsOpen(false)}
                  className="rounded-[2px] p-0.5 text-[#cbbda4] hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <MedievalSegmented
                compact
                label="Arayüz Ölçeği"
                value={settings.uiScale}
                onChange={(sc) => handleUpdateSettings({ uiScale: sc })}
                options={[
                  { value: 0.8, label: '%80' },
                  { value: 0.9, label: '%90' },
                  { value: 1.0, label: '%100' },
                  { value: 1.1, label: '%110' },
                ]}
              />

              <MedievalSlider
                compact
                label="Efekt Sesi"
                valueText={`%${Math.round(settings.sfxVolume * 100)}`}
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(val) => handleUpdateSettings({ sfxVolume: val })}
              />

              <MedievalSlider
                compact
                label="Kamera Hassasiyeti"
                valueText={`${settings.cameraSensitivity.toFixed(1)}x`}
                min={0.5}
                max={2.0}
                step={0.1}
                value={settings.cameraSensitivity}
                onChange={(val) => handleUpdateSettings({ cameraSensitivity: val })}
              />

              <div className="flex flex-col gap-2 border-t border-[#9a7a44]/25 pt-2.5">
                <MedievalToggle
                  compact
                  label="Kenar Kaydırma"
                  checked={settings.edgePanning}
                  onChange={(v) => handleUpdateSettings({ edgePanning: v })}
                />
                <MedievalToggle
                  compact
                  label="Ters Kamera Sürükleme"
                  checked={settings.cameraInvertPan}
                  onChange={(v) => handleUpdateSettings({ cameraInvertPan: v })}
                />
                <MedievalToggle
                  compact
                  label="Gölgeler"
                  checked={settings.shadows}
                  onChange={(v) => handleUpdateSettings({ shadows: v })}
                />
                <MedievalToggle
                  compact
                  label="Parçacık Efektleri"
                  checked={settings.vfxEnabled}
                  onChange={(v) => handleUpdateSettings({ vfxEnabled: v })}
                />
                <MedievalToggle
                  compact
                  label="FPS Göstergesi"
                  checked={settings.showFps}
                  onChange={(v) => handleUpdateSettings({ showFps: v })}
                />
              </div>

              <div className="flex gap-1.5 border-t border-[#9a7a44]/25 pt-2.5">
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.resetCameraAngle();
                    setInGameSettingsOpen(false);
                  }}
                  className="rts-btn flex-1 rounded-[2px] border border-[#6e5a3e] bg-[#211a14] py-1.5 text-[10px] font-semibold text-[#e7dcc8] hover:border-[#c9a355] cursor-pointer"
                >
                  Kamera (C)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInGameSettingsOpen(false);
                    handleReturnToMenu();
                  }}
                  className="rts-btn flex-1 rounded-[2px] border border-[#c9a355]/55 bg-[#3d2d18] py-1.5 text-[10px] font-semibold text-[#f3dca2] hover:bg-[#4f3a1f] cursor-pointer"
                >
                  Ana Menü
                </button>
              </div>
            </div>
          )}

          {snap.holdZActive && (
            <div className="pointer-events-none fixed top-[62px] left-3 z-20 rounded-lg border border-amber-400/55 bg-[#241c12]/90 px-2.5 py-1 text-[11px] font-semibold text-amber-200 shadow">
              Z Modu: Tüm birlikler vurgulandı
            </div>
          )}

          {profile.isAdmin && (
            <div className="fixed top-12 left-2.5 z-30 flex flex-col items-start gap-2">
              <button
                type="button"
                onClick={() => setAdminPanelOpen((v) => !v)}
                className={`rts-btn rts-panel flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-[11px] font-bold outline-none cursor-pointer ${
                  adminPanelOpen
                    ? 'border-[#e0b865] text-[#f7dda0]'
                    : 'border-[#b69254]/60 text-amber-300 hover:border-[#e0b865]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Admin
              </button>

              {adminPanelOpen && (
                <div className="rts-panel flex w-64 flex-col gap-2.5 rounded-[6px] p-3 text-[11px] text-[#f2e8d5]">
                  <div className="flex items-center justify-between border-b border-[#9a7a44]/35 pb-1.5">
                    <span className="font-display text-xs font-bold tracking-wide text-[#f2d68d]">
                      Admin Paneli
                    </span>
                    <button
                      type="button"
                      onClick={() => setAdminPanelOpen(false)}
                      className="rounded p-0.5 text-[#cbbda4] hover:bg-white/10 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* God Mode Toggle */}
                  <button
                    type="button"
                    onClick={() => {
                      const next = !godMode;
                      setGodMode(next);
                      engineRef.current?.adminSetGodMode(next);
                    }}
                    className={`rts-btn flex w-full items-center justify-between rounded-[3px] border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                      godMode
                        ? 'border-emerald-400/65 bg-emerald-900/45 text-emerald-200'
                        : 'border-[#6e5939]/55 bg-[#1b1510] text-[#dfd1b7] hover:border-[#c9a355]'
                    }`}
                  >
                    <span>Ölümsüzlük (God Mode)</span>
                    <span className="text-[10px] font-bold">{godMode ? 'AÇIK' : 'KAPALI'}</span>
                  </button>

                  {/* Gold & Quick Actions */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.adminAddGold(500)}
                      className="rts-btn rounded-[3px] border border-[#9e7c3e]/50 bg-[#231b11] py-1.5 font-mono-num text-[10px] font-bold text-amber-300 hover:border-[#e0b865] cursor-pointer"
                    >
                      +500 Altın
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.adminAddGold(2500)}
                      className="rts-btn rounded-[3px] border border-[#9e7c3e]/50 bg-[#231b11] py-1.5 font-mono-num text-[10px] font-bold text-amber-300 hover:border-[#e0b865] cursor-pointer"
                    >
                      +2500 Altın
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.adminInstantBuildAll()}
                      className="rts-btn rounded-[3px] border border-[#6e5939]/55 bg-[#1d1712] py-1.5 text-[10px] font-semibold text-[#e6d7bd] hover:border-[#c9a355] cursor-pointer"
                    >
                      Anında İnşa
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.adminHealAll()}
                      className="rts-btn rounded-[3px] border border-[#6e5939]/55 bg-[#1d1712] py-1.5 text-[10px] font-semibold text-emerald-200 hover:border-emerald-400/55 cursor-pointer"
                    >
                      Tam Can / Onar
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.adminUnlockAllResearch()}
                      className="rts-btn col-span-2 rounded-[3px] border border-sky-400/40 bg-sky-950/35 py-1.5 text-[10px] font-semibold text-sky-200 hover:border-sky-300/65 cursor-pointer"
                    >
                      Tüm Araştırmaları Aç
                    </button>
                  </div>

                  {/* Spawn Units */}
                  <div className="border-t border-[#9a7a44]/25 pt-2">
                    <div className="mb-1.5 text-[9px] font-semibold uppercase tracking-wider text-[#a9987d]">
                      Birim Doğur (Kale Önü)
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        onClick={() => engineRef.current?.adminSpawnUnit('swordsman', 3)}
                        className="rts-btn rounded-[2px] border border-[#6e5939]/50 bg-[#1c1611] py-1 text-[10px] text-[#e7d9be] hover:border-[#d6af60] cursor-pointer"
                      >
                        3× Kılıçlı
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.adminSpawnUnit('archer', 3)}
                        className="rts-btn rounded-[2px] border border-[#6e5939]/50 bg-[#1c1611] py-1 text-[10px] text-[#e7d9be] hover:border-[#d6af60] cursor-pointer"
                      >
                        3× Okçu
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.adminSpawnUnit('knight', 2)}
                        className="rts-btn rounded-[2px] border border-[#6e5939]/50 bg-[#1c1611] py-1 text-[10px] text-[#e7d9be] hover:border-[#d6af60] cursor-pointer"
                      >
                        2× Şövalye
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.adminSpawnUnit('builder', 2)}
                        className="rts-btn rounded-[2px] border border-[#6e5939]/50 bg-[#1c1611] py-1 text-[10px] text-[#e7d9be] hover:border-[#d6af60] cursor-pointer"
                      >
                        2× İnşaatçı
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.adminSpawnUnit('wizard', 1)}
                        className="rts-btn rounded-[2px] border border-[#6e5939]/50 bg-[#1c1611] py-1 text-[10px] text-[#e7d9be] hover:border-[#d6af60] cursor-pointer"
                      >
                        1× Büyücü
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.adminSpawnUnit('trebuchet', 1)}
                        className="rts-btn rounded-[2px] border border-[#6e5939]/50 bg-[#1c1611] py-1 text-[10px] text-[#e7d9be] hover:border-[#d6af60] cursor-pointer"
                      >
                        1× Mancınık
                      </button>
                    </div>
                  </div>

                  {/* Enemy / Match Actions */}
                  <div className="flex gap-1.5 border-t border-[#9a7a44]/25 pt-2">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.adminDamageEnemyCastles(500)}
                      className="rts-btn flex-1 rounded-[3px] border border-red-400/40 bg-red-950/35 py-1.5 text-[10px] font-semibold text-red-200 hover:bg-red-950/55 cursor-pointer"
                    >
                      Düşman -500
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.adminWinNow()}
                      className="rts-btn flex-1 rounded-[3px] border border-[#f2d48c]/70 bg-gradient-to-b from-[#c99b42] to-[#8f6722] py-1.5 text-[10px] font-bold text-[#1a130b] cursor-pointer"
                    >
                      Anında Zafer
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {otherOnlinePlayers.length > 0 && (
            <div className="fixed top-[60px] right-3 z-20 flex flex-col items-end gap-2">
              <button
                type="button"
                onClick={() => setAllianceOpen((v) => !v)}
                className="rts-btn rts-panel flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#f5efe4] hover:border-amber-400/60 cursor-pointer"
              >
                <Handshake className="h-3.5 w-3.5 text-amber-300" />
                İttifak & Altın ({otherOnlinePlayers.length})
              </button>

              {(allianceOpen || pendingIncomingAlliance) && (
                <div className="rts-panel flex w-60 flex-col gap-2 rounded-xl p-2.5 text-xs">
                  {pendingIncomingAlliance && (
                    <div className="flex flex-col gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/15 p-2">
                      <span className="text-[11px] font-semibold text-amber-200">
                        {pendingIncomingAlliance.fromName} ittifak teklif etti
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => netRef.current?.respondAlliance(true)}
                          className="rts-btn flex flex-1 items-center justify-center gap-1 rounded bg-emerald-500 px-2 py-1 text-[10px] font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                        >
                          <Check className="h-3 w-3" /> Kabul
                        </button>
                        <button
                          type="button"
                          onClick={() => netRef.current?.respondAlliance(false)}
                          className="rts-btn flex flex-1 items-center justify-center gap-1 rounded bg-white/10 px-2 py-1 text-[10px] font-semibold text-[#e7dcc8] hover:bg-white/20 cursor-pointer"
                        >
                          <X className="h-3 w-3" /> Reddet
                        </button>
                      </div>
                    </div>
                  )}

                  {otherOnlinePlayers.map((p) => {
                    const allied = isAlliedWith(p.id);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/25 px-2 py-1.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-semibold text-[#f5efe4]">{p.name}</div>
                          <div className={`text-[10px] ${allied ? 'text-emerald-300' : 'text-[#b5a78f]'}`}>
                            {allied ? 'Müttefik' : 'Rakip'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {allied ? (
                            <button
                              type="button"
                              disabled={snap.gold < 25}
                              onClick={() => handleSendGold(p.id, 25)}
                              className="rts-btn flex items-center gap-0.5 rounded bg-amber-500 px-1.5 py-1 text-[10px] font-bold text-[#1c1610] hover:bg-amber-400 disabled:opacity-40 cursor-pointer"
                              title="25 Altın gönder"
                            >
                              <Coins className="h-3 w-3" /> 25
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => netRef.current?.proposeAlliance(p.id)}
                              className="rts-btn rounded border border-sky-400/40 bg-sky-500/20 px-1.5 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/30 cursor-pointer"
                            >
                              Teklif
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {snap.toast && (
            <div
              key={snap.toast.id}
              className={`pointer-events-none fixed top-[62px] left-1/2 z-30 -translate-x-1/2 rounded-lg border px-4 py-1.5 text-xs font-medium shadow-lg ${
                snap.toast.tone === 'warn'
                  ? 'border-amber-400/50 bg-[#2b2013]/92 text-amber-200'
                  : snap.toast.tone === 'good'
                    ? 'border-emerald-400/50 bg-[#12261c]/92 text-emerald-200'
                    : 'border-[#b69254]/45 bg-[#1c1814]/92 text-[#f5efe4]'
              }`}
            >
              {snap.toast.text}
            </div>
          )}

          {snap.buildMode.kind === 'build' && (
            <div className="pointer-events-none fixed top-[100px] left-1/2 z-20 -translate-x-1/2 rounded-lg border border-emerald-400/40 bg-[#161c14]/90 px-3 py-1 text-[11px] text-emerald-200 shadow-md">
              Yerleştirmek için tıkla · Çoklu kurulum için Shift · İptal: Sağ tık / Esc
            </div>
          )}
        </>
      )}

      {snap.phase === 'TITLE' && (
        <MainMenu
          profile={profile}
          settings={settings}
          connected={connected}
          rooms={rooms}
          currentRoom={currentRoom}
          clientId={clientId}
          onlineError={onlineError}
          marketToast={marketToast}
          onUpdateName={handleUpdateName}
          onUpdateAvatar={handleUpdateAvatar}
          onUpdateSettings={handleUpdateSettings}
          onPurchaseCosmetic={handlePurchaseCosmetic}
          onEquipCosmetic={handleEquipCosmetic}
          onUnequipCosmetic={handleUnequipCosmetic}
          onStartBotMatch={handleStartBotMatch}
          onRefreshRooms={() => netRef.current?.listRooms()}
          onCreateRoom={(name) =>
            netRef.current?.createRoom(name, {
              name: profile.name,
              skin: profile.selectedSkin,
              level: profile.level,
            })
          }
          onJoinRoom={(code) =>
            netRef.current?.joinRoom(code, {
              name: profile.name,
              skin: profile.selectedSkin,
              level: profile.level,
            })
          }
          onLeaveRoom={() => {
            netRef.current?.leaveRoom();
            setCurrentRoom(null);
            setOnlineError(null);
          }}
          onStartOnlineVoting={() => netRef.current?.startVoting()}
          onVoteOnlineMap={(mapId) => netRef.current?.voteMap(mapId)}
          onStartOnlineMatchNow={() => netRef.current?.startMatchNow()}
          onActivateAdminKey={handleActivateAdminKey}
          onDeactivateAdmin={handleDeactivateAdmin}
          onAdminUnlockAllCosmetics={handleAdminUnlockAllCosmetics}
          onAdminGrantProfile={handleAdminGrantProfile}
        />
      )}

      {snap.phase === 'PAUSED' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0d0a07]/60 backdrop-blur-[2px] px-4">
          <div className="rts-panel flex w-full max-w-sm flex-col rounded-[6px] p-6">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-[5px] border border-[#c9a255]/55 bg-[#231a11] text-[#e8c36c] shadow-inner">
                <Pause className="h-5 w-5" />
              </div>
              <h2 className="font-display mt-3 text-2xl font-bold tracking-wide text-[#f6e8cd]">
                Oyun Duraklatıldı
              </h2>
              <p className="mt-1 text-xs text-[#b5a58a]">
                Savaş akışı donduruldu. Hazır olduğunda devam edebilirsin.
              </p>
            </div>

            {/* Compact Live Match Summary */}
            <div className="mt-4 grid grid-cols-4 gap-2 border-y border-[#8a6d3f]/30 py-3 text-center">
              <div>
                <div className="font-mono-num text-sm font-bold text-[#f4e6cb]">{formatTime(snap.elapsedSec)}</div>
                <div className="text-[10px] text-[#9f8f76]">Süre</div>
              </div>
              <div>
                <div className="font-mono-num text-sm font-bold text-amber-300">{snap.gold}</div>
                <div className="text-[10px] text-[#9f8f76]">Altın</div>
              </div>
              <div>
                <div className="font-mono-num text-sm font-bold text-emerald-300">+{snap.incomePerMin}</div>
                <div className="text-[10px] text-[#9f8f76]">Gelir/dk</div>
              </div>
              <div>
                <div className="font-mono-num text-sm font-bold text-[#f4e6cb]">{snap.armyCount}</div>
                <div className="text-[10px] text-[#9f8f76]">Ordu</div>
              </div>
            </div>

            {/* Quick Inline Toggles */}
            <div className="mt-3.5 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.toggleSpeed()}
                className={`rts-btn flex flex-col items-center gap-1 rounded-[4px] border py-2 text-[10px] font-semibold outline-none focus-visible:ring-1 focus-visible:ring-[#e0b865]/80 cursor-pointer ${
                  snap.gameSpeed === 2
                    ? 'border-[#d6ab56]/70 bg-[#3d2d15] text-[#f6dc9f]'
                    : 'border-[#6d5736]/55 bg-[#1b1510] text-[#dfd1b7] hover:border-[#b9944e]'
                }`}
              >
                <FastForward className="h-3.5 w-3.5" />
                <span className="font-mono-num">Hız: {snap.gameSpeed}x</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                className={`rts-btn flex flex-col items-center gap-1 rounded-[4px] border py-2 text-[10px] font-semibold outline-none focus-visible:ring-1 focus-visible:ring-[#e0b865]/80 cursor-pointer ${
                  snap.muted
                    ? 'border-red-400/40 bg-red-950/35 text-red-200'
                    : 'border-[#6d5736]/55 bg-[#1b1510] text-[#dfd1b7] hover:border-[#b9944e]'
                }`}
              >
                {snap.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span>{snap.muted ? 'Sessiz' : 'Ses Açık'}</span>
              </button>
              <button
                type="button"
                onClick={() => setInGameSettingsOpen(true)}
                className="rts-btn flex flex-col items-center gap-1 rounded-[4px] border border-[#6d5736]/55 bg-[#1b1510] py-2 text-[10px] font-semibold text-[#dfd1b7] outline-none hover:border-[#b9944e] focus-visible:ring-1 focus-visible:ring-[#e0b865]/80 cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>Ayarlar</span>
              </button>
            </div>

            {/* Primary Actions */}
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="rts-btn flex w-full items-center justify-center gap-2 rounded-[4px] border border-[#f2d48c] bg-gradient-to-b from-[#d8ae58] to-[#9b722b] px-5 py-2.5 text-sm font-bold text-[#1a130b] shadow-md outline-none hover:from-[#e6bf6b] hover:to-[#ae8134] focus-visible:ring-2 focus-visible:ring-[#f2d48c]/80 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                Devam Et (P)
              </button>
              <div className="flex gap-2">
                {snap.gameMode === 'bot' && (
                  <button
                    type="button"
                    onClick={handleRematch}
                    className="rts-btn flex flex-1 items-center justify-center gap-1.5 rounded-[4px] border border-[#7c6540]/60 bg-[#221a13] px-3 py-2 text-xs font-semibold text-[#e7d9be] outline-none hover:border-[#c9a355] focus-visible:ring-1 focus-visible:ring-[#e0b865]/80 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Yeniden Başlat
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleReturnToMenu}
                  className="rts-btn flex flex-1 items-center justify-center gap-1.5 rounded-[4px] border border-[#7c6540]/60 bg-[#221a13] px-3 py-2 text-xs font-semibold text-[#e7d9be] outline-none hover:border-[#c9a355] focus-visible:ring-1 focus-visible:ring-[#e0b865]/80 cursor-pointer"
                >
                  <Home className="h-3.5 w-3.5" />
                  Ana Menü
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-center gap-2 text-[10px] text-[#8f7f67]">
              <span>P: Devam</span>
              <span aria-hidden="true">·</span>
              <span>H: Kale</span>
              <span aria-hidden="true">·</span>
              <span>C: Kamera</span>
              <span aria-hidden="true">·</span>
              <span>Esc: İptal</span>
            </div>
          </div>
        </div>
      )}

      {(snap.phase === 'VICTORY' || snap.phase === 'DEFEAT') && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 px-4">
          <div className="rts-panel flex w-full max-w-sm flex-col items-center rounded-2xl px-8 py-8 text-center">
            {snap.phase === 'VICTORY' ? <Crown className="h-11 w-11 text-amber-400" /> : <ShieldAlert className="h-11 w-11 text-red-400" />}
            <h2 className="font-display mt-3 text-3xl font-bold text-[#f5efe4]">
              {snap.phase === 'VICTORY' ? 'Zafer!' : 'Yenilgi'}
            </h2>
            <p className="mt-2 text-sm text-[#cbbda4]">
              {snap.phase === 'VICTORY' ? 'Tüm düşman kaleleri yıkıldı. Topraklar artık senin!' : 'Ana kalen düştü. Tekrar dene.'}
            </p>
            <div className="mt-5 grid w-full grid-cols-3 gap-2 border-y border-[#b69254]/20 py-3.5 text-center">
              <div>
                <div className="font-mono-num text-base font-semibold text-amber-300">{formatTime(snap.elapsedSec)}</div>
                <div className="text-[11px] text-[#cbbda4]">Süre</div>
              </div>
              <div>
                <div className="font-mono-num text-base font-semibold text-emerald-300">+{snap.incomePerMin}/dk</div>
                <div className="text-[11px] text-[#cbbda4]">Gelir</div>
              </div>
              <div>
                <div className="font-mono-num text-base font-semibold text-[#f5efe4]">{snap.windmillCount}</div>
                <div className="text-[11px] text-[#cbbda4]">Değirmen</div>
              </div>
            </div>
            {lastReward && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
                <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono-num font-semibold text-amber-300">
                  +{lastReward.gainedCoins} Altın
                </span>
                <span className="rounded bg-sky-500/20 px-2 py-0.5 font-mono-num font-semibold text-sky-300">
                  +{lastReward.gainedXp} XP
                </span>
                {lastReward.leveledUp && (
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-semibold text-emerald-300">
                    Seviye Atladın! Sv.{profile.level}
                  </span>
                )}
              </div>
            )}
            <div className="mt-6 flex w-full flex-col gap-2">
              {snap.gameMode === 'bot' && (
                <button
                  type="button"
                  onClick={handleRematch}
                  className="rts-btn flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-[#1c1610] hover:bg-amber-400 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  Yeniden Oyna
                </button>
              )}
              <button
                type="button"
                onClick={handleReturnToMenu}
                className="rts-btn flex w-full items-center justify-center gap-2 rounded-xl border border-[#b69254]/45 bg-[#2a241d] px-6 py-2.5 text-xs font-bold text-[#f5efe4] hover:border-amber-400 cursor-pointer"
              >
                <Home className="h-4 w-4" />
                Ana Menü
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
