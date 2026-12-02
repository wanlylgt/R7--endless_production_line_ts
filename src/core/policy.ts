// 时代政策：进入成长期 / 扩张期 / 垄断期时三选一。
// 设计口径（休闲向）：每次选择只给一个小幅增益，相当于一件器物，
// 目的是让一局在三个时间点上有一次「按当前产线调整方向」的决定，而不是堆复杂度。
// 新政策覆盖旧政策：一局最多同时生效 1 条，避免加成无限叠加。
import type { GameState } from "./state";

export interface PolicyDef {
  id: string;
  name: string;
  desc: string;
  /** 农业政策：农田 / 麻田 每回合额外产出 */
  farmBonus?: number;
  /** 工业政策：设施升级费用折扣（百分比，向上取整到整数金币） */
  upgradeDiscountPct?: number;
  /** 商业政策：每批订单奖励额外金币 */
  orderBonus?: number;
}

export const POLICY_DEFS: readonly PolicyDef[] = [
  { id: "agri", name: "劝农之政", desc: "农田 / 麻田 每回合额外 +1 产出", farmBonus: 1 },
  { id: "industry", name: "工坊之政", desc: "设施升级费用 -25%", upgradeDiscountPct: 25 },
  { id: "commerce", name: "通商之政", desc: "每批订单奖励额外 +3 金币", orderBonus: 3 }
];

export function policyById(id: string | null | undefined): PolicyDef | null {
  if (!id) return null;
  return POLICY_DEFS.find(p => p.id === id) || null;
}

/** 当前生效的政策（老存档没有该字段时为 null）。 */
export function activePolicy(state: GameState): PolicyDef | null {
  return policyById(state.eraPolicy ? state.eraPolicy.id : null);
}

/** 这一时代是否已经选过政策（选过就不再重复弹）。 */
export function policyOfferedFor(state: GameState, eraKey: string): boolean {
  return !!state.eraPolicy && state.eraPolicy.era === eraKey;
}
