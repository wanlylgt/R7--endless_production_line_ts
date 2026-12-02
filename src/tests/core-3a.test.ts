import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { defaultState, type GameState, type FacilityState } from "../core/state";
import { cellId, getTile } from "../core/tile";
import { makeInputSlots } from "../core/map";
import { endDayProduction } from "../core/production";
import { endDayEconomy } from "../core/economy";
import { totalUpkeepReduction, effectiveUpkeep } from "../core/facility";

function fresh(): GameState {
  return defaultState();
}

function findLandCell(state: GameState): string {
  for (let y = 0; y < state.map.height; y++) {
    for (let x = 0; x < state.map.width; x++) {
      const id = cellId(x, y);
      const t = getTile(state, id);
      if (t && t.type !== "ocean" && !t.facility) return id;
    }
  }
  throw new Error("未找到已解锁陆地格");
}

function placeFacility(state: GameState, id: string, key: string, extra: Partial<FacilityState> = {}): FacilityState {
  const t = getTile(state, id)!;
  state.map.cellModifiers[t.y * state.map.width + t.x] = {};
  const f: FacilityState = {
    key,
    card: { id: "t_" + key + "_" + id, key, day: state.day },
    slots: makeInputSlots(key),
    level: 1,
    equipped: [],
    equippedCards: [],
    lastOutput: null,
    disabledOnDay: null,
    fatigue: 0,
    fatigueRes: null,
    union: 0,
    ...extra
  };
  state.facilities[id] = f;
  return f;
}

describe("3A · 生产", () => {
  it("采集设施：伐木场产出木材并写 lastOutput", () => {
    const s = fresh();
    const id = findLandCell(s);
    placeFacility(s, id, "lumberyard");
    const r = endDayProduction(s, CONFIG);
    expect(r.summary.produced.wood).toBe(2);
    expect(s.resources.wood).toBe(2);
    expect(s.facilities[id].lastOutput).toBe("+2 木材");
    expect(Object.keys(r.summary.consumed).length).toBe(0);
    expect(r.summary.penalties).toEqual([]);
  });

  it("加工设施自动投料并消耗输入产出木板", () => {
    const s = fresh();
    const id = findLandCell(s);
    s.resources.wood = 4;
    placeFacility(s, id, "workbench");
    const r = endDayProduction(s, CONFIG);
    expect(r.summary.produced.plank).toBe(2);
    expect(r.summary.consumed.wood).toBe(4);
    expect(s.resources.wood).toBe(0);
    expect(s.resources.plank).toBe(2);
    expect(s.facilities[id].lastOutput).toBe("+2 木板");
  });

  it("缺料停产：归还已投料、无产出、写未运行", () => {
    const s = fresh();
    const id = findLandCell(s);
    s.resources.ironOre = 1;
    s.resources.coal = 2;
    placeFacility(s, id, "furnace");
    const r = endDayProduction(s, CONFIG);
    expect(r.summary.produced.ironIngot).toBeUndefined();
    expect(Object.keys(r.summary.consumed).length).toBe(0);
    expect(s.resources.ironOre).toBe(1);
    expect(s.resources.coal).toBe(2);
    expect(s.facilities[id].lastOutput).toBe("输入不足，未运行");
  });

  it("器物加成：石斧让伐木场产出 +1", () => {
    const s = fresh();
    const id = findLandCell(s);
    placeFacility(s, id, "lumberyard", { equipped: ["stoneAxe"] });
    const r = endDayProduction(s, CONFIG);
    expect(r.summary.produced.wood).toBe(3);
    expect(s.facilities[id].lastOutput).toBe("+3 木材");
  });

  it("瘠地修正：产出 2→1 且记录惩罚", () => {
    const s = fresh();
    const id = findLandCell(s);
    placeFacility(s, id, "lumberyard");
    const t = getTile(s, id)!;
    s.map.cellModifiers[t.y * s.map.width + t.x] = { lumberyard: { label: "林木稀疏", flat: { wood: -1 } } };
    const r = endDayProduction(s, CONFIG);
    expect(r.summary.produced.wood).toBe(1);
    expect(r.summary.penalties.length).toBe(1);
    expect(r.summary.penalties[0]).toContain("木材 -1");
  });

  it("停摆设施跳过并归还槽内资源", () => {
    const s = fresh();
    const id = findLandCell(s);
    placeFacility(s, id, "lumberyard", {
      slots: [{ allowed: ["wood"], resource: "wood" }],
      disabledOnDay: s.day
    });
    const r = endDayProduction(s, CONFIG);
    expect(r.summary.skipped.length).toBe(1);
    expect(s.resources.wood).toBe(1);
    expect(r.summary.produced.wood).toBeUndefined();
    expect(s.facilities[id].disabledOnDay).toBeNull();
  });
});

describe("3A · 维护 / 债务 / 破产", () => {
  it("金币足够时支付维护费", () => {
    const s = fresh();
    const id = findLandCell(s);
    placeFacility(s, id, "lumberyard");
    const { active } = endDayProduction(s, CONFIG);
    const sum = endDayEconomy(s, CONFIG, active);
    expect(sum.upkeepTarget).toBe(1);
    expect(sum.upkeepPaid).toBe(1);
    expect(s.coins).toBe(9);
    expect(s.unpaidDays).toBe(0);
    expect(sum.gameOver).toBe(false);
  });

  it("金币不足自动贷款后支付（只借缺口）", () => {
    const s = fresh();
    s.coins = 0;
    const id = findLandCell(s);
    placeFacility(s, id, "lumberyard");
    const { active } = endDayProduction(s, CONFIG);
    const sum = endDayEconomy(s, CONFIG, active);
    expect(sum.loans.length).toBe(1);
    // 信用制：只借到刚好补上维护费缺口（1），不再固定借 10。
    expect(s.debt).toBe(1);
    expect(s.loansToday).toBe(1);
    expect(sum.upkeepPaid).toBe(1);
    expect(s.coins).toBe(0);
    expect(sum.gameOver).toBe(false);
  });

  it("自动还债：按 3 金币/回合，债务减少", () => {
    const s = fresh();
    s.coins = 10;
    s.creditLoans = [{ principal: 7, day: s.day }];
    s.debt = 7;
    const id = findLandCell(s);
    placeFacility(s, id, "lumberyard");
    const { active } = endDayProduction(s, CONFIG);
    const sum = endDayEconomy(s, CONFIG, active);
    expect(sum.repay).toBe(3);
    expect(s.debt).toBe(4);
    expect(s.coins).toBe(6); // 10 - 1 维护 - 3 还债
  });

  it("无力支付触发停摆与破产（信用额度已用尽）", () => {
    const s = fresh();
    s.coins = 0;
    // 额度上限 500：占满后 creditAvailable = 0，自动救急借不到钱。
    s.creditLoans = [{ principal: CONFIG.balance.loan.maxCredit, day: s.day }];
    s.unpaidDays = 2;
    const id = findLandCell(s);
    placeFacility(s, id, "lumberyard");
    const { active } = endDayProduction(s, CONFIG);
    const sum = endDayEconomy(s, CONFIG, active);
    expect(sum.gameOver).toBe(true);
    expect(s.gameOver).toBe(true);
    expect(s.unpaidDays).toBe(3);
    expect(sum.disabled.length).toBe(1);
    expect(s.facilities[id].disabledOnDay).toBe(2);
  });

  it("维护费增长：第 6 回合附加 +1", () => {
    const s = fresh();
    s.day = 6;
    s.coins = 10;
    const id = findLandCell(s);
    placeFacility(s, id, "lumberyard");
    const { active } = endDayProduction(s, CONFIG);
    const sum = endDayEconomy(s, CONFIG, active);
    expect(sum.upkeepTarget).toBe(2); // 1 设施 + 1 增长
    expect(sum.upkeepPaid).toBe(2);
  });

  it("天赋维护减免作用于总额，上限 5", () => {
    const s = fresh();
    s.talentBonus = { ...s.talentBonus, upkeepReduce: 3 };
    expect(totalUpkeepReduction(s)).toBe(3);
    expect(effectiveUpkeep(CONFIG, { key: "lumberyard", equipped: [] } as unknown as FacilityState)).toBe(1);
    s.talentBonus = { ...s.talentBonus, upkeepReduce: 99 };
    expect(totalUpkeepReduction(s)).toBe(5);
  });
});

