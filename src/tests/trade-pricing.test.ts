import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { defaultState, type GameState } from "../core/state";
import { cellId, getTile } from "../core/tile";
import { makeInputSlots } from "../core/map";
import { endDayProduction } from "../core/production";
import { computeOutputs } from "../core/facility";
import { canMoveFacilityTo, moveFacility } from "../core/cards";
import { maybePrepareEvent, type PendingEvent } from "../core/events";

function placeTrade(state: GameState, x: number, y: number, union = 0) {
  const id = cellId(x, y);
  const t = getTile(state, id)!;
  state.map.cellModifiers[t.y * state.map.width + t.x] = {};
  state.facilities[id] = {
    key: "trade",
    card: { id: "t_trade_" + id, key: "trade", day: state.day },
    slots: makeInputSlots("trade"),
    level: 1,
    equipped: [],
    equippedCards: [],
    lastOutput: null,
    disabledOnDay: null,
    fatigue: 0,
    fatigueRes: null,
    union
  };
  return { id, tile: t, facility: state.facilities[id] };
}

describe("贸易站 · 固定产出与联合体配方", () => {
  it("基础贸易站每回合稳定 +3 金币，不吃料也不维护", () => {
    const state = defaultState();
    const { id } = placeTrade(state, 3, 3);
    const before = state.coins;
    const res = endDayProduction(state, CONFIG);
    expect(res.summary.produced.coin).toBe(3);
    expect(state.coins).toBe(before + 3);
    expect(Object.keys(res.summary.consumed)).toEqual([]);
    expect(state.facilities[id].lastOutput).toContain("+3 金币");
  });

  it("2×2 联合体：每回合额外产 10 金币 + 2 食物，不消耗任何料", () => {
    const state = defaultState();
    const { id } = placeTrade(state, 3, 3, 1);
    state.resources.food = 5;
    const res = endDayProduction(state, CONFIG);
    expect(res.summary.produced.coin).toBe(10);
    expect(res.summary.produced.food).toBe(2);
    expect(Object.keys(res.summary.consumed)).toEqual([]);
    expect(state.resources.food).toBe(7);
    expect(state.facilities[id].lastOutput).toContain("+10 金币");
  });

  it("2×2 整块只结算一次：4 座成员合计 +10 金币 +2 食物（不是每座各一份）", () => {
    const state = defaultState();
    const cells = [
      placeTrade(state, 10, 10, 1),
      placeTrade(state, 11, 10, 1),
      placeTrade(state, 10, 11, 1),
      placeTrade(state, 11, 11, 1)
    ];
    state.resources.food = 0;
    const before = state.coins;
    const res = endDayProduction(state, CONFIG);
    expect(res.summary.produced.coin).toBe(10);
    expect(res.summary.produced.food).toBe(2);
    expect(state.coins).toBe(before + 10);
    expect(state.resources.food).toBe(2);
    // 锚点格写产出，其余三座写「由联合体统一结算」
    expect(state.facilities[cells[0].id].lastOutput).toContain("+10 金币");
    cells.slice(1).forEach(c => expect(state.facilities[c.id].lastOutput).toContain("统一结算"));
  });

  it("3×3 整块只结算一次：9 座成员合计 +20 金币 +4 食物", () => {
    const state = defaultState();
    for (let dx = 0; dx < 3; dx++) {
      for (let dy = 0; dy < 3; dy++) placeTrade(state, 10 + dx, 10 + dy, 2);
    }
    state.resources.food = 0;
    const before = state.coins;
    const res = endDayProduction(state, CONFIG);
    expect(res.summary.produced.coin).toBe(20);
    expect(res.summary.produced.food).toBe(4);
    expect(state.coins).toBe(before + 20);
  });

  it("联合体成员不能单独搬家（否则方阵缺口会让整块产出失效）", () => {
    const state = defaultState();
    const a = placeTrade(state, 10, 10, 1);
    const target = cellId(10, 14);
    expect(canMoveFacilityTo(state, CONFIG, a.id, target)).toBe(false);
    expect(moveFacility(state, CONFIG, a.id, target)).toBe(false);
    expect(state.facilities[a.id]).toBeTruthy();
  });

  it("2×2 联合体在库存为 0 时照样产出（纯增强不改口径）", () => {
    const state = defaultState();
    const { id } = placeTrade(state, 3, 3, 1);
    state.resources.food = 0;
    const before = state.coins;
    const res = endDayProduction(state, CONFIG);
    expect(res.summary.produced.coin).toBe(10);
    expect(state.coins).toBe(before + 10);
    expect(state.resources.food).toBe(2);
    expect(state.facilities[id].lastOutput).toContain("+10 金币");
  });

  it("3×3 托拉斯：每回合额外产 20 金币 + 4 食物（不含铁矿），不消耗任何料", () => {
    const state = defaultState();
    placeTrade(state, 3, 3, 2);
    state.resources.food = 6;
    const res = endDayProduction(state, CONFIG);
    expect(res.summary.produced.coin).toBe(20);
    expect(res.summary.produced.food).toBe(4);
    expect(res.summary.produced.ironOre).toBeUndefined();
    expect(Object.keys(res.summary.consumed)).toEqual([]);
    expect(state.resources.food).toBe(10);
  });

  it("面板产出显示按联合体档位走（10+2 食物 / 20+4 食物 / 3 金币）", () => {
    const state = defaultState();
    const a = placeTrade(state, 3, 3, 1);
    expect(computeOutputs(state, CONFIG, a.tile, a.facility).coin).toBe(10);
    expect(computeOutputs(state, CONFIG, a.tile, a.facility).food).toBe(2);
    a.facility.union = 2;
    expect(computeOutputs(state, CONFIG, a.tile, a.facility).coin).toBe(20);
    expect(computeOutputs(state, CONFIG, a.tile, a.facility).ironOre).toBeUndefined();
    expect(computeOutputs(state, CONFIG, a.tile, a.facility).food).toBe(4);
    a.facility.union = 0;
    expect(computeOutputs(state, CONFIG, a.tile, a.facility).coin).toBe(3);
  });

  it("「商路开通」只加基础档（3→5），不改联合体固定档位（仍 10 / 20）", () => {
    const state = defaultState();
    state.unlockedTechs = ["commerceTrade"];
    const a = placeTrade(state, 3, 3, 0);
    expect(computeOutputs(state, CONFIG, a.tile, a.facility).coin).toBe(5);
    a.facility.union = 1;
    expect(computeOutputs(state, CONFIG, a.tile, a.facility).coin).toBe(10);
    a.facility.union = 2;
    expect(computeOutputs(state, CONFIG, a.tile, a.facility).coin).toBe(20);
  });
});

describe("贸易站 · 金钱纠纷事件", () => {
  it("有贸易站时事件概率上浮（8% → 12%）", () => {
    const noTrade = defaultState();
    noTrade.day = 20;
    noTrade.fatigueNoticeShown = true;
    noTrade.eventStreak = 0;
    maybePrepareEvent(noTrade, CONFIG, () => 0.10);
    expect(noTrade.pendingEvent).toBeNull();

    const withTrade = defaultState();
    withTrade.day = 20;
    withTrade.fatigueNoticeShown = true;
    withTrade.eventStreak = 0;
    placeTrade(withTrade, 3, 3);
    maybePrepareEvent(withTrade, CONFIG, () => 0.10);
    expect(withTrade.pendingEvent).not.toBeNull();
  });

  it("没有贸易站时，金钱纠纷事件不会进入候选池", () => {
    const tradeIds = ["tradeFire", "tradeBigOrder", "tradeDebt", "tradeSilver"];
    const pool = (CONFIG.events.pool as unknown as Record<string, { id: string }[]>).expansion;
    const state = defaultState();
    state.day = 200;
    state.fatigueNoticeShown = true;
    state.eventSeenIds = pool.filter(e => tradeIds.indexOf(e.id) < 0).map(e => e.id);
    for (let i = 0; i < 60; i++) {
      state.pendingEvent = null;
      state.eventStreak = 11; // 强制触发，绕过概率
      maybePrepareEvent(state, CONFIG, () => 0.5);
      expect(tradeIds.indexOf((state.pendingEvent as PendingEvent).id)).toBe(-1);
    }
  });

  it("有贸易站时，金钱纠纷事件可以被抽中", () => {
    const tradeIds = ["tradeFire", "tradeBigOrder", "tradeDebt", "tradeSilver"];
    const pool = (CONFIG.events.pool as unknown as Record<string, { id: string }[]>).expansion;
    const state = defaultState();
    state.day = 200;
    state.fatigueNoticeShown = true;
    placeTrade(state, 3, 3);
    state.eventSeenIds = pool.filter(e => tradeIds.indexOf(e.id) < 0).map(e => e.id);
    state.eventStreak = 11;
    maybePrepareEvent(state, CONFIG, () => 0.5);
    expect(tradeIds.indexOf((state.pendingEvent as PendingEvent).id)).toBeGreaterThan(-1);
  });
});

