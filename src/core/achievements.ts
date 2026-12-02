// 阶段 3B：成就（跨局存档 / 解锁 / 全量检查 / 胜利点数）。
import type { GameState } from "./state";
import type { Config } from "./config";
import { loadJsonStore, saveJsonStore, ACHIEVEMENTS_KEY } from "../save/storage";
import { talentsEarn } from "./talents";
import { facilityDef } from "./defs";
import { addLog } from "./util";
import { addScore } from "./score";

export interface AchStore {
  unlocked: Record<string, number>;
  victories: number;
  bestDay: number;
}

export interface AchievementDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  big: boolean;
}

export function achStore(): AchStore {
  const v = loadJsonStore<AchStore>(ACHIEVEMENTS_KEY, { unlocked: {}, victories: 0, bestDay: 0 });
  return { unlocked: v.unlocked || {}, victories: v.victories || 0, bestDay: v.bestDay || 0 };
}

export function saveAchStore(store: AchStore): void {
  saveJsonStore(ACHIEVEMENTS_KEY, store);
}

export function achievementDef(config: Config, id: string): AchievementDef | null {
  return (config.achievements as unknown as AchievementDef[]).find(a => a.id === id) || null;
}

export function achievementUnlocked(id: string): boolean {
  return !!achStore().unlocked[id];
}

export function unlockAchievement(state: GameState, config: Config, id: string): boolean {
  const def = achievementDef(config, id);
  if (!def) return false;
  const store = achStore();
  if (store.unlocked[id]) return false;
  store.unlocked[id] = Date.now();
  store.bestDay = Math.max(store.bestDay || 0, state ? state.day : 0);
  saveAchStore(store);
  if (state && !state.gameOver) {
    state.runAchievements.push(id);
    // 成就本身也计入经营评分（原先 scoreValues.achievement 没有任何调用点）。
    addScore(state, config, "achievement");
    addLog(state, config, "🎉 达成成就「" + def.name + "」" + (def.big ? "（大成就：胜利时额外 +1 天赋点）" : "") + "。", "money");
  }
  return true;
}

/** 全量检查：在建造 / 解锁科技 / 交付 / 结算后调用。 */
export function checkAchievements(state: GameState, config: Config): void {
  if (!state || state.gameOver) return;
  const facIds = Object.keys(state.facilities);
  if (facIds.length >= 1) unlockAchievement(state, config, "firstBuild");
  if (facIds.length >= 10) unlockAchievement(state, config, "facilities10");
  if (state.unlockedTechs.indexOf("unlockIronAge") >= 0) unlockAchievement(state, config, "ironAge");
  if (state.unlockedTechs.indexOf("exploreFar") >= 0) unlockAchievement(state, config, "farFrontier");
  if (facIds.some(c => state.facilities[c].union === 1)) unlockAchievement(state, config, "union4");
  if (facIds.some(c => state.facilities[c].union === 2)) unlockAchievement(state, config, "union9");
  const wonders = ["wonderGranary", "wonderSteelHub", "wonderExchange", "wonderRailway"];
  if (wonders.every(w => state.unlockedTechs.indexOf(w) >= 0)) unlockAchievement(state, config, "wonders4");
  if (state.coins >= 200) unlockAchievement(state, config, "coins200");
  if (state.coins >= 500) unlockAchievement(state, config, "coins500");
  const orderTotal = Object.keys(state.orderCounts).reduce((s, k) => s + (state.orderCounts[k] || 0), 0);
  if (orderTotal >= 10) unlockAchievement(state, config, "orders10");
  if (orderTotal >= 50) unlockAchievement(state, config, "orders50");
  if (state.contractDoneCount >= 1) unlockAchievement(state, config, "contract1");
  const maxed = facIds.filter(c => {
    const f = state.facilities[c];
    const def = facilityDef(config, f.key);
    return !!(def && def.upgrades && def.upgrades.length && f.level >= def.upgrades.length);
  }).length;
  if (maxed >= 3) unlockAchievement(state, config, "maxed3");
  if (state.day >= 60 && state.debt === 0 && (state.loansTotal || 0) === 0) unlockAchievement(state, config, "debtFree60");
  if (state.day >= 120) unlockAchievement(state, config, "day120");
  if (state.victory) unlockAchievement(state, config, "victory");
}

/** 胜利结算：+1 基础点，本局每达成一个大成就额外 +1（总上限 60）。 */
export function awardVictoryTalents(state: GameState, config: Config): number {
  if (state.victoryRewarded) return 0;
  const bigEarned = state.runAchievements.filter(id => {
    const d = achievementDef(config, id);
    return d && d.big;
  }).length;
  const pts = 1 + bigEarned;
  talentsEarn(config, pts);
  const store = achStore();
  store.victories = (store.victories || 0) + 1;
  store.bestDay = Math.max(store.bestDay || 0, state.day);
  saveAchStore(store);
  state.victoryRewarded = true;
  state.victoryPts = pts;
  return pts;
}
