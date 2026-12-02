// 阶段 3B：科技（查询 / 分支 / 解锁），与 legacy 等价。
import type { GameState } from "./state";
import type { Config } from "./config";
import { canAfford, spendCost, addLog } from "./util";
import { unlockNearestRegions } from "./regions";
import { addScore } from "./score";

export interface TechDef {
  id: string;
  name: string;
  desc: string;
  cost: Record<string, number>;
  requires: readonly string[];
  effects: Record<string, number | readonly string[]>;
}

export interface TechStatus {
  cls: "unlocked" | "blocked" | "available";
  text: string;
}

export function techById(config: Config, id: string): TechDef | null {
  return (config.techs as unknown as TechDef[]).find(t => t.id === id) || null;
}

export function allTechs(config: Config): TechDef[] {
  return config.techs as unknown as TechDef[];
}

export function techName(config: Config, id: string): string {
  const t = techById(config, id);
  return t ? t.name : id;
}

export function branchTechIds(config: Config, branchId: string): string[] {
  const tiers = (config.techTree.tiers as unknown as Record<string, readonly (readonly string[])[]>)[branchId] || [];
  return tiers.reduce<string[]>((all, tier) => all.concat(tier), []);
}

export function techBranchOf(config: Config, id: string): { id: string; name: string; short: string; desc: string } | null {
  const branches = config.techTree.branches as unknown as { id: string; name: string; short: string; desc: string }[];
  for (let i = 0; i < branches.length; i++) {
    if (branchTechIds(config, branches[i].id).indexOf(id) >= 0) return branches[i];
  }
  return null;
}

export function techStatus(state: GameState, t: TechDef): TechStatus {
  if (state.unlockedTechs.indexOf(t.id) >= 0) return { cls: "unlocked", text: "已解锁" };
  const missing = (t.requires || []).filter(r => state.unlockedTechs.indexOf(r) < 0);
  if (missing.length) return { cls: "blocked", text: "前置未完成" };
  if (!canAfford(state, t.cost)) return { cls: "blocked", text: "资源不足" };
  return { cls: "available", text: "可研究" };
}

export function unlockTech(state: GameState, config: Config, id: string): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  const tech = techById(config, id);
  if (!tech || state.unlockedTechs.indexOf(id) >= 0) return false;
  const missing = (tech.requires || []).filter(r => state.unlockedTechs.indexOf(r) < 0);
  if (missing.length) {
    addLog(state, config, "科技前置未满足：" + missing.map(r => techName(config, r)).join("、"), "warn");
    return false;
  }
  if (!canAfford(state, tech.cost)) {
    addLog(state, config, "资源不足，无法解锁 " + tech.name + "。", "warn");
    return false;
  }
  spendCost(state, tech.cost);
  state.unlockedTechs.push(id);
  addScore(state, config, "tech");

  const eff = tech.effects;
  if (typeof eff.unlockRegions === "number") unlockNearestRegions(state, config, eff.unlockRegions);
  if (typeof eff.setEra === "string") {
    state.era = eff.setEra;
    addLog(state, config, "每回合牌表已切换，下回合生效。", "tech");
  }
  if (Array.isArray(eff.unlockAttachments)) {
    const fresh: string[] = [];
    (eff.unlockAttachments as readonly string[]).forEach(attId => {
      if (state.unlockedAttachments.indexOf(attId) < 0) {
        state.unlockedAttachments.push(attId);
        fresh.push(attId);
      }
    });
    if (fresh.length) addLog(state, config, fresh.join("、") + " 已加入抽牌池，后续回合随机出现。", "draw");
  }
  if (typeof eff.orderSlots === "number") {
    state.orderCycle = -1; // 立即按新栏位重排当期订单
    addLog(state, config, "订单栏位已提升，本期订单已刷新。", "draw");
  }
  addLog(state, config, "解锁科技：" + tech.name + "。", "tech");
  return true;
}

