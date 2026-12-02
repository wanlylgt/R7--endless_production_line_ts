// 设置持久化：音乐开关 / 曲风 / 音乐音量 / 音效开关 / 音效音量 / 显示模式 / 界面语言 / 键位。键名与 legacy 一致（epl.settings）。
import { loadJsonStore, saveJsonStore } from "./storage";
import type { Lang } from "../i18n";
import { normalizeKeyMap, type KeyMap } from "../ui/keys";
import { normalizeResolution, RESOLUTION_AUTO } from "../ui/display";

export type DisplayMode = "fullscreen" | "windowed";

export interface GameSettings {
  music: boolean;
  volume: number; // 音乐音量 0–100
  track: string;
  sfx: boolean;
  sfxVolume: number; // 音效音量 0–100
  /** 显示模式：默认全屏（首次启动即铺满屏幕），可在设置里切回窗口模式。 */
  display: DisplayMode;
  /** 渲染分辨率：逻辑分辨率档位或 "auto"（跟随窗口）。只影响画面缩放，不改窗口尺寸。 */
  resolution: string;
  /** 分辨率语义版本：2 起表示「逻辑分辨率缩放」，用于把老存档里的窗口尺寸语义迁移掉。 */
  resolutionVersion: number;
  /** 界面语言：默认中文，可切英文。 */
  lang: Lang;
  /** 键位绑定：动作 → 物理键 code。缺字段的老设置按默认键补齐。 */
  keys: KeyMap;
}

export const SETTINGS_KEY = "epl.settings";

/** 渲染分辨率语义版本。老设置（无此字段）里的 1280x720 之类是「窗口尺寸」语义，读入时一律归为跟随窗口。 */
const RESOLUTION_SEMANTICS = 2;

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
    // 老设置没有该字段（或仍是窗口尺寸语义）→ 跟随窗口；非法值同样回落。
    resolution: s.resolutionVersion === RESOLUTION_SEMANTICS ? normalizeResolution(s.resolution) : RESOLUTION_AUTO,
    resolutionVersion: RESOLUTION_SEMANTICS,
    // 老设置没有这个字段 → 中文。
    lang: s.lang === "en" ? "en" : "zh",
    // 老设置没有 keys → 全部回落默认键位。
    keys: normalizeKeyMap((s as Partial<GameSettings>).keys)
  };
}

export function saveSettings(s: GameSettings): boolean {
  return saveJsonStore(SETTINGS_KEY, s);
}
