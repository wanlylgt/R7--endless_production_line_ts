// 阶段 3B：区域解锁（费用 / 单区域 / 最近 N 个），与 legacy 等价。
import type { GameState } from "./state";
import type { Config } from "./config";
import { techEffect, talentEffect } from "./effects";
import { addLog } from "./util";
import { addScore } from "./score";

export interface RegionRef {
  id: string;
  name: string;
  type: string;
  cx: number;
  cy: number;
  exploreTech: string | null;
}

export function regionUnlockCost(state: GameState, config: Config, region: RegionRef): number {
  const M = config.map;
  const dx = region.cx - M.spawn.x;
  const dy = region.cy - M.spawn.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const raw = M.unlockBaseCost + Math.floor(d / M.unlockCostStepSize) * M.unlockCostStep;
  return Math.max(1, raw - techEffect(state, config, "unlockDiscount") - talentEffect(state, "unlockDiscount"));
}

export function unlockRegion(state: GameState, config: Config, regionId: string, free: boolean): boolean {
  const region = state.map.regions.find(r => r.id === regionId);
  if (!region || state.unlockedRegions.indexOf(regionId) >= 0) return false;
  if (region.type === "ocean") return false;
  const cost = free ? 0 : regionUnlockCost(state, config, region);
  if (!free && region.exploreTech && state.unlockedTechs.indexOf(region.exploreTech) < 0) {
    addLog(state, config, "「" + region.name + "」尚未踏勘，需先完成区域探索科技：" + region.exploreTech + "，之后才可购买。", "warn");
    return false;
  }
  if (!free) {
    if (state.coins < cost) {
      addLog(state, config, "金币不足，解锁 " + region.name + " 需要 " + cost + " 金币。", "warn");
      return false;
    }
    state.coins -= cost;
  }
  state.unlockedRegions.push(regionId);
  addLog(state, config, "解锁区域：" + region.name + (cost ? "（花费 " + cost + " 金币）" : "") + "。", "tech");
  addScore(state, config, "region");
  return true;
}

export function unlockNearestRegions(state: GameState, config: Config, n: number): void {
  const locked = state.map.regions.filter(r => r.type !== "ocean" && state.unlockedRegions.indexOf(r.id) < 0);
  locked.sort((a, b) => {
    const da = (a.cx - config.map.spawn.x) ** 2 + (a.cy - config.map.spawn.y) ** 2;
    const db = (b.cx - config.map.spawn.x) ** 2 + (b.cy - config.map.spawn.y) ** 2;
    return da - db;
  });
  locked.slice(0, n).forEach(r => { unlockRegion(state, config, r.id, true); });
}

