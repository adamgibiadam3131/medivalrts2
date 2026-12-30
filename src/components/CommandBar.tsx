import { useState } from 'react';
import {
  Anchor,
  ArrowUpCircle,
  Castle,
  Check,
  Hammer,
  Hand,
  Lock,
  Navigation,
  Sparkles,
  Square,
  Swords,
} from 'lucide-react';
import {
  ALL_RESEARCH_IDS,
  ALL_SPELL_IDS,
  BUILDING_DEFS,
  BUILD_MENU_CATEGORIES,
  RESEARCH_DEFS,
  SPELL_DEFS,
  UNIT_DEFS,
} from '../game/catalog';
import type { BuildingType, ResearchId, SpellId, UISnapshot, UnitType } from '../game/types';
import { BuildingArt, CoinIcon, UnitArt } from './HudIcons';

interface CommandBarProps {
  snap: UISnapshot;
  uiScale?: number;
  onSelectBuildingToBuild: (type: BuildingType) => void;
  onTrainUnit: (unitType: UnitType) => void;
  onUpgradeBuilding: () => void;
  onStartSpell: (spellId: SpellId) => void;
  onStartResearch: (researchId: ResearchId) => void;
  onSetMoveMode: () => void;
  onStopUnits: () => void;
  onSellUnits: () => void;
  onInteract: () => void;
  onLoadTransport: () => void;
  onUnloadTransport: () => void;
  onSelectAllBuilders: () => void;
  onSelectAllArmy: () => void;
  onSelectCastle: () => void;
}

export function CommandBar({
  snap,
  uiScale = 1,
  onSelectBuildingToBuild,
  onTrainUnit,
  onUpgradeBuilding,
  onStartSpell,
  onStartResearch,
  onSetMoveMode,
  onStopUnits,
  onSellUnits,
  onInteract,
  onLoadTransport,
  onUnloadTransport,
  onSelectAllBuilders,
  onSelectAllArmy,
  onSelectCastle,
}: CommandBarProps) {
  const [activeCat, setActiveCat] = useState<'economy' | 'defense' | 'military' | 'special'>('economy');
  const [showBuildWhileUnitSelected, setShowBuildWhileUnitSelected] = useState(false);

  const hasUnitSelected = snap.selectedUnitIds.length > 0;
  const sb = snap.selectedBuilding;
  const isPlayerBuilding = Boolean(sb && sb.faction === 'player' && !sb.isUnderConstruction);
  const selDef = sb ? BUILDING_DEFS[sb.type] : null;
  const activeItems = BUILD_MENU_CATEGORIES.find((c) => c.id === activeCat)?.items ?? [];

  const showUnitCommands = hasUnitSelected && !showBuildWhileUnitSelected;

  const getLimitText = (bType: BuildingType): string | null => {
    if (bType === 'builder_hut') return `${snap.hutCount}/${snap.hutMax}`;
    if (bType === 'house') return `${snap.houseCount}/${snap.houseMax}`;
    if (bType === 'outpost') return `${snap.outpostCount}/1`;
    return null;
  };

  return (
    <>
      {/* -------- BOTTOM CENTER: COMPACT BUILD & COMMAND DOCK -------- */}
      <div
        style={{ transform: `translateX(-50%) scale(${uiScale})`, transformOrigin: 'bottom center' }}
        className="pointer-events-auto rts-panel fixed bottom-2.5 left-1/2 z-20 flex max-w-[min(560px,calc(100vw-200px))] lg:max-w-[min(640px,calc(100vw-490px))] flex-col gap-1 rounded-lg px-2 py-1.5"
      >
        {/* Slim header row: Tabs or Unit Commands label + compact quick-select */}
        <div className="flex items-center justify-between gap-2 border-b border-[#9a7a44]/25 pb-1">
          <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
            {showUnitCommands ? (
              <>
                <span className="px-1.5 text-[10px] font-bold tracking-wide uppercase text-emerald-300 whitespace-nowrap">
                  {snap.selectedUnitIds.length} Birim
                  {snap.selectedBuilderCount > 1 ? ` · ${snap.selectedBuilderCount}x İnşaat` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => setShowBuildWhileUnitSelected(true)}
                  className="rts-btn ml-1 flex items-center gap-1 rounded border border-[#9a7a44]/35 bg-black/30 px-1.5 py-0.5 text-[10px] font-semibold text-[#e7dcc8] hover:border-amber-400 cursor-pointer whitespace-nowrap"
                >
                  <Hammer className="h-2.5 w-2.5 text-amber-300" /> İnşa
                </button>
              </>
            ) : (
              BUILD_MENU_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setActiveCat(cat.id);
                    if (hasUnitSelected) setShowBuildWhileUnitSelected(true);
                  }}
                  className={`rts-btn rounded px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap cursor-pointer ${
                    activeCat === cat.id
                      ? 'border border-amber-400/55 bg-amber-500/20 text-amber-200'
                      : 'border border-transparent text-[#c7b9a0] hover:bg-white/5 hover:text-[#f5efe4]'
                  }`}
                >
                  {cat.label}
                </button>
              ))
            )}
          </div>

          <div className="hidden shrink-0 items-center gap-1 sm:flex">
            {hasUnitSelected && showBuildWhileUnitSelected && (
              <button
                type="button"
                onClick={() => setShowBuildWhileUnitSelected(false)}
                className="rts-btn rounded border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200 cursor-pointer"
              >
                Komut
              </button>
            )}
            <button
              type="button"
              onClick={onSelectAllBuilders}
              title="Tüm inşaatçıları seç"
              className="rts-btn flex items-center gap-0.5 rounded border border-white/10 bg-black/25 px-1.5 py-0.5 text-[10px] text-[#ded2bc] hover:border-amber-400/50 cursor-pointer"
            >
              <Hammer className="h-2.5 w-2.5 text-sky-300" />
              <span className="font-mono-num">{snap.builderCount}</span>
            </button>
            <button
              type="button"
              onClick={onSelectAllArmy}
              title="Tüm orduyu seç"
              className="rts-btn flex items-center gap-0.5 rounded border border-white/10 bg-black/25 px-1.5 py-0.5 text-[10px] text-[#ded2bc] hover:border-amber-400/50 cursor-pointer"
            >
              <Swords className="h-2.5 w-2.5 text-rose-300" />
              <span className="font-mono-num">{snap.armyCount}</span>
            </button>
            <button
              type="button"
              onClick={onSelectCastle}
              title="Ana kaleyi seç"
              className="rts-btn flex items-center gap-0.5 rounded border border-white/10 bg-black/25 px-1.5 py-0.5 text-[10px] text-[#ded2bc] hover:border-amber-400/50 cursor-pointer"
            >
              <Castle className="h-2.5 w-2.5 text-blue-400" />
            </button>
          </div>
        </div>

        {/* Main Strip: Unit Commands OR Compact Building Cards */}
        {showUnitCommands ? (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <button
              type="button"
              onClick={onSetMoveMode}
              title="Hareket / Saldırı komutu ver"
              className="rts-btn rts-slot flex h-12 min-w-[66px] flex-col items-center justify-center gap-0.5 rounded px-2 text-[#efe5d2] cursor-pointer"
            >
              <Navigation className="h-4 w-4 text-emerald-300" />
              <span className="text-[10px] font-semibold">Git</span>
            </button>
            <button
              type="button"
              onClick={onStopUnits}
              title="Mevcut eylemi durdur"
              className="rts-btn rts-slot flex h-12 min-w-[66px] flex-col items-center justify-center gap-0.5 rounded px-2 text-[#efe5d2] cursor-pointer"
            >
              <Square className="h-3.5 w-3.5 text-slate-300" />
              <span className="text-[10px] font-semibold">Dur</span>
            </button>
            <button
              type="button"
              onClick={onSellUnits}
              title="Seçili birimleri satıp altın iadesi al"
              className="rts-btn rts-slot flex h-12 min-w-[66px] flex-col items-center justify-center gap-0.5 rounded px-2 text-amber-200 cursor-pointer"
            >
              <CoinIcon className="h-4 w-4" />
              <span className="text-[10px] font-semibold">Sat</span>
            </button>

            {snap.selectedTransportInfo?.kind === 'fishing' && (
              <button
                type="button"
                onClick={onInteract}
                className={`rts-btn flex h-12 min-w-[92px] flex-col items-center justify-center gap-0.5 rounded border px-2 text-[10px] font-semibold cursor-pointer ${
                  snap.selectedTransportInfo.isFishing
                    ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                    : 'border-amber-400/60 bg-amber-500/20 text-amber-100'
                }`}
              >
                <Hand className="h-3.5 w-3.5" />
                <span>{snap.selectedTransportInfo.isFishing ? 'Durdur (Q)' : 'Balık Tut (Q)'}</span>
              </button>
            )}

            {snap.selectedTransportInfo?.kind === 'garrison' && (
              <>
                <button
                  type="button"
                  onClick={onLoadTransport}
                  disabled={snap.selectedTransportInfo.occupied >= snap.selectedTransportInfo.capacity}
                  className="rts-btn flex h-12 min-w-[74px] flex-col items-center justify-center gap-0.5 rounded border border-emerald-400/50 bg-emerald-500/15 px-2 text-[10px] font-semibold text-emerald-100 disabled:opacity-40 cursor-pointer"
                >
                  <Hand className="h-3.5 w-3.5" />
                  <span>Bindir (Q)</span>
                </button>
                <button
                  type="button"
                  onClick={onUnloadTransport}
                  disabled={snap.selectedTransportInfo.occupied === 0}
                  className="rts-btn flex h-12 min-w-[74px] flex-col items-center justify-center gap-0.5 rounded border border-amber-400/50 bg-amber-500/15 px-2 text-[10px] font-semibold text-amber-100 disabled:opacity-40 cursor-pointer"
                >
                  <Hand className="h-3.5 w-3.5" />
                  <span>İndir (Q)</span>
                </button>
              </>
            )}

            {snap.selectedBuilderCount > 0 && (
              <button
                type="button"
                onClick={() => setShowBuildWhileUnitSelected(true)}
                className="rts-btn ml-auto flex h-12 min-w-[78px] flex-col items-center justify-center gap-0.5 rounded border border-amber-400/55 bg-amber-500/15 px-2 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
              >
                <Hammer className="h-4 w-4" />
                <span>Bina İnşa</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-stretch gap-1 overflow-x-auto no-scrollbar py-0.5">
            {activeItems.map((bType) => {
              const def = BUILDING_DEFS[bType];
              const isActive = snap.buildMode.kind === 'build' && snap.buildMode.buildingType === bType;
              const limitText = getLimitText(bType);
              const atCap = def.capCost > 0 && snap.capUsed + def.capCost > snap.capMax;
              const canAfford = snap.gold >= def.cost && !atCap;

              return (
                <button
                  key={bType}
                  type="button"
                  onClick={() => onSelectBuildingToBuild(bType)}
                  title={`${def.label} (${def.cost} Altın${def.capCost > 0 ? `, ${def.capCost} alan` : ''}) — ${def.summary}`}
                  className={`rts-btn relative flex h-[60px] w-[76px] shrink-0 flex-col items-center justify-between rounded border px-1 py-1 text-center cursor-pointer ${
                    isActive
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                      : canAfford
                        ? 'rts-slot text-[#f2e8d5]'
                        : 'border-white/10 bg-[#14100d]/80 text-[#8b7e6b] opacity-75'
                  }`}
                >
                  {limitText && (
                    <span className="absolute top-0.5 right-1 font-mono-num text-[8px] text-[#cbbda4]">
                      {limitText}
                    </span>
                  )}
                  <BuildingArt type={bType} className="h-6 w-6 shrink-0" />
                  <span className="w-full truncate text-[9.5px] leading-tight font-semibold">
                    {def.shortLabel}
                  </span>
                  <span className={`flex items-center gap-0.5 font-mono-num text-[9px] leading-none font-bold ${canAfford ? 'text-amber-300' : 'text-rose-300'}`}>
                    <CoinIcon className="h-2.5 w-2.5" />
                    {def.cost}
                  </span>
                </button>
              );
            })}

            {/* Slim Quick Builder Train Card */}
            <div className="mx-0.5 w-px shrink-0 bg-[#9a7a44]/25" />
            <button
              type="button"
              onClick={() => onTrainUnit('builder')}
              title="Ana Kaleden İnşaatçı üret (10 Altın)"
              className="rts-btn flex h-[60px] w-[66px] shrink-0 flex-col items-center justify-between rounded border border-sky-400/40 bg-sky-950/45 px-1 py-1 text-sky-100 hover:border-sky-300 cursor-pointer"
            >
              <UnitArt type="builder" className="h-6 w-6 shrink-0" />
              <span className="text-[9.5px] leading-tight font-semibold">İnşaatçı</span>
              <span className="flex items-center gap-0.5 font-mono-num text-[9px] leading-none font-bold text-amber-300">
                <CoinIcon className="h-2.5 w-2.5" />
                10
              </span>
            </button>
          </div>
        )}
      </div>

      {/* -------- BOTTOM RIGHT: CONTEXTUAL SELECTED UNIT / BUILDING INSPECTOR -------- */}
      {(sb || snap.selectedUnitSummary) && (
        <aside
          style={{ transform: `scale(${uiScale})`, transformOrigin: 'bottom right' }}
          className="pointer-events-auto rts-panel fixed bottom-2.5 right-2.5 z-20 hidden w-[238px] max-w-[26vw] flex-col gap-1.5 rounded-lg p-2 sm:flex"
        >
          {sb && selDef ? (
            <>
              <div className="flex items-center gap-2">
                <div className="rts-slot flex h-10 w-10 shrink-0 items-center justify-center rounded">
                  <BuildingArt type={sb.type} className="h-7 w-7" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[11px] font-bold text-[#f5efe4]">{sb.label}</span>
                    {selDef.upgradeCost && (
                      <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.2 font-mono-num text-[9px] font-bold text-amber-300">
                        Sv.{sb.level}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-black/60">
                    <div
                      className={`h-full transition-[width] ${sb.faction === 'player' ? 'bg-emerald-400' : 'bg-rose-500'}`}
                      style={{ width: `${Math.max(0, Math.min(100, (sb.hp / Math.max(1, sb.maxHp)) * 100))}%` }}
                    />
                  </div>
                  <div className="mt-0.5 flex items-center justify-between font-mono-num text-[9px] text-[#cbbda4]">
                    <span>{sb.hp}/{sb.maxHp}</span>
                    {sb.incomePerMin > 0 && <span className="text-emerald-300">+{sb.incomePerMin}/dk</span>}
                    {sb.type === 'outpost' && <span>{sb.guardCount}/3</span>}
                  </div>
                </div>
              </div>

              {/* Building Actions: Upgrade / Train / Spell / Research */}
              {isPlayerBuilding && (
                <div className="flex flex-col gap-1 border-t border-[#9a7a44]/25 pt-1.5">
                  {selDef.upgradeCost && sb.level === 1 && !sb.isUpgrading && (
                    <button
                      type="button"
                      onClick={onUpgradeBuilding}
                      title={
                        sb.nearbyFriendlyBuilders > 0
                          ? 'Seviye 2 yükseltmesini başlat'
                          : 'Yükseltmek için yakına bir inşaatçı götür'
                      }
                      className={`rts-btn flex items-center justify-between rounded border px-2 py-1 text-[10px] font-semibold cursor-pointer ${
                        sb.canUpgradeNow
                          ? 'border-amber-400/70 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30'
                          : 'border-white/10 bg-black/30 text-[#9c8f79]'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <ArrowUpCircle className="h-3 w-3 text-amber-300" />
                        Sv.2 Yükselt
                      </span>
                      <span className="flex items-center gap-0.5 font-mono-num text-amber-300">
                        <CoinIcon className="h-2.5 w-2.5" />
                        {sb.upgradeCost}
                      </span>
                    </button>
                  )}

                  {sb.isUpgrading && (
                    <div className="rounded bg-black/40 px-2 py-1 text-[10px] text-amber-200">
                      Yükseltiliyor... %{Math.round(sb.buildProgress * 100)}
                    </div>
                  )}

                  {selDef.trainable.length > 0 && (
                    <div className="grid max-h-[108px] grid-cols-2 gap-1 overflow-y-auto no-scrollbar">
                      {selDef.trainable.map((uType) => {
                        const uDef = UNIT_DEFS[uType];
                        const locked = uDef.requiresResearch && !snap.completedResearch.includes(uDef.requiresResearch);
                        const curCount = uType === 'medic' ? snap.medicCount : uType === 'knight' ? snap.knightCount : 0;
                        const atCap = uDef.maxCount !== undefined && curCount >= uDef.maxCount;
                        const affordable = snap.gold >= uDef.cost && !locked && !atCap;
                        return (
                          <button
                            key={uType}
                            type="button"
                            onClick={() => onTrainUnit(uType)}
                            title={uDef.summary}
                            className={`rts-btn flex items-center justify-between gap-1 rounded border px-1.5 py-1 text-left text-[9.5px] cursor-pointer ${
                              locked || atCap
                                ? 'border-white/10 bg-black/30 text-[#857866]'
                                : affordable
                                  ? 'rts-slot text-[#f2e8d5]'
                                  : 'border-white/10 bg-black/25 text-[#9c8f79]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-1">
                              {locked ? (
                                <Lock className="h-2.5 w-2.5 shrink-0" />
                              ) : uDef.isNaval ? (
                                <Anchor className="h-2.5 w-2.5 shrink-0 text-cyan-300" />
                              ) : null}
                              <span className="truncate font-medium">{uDef.label}</span>
                            </span>
                            <span className="shrink-0 font-mono-num text-[9px] text-amber-300">{uDef.cost}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {sb.type === 'spell_factory' && (
                    <div className="grid grid-cols-2 gap-1">
                      {ALL_SPELL_IDS.map((spId) => {
                        const sDef = SPELL_DEFS[spId];
                        const ready = sb.spellCooldown <= 0 && snap.gold >= sDef.cost;
                        const active = snap.buildMode.kind === 'spell' && snap.buildMode.spellId === spId;
                        return (
                          <button
                            key={spId}
                            type="button"
                            onClick={() => onStartSpell(spId)}
                            title={sDef.summary}
                            className={`rts-btn flex items-center justify-between gap-1 rounded border px-1.5 py-1 text-[9.5px] cursor-pointer ${
                              active
                                ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                                : ready
                                  ? 'rts-slot text-[#f2e8d5]'
                                  : 'border-white/10 bg-black/25 text-[#8f826e]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-1">
                              <Sparkles className="h-2.5 w-2.5 shrink-0 text-sky-300" />
                              <span className="truncate">{sDef.label}</span>
                            </span>
                            <span className="shrink-0 font-mono-num text-[9px] text-amber-300">
                              {sb.spellCooldown > 0 ? `${Math.ceil(sb.spellCooldown)}s` : sDef.cost}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {sb.type === 'armory' && (
                    <div className="grid max-h-[108px] grid-cols-1 gap-1 overflow-y-auto no-scrollbar">
                      {ALL_RESEARCH_IDS.map((rId) => {
                        const rDef = RESEARCH_DEFS[rId];
                        const done = snap.completedResearch.includes(rId);
                        const running = sb.activeResearch?.id === rId;
                        return (
                          <button
                            key={rId}
                            type="button"
                            disabled={done}
                            onClick={() => onStartResearch(rId)}
                            title={rDef.summary}
                            className={`rts-btn flex items-center justify-between gap-1 rounded border px-1.5 py-1 text-[9.5px] cursor-pointer ${
                              done
                                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 cursor-default'
                                : running
                                  ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                                  : 'rts-slot text-[#f2e8d5]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-1">
                              {done && <Check className="h-2.5 w-2.5 shrink-0" />}
                              <span className="truncate">{rDef.label}</span>
                            </span>
                            {!done && (
                              <span className="shrink-0 font-mono-num text-[9px] text-amber-300">
                                {running ? `%${Math.round((sb.activeResearch?.progress ?? 0) * 100)}` : rDef.cost}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : snap.selectedUnitSummary ? (
            <div className="flex items-center gap-2">
              <div className="rts-slot flex h-10 w-10 shrink-0 items-center justify-center rounded">
                <UnitArt type={snap.selectedUnitSummary.primaryType} className="h-7 w-7" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-[11px] font-bold text-[#f5efe4]">
                    {snap.selectedUnitSummary.label}
                  </span>
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.2 font-mono-num text-[9px] font-bold text-emerald-300">
                    x{snap.selectedUnitSummary.count}
                  </span>
                </div>
                <div className="mt-0.5 text-[9.5px] text-[#cbbda4]">
                  {snap.selectedTransportInfo?.kind === 'fishing'
                    ? snap.selectedTransportInfo.isFishing
                      ? snap.selectedTransportInfo.inFishingSpot
                        ? 'Balıkta · +30/dk (2x)'
                        : 'Balıkta · +15/dk'
                      : 'Duruyor · Q ile başlat'
                    : snap.selectedTransportInfo?.kind === 'garrison'
                      ? `İçinde: ${snap.selectedTransportInfo.occupied}/${snap.selectedTransportInfo.capacity} (Q)`
                      : UNIT_DEFS[snap.selectedUnitSummary.primaryType].summary}
                </div>
              </div>
            </div>
          ) : null}
        </aside>
      )}
    </>
  );
}
