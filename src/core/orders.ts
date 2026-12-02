// 阶段 3B：订单周期、加急单、交付与奖励口径。
// 与 legacy orderCycleOfDay / buildOrdersForCycle / activeOrderList / completeOrder 等价，不碰 DOM。
import type { GameState, OrderInstance, DayOrderEntry } from "./state";
import type { Config } from "./config";
import { techEffect, talentEffect } from "./effects";
import { producedResourceMap } from "./facility";
import { getRes, canAfford, spendCost, addLog } from "./util";
import { addScoreFlat } from "./score";
import { activePolicy } from "./policy";

/**
 * 订单评分按档位分：低阶单给得少（避免「反复交木头」刷分），
 * 高阶/组合单给得多（把玩家拉向深加工）。数值对齐 scoreValues 的量级（大数字口径）。
 */
const ORDER_TIER_SCORE: Record<number, number> = { 1: 30, 2: 50, 3: 80, 4: 120 };

export function orderScoreOf(tier: number): number {
  return ORDER_TIER_SCORE[tier] || ORDER_TIER_SCORE[1];
}

export interface OrderSummarySink {
  orders: DayOrderEntry[];
  penalties: string[];
}

export function orderCycleOfDay(config: Config, day: number): number {
  return Math.floor((day - config.orders.startDay) / config.orders.cycleDays);
}

export function orderSlotCount(state: GameState, config: Config): number {
  const O = config.orders;
  return Math.min(O.maxSlots, O.baseSlots + techEffect(state, config, "orderSlots"));
}

/** 固定哈希：同一期订单不因刷新/读档变化，同时给候选排序一点确定性扰动。 */
export function orderHash(cycle: number, salt: number): number {
  let h = ((cycle + 1) * 2654435761 + salt * 40503) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

export function buildOrdersForCycle(state: GameState, config: Config, cycle: number): OrderInstance[] {
  const O = config.orders;
  const maxTier = Math.min(4, 1 + cycle);
  const count = orderSlotCount(state, config);
  const produced = producedResourceMap(state, config);

  const candidates = O.catalog
    .filter(t => t.tier <= maxTier)
    .map(t => {
      const canProduce = !!produced[t.res];
      const inStock = getRes(state, t.res) > 0;
      const score = (5 - t.tier) * 4 + (canProduce ? 6 : 0) + (inStock ? 3 : 0) +
        orderHash(cycle, t.id.length * 13 + t.tier) * 1.5;
      return { template: t, score };
    })
    .sort((a, b) => b.score - a.score);

  // 每期至少出一个当期最高档订单，确保「随天数进化」，其余按玩家资产适配。
  type Candidate = (typeof candidates)[number];
  const chosen: Candidate[] = [];
  const top = candidates.find(e => e.template.tier === maxTier);
  if (top) chosen.push(top);
  candidates.forEach(e => {
    if (chosen.length < count && chosen.indexOf(e) < 0) chosen.push(e);
  });

  const orders: OrderInstance[] = chosen.map(entry => {
    const t = entry.template;
    const need: Record<string, number> = {};
    const baseNeed = t.need as unknown as Record<string, number>;
    Object.keys(baseNeed).forEach(res => {
      need[res] = baseNeed[res] + 2 * Math.floor(Math.max(0, cycle - 1) / 2);
    });
    const reward = t.reward + cycle * 2 + Math.max(0, t.tier - 1);
    return {
      id: t.id,
      name: t.name,
      res: t.res,
      need,
      reward,
      baseReward: reward,
      tier: t.tier,
      instanceId: t.id + "_" + cycle,
      cycle,
      rush: false,
      blocked: !!(state.rushBlocked && state.rushBlocked[t.id] >= cycle),
      deadline: O.startDay + cycle * O.cycleDays + (O.cycleDays - 1)
    };
  });

  // 加急单：确定性哈希决定是否加急与加急位置（读档/刷新不漂移）。
  const R = O.rush;
  if (cycle >= R.minCycle && orderHash(cycle, 7777) * 100 < R.chancePct) {
    const total = orders.length;
    const idx = total ? Math.floor(orderHash(cycle, 8888) * total) % total : -1;
    if (idx >= 0 && orders[idx]) {
      orders[idx].rush = true;
      orders[idx].reward = Math.ceil(orders[idx].reward * (100 + R.rewardBonusPct) / 100);
    }
  }
  return orders;
}

/** 取当期订单；跨期时重建。纯函数：不落盘，由调用方决定何时 save。 */
export function activeOrderList(state: GameState, config: Config): OrderInstance[] {
  const O = config.orders;
  if (state.day < O.startDay) return [];
  const cycle = orderCycleOfDay(config, state.day);
  if (state.orderCycle !== cycle || !state.orderList.length) {
    state.orderCycle = cycle;
    state.orderList = buildOrdersForCycle(state, config, cycle);
  }
  // 读档后订单列表重建：已逾期的加急单还原为基础奖励（逾期后不再享受 ×1.5）。
  state.orderList.forEach(o => {
    if (o.rush && state.rushExpired[o.instanceId]) {
      o.rush = false;
      o.reward = o.baseReward;
    }
  });
  return state.orderList;
}

export function orderDailyKey(day: number, order: OrderInstance): string {
  return day + "|" + order.instanceId;
}

export function orderDeliveredToday(state: GameState, order: OrderInstance): boolean {
  return !!state.orderDailyCounts[orderDailyKey(state.day, order)];
}

/** 订单奖励的唯一口径：面板显示与实际到账必须走同一个函数。 */
export function orderRewardOf(state: GameState, config: Config, order: OrderInstance): number {
  const pol = activePolicy(state);
  return order.reward
    + techEffect(state, config, "orderBonus")
    + techEffect(state, config, "exchangeBonus")
    + talentEffect(state, "orderBonus")
    + (pol && pol.orderBonus ? pol.orderBonus : 0);
}

/** 订单只接受玩家手动交付；每种订单每日最多 1 次。 */
export function completeOrder(
  state: GameState,
  config: Config,
  order: OrderInstance,
  summary: OrderSummarySink | null
): boolean {
  if (state.day < config.orders.startDay) return false;
  if (order.blocked) {
    if (!summary) addLog(state, config, "订单「" + order.name + "」因上期加急单逾期被锁定，本周期无法交付。", "warn");
    return false;
  }
  if (orderDeliveredToday(state, order)) return false;
  if (!canAfford(state, order.need)) return false;

  spendCost(state, order.need);
  const firstRush = order.rush && !state.orderCounts[order.instanceId];
  const reward = orderRewardOf(state, config, order);
  state.coins += reward;
  state.orderDailyCounts[orderDailyKey(state.day, order)] = 1;
  if (state.completedOrderIds.indexOf(order.instanceId) < 0) state.completedOrderIds.push(order.instanceId);
  if (firstRush) {
    addLog(state, config, "加急单按期交付，加急奖励按 +" + config.orders.rush.rewardBonusPct + "% 结算。", "money");
  }
  state.orderCounts[order.instanceId] = (state.orderCounts[order.instanceId] || 0) + 1;
  addLog(state, config, "订单完成：" + order.name + "，获得 " + reward + " 金币（本日已交付）。", "money");
  addScoreFlat(state, config, orderScoreOf(order.tier)); // 评分：按订单档位计分
  const entry: DayOrderEntry = { name: order.name, status: "完成", reward, need: { ...order.need } };
  if (summary) summary.orders.push(entry);
  else state.dayOrders.push(entry);
  return true;
}

export function deliverOrder(state: GameState, config: Config, instanceId: string): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  const order = activeOrderList(state, config).find(o => o.instanceId === instanceId);
  if (!order) return false;
  if (orderDeliveredToday(state, order)) {
    addLog(state, config, "订单 " + order.name + " 本日已交付，明天再来。", "warn");
    return false;
  }
  if (!canAfford(state, order.need)) {
    addLog(state, config, "订单 " + order.name + " 资源不足，暂时无法交付。", "warn");
    return false;
  }
  return completeOrder(state, config, order, null);
}

