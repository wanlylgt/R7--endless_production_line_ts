import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { defaultState, type GameState } from "../core/state";
import { cellId, getTile } from "../core/tile";
import { makeInputSlots } from "../core/map";
import { endDayProduction } from "../core/production";
import { settleNight } from "../core/settlement";
import { dailyDrawByEra, drawDailyCards } from "../core/cards";
import { chooseEventOption, eventById } from "../core/events";
import { gemDropPct } from "../core/gems";

function place(state: GameState, key: string, x: number, y: number, union = 0) {
  const id = cellId(x, y);
  const t = getTile(state, id)!;
  state.map.cellModifiers[t.y * state.map.width + t.x] = {};
  state.facilities[id] = {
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
    union
  };
  return id;
}

describe("宝石 · 掉落概率分档", () => {
  it("基础档：石 1% / 煤 4% / 铁 7%", () => {
    expect(gemDropPct(CONFIG, "quarry", 0)).toBe(1);
    expect(gemDropPct(CONFIG, "coalMine", 0)).toBe(4);
    expect(gemDropPct(CONFIG, "ironMine", 0)).toBe(7);
  });

  it("2×2 联合体：石 3% / 煤 6% / 铁 10%；3×3：石 4% / 煤 8% / 铁 15%", () => {
    expect(gemDropPct(CONFIG, "quarry", 1)).toBe(3);
    expect(gemDropPct(CONFIG, "coalMine", 1)).toBe(6);
    expect(gemDropPct(CONFIG, "ironMine", 1)).toBe(10);
    expect(gemDropPct(CONFIG, "quarry", 2)).toBe(4);
    expect(gemDropPct(CONFIG, "coalMine", 2)).toBe(8);
    expect(gemDropPct(CONFIG, "ironMine", 2)).toBe(15);
  });

  it("非采矿设施永远不掉宝石", () => {
    expect(gemDropPct(CONFIG, "farm", 0)).toBe(0);
    expect(gemDropPct(CONFIG, "lumberyard", 2)).toBe(0);
  });
});

describe("宝石 · 夜间结算掉落", () => {
  it("石矿 rng 0.5% < 1% → 掉 1 颗，计入产出", () => {
    const state = defaultState();
    place(state, "quarry", 3, 3);
    const res = endDayProduction(state, CONFIG, () => 0.005);
    expect(state.resources.gem).toBe(1);
    expect(res.summary.produced.gem).toBe(1);
  });

  it("石矿 rng 2% ≥ 1% → 不掉；同一座换成 2×2（3%）则掉落", () => {
    const a = defaultState();
    place(a, "quarry", 3, 3, 0);
    endDayProduction(a, CONFIG, () => 0.02);
    expect(a.resources.gem).toBe(0);

    const b = defaultState();
    place(b, "quarry", 3, 3, 1);
    endDayProduction(b, CONFIG, () => 0.02);
    expect(b.resources.gem).toBe(1);
  });

  it("铁矿 rng 7.5% ≥ 7% 不掉，6.9% < 7% 掉", () => {
    const noGem = defaultState();
    place(noGem, "ironMine", 3, 3);
    endDayProduction(noGem, CONFIG, () => 0.075);
    expect(noGem.resources.gem).toBe(0);

    const gem = defaultState();
    place(gem, "ironMine", 3, 3);
    endDayProduction(gem, CONFIG, () => 0.069);
    expect(gem.resources.gem).toBe(1);
  });
});

describe("贸易站 · 发牌收紧", () => {
  it("前 4 回合仍按固定牌表给贸易站（第 3 回合有）", () => {
    const state = defaultState();
    expect(dailyDrawByEra(state, CONFIG, "stone", 3)).toContain("trade");
  });

  it("第 5 回合起固定牌表不再含贸易站", () => {
    const state = defaultState();
    for (let day = 5; day <= 12; day++) {
      expect(dailyDrawByEra(state, CONFIG, "stone", day)).not.toContain("trade");
      expect(dailyDrawByEra(state, CONFIG, "iron", day)).not.toContain("trade");
    }
  });

  it("小概率补发：rng 落进 4% 时补 1 张贸易站", () => {
    const state = defaultState();
    state.day = 9;
    state.hand = [];
    state.unlockedAttachments = [];
    const before = state.hand.length;
    // 没有可抽器物（unlockedAttachments 为空），第一次 rng 就是补发判定：0.01 → 1% < 4%
    drawDailyCards(state, CONFIG, () => 0.01);
    expect(state.hand.filter(c => c.key === "trade").length).toBe(1);
    expect(state.hand.length).toBeGreaterThan(before);
  });
});

describe("商人 · 资助与贸易站契约", () => {
  it("商人事件在成长/扩张两期都存在，且带卡片插画", () => {
    const p = CONFIG.events.pool as unknown as Record<string, { id: string; art?: string }[]>;
    expect(p.growth.some(e => e.id === "merchantVisit")).toBe(true);
    expect(p.expansion.some(e => e.id === "merchantVisit")).toBe(true);
    expect(eventById(CONFIG, "merchantVisit")!.art).toBe("ev_merchantVisit");
  });

  it("献上宝石：一次只交出 1 颗，此后每回合 +5 金币（可累加）", () => {
    const state = defaultState();
    state.resources.gem = 2;
    state.phase = "event";
    state.pendingEvent = { id: "merchantVisit", day: 1 };
    expect(chooseEventOption(state, CONFIG, 2)).toBe(true);
    expect(state.resources.gem).toBe(1); // 只扣 1 颗，不是全献
    expect(state.merchantStipend).toBe(5);
    // 再来一次：再交 1 颗 → 累加到 10
    state.phase = "event";
    state.pendingEvent = { id: "merchantVisit", day: 2 };
    expect(chooseEventOption(state, CONFIG, 2)).toBe(true);
    expect(state.resources.gem).toBe(0);
    expect(state.merchantStipend).toBe(10);
  });

  it("没有宝石时献宝石选项被门槛拦下（不能选）", () => {
    const state = defaultState();
    state.resources.gem = 0;
    state.phase = "event";
    state.pendingEvent = { id: "merchantVisit", day: 1 };
    expect(chooseEventOption(state, CONFIG, 2)).toBe(false);
    expect(state.merchantStipend).toBe(0);
  });

  it("每回合结算自动发放资助", () => {
    const state = defaultState();
    state.merchantStipend = 5;
    const before = state.coins;
    const sum = settleNight(state, CONFIG);
    expect(sum).not.toBeNull();
    expect(state.coins).toBe(before + 5);
  });

  it("买契约：30% 以内成交 → 扣 12 金币并拿到贸易站卡", () => {
    const state = defaultState();
    state.coins = 20;
    state.phase = "event";
    state.pendingEvent = { id: "merchantVisit", day: 1 };
    expect(chooseEventOption(state, CONFIG, 3, () => 0.2)).toBe(true);
    expect(state.coins).toBe(8);
    expect(state.hand.some(c => c.key === "trade")).toBe(true);
  });

  it("买契约：30% 以外不成交 → 不扣钱、也不给东西（拒绝可以白走）", () => {
    const state = defaultState();
    state.coins = 20;
    state.resources.food = 0;
    state.resources.coal = 0;
    state.phase = "event";
    state.pendingEvent = { id: "merchantVisit", day: 1 };
    expect(chooseEventOption(state, CONFIG, 3, () => 0.5)).toBe(true);
    expect(state.coins).toBe(20);
    expect(state.resources.food).toBe(0);
    expect(state.resources.coal).toBe(0);
    expect(state.hand.some(c => c.key === "trade")).toBe(false);
  });

  it("食物换矿石：70% 以内换到石头，之后换到煤", () => {
    const stoneRun = defaultState();
    stoneRun.resources.food = 3;
    stoneRun.phase = "event";
    stoneRun.pendingEvent = { id: "merchantVisit", day: 1 };
    chooseEventOption(stoneRun, CONFIG, 0, () => 0.3);
    expect(stoneRun.resources.stone).toBe(3);
    expect(stoneRun.resources.food).toBe(0);

    const coalRun = defaultState();
    coalRun.resources.food = 3;
    coalRun.phase = "event";
    coalRun.pendingEvent = { id: "merchantVisit", day: 1 };
    chooseEventOption(coalRun, CONFIG, 0, () => 0.9);
    expect(coalRun.resources.coal).toBe(3);
  });
});
