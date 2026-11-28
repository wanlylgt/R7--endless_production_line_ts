// 阶段 3B：跨局天赋（存档 / 加点 / 汇总加成），键名与 legacy 完全一致。
import type { TalentBonus } from "./state";
import type { Config } from "./config";
import { loadJsonStore, saveJsonStore, TALENTS_KEY } from "../save/storage";

export interface TalentsStore {
  spent: Record<string, number>;
  totalEarned: number;
}

export interface TalentNodeDef {
  id: string;
  name: string;
  icon: string;
  core?: boolean;
  effect: Record<string, number | Record<string, number>>;
  desc: string;
}

export interface TalentBranchDef {
  id: string;
  name: string;
  icon: string;
  color: string;
  dir: readonly [number, number];
}

export function talentsStore(): TalentsStore {
  const v = loadJsonStore<TalentsStore>(TALENTS_KEY, { spent: {}, totalEarned: 0 });
  return { spent: v.spent || {}, totalEarned: v.totalEarned || 0 };
}

export function saveTalentsStore(t: TalentsStore): void {
  saveJsonStore(TALENTS_KEY, t);
}

export function talentBranches(config: Config): TalentBranchDef[] {
  return config.talents.branches as unknown as TalentBranchDef[];
}

export function talentLimbs(config: Config, branchId: string): TalentNodeDef[][] {
  const nodes = config.talents.nodes as unknown as Record<string, TalentNodeDef[][]>;
  return nodes[branchId] || [];
}

export function talentNodeById(config: Config, id: string): { node: TalentNodeDef; branch: TalentBranchDef; limb: number; idx: number; limbNodes: TalentNodeDef[] } | null {
  const branches = talentBranches(config);
  for (let b = 0; b < branches.length; b++) {
    const limbs = talentLimbs(config, branches[b].id);
    for (let l = 0; l < limbs.length; l++) {
      const idx = limbs[l].findIndex(n => n.id === id);
      if (idx >= 0) return { node: limbs[l][idx], branch: branches[b], limb: l, idx, limbNodes: limbs[l] };
    }
  }
  return null;
}

export function talentRank(nodeId: string): number {
  return talentsStore().spent[nodeId] || 0;
}

export function talentSpentTotal(): number {
  const t = talentsStore();
  return Object.keys(t.spent).reduce((s, id) => s + t.spent[id], 0);
}

export function talentAvailable(config: Config): number {
  const t = talentsStore();
  return Math.max(0, Math.min(config.talents.maxEarn, t.totalEarned) - talentSpentTotal());
}

export function talentsEarn(config: Config, n: number): number {
  const t = talentsStore();
  t.totalEarned = Math.min(config.talents.maxEarn, (t.totalEarned || 0) + n);
  saveTalentsStore(t);
  return t.totalEarned;
}

export function talentPrevNode(config: Config, nodeId: string): TalentNodeDef | null {
  const info = talentNodeById(config, nodeId);
  if (!info || info.idx <= 0) return null;
  return info.limbNodes[info.idx - 1];
}

export function talentMaxRank(node: TalentNodeDef): number {
  return node.core ? 2 : 1;
}

export function talentCanSpend(config: Config, nodeId: string): boolean {
  const info = talentNodeById(config, nodeId);
  if (!info) return false;
  const rank = talentRank(nodeId);
  if (rank >= talentMaxRank(info.node)) return false;
  const prev = talentPrevNode(config, nodeId);
  if (prev && talentRank(prev.id) < 1) return false;
  return talentAvailable(config) >= 1;
}

export function talentSpendNode(config: Config, nodeId: string): boolean {
  if (!talentCanSpend(config, nodeId)) return false;
  const t = talentsStore();
  t.spent[nodeId] = (t.spent[nodeId] || 0) + 1;
  saveTalentsStore(t);
  return true;
}

/** 汇总天赋加成（开局应用，整局生效）。 */
export function computeTalentBonus(config: Config): TalentBonus {
  const bonus: TalentBonus = {
    res: {}, coin: 0, unlockDiscount: 0, freeRegions: 0, fatigueThreshold: 0,
    orderBonus: 0, sellBonus: 0, upkeepReduce: 0, loanInterestReduce: 0, contractBonus: 0
  };
  const t = talentsStore();
  Object.keys(t.spent).forEach(id => {
    const rank = t.spent[id];
    if (rank <= 0) return;
    const info = talentNodeById(config, id);
    if (!info) return;
    const eff = info.node.effect || {};
    if (eff.res) {
      const res = eff.res as Record<string, number>;
      Object.keys(res).forEach(r => { bonus.res[r] = (bonus.res[r] || 0) + res[r] * rank; });
    }
    (["coin", "unlockDiscount", "freeRegions", "fatigueThreshold", "orderBonus", "sellBonus", "upkeepReduce", "loanInterestReduce", "contractBonus"] as const)
      .forEach(k => {
        const v = eff[k];
        if (typeof v === "number") bonus[k] += v * rank;
      });
  });
  return bonus;
}

/** 天赋加点后的可用点数（UI 用）。 */
export function talentSummary(config: Config): { available: number; spent: number } {
  return { available: talentAvailable(config), spent: talentSpentTotal() };
}
