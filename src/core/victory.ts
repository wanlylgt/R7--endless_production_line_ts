// 多路线胜利：评分（默认）/ 科技（装配总厂）/ 垄断（托拉斯特许）。
// 纯逻辑，不碰 DOM；每条路线都有一个可被打断的「临门一脚」项目，避免瞬间偷胜。
import type { GameState } from "./state";
import type { Config } from "./config";
import { addLog, canAfford, spendCost } from "./util";
import { unlockAchievement, awardVictoryTalents } from "./achievements";


export type VictoryPath = "score" | "tech" | "monopoly";

/** 联合体/托拉斯覆盖的格子数（按 facility.union 标记统计，一个格子算一格）。 */
export function unionCells(state: GameState): number {
  return Object.keys(state.facilities || {}).reduce((n, id) => {
    const f = state.facilities[id];
    return n + (f && f.union ? 1 : 0);
  }, 0);
}

/** 科技胜利前置：工业分支最高阶科技全部解锁。 */
export function techProjectReady(state: GameState, config: Config): boolean {
  const req = config.victoryPaths.tech.requiredTechs as readonly string[];
  return req.every(id => state.unlockedTechs.indexOf(id) >= 0);
}

/** 还没解锁的必研科技（用于 UI 提示）。 */
export function techProjectMissing(state: GameState, config: Config): string[] {
  const req = config.victoryPaths.tech.requiredTechs as readonly string[];
  return req.filter(id => state.unlockedTechs.indexOf(id) < 0);
}

export function techProjectRunning(state: GameState): boolean {
  return !!state.techProject;
}

/** 开工「装配总厂」：前置科技齐了才能开工。 */
export function startTechProject(state: GameState, config: Config): boolean {
  if (state.phase !== "day" || state.gameOver || state.victory) return false;
  const P = config.victoryPaths.tech;
  if (state.techProject) return false;
  if (!techProjectReady(state, config)) {
    addLog(state, config, "「" + P.name + "」前置未完成：还需解锁 " + techProjectMissing(state, config).length + " 项高阶科技。", "warn");
    return false;
  }
  state.techProject = { turnsDone: 0, turnsNeed: P.turns };
  addLog(state, config, "「" + P.name + "」开工：连续 " + P.turns + " 回合供料，断供则进度清零。", "tech");
  return true;
}

/**
 * 每晚推进科技项目。返回是否在本晚完工（由调用方决定胜利结算）。
 * 供料不足时进度清零并记日志。
 */
export function advanceTechProject(state: GameState, config: Config): boolean {
  if (!state.techProject || state.gameOver) return false;
  const P = config.victoryPaths.tech;
  const cost = P.perTurn as unknown as Record<string, number>;
  if (!canAfford(state, cost)) {
    state.techProject = null;
    addLog(state, config, "「" + P.name + "」供料中断，进度清零（需 " + costText(config, cost) + "）。", "bad");
    return false;
  }
  spendCost(state, cost);
  state.techProject.turnsDone += 1;
  if (state.techProject.turnsDone >= state.techProject.turnsNeed) {
    state.techProject = null;
    return true;
  }
  addLog(state, config, "「" + P.name + "」推进 " + state.techProject.turnsDone + "/" + state.techProject.turnsNeed + "。", "tech");
  return false;
}

/** 资源胜利前置：成品库存够不够（纯读取，不扣任何东西）。 */
export function resourceReady(state: GameState, config: Config): boolean {
  const P = config.victoryPaths.resource;
  return canAfford(state, P.needs as unknown as Record<string, number>);
}

/** 还差多少（用于 UI 提示）。 */
export function resourceGap(state: GameState, config: Config): string {
  const P = config.victoryPaths.resource;
  const need = P.needs as unknown as Record<string, number>;
  return Object.keys(need)
    .filter(k => (state.resources[k] || 0) < need[k])
    .map(k => resName(config, k) + " " + (state.resources[k] || 0) + "/" + need[k])
    .join(" · ");
}

/** 一次性交割：库存够就扣光并判胜，不够只报缺口。无期限、无联合体要求。 */
export function deliverResourceVictory(state: GameState, config: Config): boolean {
  if (state.phase !== "day" || state.gameOver || state.victory) return false;
  const P = config.victoryPaths.resource;
  const need = P.needs as unknown as Record<string, number>;
  if (!canAfford(state, need)) {
    addLog(state, config, "「" + P.name + "」库存不足：" + resourceGap(state, config) + "。", "warn");
    return false;
  }
  spendCost(state, need);
  return true;
}
/** 统一的胜利结算：评分 / 科技 / 垄断都走这里，保证天赋点、成就、日志口径一致。 */
export function grantVictory(state: GameState, config: Config, _path: VictoryPath, ending: string, logText: string): void {
  state.victory = true;
  state.ending = ending;
  unlockAchievement(state, config, "victory");
  awardVictoryTalents(state, config);
  state.gameOver = true;
  addLog(state, config, logText, "money");
}

function resName(config: Config, key: string): string {
  const res = config.resources as unknown as Record<string, { name: string }>;
  return res[key]?.name || key;
}

function costText(config: Config, cost: Record<string, number>): string {
  const res = config.resources as unknown as Record<string, { name: string }>;
  return Object.keys(cost).map(k => (res[k]?.name || k) + " " + cost[k]).join(" / ");
}



