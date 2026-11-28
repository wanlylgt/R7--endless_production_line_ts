// 阶段 2：localStorage 读写封装。全部 try/catch，失败返回 false/null 并记录，不让游戏崩溃。
import CONFIG from "../config/index";
import type { GameState } from "../core/state";
import { migrateState } from "./migrate";

// 旧键（只读，不删除）；新键（规范化结构写入）。
export const LEGACY_SAVE_KEY = "endlessProductionLine.save.v5";
export const NEW_SAVE_KEY = "endlessProductionLine.save.v6";
export const TALENTS_KEY = "epl.talents";
export const ACHIEVEMENTS_KEY = "epl.achievements";
export const SLOT_KEYS = [
  "endlessProductionLine.save.v5.slot1",
  "endlessProductionLine.save.v5.slot2",
  "endlessProductionLine.save.v5.slot3"
];

export interface StorageErrors {
  count: number;
  last?: string;
}

export const storageErrors: StorageErrors = { count: 0 };

function fail(where: string, err: unknown): void {
  storageErrors.count += 1;
  storageErrors.last = where + ": " + (err instanceof Error ? err.message : String(err));
  if (typeof console !== "undefined") console.warn("[save] " + where + " 失败", err);
}

/** 安全读取原始字符串；失败返回 null。 */
export function rawGet(key: string): string | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage.getItem(key);
  } catch (e) { fail("rawGet " + key, e); return null; }
}

/** 安全写入；失败返回 false。 */
export function rawSet(key: string, value: string): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    localStorage.setItem(key, value);
    return true;
  } catch (e) { fail("rawSet " + key, e); return false; }
}

/** 安全删除；失败返回 false（阶段 2 不用于旧存档键）。 */
export function rawRemove(key: string): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    localStorage.removeItem(key);
    return true;
  } catch (e) { fail("rawRemove " + key, e); return false; }
}

/** 从旧键读 v5 存档并迁移（不删旧键）。 */
export function loadFromLegacy(): GameState | null {
  const raw = rawGet(LEGACY_SAVE_KEY);
  if (!raw) return null;
  try { return migrateState(JSON.parse(raw)); }
  catch (e) { fail("解析旧存档", e); return null; }
}

/** 从指定存档槽读取（槽键沿用旧版，不改键名）。 */
export function loadFromSlot(n: number): GameState | null {
  const key = SLOT_KEYS[n - 1];
  if (!key) return null;
  const raw = rawGet(key);
  if (!raw) return null;
  try { return migrateState(JSON.parse(raw)); }
  catch (e) { fail("解析存档槽 " + n, e); return null; }
}

/** 写入新键（规范化状态）。旧键保持不动。 */
export function saveGame(state: GameState): boolean {
  try { return rawSet(NEW_SAVE_KEY, JSON.stringify(state)); }
  catch (e) { fail("saveGame", e); return false; }
}

/** 读取新键；若不存在则回退到旧键迁移（不删旧键）。 */
export function loadGame(): GameState | null {
  const raw = rawGet(NEW_SAVE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      return migrateState(parsed) || migrateState({ ...parsed, version: CONFIG.version });
    } catch (e) { fail("解析新存档", e); }
  }
  return loadFromLegacy();
}

/** 写入存档槽（槽键沿用旧版）。 */
export function saveToSlot(n: number, state: GameState): boolean {
  const key = SLOT_KEYS[n - 1];
  if (!key) return false;
  return rawSet(key, JSON.stringify(state));
}

/** 写存档元数据（天数/时代/金币/设施数/时间）。 */
export function writeMeta(key: string, state: GameState): boolean {
  return rawSet(key + ".meta", JSON.stringify({
    day: state.day, era: state.era, coins: state.coins,
    facilities: Object.keys(state.facilities).length, savedAt: Date.now()
  }));
}

/** 读存档元数据。 */
export function readMeta(key: string): Record<string, unknown> | null {
  const raw = rawGet(key + ".meta");
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" ? v : null;
  } catch (e) { fail("readMeta " + key, e); return null; }
}

/** 天赋 / 成就独立读写（键名与 legacy 完全一致，迁移不能丢）。 */
export function loadJsonStore<T>(key: string, fallback: T): T {
  const raw = rawGet(key);
  if (!raw) return fallback;
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" ? v as T : fallback;
  } catch (e) { fail("loadJsonStore " + key, e); return fallback; }
}

export function saveJsonStore<T>(key: string, value: T): boolean {
  return rawSet(key, JSON.stringify(value));
}

export const talentsStore = <T = Record<string, unknown>>() => loadJsonStore<T>(TALENTS_KEY, {} as T);
export const achievementsStore = <T = Record<string, unknown>>() => loadJsonStore<T>(ACHIEVEMENTS_KEY, {} as T);
