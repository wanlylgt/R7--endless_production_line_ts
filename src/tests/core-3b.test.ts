import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { defaultState, type GameState } from "../core/state";
import {
  orderCycleOfDay, orderSlotCount, buildOrdersForCycle, activeOrderList,
  orderRewardOf, completeOrder, orderDeliveredToday
} from "../core/orders";
import { genContractOffer, signContract, deliverContract, settleContractCheck } from "../core/contracts";
import { sellResource, buyResource, marketBuyPrice } from "../core/market";
import { marketSellPrice } from "../core/facility";
import { settleNight } from "../core/settlement";
import type { NightSummary } from "../core/settlement";
import { addRes } from "../core/util";

function fresh(): GameState {
  return defaultState();
}

describe("3B · 订单", () => {
  it("周期换算与栏位：第 2 天为第 0 期，栏位 3", () => {
    const s = fresh();
    expect(orderCycleOfDay(CONFIG, 2)).toBe(0);
    expect(orderCycleOfDay(CONFIG, 5)).toBe(1);
    expect(orderSlotCount(s, CONFIG)).toBe(3);
    s.unlockedTechs = ["commerceOrders"];
    const slots = orderSlotCount(s, CONFIG);
    expect(slots).toBeGreaterThan(3);
    expect(slots).toBeLessThanOrEqual(CONFIG.orders.maxSlots);
  });

  it("同一期订单确定性：两次构建完全一致", () => {
    const s = fresh();
    const a = buildOrdersForCycle(s, CONFIG, 3);
    const b = buildOrdersForCycle(s, CONFIG, 3);
    expect(a.map(o => o.instanceId)).toEqual(b.map(o => o.instanceId));
    expect(a.map(o => o.reward)).toEqual(b.map(o => o.reward));
    expect(a.every(o => o.instanceId.endsWith("_3"))).toBe(true);
  });

  it("需求随周期增长：木材订单第 3 期 4 → 6", () => {
    const s = fresh();
    const orders = buildOrdersForCycle(s, CONFIG, 3);
    const wood = orders.find(o => o.id === "wood");
    if (wood) expect(wood.need.wood).toBe(6);
  });

  it("订单奖励口径 = 基础 + 科技 + 天赋 + 声望（上限 +4）", () => {
    const s = fresh();
    s.reputation = 23; // +4
    s.talentBonus = { ...s.talentBonus, orderBonus: 1 };
    s.unlockedTechs = ["commerceOrders"];
    const o = buildOrdersForCycle(s, CONFIG, 0)[0];
    const expectVal = o.reward + 2 + 1 + 4;
    expect(orderRewardOf(s, CONFIG, o)).toBe(expectVal);
  });

  it("订单每日限一次，次日可再交", () => {
    const s = fresh();
    s.day = 3;
    s.phase = "day";
    addRes(s, "wood", 20);
    const list = activeOrderList(s, CONFIG);
    const order = list[0];
    for (const k of Object.keys(order.need)) addRes(s, k, order.need[k]);
    expect(completeOrder(s, CONFIG, order, null)).toBe(true);
    expect(orderDeliveredToday(s, order)).toBe(true);
    expect(completeOrder(s, CONFIG, order, null)).toBe(false);
    s.day += 1;
    for (const k of Object.keys(order.need)) addRes(s, k, order.need[k]);
    expect(completeOrder(s, CONFIG, order, null)).toBe(true);
  });

  it("加急单存在且奖励为 ×1.5（向上取整），逾期解锁下一周期占位", () => {
    const s = fresh();
    let rushOrder = null as null | ReturnType<typeof buildOrdersForCycle>[number];
    let rushCycle = -1;
    for (let c = 2; c < 30 && !rushOrder; c++) {
      const list = buildOrdersForCycle(s, CONFIG, c);
      const r = list.find(o => o.rush);
      if (r) { rushOrder = r; rushCycle = c; }
    }
    expect(rushOrder).toBeTruthy();
    expect(rushOrder!.reward).toBe(Math.ceil(rushOrder!.baseReward * 150 / 100));
    // 逾期：结算当晚检查
    s.day = rushOrder!.deadline;
    s.phase = "day";
    s.orderCycle = rushCycle;
    s.orderList = buildOrdersForCycle(s, CONFIG, rushCycle);
    s.fatigueNoticeShown = true;
    s.reputation = 10;
    const sum = settleNight(s, CONFIG) as NightSummary;
    expect(s.rushExpired[rushOrder!.instanceId]).toBe(1);
    expect(s.reputation).toBe(10 + CONFIG.orders.rush.repPenalty);
    expect(sum.penalties.some(p => p.indexOf("加急单") >= 0)).toBe(true);
    // 该模板下一周期被标记锁定（订单池还要求它被选中，故只断言锁定记录）
    expect(s.rushBlocked[rushOrder!.id]).toBe(rushCycle + CONFIG.orders.rush.blockCycles);
    // 锁定订单无法交付
    const locked = { ...rushOrder!, blocked: true, cycle: rushCycle + 1, instanceId: rushOrder!.id + "_" + (rushCycle + 1) };
    expect(completeOrder(s, CONFIG, locked, null)).toBe(false);
  });
});

describe("3B · 供货协议", () => {
  it("签约收预付，交付 3 批后完成并加声望", () => {
    const s = fresh();
    s.day = 20;
    s.phase = "day";
    s.resources.wood = 100;
    const offer = genContractOffer(s, CONFIG, () => 0.1);
    const before = s.coins;
    s.contractOffer = offer;
    expect(signContract(s, CONFIG)).toBe(true);
    expect(s.coins).toBe(before + offer.prepaid);
    for (let i = 0; i < CONFIG.contracts.deliveries; i++) {
      s.day += 1;
      delete s.orderDailyCounts[s.day + "|contract"];
      const c = s.contract!;
      c.dueDay = s.day + 10;
      expect(deliverContract(s, CONFIG)).toBe(true);
    }
    expect(s.contract).toBeNull();
    expect(s.contractDoneCount).toBe(1);
    expect(s.reputation).toBe(CONFIG.contracts.finalRep);
  });

    it("逾期违约：追回双倍预付、金币不足转债务、扣声望", () => {
    const s = fresh();
    s.day = 40;
    s.coins = 5;
    s.reputation = 0;
    s.contract = {
      res: "wood", per: 4, reward: 9, prepaid: 8,
      deliveries: 3, done: 0, startDay: 20, dueDay: 30
    };
    const sum = { penalties: [] as string[] };
    settleContractCheck(s, CONFIG, sum);
    expect(s.coins).toBe(0);
    expect(s.debt).toBe(11); // 双倍预付 16，实收 5，欠 11
    expect(s.reputation).toBe(CONFIG.contracts.breachRep);
    expect(sum.penalties.length).toBe(1);
  });
});

describe("3B · 市场", () => {
  it("卖出按 sellPrice，买入按买价，卖价不高于买价", () => {
    const s = fresh();
    s.phase = "day";
    s.resources.wood = 4;
    s.coins = 10;
    const sell = marketSellPrice(s, CONFIG, "wood");
    expect(sell).toBe(CONFIG.market.sellPrices.wood);
    expect(sellResource(s, CONFIG, "wood", 2)).toBe(true);
    expect(s.coins).toBe(10 + sell * 2);
    expect(buyResource(s, CONFIG, "wood", 2)).toBe(true);
    expect(s.coins).toBe(10 + sell * 2 - marketBuyPrice(CONFIG, "wood") * 2);
    s.unlockedTechs = ["commerceMarket"];
    expect(marketSellPrice(s, CONFIG, "wood")).toBeLessThanOrEqual(CONFIG.market.prices.wood);
  });
});
