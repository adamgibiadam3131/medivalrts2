import type { MapBiome, MapId } from './types';

export type MapFilterType = 'all' | 'forest' | 'island' | 'winter' | 'special';
export type MapDifficulty = 'Kolay' | 'Normal' | 'Zor' | 'Uzman';

export interface MapMeta {
  id: MapId;
  name: string;
  biome: MapBiome;
  filterType: Exclude<MapFilterType, 'all'>;
  difficulty: MapDifficulty;
  difficultyRank: number; // 1..4
  maxPlayers: number;
  sizeLabel: string;
  castles: number;
  farms: number;
  fishingSpots: number;
  bridgesCount: number;
  chokepoints: string;
  terrainSummary: string;
  pros: string[];
  cons: string[];
  tagline: string;
  description: string;
  accent: string;
  gradient: string;
}

export const MAP_LIST: MapMeta[] = [
  {
    id: 'shroomland',
    name: 'Shroomland',
    biome: 'shroom',
    filterType: 'special',
    difficulty: 'Zor',
    difficultyRank: 3,
    maxPlayers: 6,
    sizeLabel: 'Büyük (2600×1600)',
    castles: 6,
    farms: 23,
    fishingSpots: 6,
    bridgesCount: 0,
    chokepoints: '3 merkezi göl arasındaki dar toprak geçitler',
    terrainSummary: '3 göl, göl içi küçük adacıklar ve mantar ormanları',
    pros: ['6 balık noktası ile güçlü deniz ekonomisi', 'Doğal göl savunmaları'],
    cons: ['Sınırlı tarım alanı (23 çiftlik)', 'Dar geçitlerde kuşatma riski'],
    tagline: '3 Göl · Adacıklar · Mantar Vadisi',
    description: '6 kaleli geniş harita. Ortadaki 3 göl ve küçük adalarda balıkçılık ve çiftlik kontrolü savaşı belirler.',
    accent: '#a78bfa',
    gradient: 'from-[#2f3b32] via-[#3c2d4a] to-[#1e4e68]',
  },
  {
    id: 'woodlands',
    name: 'Woodlands',
    biome: 'woodland',
    filterType: 'forest',
    difficulty: 'Normal',
    difficultyRank: 2,
    maxPlayers: 6,
    sizeLabel: 'Büyük (2600×1600)',
    castles: 6,
    farms: 35,
    fishingSpots: 0,
    bridgesCount: 1,
    chokepoints: 'Merkezdeki yüksek üst geçit köprüsü',
    terrainSummary: 'Yüksek platolardaki kaleler ve merkez orman vadisi',
    pros: ['35 çiftlik ile yüksek kara geliri', 'Yüksek arazi savunma avantajı'],
    cons: ['Balıkçılık ve donanma yok', 'Komşulardan erken baskı riski'],
    tagline: 'Yüksek Tepeler · Üst Geçit Köprüsü',
    description: '35 çiftlikli büyük orman haritası. Yüksekteki kaleler ortadaki üst geçit köprüsüyle bağlanır; vagon ve balista avantajlıdır.',
    accent: '#4ade80',
    gradient: 'from-[#2e4d25] via-[#4a6630] to-[#344924]',
  },
  {
    id: 'green_isles',
    name: 'Green Isles',
    biome: 'isles',
    filterType: 'island',
    difficulty: 'Normal',
    difficultyRank: 2,
    maxPlayers: 6,
    sizeLabel: 'Büyük (2600×1600)',
    castles: 6,
    farms: 43,
    fishingSpots: 5,
    bridgesCount: 0,
    chokepoints: 'Adalar arası deniz boğazları',
    terrainSummary: '1 büyük merkez ada + 4 köşe kaynak adası',
    pros: ['43 çiftlik ile oyunun en zengin ekonomisi', 'Güçlü donanma ve taşıma fırsatları'],
    cons: ['Adalara çıkarma yapmak için liman ve gemi şart'],
    tagline: '5 Ada · Zengin Ekonomi & Donanma',
    description: 'Büyük merkez ada ve 4 küçük ada (her birinde 6 çiftlik). 43 çiftlikle dev ordular ve güçlü bir donanma kur!',
    accent: '#22d3ee',
    gradient: 'from-[#1a5674] via-[#3a7c45] to-[#1d4f6a]',
  },
  {
    id: 'winter',
    name: 'Winter',
    biome: 'snow',
    filterType: 'winter',
    difficulty: 'Uzman',
    difficultyRank: 4,
    maxPlayers: 6,
    sizeLabel: 'Büyük (2600×1600)',
    castles: 6,
    farms: 20,
    fishingSpots: 0,
    bridgesCount: 0,
    chokepoints: 'Yüksek platolara çıkan 2 rampa girişi',
    terrainSummary: 'Açık karlı ova ve 2 yüksek kale platosu',
    pros: ['Açık görüş ve düz cephe savaşları', 'Yüksek üslerde güçlü kule savunması'],
    cons: ['En düşük gelir (20 çiftlik, balık yok)', 'Hata telafisi zor'],
    tagline: 'Karlı Ova · Yüksek Üsler · Düşük Gelir',
    description: '20 çiftlikli, balık noktası olmayan zorlu kış haritası. 2 kale yüksek platodadır; rampaları kulelerle tutmak hayati!',
    accent: '#bae6fd',
    gradient: 'from-[#64748b] via-[#cbd5e1] to-[#475569]',
  },
  {
    id: 'island',
    name: 'Island',
    biome: 'meadow',
    filterType: 'island',
    difficulty: 'Kolay',
    difficultyRank: 1,
    maxPlayers: 6,
    sizeLabel: 'Büyük (2600×1600)',
    castles: 6,
    farms: 29,
    fishingSpots: 4,
    bridgesCount: 0,
    chokepoints: 'Merkez ada kıyıları ve uydu adalara deniz geçişi',
    terrainSummary: 'Geniş merkez ada (23 çiftlik) + 3 uydu ada',
    pros: ['Dengeli kara ve deniz ekonomisi', 'Başlangıç için ideal yerleşim'],
    cons: ['Uydu adaları korumak için donanma gerekir'],
    tagline: 'Merkez Ada + 3 Uydu Ada · Dar Geçitler',
    description: 'Tüm kaleler merkez adada (23 çiftlik) doğar. Çevredeki 3 küçük ada (2’şer çiftlik) ve 4 balık noktası deniz hakimiyeti ister.',
    accent: '#fbbf24',
    gradient: 'from-[#1c5978] via-[#4c7c39] to-[#21516c]',
  },
];

export const MAP_META: Record<MapId, MapMeta> = {
  shroomland: MAP_LIST[0],
  woodlands: MAP_LIST[1],
  green_isles: MAP_LIST[2],
  winter: MAP_LIST[3],
  island: MAP_LIST[4],
};
