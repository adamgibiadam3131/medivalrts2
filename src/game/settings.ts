export type GraphicsQuality = 'low' | 'medium' | 'high';
export type BotDifficulty = 'easy' | 'normal' | 'hard';
export type ResolutionScale = 0.75 | 1.0 | 1.25;

export interface GameSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  graphicsQuality: GraphicsQuality;
  resolutionScale: ResolutionScale;
  shadows: boolean;
  vfxEnabled: boolean;
  cameraSensitivity: number; // 0.5..2.0
  cameraInvertPan: boolean;
  edgePanning: boolean;
  uiScale: number; // 0.8 | 0.9 | 1.0 | 1.1
  language: 'tr' | 'en';
  showFps: boolean;
  botDifficulty: BotDifficulty;
}

const SETTINGS_KEY = 'kale_hakimiyeti_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 0.45,
  sfxVolume: 0.8,
  graphicsQuality: 'high',
  resolutionScale: 1.0,
  shadows: true,
  vfxEnabled: true,
  cameraSensitivity: 1.0,
  cameraInvertPan: false,
  edgePanning: false,
  uiScale: 1.0,
  language: 'tr',
  showFps: false,
  botDifficulty: 'normal',
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const p = JSON.parse(raw) as Partial<GameSettings>;
    return {
      musicVolume: typeof p.musicVolume === 'number' ? Math.max(0, Math.min(1, p.musicVolume)) : DEFAULT_SETTINGS.musicVolume,
      sfxVolume: typeof p.sfxVolume === 'number' ? Math.max(0, Math.min(1, p.sfxVolume)) : DEFAULT_SETTINGS.sfxVolume,
      graphicsQuality: p.graphicsQuality === 'low' || p.graphicsQuality === 'medium' || p.graphicsQuality === 'high' ? p.graphicsQuality : 'high',
      resolutionScale: p.resolutionScale === 0.75 || p.resolutionScale === 1.0 || p.resolutionScale === 1.25 ? p.resolutionScale : 1.0,
      shadows: typeof p.shadows === 'boolean' ? p.shadows : true,
      vfxEnabled: typeof p.vfxEnabled === 'boolean' ? p.vfxEnabled : true,
      cameraSensitivity: typeof p.cameraSensitivity === 'number' ? Math.max(0.5, Math.min(2.0, p.cameraSensitivity)) : 1.0,
      cameraInvertPan: Boolean(p.cameraInvertPan),
      edgePanning: Boolean(p.edgePanning),
      uiScale: p.uiScale === 0.8 || p.uiScale === 0.9 || p.uiScale === 1.0 || p.uiScale === 1.1 ? p.uiScale : 1.0,
      language: p.language === 'en' ? 'en' : 'tr',
      showFps: Boolean(p.showFps),
      botDifficulty: p.botDifficulty === 'easy' || p.botDifficulty === 'hard' ? p.botDifficulty : 'normal',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage failures
  }
}
