import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, ComponentType } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  Copy,
  Crown,
  Globe,
  Home,
  KeyRound,
  LogOut,
  Map as MapIcon,
  Maximize2,
  Package,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  User,
  Users,
  Vote,
} from 'lucide-react';
import {
  CATEGORY_META,
  COSMETIC_ITEMS,
  DEFAULT_EQUIPPED,
  RARITY_META,
  getCosmeticById,
  type CosmeticCategory,
  type CosmeticItem,
  type Rarity,
} from '../game/cosmetics';
import { MAP_LIST, type MapFilterType, type MapMeta } from '../game/mapCatalog';
import type { RoomState, RoomSummary } from '../game/multiplayer';
import { formatPlaytime, xpForNextLevel, type PlayerProfile } from '../game/profile';
import type { BotDifficulty, GameSettings, GraphicsQuality, ResolutionScale } from '../game/settings';
import type { MapId } from '../game/types';
import { CosmeticPreview } from './CosmeticPreview';
import { MapPreviewCanvas } from './MapPreviewCanvas';
import { MedievalSegmented, MedievalSlider, MedievalToggle } from './MedievalControls';

type NavSection = 'home' | 'maps' | 'online_lobby' | 'online_vote' | 'market' | 'collection' | 'profile' | 'settings';
type MapSortKey = 'name' | 'difficulty' | 'farms' | 'fishing';

interface MainMenuProps {
  profile: PlayerProfile;
  settings: GameSettings;
  connected: boolean;
  rooms: RoomSummary[];
  currentRoom: RoomState | null;
  clientId: string | null;
  onlineError: string | null;
  marketToast: { id: number; text: string; tone: 'good' | 'warn' } | null;
  onUpdateName: (name: string) => void;
  onUpdateAvatar: (dataUrl: string | null) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onPurchaseCosmetic: (itemId: string) => void;
  onEquipCosmetic: (itemId: string) => void;
  onUnequipCosmetic: (category: CosmeticCategory) => void;
  onStartBotMatch: (mapId: MapId) => void;
  onRefreshRooms: () => void;
  onCreateRoom: (roomName: string) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onStartOnlineVoting: () => void;
  onVoteOnlineMap: (mapId: MapId) => void;
  onStartOnlineMatchNow: () => void;
  onActivateAdminKey: (key: string) => boolean;
  onDeactivateAdmin: () => void;
  onAdminUnlockAllCosmetics: () => void;
  onAdminGrantProfile: (coins: number, xp: number) => void;
}

const MAP_FILTERS: Array<{ id: MapFilterType; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'forest', label: 'Orman' },
  { id: 'island', label: 'Ada' },
  { id: 'winter', label: 'Kış' },
  { id: 'special', label: 'Özel' },
];

const RARITY_LIST: Array<{ id: 'all' | Rarity; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'common', label: 'Sıradan' },
  { id: 'uncommon', label: 'Yaygın' },
  { id: 'rare', label: 'Nadir' },
  { id: 'epic', label: 'Destansı' },
  { id: 'legendary', label: 'Efsanevi' },
  { id: 'mythic', label: 'Mitsi' },
];

const DIFF_LABELS: Record<BotDifficulty, string> = {
  easy: 'Kolay',
  normal: 'Normal',
  hard: 'Zor',
};

const CATEGORY_LABELS = Object.fromEntries(CATEGORY_META.map((c) => [c.id, c.label])) as Record<
  CosmeticCategory,
  string
>;

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Ana Ekran', icon: Home },
  { id: 'maps', label: 'Haritalar', icon: MapIcon },
  { id: 'online_lobby', label: 'Online', icon: Globe },
  { id: 'market', label: 'Mağaza', icon: ShoppingBag },
  { id: 'collection', label: 'Koleksiyon', icon: Package },
  { id: 'profile', label: 'Profil', icon: User },
  { id: 'settings', label: 'Ayarlar', icon: Settings },
];

function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Görsel açılamadı.'));
      img.onload = () => {
        const size = 220;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas hatası.'));
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function CrestMark() {
  return (
    <svg viewBox="0 0 36 42" className="h-9 w-8 shrink-0" aria-hidden="true">
      <path
        d="M18 2 L32 7 V20 C32 30 25 36 18 40 C11 36 4 30 4 20 V7 Z"
        fill="#241b13"
        stroke="#c9a255"
        strokeWidth="2"
      />
      <path
        d="M18 7 L27 10.5 V19.5 C27 26.8 22.3 31.6 18 34.4 C13.7 31.6 9 26.8 9 19.5 V10.5 Z"
        fill="#1a130e"
        stroke="#7e6132"
        strokeWidth="1"
      />
      <path
        d="M12 16 H15 V13 H17 V16 H19 V13 H21 V16 H24 V26 H12 Z"
        fill="#e0bd72"
      />
      <rect x="16" y="21" width="4" height="5" fill="#1a130e" />
    </svg>
  );
}

function PlayerPortrait({
  avatarDataUrl,
  name,
  frameColor,
  sizeCls,
  textCls = 'text-base',
}: {
  avatarDataUrl?: string | null;
  name: string;
  frameColor: string;
  sizeCls: string;
  textCls?: string;
}) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-[2px] border-2 bg-[#1f1812] shadow-inner ${sizeCls}`}
      style={{ borderColor: frameColor }}
    >
      {avatarDataUrl ? (
        <img src={avatarDataUrl} alt={name} className="h-full w-full object-cover" />
      ) : (
        <span className={`font-display font-bold text-[#e2cc9f] ${textCls}`}>
          {(name || 'K').slice(0, 1).toUpperCase()}
        </span>
      )}
    </div>
  );
}

function rankLabel(level: number): string {
  if (level >= 25) return 'Büyük Mareşal';
  if (level >= 18) return 'Kral Muhafızı';
  if (level >= 12) return 'Kale Komutanı';
  if (level >= 7) return 'Sancak Beyi';
  if (level >= 3) return 'Süvari Subayı';
  return 'Acemi Şövalye';
}

export function MainMenu({
  profile,
  settings,
  connected,
  rooms,
  currentRoom,
  clientId,
  onlineError,
  marketToast,
  onUpdateName,
  onUpdateAvatar,
  onUpdateSettings,
  onPurchaseCosmetic,
  onEquipCosmetic,
  onUnequipCosmetic,
  onStartBotMatch,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onStartOnlineVoting,
  onVoteOnlineMap,
  onStartOnlineMatchNow,
  onActivateAdminKey,
  onDeactivateAdmin,
  onAdminUnlockAllCosmetics,
  onAdminGrantProfile,
}: MainMenuProps) {
  const [section, setSection] = useState<NavSection>('home');
  const [selectedMapId, setSelectedMapId] = useState<MapId>('island');
  const [mapFilter, setMapFilter] = useState<MapFilterType>('all');
  const [mapSort, setMapSort] = useState<MapSortKey>('difficulty');
  const [botVotes, setBotVotes] = useState<Record<string, number>>({});

  const [marketCat, setMarketCat] = useState<CosmeticCategory>('soldier_skin');
  const [marketRarity, setMarketRarity] = useState<'all' | Rarity>('all');
  const [marketSort, setMarketSort] = useState<'price_asc' | 'price_desc' | 'rarity'>('price_asc');
  const [marketSearch, setMarketSearch] = useState('');
  const [previewItemId, setPreviewItemId] = useState<string>('royal_blue');
  const [colCat, setColCat] = useState<'all' | CosmeticCategory>('all');
  const [colFilter, setColFilter] = useState<'owned' | 'equipped'>('owned');
  const [colSearch, setColSearch] = useState('');
  const [colPreviewId, setColPreviewId] = useState<string>(profile.equipped.soldier_skin || 'royal_blue');
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [roomName, setRoomName] = useState(`${profile.name} Odası`);
  const [joinCode, setJoinCode] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());
  const [adminKeyInput, setAdminKeyInput] = useState('');
  const [adminFeedback, setAdminFeedback] = useState<{ text: string; tone: 'good' | 'warn' } | null>(null);

  useEffect(() => {
    if (currentRoom?.status === 'voting') setSection('online_vote');
    else if (
      currentRoom?.status === 'lobby' &&
      section !== 'market' &&
      section !== 'collection' &&
      section !== 'profile' &&
      section !== 'settings'
    ) {
      setSection('online_lobby');
    }
  }, [currentRoom?.status]);

  useEffect(() => {
    if (section !== 'online_vote') return;
    const t = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [section]);

  useEffect(() => {
    if (section === 'online_lobby' && connected) {
      onRefreshRooms();
    }
  }, [section, connected]);

  const equippedFrame = getCosmeticById(profile.equipped.profile_frame);
  const equippedTitle = getCosmeticById(profile.equipped.title);
  const equippedBanner = getCosmeticById(profile.equipped.banner);
  const nextXp = xpForNextLevel(profile.level);
  const xpPct = Math.min(100, Math.round((profile.xp / nextXp) * 100));
  const voteSecondsLeft = currentRoom?.voteEndsAt ? Math.max(0, Math.ceil((currentRoom.voteEndsAt - nowMs) / 1000)) : 0;
  const isHost = Boolean(currentRoom && clientId && currentRoom.hostId === clientId);

  const filteredMaps = useMemo(() => {
    const list = MAP_LIST.filter((m) => mapFilter === 'all' || m.filterType === mapFilter);
    return [...list].sort((a, b) => {
      if (mapSort === 'name') return a.name.localeCompare(b.name);
      if (mapSort === 'farms') return b.farms - a.farms;
      if (mapSort === 'fishing') return b.fishingSpots - a.fishingSpots;
      return a.difficultyRank - b.difficultyRank;
    });
  }, [mapFilter, mapSort]);

  const selectedMap: MapMeta = MAP_LIST.find((m) => m.id === selectedMapId) ?? MAP_LIST[0];

  const RARITY_RANK: Record<Rarity, number> = {
    common: 1,
    uncommon: 2,
    rare: 3,
    epic: 4,
    legendary: 5,
    mythic: 6,
  };

  // Shop strictly shows unowned purchasable cosmetics
  const unownedItemsAll = useMemo(
    () => COSMETIC_ITEMS.filter((it) => !profile.ownedCosmetics.includes(it.id)),
    [profile.ownedCosmetics]
  );

  const featuredShopItem = useMemo(() => {
    if (unownedItemsAll.length === 0) return null;
    return [...unownedItemsAll].sort((a, b) => RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity] || b.price - a.price)[0];
  }, [unownedItemsAll]);

  const marketItems = useMemo(() => {
    const q = marketSearch.trim().toLowerCase();
    const list = unownedItemsAll.filter((it) => {
      if (it.category !== marketCat) return false;
      if (marketRarity !== 'all' && it.rarity !== marketRarity) return false;
      if (q && !it.name.toLowerCase().includes(q) && !it.description.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (marketSort === 'price_desc') return b.price - a.price;
      if (marketSort === 'rarity') return RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity] || a.price - b.price;
      return a.price - b.price;
    });
  }, [unownedItemsAll, marketCat, marketRarity, marketSearch, marketSort]);

  // Collection strictly shows owned/unlocked cosmetics
  const ownedItemsAll = useMemo(
    () => COSMETIC_ITEMS.filter((it) => profile.ownedCosmetics.includes(it.id)),
    [profile.ownedCosmetics]
  );

  const collectionItems = useMemo(() => {
    const q = colSearch.trim().toLowerCase();
    return ownedItemsAll.filter((it) => {
      if (colCat !== 'all' && it.category !== colCat) return false;
      if (q && !it.name.toLowerCase().includes(q) && !it.description.toLowerCase().includes(q)) return false;
      if (colFilter === 'equipped' && profile.equipped[it.category] !== it.id) return false;
      return true;
    });
  }, [ownedItemsAll, colCat, colSearch, colFilter, profile.equipped]);

  const activeMarketPreview: CosmeticItem | null =
    marketItems.find((it) => it.id === previewItemId) ?? marketItems[0] ?? null;

  const activeCollectionPreview: CosmeticItem | null =
    collectionItems.find((it) => it.id === colPreviewId) ??
    ownedItemsAll.find((it) => it.id === colPreviewId) ??
    collectionItems[0] ??
    ownedItemsAll[0] ??
    null;

  const collectionPct = Math.round((ownedItemsAll.length / Math.max(1, COSMETIC_ITEMS.length)) * 100);

  const selectMapForBot = (id: MapId) => {
    setSelectedMapId(id);
    const others = MAP_LIST.map((m) => m.id);
    const pick1 = others[Math.floor(Math.random() * others.length)];
    const next: Record<string, number> = {};
    for (const m of MAP_LIST) next[m.id] = 0;
    next[id] += 1;
    next[pick1] += 1;
    setBotVotes(next);
  };

  const handleAvatarFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAvatarError('Lütfen bir resim dosyası (PNG, JPG, WebP) seç.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setAvatarError('Dosya boyutu en fazla 6 MB olabilir.');
      return;
    }
    try {
      const dataUrl = await compressAvatarFile(file);
      onUpdateAvatar(dataUrl);
      setAvatarError(null);
    } catch {
      setAvatarError('Fotoğraf işlenemedi. Başka bir görsel dene.');
    }
  };

  const handleCopyRoomCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  };

  const totalMatches = profile.wins + profile.defeats;
  const winRate = totalMatches > 0 ? Math.round((profile.wins / totalMatches) * 100) : 0;

  return (
    <div className="fixed inset-0 z-40 flex overflow-hidden text-[#efe6d6]">
      {/* Subtle directional vignette — lets the live golden-hour 3D castle diorama shine */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#110c09]/92 via-[#110c09]/28 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0c0906]/78 via-transparent to-[#0c0906]/42" />

      {/* Handcrafted Left Navigation Sidebar */}
      <aside className="relative z-20 flex w-52 shrink-0 flex-col justify-between border-r border-[#8d7042]/38 bg-[#15100c]/94">
        <div className="flex flex-col">
          {/* Crest & Title */}
          <button
            type="button"
            onClick={() => setSection('home')}
            className="flex cursor-pointer items-center gap-3 border-b border-[#6e5734]/35 px-4 py-5 text-left"
          >
            <CrestMark />
            <div className="min-w-0">
              <div className="font-display text-[15px] font-bold leading-tight tracking-[0.09em] text-[#f3e5c8]">
                KALE
              </div>
              <div className="font-display text-[11px] font-semibold leading-tight tracking-[0.16em] text-[#cba356]">
                HAKİMİYETİ
              </div>
            </div>
          </button>

          {/* Navigation Items */}
          <nav className="flex flex-col py-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                section === item.id || (item.id === 'online_lobby' && section === 'online_vote');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`group relative flex cursor-pointer items-center gap-3 px-5 py-2.5 text-left text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-gradient-to-r from-[#d2a957]/16 to-transparent text-[#f5e3ba]'
                      : 'text-[#b5a68e] hover:bg-white/[0.03] hover:text-[#eadcc3]'
                  }`}
                >
                  {active && (
                    <span className="absolute top-1.5 bottom-1.5 left-0 w-[3px] bg-[#d6ac55]" />
                  )}
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-[#e0b865]' : 'text-[#8c7c63] group-hover:text-[#c7b08a]'
                    }`}
                  />
                  <span>{item.label}</span>
                  {item.id === 'online_lobby' && currentRoom && (
                    <span className="ml-auto h-2 w-2 rounded-full bg-emerald-400" title="Aktif oda" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Player Identity Card */}
        <div className="border-t border-[#6e5734]/35 bg-[#100c09]/90 p-3.5">
          <button
            type="button"
            onClick={() => setSection('profile')}
            className="flex w-full cursor-pointer items-center gap-2.5 text-left"
          >
            <PlayerPortrait
              avatarDataUrl={profile.avatarDataUrl}
              name={profile.name}
              frameColor={equippedFrame?.accent || '#b58d46'}
              sizeCls="h-10 w-10"
              textCls="text-sm"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 truncate text-xs font-semibold text-[#f3e8d4]">
                <span className="truncate">{profile.name}</span>
                {profile.isAdmin && (
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-label="Admin" />
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-[#a6967d]">
                <span>Sv.{profile.level}</span>
                <span className="text-[#5d4c34]">·</span>
                <span className="flex items-center gap-0.5 font-mono-num font-semibold text-[#e3bf72]">
                  <Coins className="h-3 w-3" />
                  {profile.coins}
                </span>
              </div>
            </div>
          </button>

          <div className="mt-2.5 flex items-center justify-between border-t border-white/[0.06] pt-2 text-[10px]">
            <span className="flex items-center gap-1.5 text-[#a99b84]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connected ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              {connected ? 'Sunucu Açık' : 'Bağlanıyor...'}
            </span>
            <span className="font-mono-num text-[#7e705c]">v2.0</span>
          </div>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <main className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Market Toast Notification */}
        {marketToast && (section === 'market' || section === 'collection') && (
          <div
            className={`absolute top-4 right-5 z-50 rounded-[3px] border px-3.5 py-2 text-xs font-semibold shadow-xl ${
              marketToast.tone === 'good'
                ? 'border-emerald-400/55 bg-[#122218]/95 text-emerald-200'
                : 'border-amber-400/55 bg-[#261a10]/95 text-amber-200'
            }`}
          >
            {marketToast.text}
          </div>
        )}

        {/* ============================================================
            HOME — Cinematic open 3D castle diorama view
           ============================================================ */}
        {section === 'home' && (
          <div className="flex h-full flex-col justify-end p-8 lg:p-11">
            <div className="flex max-w-3xl flex-wrap items-end justify-between gap-6">
              <div>
                <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.26em] text-[#d6b267]">
                  <span className="h-px w-7 bg-[#d6b267]/70" />
                  Gerçek Zamanlı Strateji
                </div>
                <h1 className="font-display text-4xl font-bold tracking-[0.06em] text-[#f7ebd4] drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] sm:text-5xl">
                  Kale Hakimiyeti
                </h1>
                <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[#d9cbb3] drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                  Kaleni tahkim et, değirmen ve limanlarla ekonomini büyüt, kuşatma makineleriyle düşman kalelerini fethet.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onStartBotMatch(selectedMapId)}
                    className="rts-btn flex cursor-pointer items-center gap-2.5 rounded-[3px] border border-[#f2d48c] bg-gradient-to-b from-[#d8ae58] to-[#9b722b] px-7 py-3 text-sm font-bold tracking-wide text-[#1a130b] shadow-[0_6px_22px_rgba(0,0,0,0.5)] hover:from-[#e6bf6b] hover:to-[#ae8134]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    OYNA
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('maps')}
                    className="rts-btn flex cursor-pointer items-center gap-2 rounded-[3px] border border-[#8f7448]/70 bg-[#19130e]/88 px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#e7d9bf] hover:border-[#d6af60] hover:text-[#f8ebd2]"
                  >
                    <MapIcon className="h-3.5 w-3.5 text-[#d6af60]" />
                    Harita Seç
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('online_lobby')}
                    className="rts-btn flex cursor-pointer items-center gap-2 rounded-[3px] border border-[#725e3e]/65 bg-[#19130e]/85 px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#dfd1b7] hover:border-[#d6af60]"
                  >
                    <Globe className="h-3.5 w-3.5 text-[#9bc7dc]" />
                    Online Lobi
                  </button>
                </div>
              </div>

              {/* Compact selected-map cartographic badge */}
              <button
                type="button"
                onClick={() => setSection('maps')}
                className="rts-panel group flex w-60 cursor-pointer flex-col overflow-hidden rounded-[3px] p-1.5 text-left hover:border-[#d6af60]"
              >
                <div className="relative h-28 w-full overflow-hidden rounded-[2px] border border-[#6e5838]/40">
                  <MapPreviewCanvas mapId={selectedMap.id} />
                  <div className="absolute right-1.5 bottom-1.5 rounded-[2px] bg-[#140f0b]/88 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#e3be72]">
                    {selectedMap.difficulty}
                  </div>
                </div>
                <div className="flex items-center justify-between px-1.5 pt-2 pb-1">
                  <div>
                    <div className="font-display text-xs font-bold text-[#f4e7cd] group-hover:text-[#ebd093]">
                      {selectedMap.name}
                    </div>
                    <div className="text-[10px] text-[#a7987e]">
                      {selectedMap.castles} kale · {selectedMap.farms} tarla
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold text-[#c9a355]">Değiştir →</span>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* ============================================================
            MAPS & ONLINE MAP VOTING — Cartographic War Table
           ============================================================ */}
        {(section === 'maps' || (section === 'online_vote' && currentRoom)) && (
          <div className="flex h-full flex-col gap-4 bg-[#120e0b]/86 p-6 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#7a613a]/35 pb-3.5">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-wide text-[#f4e7cd]">
                  {section === 'online_vote' ? `Harita Oylaması · ${voteSecondsLeft} sn` : 'Savaş Haritaları'}
                </h2>
                <p className="mt-0.5 text-xs text-[#a99a82]">
                  {section === 'online_vote'
                    ? 'Odanızdaki oyuncularla en çok oy alan haritada savaş başlayacak.'
                    : 'Tüm kartlar gerçek harita arazisinden üretilmiş topoğrafik önizlemeler gösterir.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {section === 'online_vote' && isHost && (
                  <button
                    type="button"
                    onClick={onStartOnlineMatchNow}
                    className="rts-btn flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#f2d48c] bg-gradient-to-b from-[#d8ae58] to-[#9b722b] px-4 py-1.5 text-xs font-bold text-[#1a130b]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" /> Hemen Başlat
                  </button>
                )}
                <MedievalSegmented
                  compact
                  value={mapFilter}
                  onChange={setMapFilter}
                  options={MAP_FILTERS.map((f) => ({ value: f.id, label: f.label }))}
                />
                <MedievalSegmented
                  compact
                  value={mapSort}
                  onChange={setMapSort}
                  options={[
                    { value: 'difficulty', label: 'Zorluk' },
                    { value: 'name', label: 'İsim' },
                    { value: 'farms', label: 'Tarla' },
                    { value: 'fishing', label: 'Balık' },
                  ]}
                />
              </div>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr]">
              {/* Left Map Cards Grid */}
              <div className="grid auto-rows-max grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
                {filteredMaps.map((m) => {
                  const isSel = selectedMapId === m.id;
                  const votes =
                    section === 'online_vote'
                      ? currentRoom?.voteCounts[m.id] ?? 0
                      : botVotes[m.id] ?? 0;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        if (section === 'online_vote') {
                          setSelectedMapId(m.id);
                          onVoteOnlineMap(m.id);
                        } else {
                          selectMapForBot(m.id);
                        }
                      }}
                      className={`rts-panel group flex cursor-pointer flex-col overflow-hidden rounded-[3px] p-1.5 text-left transition-colors ${
                        isSel
                          ? 'border-[#e0b865] bg-[#2a2016]/95'
                          : 'border-[#6d5736]/55 hover:border-[#b7934d]'
                      }`}
                    >
                      <div className="relative h-32 w-full overflow-hidden rounded-[2px] border border-[#5f4b2f]/40">
                        <MapPreviewCanvas mapId={m.id} />
                        <span className="absolute top-1.5 left-1.5 rounded-[2px] bg-[#130e0a]/88 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#e2c27b]">
                          {m.difficulty}
                        </span>
                        {votes > 0 && (
                          <span className="absolute top-1.5 right-1.5 flex items-center gap-1 rounded-[2px] border border-[#e0b865]/60 bg-[#2a1f10]/92 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#f3d997]">
                            <Vote className="h-3 w-3" /> {votes}
                          </span>
                        )}
                      </div>
                      <div className="px-1.5 pt-2.5 pb-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-[#f5e8cf]">{m.name}</span>
                          <span className="text-[10px] text-[#a7977c]">{m.maxPlayers} Kişi</span>
                        </div>
                        <div className="mt-0.5 truncate text-[10px] text-[#a7977c]">{m.tagline}</div>
                        <div className="mt-2 flex items-center gap-3 border-t border-white/[0.06] pt-1.5 font-mono-num text-[10px] text-[#d5c6ac]">
                          <span>{m.castles} Kale</span>
                          <span className="text-[#5e4d36]">·</span>
                          <span>{m.farms} Tarla</span>
                          {m.fishingSpots > 0 && (
                            <>
                              <span className="text-[#5e4d36]">·</span>
                              <span className="text-[#8ad0e8]">{m.fishingSpots} Balık</span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Interactive Topographic War Map Inspector */}
              <div className="rts-panel flex min-h-0 flex-col overflow-hidden rounded-[3px] p-4">
                <div className="relative h-56 w-full shrink-0 overflow-hidden rounded-[2px] border border-[#735c39]/55">
                  <MapPreviewCanvas mapId={selectedMap.id} interactive className="h-full w-full" />
                </div>

                <div className="mt-3.5 min-h-0 flex-1 overflow-y-auto pr-1">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-xl font-bold text-[#f6e8cd]">{selectedMap.name}</h3>
                      <div className="text-[11px] text-[#b4a489]">{selectedMap.sizeLabel} · {selectedMap.terrainSummary}</div>
                    </div>
                    <span className="rounded-[2px] border border-[#a88647]/50 bg-[#2a1f13] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#e4c173]">
                      {selectedMap.difficulty}
                    </span>
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-[#d6c8b0]">{selectedMap.description}</p>

                  <div className="mt-3 grid grid-cols-4 gap-2 border-y border-[#7a623c]/30 py-2.5 text-center">
                    <div>
                      <div className="font-mono-num text-sm font-bold text-[#f3e6cb]">{selectedMap.castles}</div>
                      <div className="text-[9px] uppercase tracking-wider text-[#9d8e75]">Kale</div>
                    </div>
                    <div>
                      <div className="font-mono-num text-sm font-bold text-[#e2be6b]">{selectedMap.farms}</div>
                      <div className="text-[9px] uppercase tracking-wider text-[#9d8e75]">Tarla</div>
                    </div>
                    <div>
                      <div className="font-mono-num text-sm font-bold text-[#8fd3eb]">{selectedMap.fishingSpots}</div>
                      <div className="text-[9px] uppercase tracking-wider text-[#9d8e75]">Balık</div>
                    </div>
                    <div>
                      <div className="font-mono-num text-sm font-bold text-[#d5c3a1]">{selectedMap.bridgesCount}</div>
                      <div className="text-[9px] uppercase tracking-wider text-[#9d8e75]">Köprü</div>
                    </div>
                  </div>

                  <div className="mt-3 text-[11px] text-[#c7b89d]">
                    <span className="font-semibold text-[#e2be76]">Kritik Geçit:</span> {selectedMap.chokepoints}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 text-[10px]">
                    <div className="rounded-[2px] border border-emerald-500/25 bg-emerald-950/25 p-2">
                      <div className="mb-1 font-semibold uppercase tracking-wider text-emerald-300">Avantajlar</div>
                      {selectedMap.pros.map((p) => (
                        <div key={p} className="text-[#cbd9cc]">+ {p}</div>
                      ))}
                    </div>
                    <div className="rounded-[2px] border border-amber-500/25 bg-amber-950/20 p-2">
                      <div className="mb-1 font-semibold uppercase tracking-wider text-amber-300">Riskler</div>
                      {selectedMap.cons.map((c) => (
                        <div key={c} className="text-[#ddd0bc]">− {c}</div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#7a623c]/35 pt-3">
                  {section === 'maps' ? (
                    <>
                      <div className="w-44">
                        <MedievalSegmented
                          compact
                          value={settings.botDifficulty}
                          onChange={(d) => onUpdateSettings({ botDifficulty: d })}
                          options={(['easy', 'normal', 'hard'] as BotDifficulty[]).map((d) => ({
                            value: d,
                            label: DIFF_LABELS[d],
                          }))}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => onStartBotMatch(selectedMap.id)}
                        className="rts-btn flex cursor-pointer items-center gap-2 rounded-[3px] border border-[#f2d48c] bg-gradient-to-b from-[#d8ae58] to-[#9b722b] px-5 py-2.5 text-xs font-bold text-[#1a130b] hover:from-[#e6bf6b] hover:to-[#ae8134]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Botla Başlat
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onVoteOnlineMap(selectedMap.id)}
                      className="rts-btn flex w-full cursor-pointer items-center justify-center gap-2 rounded-[3px] border border-[#f2d48c] bg-gradient-to-b from-[#d8ae58] to-[#9b722b] px-5 py-2.5 text-xs font-bold text-[#1a130b]"
                    >
                      <Vote className="h-3.5 w-3.5" />
                      {selectedMap.name} İçin Oy Ver
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            ONLINE LOBBY — Real WebSocket Multiplayer State Only
           ============================================================ */}
        {section === 'online_lobby' && (
          <div className="flex h-full flex-col gap-4 bg-[#120e0b]/88 p-6 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#7a613a]/35 pb-3.5">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-wide text-[#f4e7cd]">Online Lobi</h2>
                <p className="mt-0.5 flex items-center gap-2 text-xs text-[#a99a82]">
                  <span className={`h-2 w-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  {connected
                    ? 'Çok oyunculu sunucuya bağlı · Tüm odalar canlıdır'
                    : 'Sunucu bağlantısı kuruluyor...'}
                </p>
              </div>
              {!currentRoom && (
                <button
                  type="button"
                  disabled={!connected}
                  onClick={onRefreshRooms}
                  className="rts-btn flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#7c6540]/60 bg-[#201912] px-3.5 py-1.5 text-xs font-semibold text-[#e6d7bc] hover:border-[#d6af60] disabled:opacity-45"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Yenile
                </button>
              )}
            </div>

            {onlineError && (
              <div className="rounded-[3px] border border-red-400/50 bg-red-950/55 px-3.5 py-2 text-xs text-red-200">
                {onlineError}
              </div>
            )}

            {currentRoom ? (
              /* Inside an Active Real Room */
              <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
                <div className="rts-panel flex min-h-0 flex-col rounded-[3px] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#7a623c]/30 pb-3.5">
                    <div>
                      <div className="font-display text-xl font-bold text-[#f5e7cb]">{currentRoom.name}</div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-[#b7a689]">
                        <span>Oda Kodu:</span>
                        <button
                          type="button"
                          onClick={() => handleCopyRoomCode(currentRoom.code)}
                          className="flex cursor-pointer items-center gap-1.5 rounded-[2px] border border-[#c9a355]/50 bg-[#241b12] px-2 py-0.5 font-mono-num text-xs font-bold text-[#f2d389]"
                        >
                          {currentRoom.code}
                          {copiedCode ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onLeaveRoom}
                      className="rts-btn flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-red-400/40 bg-red-950/35 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-950/55"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Ayrıl
                    </button>
                  </div>

                  {/* Player Slots (6 max real capacity) */}
                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {Array.from({ length: 6 }).map((_, idx) => {
                      const p = currentRoom.players.find((pl) => pl.slotIndex === idx) ?? currentRoom.players[idx];
                      if (!p) {
                        return (
                          <div
                            key={idx}
                            className="flex items-center justify-between rounded-[3px] border border-dashed border-[#5f4d36]/55 bg-[#16110d]/60 px-3.5 py-3 text-xs text-[#7c6e58]"
                          >
                            <span>Boş Yuva #{idx + 1}</span>
                            <span className="text-[10px] uppercase tracking-wider">Bekleniyor</span>
                          </div>
                        );
                      }
                      const isMe = p.id === clientId;
                      return (
                        <div
                          key={p.id}
                          className={`flex items-center gap-3 rounded-[3px] border px-3.5 py-2.5 ${
                            isMe
                              ? 'border-[#d6af60]/65 bg-[#2a2015]'
                              : 'border-[#6e5939]/50 bg-[#1d1712]'
                          }`}
                        >
                          <PlayerPortrait
                            avatarDataUrl={isMe ? profile.avatarDataUrl : null}
                            name={p.name}
                            frameColor={p.isHost ? '#e0b865' : '#6c5a3f'}
                            sizeCls="h-9 w-9"
                            textCls="text-xs"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 truncate text-xs font-semibold text-[#f3e6cb]">
                              {p.name}
                              {p.isHost && <Crown className="h-3.5 w-3.5 shrink-0 text-[#e0b865]" />}
                            </div>
                            <div className="text-[10px] text-[#a7977c]">
                              Sv.{p.level} {isMe ? '· Sen' : ''} {p.isHost ? '· Kurucu' : ''}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right Match Controls & Selected Map */}
                <div className="rts-panel flex flex-col justify-between gap-4 rounded-[3px] p-5">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#b9a075]">
                      Maç Ayarları
                    </div>
                    <div className="mt-2.5 h-36 w-full overflow-hidden rounded-[2px] border border-[#6e5838]/55">
                      <MapPreviewCanvas mapId={currentRoom.selectedMapId ?? selectedMapId} />
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="text-[#a99a82]">Durum</span>
                      <span className="font-semibold text-[#e6c477]">
                        {currentRoom.status === 'voting' ? 'Harita Oylamasında' : 'Bekleme Odası'}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs">
                      <span className="text-[#a99a82]">Oyuncu</span>
                      <span className="font-mono-num font-semibold text-[#f3e6cb]">
                        {currentRoom.players.length} / 6
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    {isHost ? (
                      <>
                        <button
                          type="button"
                          onClick={onStartOnlineVoting}
                          className="rts-btn flex w-full cursor-pointer items-center justify-center gap-2 rounded-[3px] border border-[#f2d48c] bg-gradient-to-b from-[#d8ae58] to-[#9b722b] px-4 py-2.5 text-xs font-bold text-[#1a130b]"
                        >
                          <Vote className="h-4 w-4" /> Harita Oylamasını Başlat
                        </button>
                        <button
                          type="button"
                          onClick={onStartOnlineMatchNow}
                          className="rts-btn flex w-full cursor-pointer items-center justify-center gap-2 rounded-[3px] border border-[#7c6540]/60 bg-[#221b14] px-4 py-2 text-xs font-semibold text-[#e8dbc2] hover:border-[#d6af60]"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" /> Maçı Hemen Başlat
                        </button>
                      </>
                    ) : (
                      <div className="rounded-[2px] border border-[#6e5939]/45 bg-[#1b1510] px-3 py-2.5 text-center text-xs text-[#b7a689]">
                        Oda kurucusunun oylamayı veya maçı başlatması bekleniyor.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* Lobby Browser + Create / Join Panels */
              <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
                {/* Left Create & Join Column */}
                <div className="flex flex-col gap-4">
                  <div className="rts-panel rounded-[3px] p-4">
                    <h3 className="font-display text-sm font-bold text-[#f4e5c8]">Oda Oluştur</h3>
                    <p className="mt-1 text-[11px] text-[#a3947b]">
                      Arkadaşlarınla kod paylaşarak veya açık listeden katılmalarını sağlayarak oyna.
                    </p>
                    <input
                      type="text"
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      maxLength={28}
                      placeholder="Oda adı..."
                      className="mt-3 w-full rounded-[2px] border border-[#6a5538] bg-[#120e0b] px-3 py-2 text-xs text-[#f3e6cb] outline-none focus:border-[#d8b15e]"
                    />
                    <button
                      type="button"
                      disabled={!connected || !roomName.trim()}
                      onClick={() => onCreateRoom(roomName.trim())}
                      className="rts-btn mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[3px] border border-[#f2d48c] bg-gradient-to-b from-[#d8ae58] to-[#9b722b] py-2.5 text-xs font-bold text-[#1a130b] disabled:opacity-45"
                    >
                      <Plus className="h-3.5 w-3.5" /> Oda Kur
                    </button>
                  </div>

                  <div className="rts-panel rounded-[3px] p-4">
                    <h3 className="font-display text-sm font-bold text-[#f4e5c8]">Kodla Katıl</h3>
                    <p className="mt-1 text-[11px] text-[#a3947b]">
                      Bir arkadaşından aldığın 6 haneli oda kodunu gir.
                    </p>
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      maxLength={8}
                      placeholder="Örn: AB12CD"
                      className="mt-3 w-full rounded-[2px] border border-[#6a5538] bg-[#120e0b] px-3 py-2 font-mono-num text-xs uppercase tracking-[0.18em] text-[#f3e6cb] outline-none focus:border-[#d8b15e]"
                    />
                    <button
                      type="button"
                      disabled={!connected || joinCode.trim().length < 4}
                      onClick={() => onJoinRoom(joinCode)}
                      className="rts-btn mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[3px] border border-[#8e7346] bg-[#241c14] py-2.5 text-xs font-semibold text-[#f1e4cb] hover:border-[#d8b15e] disabled:opacity-45"
                    >
                      Odaya Gir
                    </button>
                  </div>
                </div>

                {/* Right Real Public Rooms List */}
                <div className="rts-panel flex min-h-0 flex-col rounded-[3px] p-4">
                  <div className="mb-3 flex items-center justify-between border-b border-[#7a623c]/30 pb-2.5">
                    <span className="font-display text-sm font-bold text-[#f4e5c8]">Açık Odalar</span>
                    <span className="font-mono-num text-[11px] text-[#b4a386]">{rooms.length} oda</span>
                  </div>

                  {rooms.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
                      <Users className="h-9 w-9 text-[#6e5a3e]" />
                      <div className="mt-3 font-display text-base font-semibold text-[#e6d6b9]">
                        Şu anda açık oda yok
                      </div>
                      <p className="mt-1 max-w-xs text-xs text-[#9c8d75]">
                        Sol taraftan yeni bir oda kurabilir veya bir oda kodu girerek mevcut bir lobiye katılabilirsin.
                      </p>
                      <button
                        type="button"
                        disabled={!connected}
                        onClick={onRefreshRooms}
                        className="rts-btn mt-4 flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#7c6540]/60 bg-[#201912] px-4 py-1.5 text-xs font-semibold text-[#e6d7bc] hover:border-[#d6af60] disabled:opacity-45"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Listeyi Yenile
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 overflow-y-auto pr-1">
                      {rooms.map((r) => (
                        <div
                          key={r.code}
                          className="flex items-center justify-between gap-3 rounded-[3px] border border-[#6e5939]/50 bg-[#1b1510] px-4 py-3"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-[#f3e6cb]">{r.name}</div>
                            <div className="mt-0.5 flex items-center gap-2 font-mono-num text-[10px] text-[#a7977c]">
                              <span>Kod: {r.code}</span>
                              <span>·</span>
                              <span>{r.playerCount}/{r.maxPlayers} Oyuncu</span>
                              <span>·</span>
                              <span className="text-[#dec07a]">
                                {r.status === 'playing' ? 'Oyunda' : r.status === 'voting' ? 'Oylama' : 'Lobide'}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!connected || r.status === 'playing' || r.playerCount >= r.maxPlayers}
                            onClick={() => onJoinRoom(r.code)}
                            className="rts-btn shrink-0 cursor-pointer rounded-[3px] border border-[#d6af60]/60 bg-[#322516] px-4 py-1.5 text-xs font-semibold text-[#f3dca0] hover:bg-[#42311c] disabled:opacity-40"
                          >
                            Katıl
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            MARKET — Purchasable Storefront (Unowned Items Only)
           ============================================================ */}
        {section === 'market' && (
          <div className="flex h-full flex-col gap-3.5 bg-[#120e0b]/90 p-6 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#7a613a]/35 pb-3">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-wide text-[#f4e7cd]">Mağaza</h2>
                <p className="mt-0.5 text-xs text-[#a99a82]">
                  {unownedItemsAll.length > 0
                    ? `Satın alınabilir ${unownedItemsAll.length} yeni görünüm seni bekliyor.`
                    : 'Mağazadaki tüm görünümleri açtın!'}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSection('collection')}
                  className="rts-btn flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#6e5939]/60 bg-[#1e1711] px-3 py-1.5 text-[11px] font-semibold text-[#e6d6ba] hover:border-[#d6af60]"
                >
                  <Package className="h-3.5 w-3.5 text-[#cba356]" />
                  Koleksiyonum ({ownedItemsAll.length})
                </button>
                <div className="flex items-center gap-1.5 rounded-[3px] border border-[#9e7c3e]/55 bg-[#1f170f] px-3 py-1.5 font-mono-num text-sm font-bold text-[#e8c36c]">
                  <Coins className="h-4 w-4" />
                  {profile.coins}
                </div>
              </div>
            </div>

            {/* Featured Spotlight Banner */}
            {featuredShopItem && !marketSearch.trim() && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-[4px] border border-[#b78f48]/45 bg-gradient-to-r from-[#281e13]/95 via-[#1f1811]/95 to-[#17120d]/95 px-4 py-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[3px] border border-[#8e703f]/60 bg-[#14100c]">
                    <CosmeticPreview item={featuredShopItem} size="sm" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#e0b865]">
                      Öne Çıkan · {RARITY_META[featuredShopItem.rarity].label}
                    </div>
                    <div className="font-display truncate text-base font-bold text-[#f6e8cd]">
                      {featuredShopItem.name}
                    </div>
                    <div className="truncate text-[11px] text-[#b5a58a]">
                      {CATEGORY_LABELS[featuredShopItem.category]} · {featuredShopItem.description}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMarketCat(featuredShopItem.category);
                      setMarketRarity('all');
                      setPreviewItemId(featuredShopItem.id);
                    }}
                    className="rts-btn cursor-pointer rounded-[3px] border border-[#7c643c]/60 bg-[#1d1610] px-3 py-1.5 text-[11px] font-semibold text-[#e6d7bd] hover:border-[#d6af60]"
                  >
                    İncele
                  </button>
                  <button
                    type="button"
                    disabled={profile.coins < featuredShopItem.price}
                    onClick={() => onPurchaseCosmetic(featuredShopItem.id)}
                    className="rts-btn flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#f2d48c] bg-gradient-to-b from-[#d8ae58] to-[#9b722b] px-3.5 py-1.5 text-[11px] font-bold text-[#1a130b] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Coins className="h-3.5 w-3.5" />
                    {featuredShopItem.price} Satın Al
                  </button>
                </div>
              </div>
            )}

            {/* Category Tabs (showing unowned count per category) + Sort + Search */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
                {CATEGORY_META.map((catMeta) => {
                  const active = marketCat === catMeta.id;
                  const buyableCount = unownedItemsAll.filter((it) => it.category === catMeta.id).length;
                  return (
                    <button
                      key={catMeta.id}
                      type="button"
                      onClick={() => setMarketCat(catMeta.id)}
                      className={`rts-btn shrink-0 cursor-pointer rounded-[2px] border px-3 py-1.5 text-[11px] font-semibold ${
                        active
                          ? 'border-[#d6af60] bg-[#362818] text-[#f5dfae]'
                          : 'border-[#5f4d36]/60 bg-[#1a1410] text-[#b0a087] hover:text-[#e8d9bf]'
                      }`}
                    >
                      {catMeta.label}
                      <span className={`ml-1.5 font-mono-num text-[10px] ${active ? 'text-[#e8c36c]' : 'text-[#87775f]'}`}>
                        {buyableCount}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <MedievalSegmented<'price_asc' | 'price_desc' | 'rarity'>
                  compact
                  value={marketSort}
                  onChange={setMarketSort}
                  options={[
                    { value: 'price_asc', label: 'Ucuz' },
                    { value: 'price_desc', label: 'Pahalı' },
                    { value: 'rarity', label: 'Nadirlik' },
                  ]}
                />
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8c7d66]" />
                  <input
                    type="text"
                    value={marketSearch}
                    onChange={(e) => setMarketSearch(e.target.value)}
                    placeholder="Mağazada ara..."
                    className="w-40 rounded-[2px] border border-[#614f37] bg-[#120e0b] py-1.5 pr-2.5 pl-8 text-xs text-[#efe2ca] outline-none focus:border-[#d6af60]"
                  />
                </div>
              </div>
            </div>

            {/* Rarity Filter Strip */}
            <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
              {RARITY_LIST.map((r) => {
                const active = marketRarity === r.id;
                const col = r.id === 'all' ? '#d6af60' : RARITY_META[r.id].color;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setMarketRarity(r.id)}
                    className={`cursor-pointer rounded-[2px] border px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#2a2016] text-[#f5e7cb]'
                        : 'border-transparent bg-transparent text-[#968770] hover:text-[#dfd0b6]'
                    }`}
                    style={active ? { borderColor: col } : undefined}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>

            {/* Purchasable Grid + Purchase Inspector */}
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
              <div className="grid auto-rows-max grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3 xl:grid-cols-4">
                {marketItems.map((it) => {
                  const selected = activeMarketPreview?.id === it.id;
                  const canAfford = profile.coins >= it.price;
                  const rarity = RARITY_META[it.rarity];
                  return (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => setPreviewItemId(it.id)}
                      className={`rts-panel flex cursor-pointer flex-col gap-2 rounded-[3px] p-2 text-left transition-colors ${
                        selected ? 'border-[#e0b865] bg-[#2c2217]' : 'border-[#614e35]/55 hover:border-[#b7934d]'
                      }`}
                    >
                      <CosmeticPreview item={it} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-semibold text-[#f3e6cb]">{it.name}</div>
                        <div className="mt-0.5 flex items-center justify-between text-[10px]">
                          <span style={{ color: rarity.color }}>{rarity.label}</span>
                          <span
                            className={`flex items-center gap-0.5 font-mono-num font-bold ${
                              canAfford ? 'text-[#e8c36c]' : 'text-red-300/80'
                            }`}
                          >
                            <Coins className="h-2.5 w-2.5" />
                            {it.price}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
                {marketItems.length === 0 && (
                  <div className="col-span-full flex flex-col items-center justify-center rounded-[4px] border border-dashed border-[#6e5939]/50 bg-[#17120e]/60 px-6 py-14 text-center">
                    <ShoppingBag className="h-9 w-9 text-[#8c7448]" />
                    <div className="mt-3 font-display text-base font-semibold text-[#efe1c5]">
                      {unownedItemsAll.some((it) => it.category === marketCat)
                        ? 'Filtreye uygun ürün yok'
                        : 'Bu kategorideki tüm görünümlere sahipsin!'}
                    </div>
                    <p className="mt-1 max-w-xs text-xs text-[#9c8d75]">
                      Sahip olduğun görünümleri kuşanmak için Koleksiyon ekranına geçebilirsin.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setColCat(marketCat);
                        setSection('collection');
                      }}
                      className="rts-btn mt-4 cursor-pointer rounded-[3px] border border-[#c9a255]/60 bg-[#2a2015] px-4 py-1.5 text-xs font-semibold text-[#f3dca0] hover:bg-[#382b1b]"
                    >
                      Koleksiyonda Gör →
                    </button>
                  </div>
                )}
              </div>

              {/* Right Purchase Inspector */}
              {activeMarketPreview ? (
                (() => {
                  const it = activeMarketPreview;
                  const canAfford = profile.coins >= it.price;
                  const remaining = profile.coins - it.price;
                  const rarity = RARITY_META[it.rarity];
                  return (
                    <div className="rts-panel flex flex-col justify-between gap-3 rounded-[3px] p-4">
                      <div>
                        <CosmeticPreview item={it} size="lg" />
                        <div className="mt-1.5 text-center text-[10px] text-[#9b8c74]">
                          {it.category === 'profile_frame' || it.category === 'title'
                            ? CATEGORY_LABELS[it.category]
                            : 'Döndürmek için sürükle'}
                        </div>

                        <div className="mt-3 flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-lg font-bold text-[#f6e8cd]">{it.name}</h3>
                            <div className="text-[11px] font-semibold" style={{ color: rarity.color }}>
                              {rarity.label} · {CATEGORY_LABELS[it.category]}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 rounded-[2px] border border-[#9e7c3e]/50 bg-[#231b11] px-2 py-1 font-mono-num text-xs font-bold text-[#e8c36c]">
                            <Coins className="h-3.5 w-3.5" />
                            {it.price}
                          </div>
                        </div>

                        <p className="mt-2.5 text-xs leading-relaxed text-[#cfc1a8]">{it.description}</p>
                      </div>

                      <div className="flex flex-col gap-2.5 border-t border-[#7a623c]/30 pt-3">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#a5957b]">Satın alım sonrası bakiye</span>
                          <span
                            className={`font-mono-num font-bold ${
                              canAfford ? 'text-emerald-300' : 'text-red-300'
                            }`}
                          >
                            {canAfford ? `${remaining} Altın` : `${Math.abs(remaining)} Altın eksik`}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onPurchaseCosmetic(it.id)}
                          className="rts-btn flex w-full cursor-pointer items-center justify-center gap-2 rounded-[3px] border border-[#f2d48c] bg-gradient-to-b from-[#d8ae58] to-[#9b722b] py-2.5 text-xs font-bold text-[#1a130b] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Coins className="h-3.5 w-3.5" />
                          {canAfford ? `Satın Al (${it.price} Altın)` : 'Yetersiz Altın'}
                        </button>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="rts-panel flex flex-col items-center justify-center rounded-[3px] p-6 text-center">
                  <Check className="h-8 w-8 text-emerald-400" />
                  <div className="mt-2 font-display text-sm font-bold text-[#f3e6cb]">Alınacak Ürün Yok</div>
                  <p className="mt-1 text-xs text-[#a5957b]">
                    Satın aldığın tüm görünümler Koleksiyon bölümünde kuşanılmaya hazır.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================
            COLLECTION — Owned Wardrobe & Active Loadout Bar
           ============================================================ */}
        {section === 'collection' && (
          <div className="flex h-full flex-col gap-3.5 bg-[#120e0b]/90 p-6 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#7a613a]/35 pb-3">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-wide text-[#f4e7cd]">Koleksiyon</h2>
                <p className="mt-0.5 text-xs text-[#a99a82]">
                  Sahip olduğun görünümleri incele ve tek tıkla kuşan.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-44">
                  <div className="flex items-center justify-between font-mono-num text-[10px] text-[#cbbda4]">
                    <span>İlerleme</span>
                    <span className="font-bold text-[#e8c36c]">
                      {ownedItemsAll.length} / {COSMETIC_ITEMS.length} (%{collectionPct})
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-[2px] border border-[#5e4b30] bg-[#110d09]">
                    <div
                      className="h-full bg-gradient-to-r from-[#9e7430] to-[#e4bd68]"
                      style={{ width: `${collectionPct}%` }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSection('market')}
                  className="rts-btn flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#d6af60]/60 bg-[#2b2013] px-3 py-1.5 text-[11px] font-semibold text-[#f3dca0] hover:bg-[#3a2b19]"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  Mağaza ({unownedItemsAll.length})
                </button>
              </div>
            </div>

            {/* Active Equipped Loadout Strip */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {CATEGORY_META.map((catMeta) => {
                const eqId = profile.equipped[catMeta.id] ?? DEFAULT_EQUIPPED[catMeta.id];
                const eqItem = getCosmeticById(eqId);
                if (!eqItem) return null;
                const activeSlot = colPreviewId === eqItem.id;
                return (
                  <button
                    key={catMeta.id}
                    type="button"
                    onClick={() => {
                      setColCat(catMeta.id);
                      setColPreviewId(eqItem.id);
                    }}
                    className={`rts-btn flex cursor-pointer items-center gap-2 rounded-[3px] border px-2.5 py-2 text-left ${
                      activeSlot
                        ? 'border-[#e0b865] bg-[#2c2216]'
                        : 'border-[#614e35]/55 bg-[#19130e] hover:border-[#b7934d]'
                    }`}
                  >
                    <span
                      className="h-6 w-6 shrink-0 rounded-[2px] border"
                      style={{ backgroundColor: eqItem.color, borderColor: eqItem.accent }}
                    />
                    <div className="min-w-0">
                      <div className="text-[9px] uppercase tracking-wider text-[#9d8e75]">
                        {catMeta.label}
                      </div>
                      <div className="truncate text-[11px] font-semibold text-[#f3e6cb]">{eqItem.name}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Collection Filter Tabs + Equipped Toggle + Search */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setColCat('all')}
                  className={`rts-btn shrink-0 cursor-pointer rounded-[2px] border px-3 py-1.5 text-[11px] font-semibold ${
                    colCat === 'all'
                      ? 'border-[#d6af60] bg-[#362818] text-[#f5dfae]'
                      : 'border-[#5f4d36]/60 bg-[#1a1410] text-[#b0a087] hover:text-[#e8d9bf]'
                  }`}
                >
                  Tümü
                  <span className="ml-1.5 font-mono-num text-[10px] text-[#a5957b]">{ownedItemsAll.length}</span>
                </button>
                {CATEGORY_META.map((catMeta) => {
                  const active = colCat === catMeta.id;
                  const totalCat = COSMETIC_ITEMS.filter((it) => it.category === catMeta.id).length;
                  const ownedCat = ownedItemsAll.filter((it) => it.category === catMeta.id).length;
                  return (
                    <button
                      key={catMeta.id}
                      type="button"
                      onClick={() => setColCat(catMeta.id)}
                      className={`rts-btn shrink-0 cursor-pointer rounded-[2px] border px-3 py-1.5 text-[11px] font-semibold ${
                        active
                          ? 'border-[#d6af60] bg-[#362818] text-[#f5dfae]'
                          : 'border-[#5f4d36]/60 bg-[#1a1410] text-[#b0a087] hover:text-[#e8d9bf]'
                      }`}
                    >
                      {catMeta.label}
                      <span className={`ml-1.5 font-mono-num text-[10px] ${active ? 'text-[#e8c36c]' : 'text-[#87775f]'}`}>
                        {ownedCat}/{totalCat}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <MedievalSegmented<'owned' | 'equipped'>
                  compact
                  value={colFilter}
                  onChange={setColFilter}
                  options={[
                    { value: 'owned', label: 'Sahip Olunan' },
                    { value: 'equipped', label: 'Kuşanılı' },
                  ]}
                />
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8c7d66]" />
                  <input
                    type="text"
                    value={colSearch}
                    onChange={(e) => setColSearch(e.target.value)}
                    placeholder="Envanterde ara..."
                    className="w-40 rounded-[2px] border border-[#614f37] bg-[#120e0b] py-1.5 pr-2.5 pl-8 text-xs text-[#efe2ca] outline-none focus:border-[#d6af60]"
                  />
                </div>
              </div>
            </div>

            {/* Owned Grid + Equip Inspector */}
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
              <div className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-1">
                <div className="grid auto-rows-max grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
                  {collectionItems.map((it) => {
                    const equipped = profile.equipped[it.category] === it.id;
                    const selected = activeCollectionPreview?.id === it.id;
                    const rarity = RARITY_META[it.rarity];
                    return (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => setColPreviewId(it.id)}
                        className={`rts-panel flex cursor-pointer flex-col gap-2 rounded-[3px] p-2 text-left transition-colors ${
                          selected
                            ? 'border-[#e0b865] bg-[#2c2217]'
                            : equipped
                              ? 'border-emerald-500/50 bg-[#19231b]'
                              : 'border-[#614e35]/55 hover:border-[#b7934d]'
                        }`}
                      >
                        <CosmeticPreview item={it} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-semibold text-[#f3e6cb]">{it.name}</div>
                          <div className="mt-0.5 flex items-center justify-between text-[10px]">
                            <span style={{ color: rarity.color }}>{rarity.label}</span>
                            {equipped ? (
                              <span className="font-semibold text-emerald-300">Kuşanılı</span>
                            ) : (
                              <span className="text-[#c5b598]">Hazır</span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  {collectionItems.length === 0 && (
                    <div className="col-span-full py-12 text-center text-xs text-[#9c8d75]">
                      Bu filtrede sahip olduğun görünüm bulunamadı.
                    </div>
                  )}
                </div>

                {colCat !== 'all' && unownedItemsAll.some((it) => it.category === colCat) && (
                  <button
                    type="button"
                    onClick={() => {
                      setMarketCat(colCat);
                      setSection('market');
                    }}
                    className="rts-btn flex w-full cursor-pointer items-center justify-center gap-2 rounded-[3px] border border-dashed border-[#8a6d3f]/55 bg-[#1a140f]/75 py-2.5 text-xs font-semibold text-[#e2c27b] hover:border-[#d6af60] hover:bg-[#241b13]"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Bu kategoride {unownedItemsAll.filter((it) => it.category === colCat).length} yeni ürün mağazada →
                  </button>
                )}
              </div>

              {/* Right Equip Inspector */}
              {activeCollectionPreview &&
                (() => {
                  const it = activeCollectionPreview;
                  const equipped = profile.equipped[it.category] === it.id;
                  const rarity = RARITY_META[it.rarity];
                  return (
                    <div className="rts-panel flex flex-col justify-between gap-3 rounded-[3px] p-4">
                      <div>
                        <CosmeticPreview item={it} size="lg" />
                        <div className="mt-1.5 text-center text-[10px] text-[#9b8c74]">
                          {it.category === 'profile_frame' || it.category === 'title'
                            ? CATEGORY_LABELS[it.category]
                            : 'Döndürmek için sürükle'}
                        </div>

                        <div className="mt-3">
                          <h3 className="font-display text-lg font-bold text-[#f6e8cd]">{it.name}</h3>
                          <div className="text-[11px] font-semibold" style={{ color: rarity.color }}>
                            {rarity.label} · {CATEGORY_LABELS[it.category]}
                          </div>
                        </div>

                        <p className="mt-2.5 text-xs leading-relaxed text-[#cfc1a8]">{it.description}</p>
                      </div>

                      <div className="flex flex-col gap-2 border-t border-[#7a623c]/30 pt-3">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#a5957b]">Durum</span>
                          <span className={`font-semibold ${equipped ? 'text-emerald-300' : 'text-[#e6d6ba]'}`}>
                            {equipped ? 'Aktif olarak kuşanılı' : 'Envanterde hazır'}
                          </span>
                        </div>
                        {equipped ? (
                          <button
                            type="button"
                            onClick={() => onUnequipCosmetic(it.category)}
                            className="rts-btn flex w-full cursor-pointer items-center justify-center gap-2 rounded-[3px] border border-[#7c6540]/65 bg-[#231c15] py-2.5 text-xs font-semibold text-[#e6d6ba] hover:border-[#d6af60]"
                          >
                            {DEFAULT_EQUIPPED[it.category] === it.id ? 'Varsayılan Aktif' : 'Varsayılana Dön'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onEquipCosmetic(it.id)}
                            className="rts-btn flex w-full cursor-pointer items-center justify-center gap-2 rounded-[3px] border border-emerald-400/60 bg-emerald-800/65 py-2.5 text-xs font-bold text-emerald-100 hover:bg-emerald-700/70"
                          >
                            <Check className="h-3.5 w-3.5" /> Kuşan
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
            </div>
          </div>
        )}

        {/* ============================================================
            PROFILE — Large Avatar, PC Upload, Stats & Loadout Showcase
           ============================================================ */}
        {section === 'profile' && (
          <div className="flex h-full flex-col gap-5 overflow-y-auto bg-[#120e0b]/88 p-6">
            <div className="border-b border-[#7a613a]/35 pb-3.5">
              <h2 className="font-display text-2xl font-bold tracking-wide text-[#f4e7cd]">Komutan Profili</h2>
              <p className="mt-0.5 text-xs text-[#a99a82]">Görünümün, istatistiklerin ve aktif ekipmanların.</p>
            </div>

            <div className="grid max-w-5xl grid-cols-1 gap-5 lg:grid-cols-[330px_1fr]">
              {/* Left Identity Card */}
              <div className="rts-panel flex flex-col items-center rounded-[3px] p-6 text-center">
                <div className="relative">
                  <PlayerPortrait
                    avatarDataUrl={profile.avatarDataUrl}
                    name={profile.name}
                    frameColor={equippedFrame?.accent || '#c9a255'}
                    sizeCls="h-28 w-28"
                    textCls="text-4xl"
                  />
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarFile}
                  className="hidden"
                />
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rts-btn flex cursor-pointer items-center gap-1.5 rounded-[2px] border border-[#9b7d48] bg-[#261e15] px-3 py-1.5 text-[11px] font-semibold text-[#f1e1c0] hover:border-[#dfb863]"
                  >
                    <Upload className="h-3 w-3" /> Fotoğraf Yükle
                  </button>
                  {profile.avatarDataUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateAvatar(null)}
                      title="Fotoğrafı kaldır"
                      className="rts-btn flex cursor-pointer items-center justify-center rounded-[2px] border border-red-400/35 bg-red-950/35 p-1.5 text-red-200 hover:bg-red-950/60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                {avatarError && <div className="mt-2 text-[10px] text-amber-300">{avatarError}</div>}

                <div className="mt-4 w-full">
                  <label className="text-[10px] uppercase tracking-wider text-[#9c8d75]">Komutan Adı</label>
                  <input
                    type="text"
                    value={profile.name}
                    maxLength={18}
                    onChange={(e) => onUpdateName(e.target.value)}
                    className="mt-1 w-full rounded-[2px] border border-[#6e5738] bg-[#120e0b] px-3 py-2 text-center font-display text-sm font-bold text-[#f4e7cd] outline-none focus:border-[#dfb863]"
                  />
                </div>

                <div className="mt-3 font-display text-xs font-semibold text-[#e2be76]">
                  {equippedTitle?.badgeText || rankLabel(profile.level)}
                </div>

                <div className="mt-4 w-full">
                  <div className="flex justify-between font-mono-num text-[10px] text-[#cbbda4]">
                    <span>Seviye {profile.level}</span>
                    <span>
                      {profile.xp} / {nextXp} XP
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-[2px] border border-[#5e4b30] bg-[#110d09]">
                    <div
                      className="h-full bg-gradient-to-r from-[#9e7430] to-[#e4bd68]"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Right Stats & Equipped Loadout */}
              <div className="flex flex-col gap-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    { label: 'Galibiyet', value: String(profile.wins), accent: 'text-emerald-300' },
                    { label: 'Yenilgi', value: String(profile.defeats), accent: 'text-red-300' },
                    { label: 'Kazanma Oranı', value: `%${winRate}`, accent: 'text-[#e8c36c]' },
                    { label: 'Oynama Süresi', value: formatPlaytime(profile.totalPlaytimeSec), accent: 'text-[#f3e6cb]' },
                    { label: 'Altın', value: String(profile.coins), accent: 'text-[#e8c36c]' },
                    {
                      label: 'Kozmetik',
                      value: `${profile.ownedCosmetics.length}/${COSMETIC_ITEMS.length}`,
                      accent: 'text-[#9fd3e8]',
                    },
                  ].map((s) => (
                    <div key={s.label} className="rts-panel rounded-[3px] p-4">
                      <div className={`font-mono-num text-xl font-bold ${s.accent}`}>{s.value}</div>
                      <div className="mt-1 text-[10px] uppercase tracking-wider text-[#9d8d74]">{s.label}</div>
                    </div>
                  ))}
                </div>

                {/* Equipped Loadout */}
                <div className="rts-panel rounded-[3px] p-5">
                  <div className="mb-3 flex items-center justify-between border-b border-[#7a623c]/30 pb-2">
                    <span className="font-display text-sm font-bold text-[#f4e5c8]">Kuşanılı Görünümler</span>
                    <button
                      type="button"
                      onClick={() => setSection('collection')}
                      className="cursor-pointer text-[11px] font-semibold text-[#dfb863] hover:underline"
                    >
                      Koleksiyonu Aç →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {CATEGORY_META.map((catMeta) => {
                      const cat = catMeta.id;
                      const item = getCosmeticById(profile.equipped[cat] ?? DEFAULT_EQUIPPED[cat]);
                      if (!item) return null;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setColCat(cat);
                            setColPreviewId(item.id);
                            setSection('collection');
                          }}
                          className="flex cursor-pointer items-center gap-2.5 rounded-[2px] border border-[#5f4d36]/55 bg-[#1b1510] p-2 text-left hover:border-[#c9a355]"
                        >
                          <span
                            className="h-7 w-7 shrink-0 rounded-[2px] border"
                            style={{ backgroundColor: item.color, borderColor: item.accent }}
                          />
                          <div className="min-w-0">
                            <div className="text-[9px] uppercase tracking-wider text-[#9a8b73]">
                              {catMeta.label}
                            </div>
                            <div className="truncate text-[11px] font-semibold text-[#efe2ca]">{item.name}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {equippedBanner && (
                    <div className="mt-3 flex items-center justify-between rounded-[2px] border border-[#6e5939]/45 bg-[#1a140f] px-3 py-2 text-xs">
                      <span className="text-[#a8987e]">Aktif Sancak:</span>
                      <span className="font-semibold" style={{ color: equippedBanner.accent }}>
                        {equippedBanner.name}
                      </span>
                    </div>
                  )}
                </div>

                {/* Admin Key & Admin Controls */}
                <div className="rts-panel rounded-[3px] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#7a623c]/30 pb-2.5">
                    <div className="flex items-center gap-2">
                      {profile.isAdmin ? (
                        <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <KeyRound className="h-4 w-4 text-[#d6b267]" />
                      )}
                      <span className="font-display text-sm font-bold text-[#f4e5c8]">Admin Modu</span>
                    </div>
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wider ${
                        profile.isAdmin ? 'text-emerald-300' : 'text-[#9a8b73]'
                      }`}
                    >
                      {profile.isAdmin ? 'Aktif' : 'Kilitli'}
                    </span>
                  </div>

                  {!profile.isAdmin ? (
                    <div className="mt-3">
                      <p className="text-xs text-[#b3a389]">
                        Oyun içi admin panelini ve profil yöneticisi araçlarını açmak için Admin Key gir.
                      </p>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const ok = onActivateAdminKey(adminKeyInput.trim());
                          if (ok) {
                            setAdminKeyInput('');
                            setAdminFeedback({ text: 'Admin modu aktif edildi!', tone: 'good' });
                          } else {
                            setAdminFeedback({ text: 'Geçersiz Admin Key.', tone: 'warn' });
                          }
                        }}
                        className="mt-3 flex flex-wrap gap-2"
                      >
                        <input
                          type="password"
                          value={adminKeyInput}
                          onChange={(e) => {
                            setAdminKeyInput(e.target.value);
                            if (adminFeedback) setAdminFeedback(null);
                          }}
                          placeholder="Admin Key..."
                          className="min-w-[180px] flex-1 rounded-[2px] border border-[#6e5738] bg-[#120e0b] px-3 py-2 text-xs text-[#f4e7cd] outline-none focus:border-[#dfb863]"
                        />
                        <button
                          type="submit"
                          disabled={!adminKeyInput.trim()}
                          className="rts-btn cursor-pointer rounded-[2px] border border-[#f2d48c] bg-gradient-to-b from-[#d8ae58] to-[#9b722b] px-4 py-2 text-xs font-bold text-[#1a130b] disabled:opacity-45"
                        >
                          Aktif Et
                        </button>
                      </form>
                      {adminFeedback && (
                        <div
                          className={`mt-2 text-[11px] font-medium ${
                            adminFeedback.tone === 'good' ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {adminFeedback.text}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-col gap-3">
                      <p className="text-xs text-[#cbd7c8]">
                        Admin yetkisi açık. Maç sırasında sol üstteki <span className="font-semibold text-amber-300">Admin</span> butonundan oyun içi hile panelini kullanabilirsin.
                      </p>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <button
                          type="button"
                          onClick={() => onAdminGrantProfile(1000, 0)}
                          className="rts-btn flex cursor-pointer items-center justify-center gap-1 rounded-[2px] border border-[#9e7c3e]/55 bg-[#231b11] px-2.5 py-2 text-[11px] font-semibold text-[#f1d58f] hover:border-[#e0b865]"
                        >
                          <Coins className="h-3 w-3" /> +1000 Altın
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdminGrantProfile(5000, 0)}
                          className="rts-btn flex cursor-pointer items-center justify-center gap-1 rounded-[2px] border border-[#9e7c3e]/55 bg-[#231b11] px-2.5 py-2 text-[11px] font-semibold text-[#f1d58f] hover:border-[#e0b865]"
                        >
                          <Coins className="h-3 w-3" /> +5000 Altın
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdminGrantProfile(0, 500)}
                          className="rts-btn flex cursor-pointer items-center justify-center gap-1 rounded-[2px] border border-sky-400/40 bg-sky-950/35 px-2.5 py-2 text-[11px] font-semibold text-sky-200 hover:border-sky-300/70"
                        >
                          <Sparkles className="h-3 w-3" /> +500 XP
                        </button>
                        <button
                          type="button"
                          onClick={onAdminUnlockAllCosmetics}
                          className="rts-btn flex cursor-pointer items-center justify-center gap-1 rounded-[2px] border border-emerald-400/45 bg-emerald-950/35 px-2.5 py-2 text-[11px] font-semibold text-emerald-200 hover:border-emerald-300/70"
                        >
                          <Check className="h-3 w-3" /> Tüm Kozmetikler
                        </button>
                      </div>
                      <div className="flex justify-end border-t border-white/[0.06] pt-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeactivateAdmin();
                            setAdminFeedback(null);
                          }}
                          className="rts-btn cursor-pointer rounded-[2px] border border-red-400/35 bg-red-950/30 px-3 py-1.5 text-[11px] font-semibold text-red-200 hover:bg-red-950/55"
                        >
                          Admin Modunu Kapat
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            SETTINGS — Custom Handcrafted Medieval Sliders & Controls
           ============================================================ */}
        {section === 'settings' && (
          <div className="flex h-full flex-col gap-5 overflow-y-auto bg-[#120e0b]/88 p-6">
            <div className="flex items-center justify-between border-b border-[#7a613a]/35 pb-3.5">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-wide text-[#f4e7cd]">Ayarlar</h2>
                <p className="mt-0.5 text-xs text-[#a99a82]">Tüm değişiklikler otomatik olarak kaydedilir ve anında uygulanır.</p>
              </div>
              <button
                type="button"
                onClick={() => setSection('home')}
                className="rts-btn flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[#7c6540]/60 bg-[#201912] px-3.5 py-1.5 text-xs font-semibold text-[#e6d7bc] hover:border-[#d6af60]"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Geri
              </button>
            </div>

            <div className="grid max-w-5xl grid-cols-1 gap-4 md:grid-cols-2">
              {/* Ses */}
              <div className="rts-panel flex flex-col gap-4 rounded-[3px] p-5">
                <h3 className="font-display border-b border-[#7a623c]/30 pb-2 text-sm font-bold tracking-wide text-[#e8cf97]">
                  Ses
                </h3>
                <MedievalSlider
                  label="Müzik Seviyesi"
                  valueText={`%${Math.round(settings.musicVolume * 100)}`}
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.musicVolume}
                  onChange={(v) => onUpdateSettings({ musicVolume: v })}
                />
                <MedievalSlider
                  label="Ses Efektleri (SFX)"
                  valueText={`%${Math.round(settings.sfxVolume * 100)}`}
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(v) => onUpdateSettings({ sfxVolume: v })}
                />
              </div>

              {/* Görüntü */}
              <div className="rts-panel flex flex-col gap-4 rounded-[3px] p-5">
                <h3 className="font-display border-b border-[#7a623c]/30 pb-2 text-sm font-bold tracking-wide text-[#e8cf97]">
                  Görüntü
                </h3>
                <MedievalSegmented<GraphicsQuality>
                  label="Grafik Kalitesi"
                  value={settings.graphicsQuality}
                  onChange={(v) => onUpdateSettings({ graphicsQuality: v })}
                  options={[
                    { value: 'low', label: 'Düşük' },
                    { value: 'medium', label: 'Orta' },
                    { value: 'high', label: 'Yüksek' },
                  ]}
                />
                <MedievalSegmented<ResolutionScale>
                  label="Çözünürlük Ölçeği"
                  value={settings.resolutionScale}
                  onChange={(v) => onUpdateSettings({ resolutionScale: v })}
                  options={[
                    { value: 0.75, label: '%75' },
                    { value: 1.0, label: '%100' },
                    { value: 1.25, label: '%125' },
                  ]}
                />
                <MedievalToggle
                  label="Gerçek Zamanlı Gölgeler"
                  description="Binalar ve birliklerin zemin gölgeleri"
                  checked={settings.shadows}
                  onChange={(v) => onUpdateSettings({ shadows: v })}
                />
                <MedievalToggle
                  label="Parçacık & Savaş Efektleri"
                  description="Toz, duman, ok ve patlama efektleri"
                  checked={settings.vfxEnabled}
                  onChange={(v) => onUpdateSettings({ vfxEnabled: v })}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!document.fullscreenElement) {
                      document.documentElement.requestFullscreen?.().catch(() => undefined);
                    } else {
                      document.exitFullscreen?.().catch(() => undefined);
                    }
                  }}
                  className="rts-btn flex w-full cursor-pointer items-center justify-center gap-2 rounded-[2px] border border-[#7c6540]/65 bg-[#201912] py-2 text-xs font-semibold text-[#e6d7bc] hover:border-[#d6af60]"
                >
                  <Maximize2 className="h-3.5 w-3.5" /> Tam Ekran Aç / Kapat
                </button>
              </div>

              {/* Oynanış */}
              <div className="rts-panel flex flex-col gap-4 rounded-[3px] p-5">
                <h3 className="font-display border-b border-[#7a623c]/30 pb-2 text-sm font-bold tracking-wide text-[#e8cf97]">
                  Oynanış & Kamera
                </h3>
                <MedievalSlider
                  label="Kamera Hassasiyeti"
                  valueText={`${settings.cameraSensitivity.toFixed(1)}x`}
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={settings.cameraSensitivity}
                  onChange={(v) => onUpdateSettings({ cameraSensitivity: v })}
                />
                <MedievalSegmented<BotDifficulty>
                  label="Varsayılan Bot Zorluğu"
                  value={settings.botDifficulty}
                  onChange={(v) => onUpdateSettings({ botDifficulty: v })}
                  options={[
                    { value: 'easy', label: 'Kolay' },
                    { value: 'normal', label: 'Normal' },
                    { value: 'hard', label: 'Zor' },
                  ]}
                />
                <MedievalToggle
                  label="Kenar Kaydırma (Edge Pan)"
                  description="Fare ekran kenarına gelince kamerayı kaydır"
                  checked={settings.edgePanning}
                  onChange={(v) => onUpdateSettings({ edgePanning: v })}
                />
                <MedievalToggle
                  label="Ters Kamera Sürükleme"
                  description="Sağ/Orta tuşla sürükleme yönünü ters çevir"
                  checked={settings.cameraInvertPan}
                  onChange={(v) => onUpdateSettings({ cameraInvertPan: v })}
                />
              </div>

              {/* Arayüz */}
              <div className="rts-panel flex flex-col gap-4 rounded-[3px] p-5">
                <h3 className="font-display border-b border-[#7a623c]/30 pb-2 text-sm font-bold tracking-wide text-[#e8cf97]">
                  Arayüz
                </h3>
                <MedievalSegmented<number>
                  label="Oyun İçi Arayüz Ölçeği"
                  value={settings.uiScale}
                  onChange={(v) => onUpdateSettings({ uiScale: v })}
                  options={[
                    { value: 0.8, label: '%80' },
                    { value: 0.9, label: '%90' },
                    { value: 1.0, label: '%100' },
                    { value: 1.1, label: '%110' },
                  ]}
                />
                <MedievalSegmented<'tr' | 'en'>
                  label="Dil"
                  value={settings.language}
                  onChange={(v) => onUpdateSettings({ language: v })}
                  options={[
                    { value: 'tr', label: 'Türkçe' },
                    { value: 'en', label: 'English' },
                  ]}
                />
                <MedievalToggle
                  label="FPS Göstergesi"
                  description="Sağ üstte canlı kare hızı sayacını göster"
                  checked={settings.showFps}
                  onChange={(v) => onUpdateSettings({ showFps: v })}
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
