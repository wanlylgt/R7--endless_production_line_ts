// 阶段 3C：资本垄断（2×2 / 3×3 合并）与奇观加成，与 legacy 等价。
import type { GameState, FacilityState } from "./state";
import type { Config } from "./config";
import { getTile, cellId, type TileView } from "./tile";
import { techEffect } from "./effects";
import { facilityDef, facilityOutputs, type FacilityDef } from "./defs";
import { addLog } from "./util";
import { addScore } from "./score";

export function monopolyPctBonus(config: Config, base: number): number {
  const M = config.monopoly;
  const table = M.pctTable as unknown as Record<string, number>;
  if (table[base] !== undefined) return table[base];
  return Math.max(1, Math.round(base * M.pctIIPct / 100));
}

export function unionFlatBonus(state: GameState, config: Config, facility: FacilityState, res: string, baseOut: number): number {
  void res;
  if (!facility.union) return 0;
  let bonus = facility.union === 2 ? monopolyPctBonus(config, baseOut || 1) : config.monopoly.flatI;
  bonus += techEffect(state, config, "unionTrust") + techEffect(state, config, "unionRail");
  return bonus;
}

export function applyUnionAndWonderBonus(state: GameState, config: Config, facility: FacilityState, def: FacilityDef, outputs: Record<string, number>): void {
  const baseOuts = facilityOutputs(def, facility.level);
  const granary = techEffect(state, config, "granaryBonus");
  const steel = techEffect(state, config, "steelBonus");
  const maxed = def.upgrades && def.upgrades.length ? facility.level >= def.upgrades.length : false;
  Object.keys(outputs).forEach(res => {
    outputs[res] += unionFlatBonus(state, config, facility, res, baseOuts[res]);
    if (granary && (res === "grain" || res === "food")) outputs[res] += granary;
    if (steel && (res === "ironIngot" || res === "steel")) outputs[res] += steel + (maxed ? 1 : 0);
  });
}

export function facilityBuildValue(config: Config, def: FacilityDef): number {
  let v: number = config.monopoly.minBuildValue;
  ((def && def.upgrades) || []).forEach(u => {
    const cost = u.cost;
    if (cost && typeof cost.coin === "number") v = Math.max(v, cost.coin);
  });
  return v;
}

export function findUnionSquare(state: GameState, tileId: string, size: number): { x0: number; y0: number; cells: TileView[] } | null {
  const tile = getTile(state, tileId);
  if (!tile || tile.type === "ocean" || !tile.unlocked || !tile.facility || tile.facility.union) return null;
  for (let ox = 0; ox < size; ox++) {
    for (let oy = 0; oy < size; oy++) {
      const x0 = tile.x - ox, y0 = tile.y - oy;
      const cells: TileView[] = [];
      let ok = true;
      for (let i = 0; i < size && ok; i++) {
        for (let j = 0; j < size && ok; j++) {
          const t = getTile(state, cellId(x0 + i, y0 + j));
          if (!t || t.type === "ocean" || !t.unlocked || !t.facility || t.facility.union) { ok = false; break; }
          cells.push(t);
        }
      }
      if (ok) return { x0, y0, cells };
    }
  }
  return null;
}

export function mergeUnionCost(config: Config, cells: TileView[], size = 0): number {
  const total = cells.reduce((s, t) => s + facilityBuildValue(config, facilityDef(config, t.facility!.key)!), 0);
  const base = Math.ceil(total * config.monopoly.costPct / 100);
  // 3×3 托拉斯如果全是同一种设施且配了最低价（贸易站），按最低价兜底：
  // 贸易站本身造价极低，纯按 60% 会便宜到 2 回合回本，用价格换强度。
  if (size === 3) {
    const keys = new Set(cells.map(t => t.facility!.key));
    if (keys.size === 1) {
      const key = cells[0].facility!.key;
      const floor = (config.monopoly.tortMinCost as unknown as Record<string, number>)[key];
      if (typeof floor === "number" && floor > base) return floor;
    }
  }
  return base;
}

export interface UnionBlock {
  leadId: string;
  size: number;
  cells: string[];
}

/**
 * 找出某座联合体成员所在的整块方阵（2×2 → size 2，3×3 → size 3）。
 * 用于「整块只结算一次产出」：否则每座成员都会各产一份，2×2 会变 4 倍、3×3 变 9 倍。
 */
export function unionBlockOf(state: GameState, tileId: string): UnionBlock | null {
  const f = state.facilities[tileId];
  const tile = getTile(state, tileId);
  if (!f || !f.union || !tile) return null;
  const size = f.union === 2 ? 3 : 2;
  for (let ox = 0; ox < size; ox++) {
    for (let oy = 0; oy < size; oy++) {
      const x0 = tile.x - ox, y0 = tile.y - oy;
      const cells: string[] = [];
      let ok = true;
      for (let i = 0; i < size && ok; i++) {
        for (let j = 0; j < size && ok; j++) {
          const id = cellId(x0 + i, y0 + j);
          const t = getTile(state, id);
          const ff = state.facilities[id];
          if (!t || !ff || ff.union !== f.union) { ok = false; break; }
          cells.push(id);
        }
      }
      if (ok) return { leadId: cellId(x0, y0), size, cells };
    }
  }
  return null;
}

export function tryMergeUnion(state: GameState, config: Config, tileId: string, size: number): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  if (state.unlockedTechs.indexOf("monopolyI") < 0) {
    addLog(state, config, "需先研究「资本垄断·卡特尔」才能合并联合体。", "warn");
    return false;
  }
  if (size === 3 && state.unlockedTechs.indexOf("monopolyII") < 0) {
    addLog(state, config, "3×3 托拉斯需先研究「托拉斯组织」。", "warn");
    return false;
  }
  const sq = findUnionSquare(state, tileId, size);
  if (!sq) {
    addLog(state, config, "没有包含该设施的 " + size + "×" + size + " 可合并方阵（要求全部解锁、已建设施且未合并过）。", "warn");
    return false;
  }
  const cost = mergeUnionCost(config, sq.cells, size);
  if (state.coins < cost) {
    addLog(state, config, "金币不足：合并需要 " + cost + " 金币（成员总造价 × 60% 向上取整）。", "warn");
    return false;
  }
  state.coins -= cost;
  sq.cells.forEach(t => { state.facilities[t.id].union = size === 3 ? 2 : 1; });
  addScore(state, config, "union"); // 评分：合并联合体 / 托拉斯是大动作
  const name = size === 3 ? "托拉斯（3×3）" : "联合体（2×2）";
  addLog(state, config, "完成" + name + "合并：" + sq.cells.map(t => t.name).join("、") + "，支付 " + cost + " 金币；成员每项产出永久加成，且不可再拆除。", "tech");
  // 3C 不触发成就检查（checkAchievements），由阶段 6 的编排统一调用。
  return true;
}

