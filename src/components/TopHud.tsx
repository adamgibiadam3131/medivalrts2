import {
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { UISnapshot } from '../game/types';
import { CapIcon, CoinIcon, EmblemIcon, IncomeIcon, PopIcon } from './HudIcons';

interface TopHudProps {
  snap: UISnapshot;
  playerColor?: string;
  uiScale?: number;
  settingsOpen?: boolean;
  onFocusPlayerCastle: () => void;
  onFocusEnemyCastle: () => void;
  onTogglePause: () => void;
  onToggleSpeed: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onReset: () => void;
}

export function TopHud({
  snap,
  playerColor = '#3b82f6',
  uiScale = 1,
  settingsOpen = false,
  onFocusPlayerCastle,
  onFocusEnemyCastle,
  onTogglePause,
  onToggleSpeed,
  onToggleMute,
  onOpenSettings,
  onReset,
}: TopHudProps) {
  const playerRatio = Math.max(0, Math.min(100, (snap.playerCastleHp / Math.max(1, snap.playerCastleMaxHp)) * 100));
  const enemyRatio = Math.max(0, Math.min(100, (snap.enemyCastleHp / Math.max(1, snap.enemyCastleMaxHp)) * 100));
  const capWarn = snap.capUsed >= snap.capMax;
  const popWarn = snap.popUsed >= snap.popMax;
  const isPaused = snap.phase === 'PAUSED';

  return (
    <header className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex items-start justify-between gap-2 px-2.5 pt-2">
      {/* Top Left: Slim Resource Bar (~22-27% width) */}
      <div
        style={{ transform: `scale(${uiScale})`, transformOrigin: 'top left' }}
        className="pointer-events-auto rts-hud-bar flex h-8 max-w-[30vw] min-w-0 items-center gap-2.5 rounded-lg px-2.5 text-[11px]"
      >
        <div
          title="Altın — Bina inşası, asker eğitimi ve yükseltmeler"
          className="flex items-center gap-1 whitespace-nowrap"
        >
          <CoinIcon className="h-3.5 w-3.5 shrink-0" />
          <span className="font-mono-num font-bold text-amber-300 transition-colors">{snap.gold}</span>
        </div>

        <div className="h-3.5 w-px shrink-0 bg-[#9a7a44]/30" />

        <div
          title="Dakikalık Üretim (Değirmenler ve aktif Balıkçı Tekneleri)"
          className="flex items-center gap-1 whitespace-nowrap"
        >
          <IncomeIcon className="h-3.5 w-3.5 shrink-0" />
          <span className="font-mono-num font-semibold text-emerald-300">+{snap.incomePerMin}/dk</span>
        </div>

        <div className="hidden h-3.5 w-px shrink-0 bg-[#9a7a44]/30 sm:block" />

        <div
          title="Bina Kapasitesi (İnşaatçı Kulübesi ve Karakol ile artar)"
          className="hidden items-center gap-1 whitespace-nowrap sm:flex"
        >
          <CapIcon className="h-3.5 w-3.5 shrink-0" />
          <span className={`font-mono-num font-semibold ${capWarn ? 'text-amber-300' : 'text-[#efe5d2]'}`}>
            {snap.capUsed}/{snap.capMax}
          </span>
        </div>

        <div className="hidden h-3.5 w-px shrink-0 bg-[#9a7a44]/30 md:block" />

        <div
          title="Nüfus / Yiyecek Alanı (Ev ile artar)"
          className="hidden items-center gap-1 whitespace-nowrap md:flex"
        >
          <PopIcon className="h-3.5 w-3.5 shrink-0" />
          <span className={`font-mono-num font-semibold ${popWarn ? 'text-amber-300' : 'text-[#efe5d2]'}`}>
            {snap.popUsed}/{snap.popMax}
          </span>
        </div>
      </div>

      {/* Top Center: Compact Castle Comparison */}
      <div
        style={{ transform: `scale(${uiScale})`, transformOrigin: 'top center' }}
        className="pointer-events-auto rts-hud-bar hidden h-8 items-center gap-2 rounded-lg px-2 sm:flex"
      >
        <button
          type="button"
          onClick={onFocusPlayerCastle}
          title="Kendi kalene odaklan (H / Boşluk)"
          className="rts-btn flex items-center gap-1.5 rounded px-1 py-0.5 outline-none hover:bg-white/5 focus-visible:ring-1 focus-visible:ring-[#e0b865]/70 cursor-pointer"
        >
          <EmblemIcon color={playerColor} className="h-4 w-4 shrink-0" />
          <div className="flex flex-col items-start gap-0.5">
            <span className="font-mono-num text-[10px] leading-none font-bold text-[#efe5d2]">
              {snap.playerCastleHp}
            </span>
            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-black/60 border border-white/10">
              <div
                className="h-full transition-[width] duration-200"
                style={{ width: `${playerRatio}%`, backgroundColor: playerColor }}
              />
            </div>
          </div>
        </button>

        <span className="font-display text-[9px] tracking-wider text-[#b99d6e]">VS</span>

        <button
          type="button"
          onClick={onFocusEnemyCastle}
          title="Düşman kalesine odaklan"
          className="rts-btn flex items-center gap-1.5 rounded px-1 py-0.5 outline-none hover:bg-white/5 focus-visible:ring-1 focus-visible:ring-[#e0b865]/70 cursor-pointer"
        >
          <div className="flex flex-col items-end gap-0.5">
            <span className="font-mono-num text-[10px] leading-none font-bold text-[#efe5d2]">
              {snap.enemyCastleHp}
              {snap.totalEnemyCastles > 1 ? ` (${snap.enemyCastlesAlive}/${snap.totalEnemyCastles})` : ''}
            </span>
            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-black/60 border border-white/10">
              <div
                className="h-full bg-red-500 transition-[width] duration-200"
                style={{ width: `${enemyRatio}%` }}
              />
            </div>
          </div>
          <EmblemIcon color="#dc2626" className="h-4 w-4 shrink-0" />
        </button>
      </div>

      {/* Top Right: Refined Forged-Wood Game Control Bar */}
      <div
        style={{ transform: `scale(${uiScale})`, transformOrigin: 'top right' }}
        className="pointer-events-auto rts-hud-bar flex h-9 items-center gap-1 rounded-[8px] px-1.5"
      >
        {/* Time Controls: Speed + Pause/Resume */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleSpeed}
            title={`Oyun hızını değiştir (${snap.gameSpeed === 2 ? '1x Normal' : '2x Hızlı'})`}
            aria-label={`Oyun hızı ${snap.gameSpeed}x`}
            className={`rts-btn flex h-7 items-center gap-1 rounded-[5px] border px-2 text-[11px] font-semibold outline-none focus-visible:ring-1 focus-visible:ring-[#e0b865]/80 cursor-pointer ${
              snap.gameSpeed === 2
                ? 'border-[#d6ab56]/70 bg-gradient-to-b from-[#61471f]/90 to-[#3d2c13]/95 text-[#f7dda0] shadow-[inset_0_1px_0_rgba(255,228,163,0.22)]'
                : 'border-[#7c643c]/35 bg-[#1b1510]/85 text-[#ddd0b8] hover:border-[#b7924f]/60 hover:bg-[#2a2017] hover:text-[#f6e8cb]'
            }`}
          >
            <FastForward className={`h-3 w-3 ${snap.gameSpeed === 2 ? 'text-[#f0c76e]' : 'text-[#b59c72]'}`} />
            <span className="font-mono-num tracking-tight">{snap.gameSpeed}x</span>
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            title={isPaused ? 'Oyuna devam et (P)' : 'Oyunu duraklat (P)'}
            aria-label={isPaused ? 'Devam et' : 'Duraklat'}
            className={`rts-btn flex h-7 items-center gap-1 rounded-[5px] border px-2.5 text-[11px] font-semibold outline-none focus-visible:ring-1 focus-visible:ring-[#e0b865]/80 cursor-pointer ${
              isPaused
                ? 'border-[#e0b865]/80 bg-gradient-to-b from-[#c89c46] to-[#8f6722] text-[#1a130b] shadow-[0_2px_8px_rgba(0,0,0,0.35)] hover:from-[#d9ae58] hover:to-[#9f742a]'
                : 'border-[#7c643c]/35 bg-[#1b1510]/85 text-[#e6dac3] hover:border-[#b7924f]/60 hover:bg-[#2a2017] hover:text-[#f6e8cb]'
            }`}
          >
            {isPaused ? (
              <>
                <Play className="h-3 w-3 fill-current" />
                <span className="hidden md:inline">Devam</span>
              </>
            ) : (
              <>
                <Pause className="h-3 w-3 text-[#d5b36e]" />
                <span className="hidden md:inline">Duraklat</span>
              </>
            )}
          </button>
        </div>

        <div className="mx-0.5 h-4 w-px shrink-0 bg-[#9a7a44]/30" />

        {/* Utility Controls: Mute, Settings, Reset */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onToggleMute}
            title={snap.muted ? 'Sesi aç' : 'Sesi kapat'}
            aria-label={snap.muted ? 'Sesi aç' : 'Sesi kapat'}
            className={`rts-btn flex h-7 w-7 items-center justify-center rounded-[5px] border outline-none focus-visible:ring-1 focus-visible:ring-[#e0b865]/80 cursor-pointer ${
              snap.muted
                ? 'border-red-400/35 bg-red-950/35 text-red-300 hover:bg-red-950/55'
                : 'border-transparent text-[#d9cbb3] hover:border-[#8c7041]/45 hover:bg-[#2a2017] hover:text-[#f5e7cb]'
            }`}
          >
            {snap.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Hızlı Ayarlar"
            aria-label="Ayarlar"
            className={`rts-btn flex h-7 w-7 items-center justify-center rounded-[5px] border outline-none focus-visible:ring-1 focus-visible:ring-[#e0b865]/80 cursor-pointer ${
              settingsOpen
                ? 'border-[#d6ab56]/65 bg-[#3a2b18] text-[#f5dda4]'
                : 'border-transparent text-[#d9cbb3] hover:border-[#8c7041]/45 hover:bg-[#2a2017] hover:text-[#f5e7cb]'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onReset}
            title={snap.gameMode === 'online' ? 'Ana menüye dön' : 'Maçı yeniden başlat'}
            aria-label={snap.gameMode === 'online' ? 'Ana menüye dön' : 'Yeniden başlat'}
            className="rts-btn flex h-7 w-7 items-center justify-center rounded-[5px] border border-transparent text-[#d9cbb3] outline-none hover:border-[#8c7041]/45 hover:bg-[#2a2017] hover:text-[#f5e7cb] focus-visible:ring-1 focus-visible:ring-[#e0b865]/80 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
