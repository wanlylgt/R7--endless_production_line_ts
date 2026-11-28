// 设置持久化：音乐开关 / 曲风 / 音乐音量 / 音效开关 / 音效音量 / 显示模式 / 界面语言。键名与 legacy 一致（epl.settings）。
import { loadJsonStore, saveJsonStore } from "./storage";
import type { Lang } from "../i18n";

export type DisplayMode = "fullscreen" | "windowed";

export interface GameSettings {
  music: boolean;
  volume: number; // 音乐音量 0–100
  track: string;
  sfx: boolean;
  sfxVolume: number; // 音效音量 0–100
  /** 显示模式：默认全屏（首次启动即铺满屏幕），可在设置里切回窗口模式。 */
  display: DisplayMode;
  /** 界面语言：默认中文，可切英文。 */
  lang: Lang;
}

export const SETTINGS_KEY = "epl.settings";

export function loadSettings(): GameSettings {
  const s = loadJsonStore<Partial<GameSettings>>(SETTINGS_KEY, {});
  return {
    music: s.music !== false,
    volume: typeof s.volume === "number" && s.volume >= 0 && s.volume <= 100 ? s.volume : 50,
    track: typeof s.track === "string" ? s.track : "folk",
    sfx: s.sfx !== false,
    sfxVolume: typeof s.sfxVolume === "number" && s.sfxVolume >= 0 && s.sfxVolume <= 100 ? s.sfxVolume : 60,
    // 老设置没有这个字段 → 一律按全屏（默认口径）。
    display: s.display === "windowed" ? "windowed" : "fullscreen",
    // 老设置没有这个字段 → 中文。
    lang: s.lang === "en" ? "en" : "zh"
  };
}

export function saveSettings(s: GameSettings): boolean {
  return saveJsonStore(SETTINGS_KEY, s);
}
