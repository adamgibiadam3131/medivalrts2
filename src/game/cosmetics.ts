export type CosmeticCategory =
  | 'soldier_skin'
  | 'castle_skin'
  | 'weapon_skin'
  | 'banner'
  | 'profile_frame'
  | 'title'
  | 'vfx';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

export interface CosmeticItem {
  id: string;
  name: string;
  description: string;
  category: CosmeticCategory;
  rarity: Rarity;
  price: number;
  color: string;
  accent: string;
  secondary?: string;
  badgeText?: string;
}

export const RARITY_META: Record<
  Rarity,
  { label: string; color: string; border: string; bg: string }
> = {
  common: { label: 'Sıradan', color: '#cbd5e1', border: 'rgba(148,163,184,0.35)', bg: 'rgba(51,65,85,0.28)' },
  uncommon: { label: 'Nadir Değil', color: '#4ade80', border: 'rgba(74,222,128,0.42)', bg: 'rgba(20,83,45,0.28)' },
  rare: { label: 'Nadir', color: '#38bdf8', border: 'rgba(56,189,248,0.45)', bg: 'rgba(12,74,110,0.3)' },
  epic: { label: 'Destansı', color: '#c084fc', border: 'rgba(192,132,252,0.5)', bg: 'rgba(88,28,135,0.32)' },
  legendary: { label: 'Efsanevi', color: '#fbbf24', border: 'rgba(251,191,36,0.58)', bg: 'rgba(120,53,15,0.34)' },
  mythic: { label: 'Mitsi', color: '#fb7185', border: 'rgba(251,113,133,0.62)', bg: 'rgba(136,19,55,0.36)' },
};

export const CATEGORY_META: Array<{ id: CosmeticCategory; label: string }> = [
  { id: 'soldier_skin', label: 'Asker Görünümleri' },
  { id: 'castle_skin', label: 'Kale Görünümleri' },
  { id: 'weapon_skin', label: 'Silah Kaplamaları' },
  { id: 'banner', label: 'Krallık Sancakları' },
  { id: 'profile_frame', label: 'Profil Çerçeveleri' },
  { id: 'title', label: 'Unvanlar' },
  { id: 'vfx', label: 'Özel Efektler' },
];

export const COSMETIC_ITEMS: CosmeticItem[] = [
  // ---- 8 SOLDIER SKINS ----
  { id: 'royal_blue', name: 'Kraliyet Muhafızı', description: 'Klasik mavi çelik zırh ve kraliyet pelerini.', category: 'soldier_skin', rarity: 'common', price: 0, color: '#3b82f6', accent: '#93c5fd' },
  { id: 'emerald_guard', name: 'Zümrüt Bekçisi', description: 'Derin orman yeşili deri ve pirinç omuzluklar.', category: 'soldier_skin', rarity: 'uncommon', price: 110, color: '#10b981', accent: '#6ee7b7' },
  { id: 'iron_vanguard', name: 'Demir Öncü', description: 'Mat füme plaka zırh, yüksek disiplinli ordu.', category: 'soldier_skin', rarity: 'uncommon', price: 130, color: '#64748b', accent: '#cbd5e1' },
  { id: 'golden_dawn', name: 'Altın Şafak', description: 'Güneş ışığını yansıtan parlak bronz ve altın zırh.', category: 'soldier_skin', rarity: 'rare', price: 220, color: '#eab308', accent: '#fef08a' },
  { id: 'frost_silver', name: 'Kuzey Gümüşü', description: 'Buz diyarlarının soğuk mavi-gümüş savaş kıyafeti.', category: 'soldier_skin', rarity: 'rare', price: 260, color: '#38bdf8', accent: '#e0f2fe' },
  { id: 'amethyst_crown', name: 'Ametist Lejyonu', description: 'Büyücülere yakışır koyu mor işlemeli tunik.', category: 'soldier_skin', rarity: 'epic', price: 340, color: '#8b5cf6', accent: '#ddd6fe' },
  { id: 'crimson_empire', name: 'Kızıl İmparatorluk', description: 'Fatihlere özgü koyu yakut zırh ve altın şerit.', category: 'soldier_skin', rarity: 'legendary', price: 480, color: '#e11d48', accent: '#fda4af' },
  { id: 'obsidian_paladin', name: 'Obsidyen Şövalye', description: 'Ateş damarlı siyah volkanik zırh seti.', category: 'soldier_skin', rarity: 'mythic', price: 720, color: '#18181b', accent: '#f97316' },
  { id: 'crimson_janissary', name: 'Akıncı Muhafızı', description: 'Koyu bordo kaftan ve dövme pirinç omuzluklu seçkin birlik.', category: 'soldier_skin', rarity: 'rare', price: 240, color: '#7f1d1d', accent: '#eab308' },
  { id: 'templar_ivory', name: 'Tapınak Şövalyesi', description: 'Fildişi cüppe ve kızıl şeritli ağır çelik zırh.', category: 'soldier_skin', rarity: 'epic', price: 360, color: '#d6d3d1', accent: '#b91c1c' },
  { id: 'viking_fjord', name: 'Kuzey Akıncısı', description: 'Çam yeşili pelerin ve koyu bronz zincir zırh.', category: 'soldier_skin', rarity: 'uncommon', price: 145, color: '#365314', accent: '#d97706' },
  { id: 'black_cavalier', name: 'Kara Süvari', description: 'Mat kömür siyahı zırh ve soğuk gümüş kenarlıklar.', category: 'soldier_skin', rarity: 'epic', price: 380, color: '#27272a', accent: '#cbd5e1' },
  { id: 'bronze_legion', name: 'Bronz Lejyoner', description: 'Antik çağ esintili mat bronz ve şarap kırmızısı zırh.', category: 'soldier_skin', rarity: 'rare', price: 215, color: '#92400e', accent: '#f87171' },
  { id: 'teal_corsair', name: 'Deniz Muhafızı', description: 'Derin okyanus mavisi ve bakır işlemeli donanma zırhı.', category: 'soldier_skin', rarity: 'uncommon', price: 155, color: '#0f766e', accent: '#fcd34d' },

  // ---- 6 CASTLE SKINS ----
  { id: 'castle_royal', name: 'Mavi Kiremitli Kale', description: 'Geleneksel taş duvarlar ve kraliyet mavisi kule çatıları.', category: 'castle_skin', rarity: 'common', price: 0, color: '#2e5282', accent: '#b7aea0' },
  { id: 'castle_moss', name: 'Orman Hisarı', description: 'Yosun yeşili çatılı, doğayla bütünleşik tahkimat.', category: 'castle_skin', rarity: 'uncommon', price: 160, color: '#2f6b47', accent: '#a7a08f' },
  { id: 'castle_slate', name: 'Kara Kaya Kalesi', description: 'Koyu arduvaz kuleler ve demir kapı işçiliği.', category: 'castle_skin', rarity: 'rare', price: 270, color: '#334155', accent: '#94a3b8' },
  { id: 'castle_sand', name: 'Altın Kum Sarayı', description: 'Güneşli kireçtaşı ve kehribar kubbeler.', category: 'castle_skin', rarity: 'epic', price: 400, color: '#b45309', accent: '#fcd34d' },
  { id: 'castle_frost', name: 'Buzul Kalesi', description: 'Kuzeyin parlayan buz mavisi kule çatıları.', category: 'castle_skin', rarity: 'legendary', price: 560, color: '#0284c7', accent: '#e0f2fe' },
  { id: 'castle_imperial', name: 'Kızıl Taht Kalesi', description: 'Altın alemli ve koyu kızıl çatılı imparatorluk merkezi.', category: 'castle_skin', rarity: 'mythic', price: 820, color: '#881337', accent: '#fbbf24' },

  // ---- 10 WEAPON SKINS ----
  { id: 'wpn_steel', name: 'Dövme Çelik', description: 'Standart güvenilir ortaçağ kılıç ve mızrak çeliği.', category: 'weapon_skin', rarity: 'common', price: 0, color: '#bec7d1', accent: '#e2e8f0' },
  { id: 'wpn_iron', name: 'Koyu Demir', description: 'Mat siyah yağlanmış savaş demiri kaplama.', category: 'weapon_skin', rarity: 'common', price: 65, color: '#475569', accent: '#94a3b8' },
  { id: 'wpn_bronze', name: 'Antik Bronz', description: 'Eski imparatorluklardan kalma sıcak bronz alaşım.', category: 'weapon_skin', rarity: 'uncommon', price: 95, color: '#b45309', accent: '#f59e0b' },
  { id: 'wpn_copper', name: 'Kızıl Bakır', description: 'Parlak bakır kenarlı törensel silahlar.', category: 'weapon_skin', rarity: 'uncommon', price: 110, color: '#c2410c', accent: '#fdba74' },
  { id: 'wpn_emerald', name: 'Zehirli Zümrüt', description: 'Yeşil metalik parıltılı suikastçı çeliği.', category: 'weapon_skin', rarity: 'rare', price: 190, color: '#059669', accent: '#34d399' },
  { id: 'wpn_frost', name: 'Kırağı Bıçağı', description: 'Soğuk mavi buzul çelik kaplama.', category: 'weapon_skin', rarity: 'rare', price: 210, color: '#0ea5e9', accent: '#bae6fd' },
  { id: 'wpn_gilded', name: 'Yaldızlı Asalet', description: 'Altın işlemeli kraliyet şövalye silahları.', category: 'weapon_skin', rarity: 'epic', price: 310, color: '#eab308', accent: '#fef08a' },
  { id: 'wpn_arcane', name: 'Rünlü Ametist', description: 'Mor enerji yansıtan büyücü dövmeli çelik.', category: 'weapon_skin', rarity: 'epic', price: 340, color: '#7c3aed', accent: '#ddd6fe' },
  { id: 'wpn_blood', name: 'Yakut Keski', description: 'Kızıl ışıkta parlayan efsanevi savaş bıçağı.', category: 'weapon_skin', rarity: 'legendary', price: 490, color: '#be123c', accent: '#fda4af' },
  { id: 'wpn_solar', name: 'Güneş Alevi', description: 'Kor ateş gibi ışıldayan mitsi krallık çeliği.', category: 'weapon_skin', rarity: 'mythic', price: 760, color: '#ea580c', accent: '#fde047' },

  // ---- 12 KINGDOM BANNERS ----
  { id: 'bnr_azure', name: 'Gök Sancağı', description: 'Kraliyet mavisi üzerinde sade altın şerit.', category: 'banner', rarity: 'common', price: 0, color: '#2563eb', accent: '#fde68a', badgeText: 'Gök' },
  { id: 'bnr_oak', name: 'Meşe Hanedanı', description: 'Orman yeşili zeminli kadim hanedan bayrağı.', category: 'banner', rarity: 'common', price: 50, color: '#15803d', accent: '#fef08a', badgeText: 'Meşe' },
  { id: 'bnr_iron', name: 'Çelik Kalkan', description: 'Kuzey sınırlarının sade demir sancağı.', category: 'banner', rarity: 'common', price: 55, color: '#475569', accent: '#e2e8f0', badgeText: 'Demir' },
  { id: 'bnr_amber', name: 'Buğday Tarlası', description: 'Bereketin simgesi kehribar sancak.', category: 'banner', rarity: 'uncommon', price: 85, color: '#d97706', accent: '#fffbeb', badgeText: 'Başak' },
  { id: 'bnr_tide', name: 'Deniz Akıncısı', description: 'Ada hakimiyetini simgeleyen turkuaz bayrak.', category: 'banner', rarity: 'uncommon', price: 90, color: '#0891b2', accent: '#cffafe', badgeText: 'Deniz' },
  { id: 'bnr_rose', name: 'Yakut Gül', description: 'Soylu şövalye meclisinin kızıl sancağı.', category: 'banner', rarity: 'rare', price: 140, color: '#be123c', accent: '#ffe4e6', badgeText: 'Gül' },
  { id: 'bnr_wolf', name: 'Boz Kurt', description: 'Kış bozkırlarının gümüş-lacivert kurt bayrağı.', category: 'banner', rarity: 'rare', price: 155, color: '#1e3a8a', accent: '#93c5fd', badgeText: 'Kurt' },
  { id: 'bnr_raven', name: 'Kuzgun Kanadı', description: 'Gece baskıncılarının siyah-gümüş sancağı.', category: 'banner', rarity: 'rare', price: 165, color: '#18181b', accent: '#a1a1aa', badgeText: 'Kuzgun' },
  { id: 'bnr_amethyst', name: 'Mistik Taç', description: 'Büyü Loncası’nın mor ve altın sancağı.', category: 'banner', rarity: 'epic', price: 240, color: '#6d28d9', accent: '#fde68a', badgeText: 'Taç' },
  { id: 'bnr_lion', name: 'Altın Aslan', description: 'Yenilmez hükümdarların aslan armalı bayrağı.', category: 'banner', rarity: 'epic', price: 260, color: '#991b1b', accent: '#fbbf24', badgeText: 'Aslan' },
  { id: 'bnr_phoenix', name: 'Anka Alevi', description: 'Küllerinden doğan imparatorluk sancağı.', category: 'banner', rarity: 'legendary', price: 380, color: '#c2410c', accent: '#fde047', badgeText: 'Anka' },
  { id: 'bnr_eclipse', name: 'Güneş Tutulması', description: 'Mitsi altın halkalı gece sancağı.', category: 'banner', rarity: 'mythic', price: 600, color: '#09090b', accent: '#f59e0b', badgeText: 'Tutulma' },

  // ---- 8 PROFILE DECORATIONS ----
  { id: 'frm_wood', name: 'Meşe Çerçeve', description: 'Klasik oymalı ahşap profil kenarı.', category: 'profile_frame', rarity: 'common', price: 0, color: '#854d0e', accent: '#a16207' },
  { id: 'frm_stone', name: 'Taş Kale Kemeri', description: 'Yontulmuş kale taşı görünümünde çerçeve.', category: 'profile_frame', rarity: 'uncommon', price: 90, color: '#64748b', accent: '#cbd5e1' },
  { id: 'frm_emerald', name: 'Zümrüt Defne', description: 'Zafer yapraklarıyla süslü yeşil çerçeve.', category: 'profile_frame', rarity: 'rare', price: 150, color: '#10b981', accent: '#a7f3d0' },
  { id: 'frm_sapphire', name: 'Safir Taşlı', description: 'Mavi kıymetli taşlarla bezeli asil çerçeve.', category: 'profile_frame', rarity: 'rare', price: 175, color: '#0284c7', accent: '#7dd3fc' },
  { id: 'frm_amethyst', name: 'Ametist Mühür', description: 'Mor rünlerle işlenmiş büyülü çerçeve.', category: 'profile_frame', rarity: 'epic', price: 260, color: '#8b5cf6', accent: '#e9d5ff' },
  { id: 'frm_gold', name: 'Altın Hükümdar', description: 'Saray kuyumcularının elinden çıkma altın kenar.', category: 'profile_frame', rarity: 'legendary', price: 410, color: '#eab308', accent: '#fef08a' },
  { id: 'frm_crimson', name: 'Kızıl Taç', description: 'İmparatorluk kan kırmızısı taçlı çerçeve.', category: 'profile_frame', rarity: 'legendary', price: 440, color: '#e11d48', accent: '#fecdd3' },
  { id: 'frm_mythic', name: 'Ebedi Şafak', description: 'Mitsi altın-mercan ışıklı nadir çerçeve.', category: 'profile_frame', rarity: 'mythic', price: 650, color: '#f97316', accent: '#fde047' },

  // ---- 10 TITLES ----
  { id: 'ttl_rookie', name: 'Sancak Beyi', description: 'Yola yeni çıkan komutanın unvanı.', category: 'title', rarity: 'common', price: 0, color: '#cbd5e1', accent: '#e2e8f0', badgeText: 'Sancak Beyi' },
  { id: 'ttl_builder', name: 'Baş Mimar', description: 'Hızlı kurulan köylerin ve değirmenlerin ustası.', category: 'title', rarity: 'common', price: 60, color: '#94a3b8', accent: '#f1f5f9', badgeText: 'Baş Mimar' },
  { id: 'ttl_warden', name: 'Sınır Muhafızı', description: 'Kule duvarlarının yılmaz savunucusu.', category: 'title', rarity: 'uncommon', price: 100, color: '#4ade80', accent: '#bbf7d0', badgeText: 'Sınır Muhafızı' },
  { id: 'ttl_captain', name: 'Kaptan', description: 'Denizlerin ve adaların cesur kumandanı.', category: 'title', rarity: 'uncommon', price: 120, color: '#22d3ee', accent: '#a5f3fc', badgeText: 'Kaptan' },
  { id: 'ttl_tactician', name: 'Usta Stratejist', description: 'Her savaşı aklıyla kazanan general.', category: 'title', rarity: 'rare', price: 180, color: '#38bdf8', accent: '#bae6fd', badgeText: 'Usta Stratejist' },
  { id: 'ttl_siege', name: 'Kale Yıkan', description: 'Mancınık ve koçbaşlarının korkulu efendisi.', category: 'title', rarity: 'rare', price: 210, color: '#fb923c', accent: '#fed7aa', badgeText: 'Kale Yıkan' },
  { id: 'ttl_archmage', name: 'Baş Büyücü', description: 'Yıldırım ve deprem büyülerinin sahibi.', category: 'title', rarity: 'epic', price: 290, color: '#c084fc', accent: '#f3e8ff', badgeText: 'Baş Büyücü' },
  { id: 'ttl_conqueror', name: 'Fatih', description: 'Toprakları fethede fethede büyüyen hükümdar.', category: 'title', rarity: 'legendary', price: 420, color: '#fbbf24', accent: '#fef3c7', badgeText: 'Fatih' },
  { id: 'ttl_emperor', name: 'Yüce İmparator', description: 'Tüm krallıkların baş eğdiği isim.', category: 'title', rarity: 'legendary', price: 520, color: '#f59e0b', accent: '#fde68a', badgeText: 'Yüce İmparator' },
  { id: 'ttl_legend', name: 'Efsanevi Hükümdar', description: 'Adı çağlar boyunca anlatılacak mitsi unvan.', category: 'title', rarity: 'mythic', price: 750, color: '#fb7185', accent: '#ffe4e6', badgeText: 'Efsanevi Hükümdar' },

  // ---- 6 SPECIAL VISUAL EFFECTS ----
  { id: 'vfx_gold', name: 'Altın Hâle', description: 'Kral ve seçim halkalarında klasik altın parıltı.', category: 'vfx', rarity: 'common', price: 0, color: '#fbbf24', accent: '#fef08a' },
  { id: 'vfx_emerald', name: 'Orman Ruhu', description: 'Seçim ve komut halkalarında zümrüt yeşili ışık.', category: 'vfx', rarity: 'uncommon', price: 130, color: '#34d399', accent: '#a7f3d0' },
  { id: 'vfx_frost', name: 'Buz Kristali', description: 'Soğuk mavi parıltılı büyü ve seçim halkaları.', category: 'vfx', rarity: 'rare', price: 240, color: '#38bdf8', accent: '#e0f2fe' },
  { id: 'vfx_arcane', name: 'Ametist Kıvılcım', description: 'Mor büyü enerjisiyle titreşen hâleler.', category: 'vfx', rarity: 'epic', price: 360, color: '#a855f7', accent: '#f3e8ff' },
  { id: 'vfx_fire', name: 'Kor Alev', description: 'Turuncu-kızıl ateş rengi savaş efektleri.', category: 'vfx', rarity: 'legendary', price: 510, color: '#f97316', accent: '#fde047' },
  { id: 'vfx_radiant', name: 'Mitsi Şafak', description: 'Kraliyet mercan-altın ışıltılı özel efektler.', category: 'vfx', rarity: 'mythic', price: 780, color: '#f43f5e', accent: '#fef08a' },
];

export const DEFAULT_EQUIPPED: Record<CosmeticCategory, string> = {
  soldier_skin: 'royal_blue',
  castle_skin: 'castle_royal',
  weapon_skin: 'wpn_steel',
  banner: 'bnr_azure',
  profile_frame: 'frm_wood',
  title: 'ttl_rookie',
  vfx: 'vfx_gold',
};

export function getCosmeticById(id: string): CosmeticItem | undefined {
  return COSMETIC_ITEMS.find((it) => it.id === id);
}

export function getCosmeticsByCategory(category: CosmeticCategory): CosmeticItem[] {
  return COSMETIC_ITEMS.filter((it) => it.category === category);
}
