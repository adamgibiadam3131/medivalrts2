import {
  COSMETIC_ITEMS,
  DEFAULT_EQUIPPED,
  getCosmeticById,
  type CosmeticCategory,
} from './cosmetics';

export interface SkinDef {
  id: string;
  label: string;
  cost: number;
  primary: string;
  dark: string;
  accent: string;
  bannerText: string;
}

export const SKINS: SkinDef[] = COSMETIC_ITEMS.filter((i) => i.category === 'soldier_skin').map((i) => ({
  id: i.id,
  label: i.name,
  cost: i.price,
  primary: i.color,
  dark: i.color,
  accent: i.accent,
  bannerText: i.description,
}));

export interface PlayerProfile {
  name: string;
  coins: number;
  xp: number;
  level: number;
  totalPlaytimeSec: number;
  wins: number;
  defeats: number;
  ownedSkins: string[];
  selectedSkin: string;
  ownedCosmetics: string[];
  equipped: Record<CosmeticCategory, string>;
  avatarDataUrl?: string | null;
  isAdmin?: boolean;
}

export const ADMIN_KEY = 'Musabbaba123';
const STORAGE_KEY = 'kale_hakimiyeti_profile_v1';

export function xpForNextLevel(level: number): number {
  return 100 + (level - 1) * 75;
}

export function getSkinById(id: string): SkinDef {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}

export function loadProfile(): PlayerProfile {
  const defaultOwned = Object.values(DEFAULT_EQUIPPED);
  const fallback: PlayerProfile = {
    name: `Komutan-${Math.floor(100 + Math.random() * 899)}`,
    coins: 240,
    xp: 0,
    level: 1,
    totalPlaytimeSec: 0,
    wins: 0,
    defeats: 0,
    ownedSkins: ['royal_blue'],
    selectedSkin: 'royal_blue',
    ownedCosmetics: [...defaultOwned],
    equipped: { ...DEFAULT_EQUIPPED },
    avatarDataUrl: null,
    isAdmin: false,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const legacySkins = Array.isArray(parsed.ownedSkins)
      ? parsed.ownedSkins.filter((s): s is string => typeof s === 'string')
      : ['royal_blue'];
    const rawOwned = Array.isArray(parsed.ownedCosmetics)
      ? parsed.ownedCosmetics.filter((s): s is string => typeof s === 'string')
      : [];
    const mergedOwned = Array.from(new Set([...defaultOwned, ...legacySkins, ...rawOwned]));
    const eq: Partial<Record<CosmeticCategory, string>> =
      parsed.equipped && typeof parsed.equipped === 'object' ? parsed.equipped : {};
    const equipped: Record<CosmeticCategory, string> = {
      soldier_skin: typeof eq.soldier_skin === 'string' && mergedOwned.includes(eq.soldier_skin)
        ? eq.soldier_skin
        : typeof parsed.selectedSkin === 'string' && mergedOwned.includes(parsed.selectedSkin)
          ? parsed.selectedSkin
          : DEFAULT_EQUIPPED.soldier_skin,
      castle_skin: typeof eq.castle_skin === 'string' && mergedOwned.includes(eq.castle_skin) ? eq.castle_skin : DEFAULT_EQUIPPED.castle_skin,
      weapon_skin: typeof eq.weapon_skin === 'string' && mergedOwned.includes(eq.weapon_skin) ? eq.weapon_skin : DEFAULT_EQUIPPED.weapon_skin,
      banner: typeof eq.banner === 'string' && mergedOwned.includes(eq.banner) ? eq.banner : DEFAULT_EQUIPPED.banner,
      profile_frame: typeof eq.profile_frame === 'string' && mergedOwned.includes(eq.profile_frame) ? eq.profile_frame : DEFAULT_EQUIPPED.profile_frame,
      title: typeof eq.title === 'string' && mergedOwned.includes(eq.title) ? eq.title : DEFAULT_EQUIPPED.title,
      vfx: typeof eq.vfx === 'string' && mergedOwned.includes(eq.vfx) ? eq.vfx : DEFAULT_EQUIPPED.vfx,
    };

    return {
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim().slice(0, 18) : fallback.name,
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : fallback.coins,
      xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, Math.floor(parsed.xp)) : 0,
      level: typeof parsed.level === 'number' && Number.isFinite(parsed.level) ? Math.max(1, Math.floor(parsed.level)) : 1,
      totalPlaytimeSec: typeof parsed.totalPlaytimeSec === 'number' && Number.isFinite(parsed.totalPlaytimeSec) ? Math.max(0, Math.floor(parsed.totalPlaytimeSec)) : 0,
      wins: typeof parsed.wins === 'number' && Number.isFinite(parsed.wins) ? Math.max(0, Math.floor(parsed.wins)) : 0,
      defeats: typeof parsed.defeats === 'number' && Number.isFinite(parsed.defeats) ? Math.max(0, Math.floor(parsed.defeats)) : 0,
      ownedSkins: Array.from(new Set(['royal_blue', ...legacySkins])),
      selectedSkin: equipped.soldier_skin,
      ownedCosmetics: mergedOwned,
      equipped,
      avatarDataUrl:
        typeof parsed.avatarDataUrl === 'string' && parsed.avatarDataUrl.startsWith('data:image/') && parsed.avatarDataUrl.length < 280000
          ? parsed.avatarDataUrl
          : null,
      isAdmin: Boolean(parsed.isAdmin),
    };
  } catch {
    return fallback;
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota failures
  }
}

export function purchaseCosmetic(
  profile: PlayerProfile,
  itemId: string
): { ok: boolean; profile: PlayerProfile; message: string } {
  const item = getCosmeticById(itemId);
  if (!item) return { ok: false, profile, message: 'Ürün bulunamadı.' };
  if (profile.ownedCosmetics.includes(item.id)) {
    return { ok: false, profile, message: 'Bu ürüne zaten sahipsin.' };
  }
  if (profile.coins < item.price) {
    return { ok: false, profile, message: `Yetersiz Altın! (${item.price - profile.coins} Altın daha gerekli)` };
  }
  const nextOwned = [...profile.ownedCosmetics, item.id];
  const nextSkins = item.category === 'soldier_skin' ? Array.from(new Set([...profile.ownedSkins, item.id])) : profile.ownedSkins;
  const next: PlayerProfile = {
    ...profile,
    coins: profile.coins - item.price,
    ownedCosmetics: nextOwned,
    ownedSkins: nextSkins,
    selectedSkin: item.category === 'soldier_skin' ? item.id : profile.selectedSkin,
    equipped: {
      ...profile.equipped,
      [item.category]: item.id,
    },
  };
  saveProfile(next);
  return { ok: true, profile: next, message: `${item.name} satın alındı ve kuşanıldı!` };
}

export function equipCosmetic(
  profile: PlayerProfile,
  itemId: string
): { ok: boolean; profile: PlayerProfile; message: string } {
  const item = getCosmeticById(itemId);
  if (!item) return { ok: false, profile, message: 'Ürün bulunamadı.' };
  if (!profile.ownedCosmetics.includes(item.id)) {
    return { ok: false, profile, message: 'Bu ürüne henüz sahip değilsin.' };
  }
  const next: PlayerProfile = {
    ...profile,
    selectedSkin: item.category === 'soldier_skin' ? item.id : profile.selectedSkin,
    equipped: {
      ...profile.equipped,
      [item.category]: item.id,
    },
  };
  saveProfile(next);
  return { ok: true, profile: next, message: `${item.name} kuşanıldı!` };
}

export function unequipCosmetic(
  profile: PlayerProfile,
  category: CosmeticCategory
): PlayerProfile {
  const defId = DEFAULT_EQUIPPED[category];
  const next: PlayerProfile = {
    ...profile,
    selectedSkin: category === 'soldier_skin' ? defId : profile.selectedSkin,
    equipped: {
      ...profile.equipped,
      [category]: defId,
    },
  };
  saveProfile(next);
  return next;
}

export function awardMatchRewards(
  profile: PlayerProfile,
  victory: boolean,
  elapsedSec: number
): { profile: PlayerProfile; gainedCoins: number; gainedXp: number; leveledUp: boolean } {
  const gainedCoins = victory ? 110 + Math.min(90, Math.floor(elapsedSec / 6)) : 35 + Math.min(45, Math.floor(elapsedSec / 10));
  const gainedXp = victory ? 120 + Math.min(120, Math.floor(elapsedSec / 4)) : 45 + Math.min(60, Math.floor(elapsedSec / 8));
  let xp = profile.xp + gainedXp;
  let level = profile.level;
  let leveledUp = false;
  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level += 1;
    leveledUp = true;
  }
  const next: PlayerProfile = {
    ...profile,
    coins: profile.coins + gainedCoins,
    xp,
    level,
    wins: profile.wins + (victory ? 1 : 0),
    defeats: profile.defeats + (victory ? 0 : 1),
    totalPlaytimeSec: profile.totalPlaytimeSec + Math.floor(elapsedSec),
  };
  saveProfile(next);
  return { profile: next, gainedCoins, gainedXp, leveledUp };
}

export function formatPlaytime(sec: number): string {
  const totalMin = Math.floor(sec / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0) return `${h} sa ${m} dk`;
  return `${m} dk ${Math.floor(sec % 60)} sn`;
}

export function setAdminActive(profile: PlayerProfile, active: boolean): PlayerProfile {
  const next: PlayerProfile = { ...profile, isAdmin: active };
  saveProfile(next);
  return next;
}

export function adminUnlockAllCosmetics(profile: PlayerProfile): PlayerProfile {
  const allIds = COSMETIC_ITEMS.map((c) => c.id);
  const allSkins = COSMETIC_ITEMS.filter((c) => c.category === 'soldier_skin').map((c) => c.id);
  const next: PlayerProfile = {
    ...profile,
    ownedCosmetics: Array.from(new Set([...profile.ownedCosmetics, ...allIds])),
    ownedSkins: Array.from(new Set([...profile.ownedSkins, ...allSkins])),
  };
  saveProfile(next);
  return next;
}

export function adminGrantProfileRewards(
  profile: PlayerProfile,
  coinsDelta: number,
  xpDelta: number
): PlayerProfile {
  let xp = profile.xp + xpDelta;
  let level = profile.level;
  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level += 1;
  }
  const next: PlayerProfile = {
    ...profile,
    coins: Math.max(0, profile.coins + coinsDelta),
    xp,
    level,
  };
  saveProfile(next);
  return next;
}
