import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { defaultState, type GameState } from "../core/state";
import { cellId, getTile } from "../core/tile";
import { makeInputSlots } from "../core/map";

import { computeOutputs, effectiveUpkeep } from "../core/facility";
import { rollGemVisitor, prepareGemVisitor, chooseEventOption, gemVisitorChance } from "../core/events";
import { equipAttachment, unequipAttachment, removeFacility, artifactCount } from "../core/cards";
import { mergeUnionCost } from "../core/monopoly";

function placeFacility(state: GameState, key: string, x: number, y: number) {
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
    union: 0
  };
  return { id, tile: getTile(state, id)! };
}

/** 依次吐出给定值的 rng（第一次决定「来不来」，第二次决定「是谁」）。 */
function seq(...vals: number[]) {
  let i = 0;
  return () => (i < vals.length ? vals[i++] : vals[vals.length - 1]);
}

describe("宝石访客 · 概率与权重", () => {
  it("概率随宝石数递增：8% 底 + 每颗 12%，封顶 72%", () => {
    const s = defaultState();
    expect(gemVisitorChance(s, CONFIG)).toBe(0); // 没宝石
    s.resources.gem = 1;
    expect(gemVisitorChance(s, CONFIG)).toBe(20);
    s.resources.gem = 2;
    expect(gemVisitorChance(s, CONFIG)).toBe(32);
    s.resources.gem = 4;
    expect(gemVisitorChance(s, CONFIG)).toBe(56);
    s.resources.gem = 6;
    expect(gemVisitorChance(s, CONFIG)).toBe(72); // 8 + 72 = 80 → 封顶 72
    s.resources.gem = 20;
    expect(gemVisitorChance(s, CONFIG)).toBe(72);
  });

  it("掷不中就没人来（不是必来）", () => {
    const s = defaultState();
    s.resources.gem = 2; // 32%
    expect(rollGemVisitor(s, CONFIG, seq(0.50, 0.10))).toBeNull(); // 50 ≥ 32，不来
    expect(rollGemVisitor(s, CONFIG, seq(0.20, 0.10))).toBe("gemMerchant"); // 20 < 32，来商人
  });

  it("权重 50/20/15/10/5 按累计分界抽人", () => {
    const s = defaultState();
    s.resources.gem = 1;
    expect(rollGemVisitor(s, CONFIG, seq(0.10, 0.10))).toBe("gemMerchant"); // 10%
    expect(rollGemVisitor(s, CONFIG, seq(0.10, 0.55))).toBe("gemLandlord"); // 55%
    expect(rollGemVisitor(s, CONFIG, seq(0.10, 0.75))).toBe("gemOfficial"); // 75%
    expect(rollGemVisitor(s, CONFIG, seq(0.10, 0.90))).toBe("gemKing"); // 90%
    expect(rollGemVisitor(s, CONFIG, seq(0.10, 0.99))).toBe("gemThief"); // 99%
  });

  it("没有宝石就没有访客", () => {
    const s = defaultState();
    s.resources.gem = 0;
    expect(rollGemVisitor(s, CONFIG, () => 0.1)).toBeNull();
    prepareGemVisitor(s, CONFIG, () => 0.1);
    expect(s.pendingEvent).toBeNull();
  });

  it("命中概率门后挂上访客；已有事件在弹时不叠加", () => {
    const s = defaultState();
    s.day = 5;
    s.resources.gem = 2; // 32%
    expect(s.pendingEvent).toBeNull();
    prepareGemVisitor(s, CONFIG, seq(0.0, 0.0));
    expect(s.pendingEvent).toEqual({ id: "gemMerchant", day: 5 });

    const t = defaultState();
    t.resources.gem = 3;
    t.pendingEvent = { id: "wildfire", day: 1 };
    prepareGemVisitor(t, CONFIG, seq(0.0, 0.0));
    expect(t.pendingEvent).toEqual({ id: "wildfire", day: 1 });
  });
});

describe("宝石访客 · 选项效果", () => {
  it("地主给 3 袋化肥：直接进器物栏", () => {
    const s = defaultState();
    s.resources.gem = 1;
    s.phase = "event";
    s.pendingEvent = { id: "gemLandlord", day: 1 };
    expect(chooseEventOption(s, CONFIG, 1)).toBe(true);
    expect(artifactCount(s, "fertilizer")).toBe(3);
  });

  it("官府给 5 张官盐引", () => {
    const s = defaultState();
    s.phase = "event";
    s.pendingEvent = { id: "gemOfficial", day: 1 };
    expect(chooseEventOption(s, CONFIG, 1)).toBe(true);
    expect(artifactCount(s, "saltLicense")).toBe(5);
  });

  it("国王给 1 张王室特许状；折现则 +300 金币", () => {
    const a = defaultState();
    a.phase = "event";
    a.pendingEvent = { id: "gemKing", day: 1 };
    expect(chooseEventOption(a, CONFIG, 0)).toBe(true);
    expect(artifactCount(a, "royalCharter")).toBe(1);

    const b = defaultState();
    b.phase = "event";
    b.pendingEvent = { id: "gemKing", day: 1 };
    const before = b.coins;
    expect(chooseEventOption(b, CONFIG, 1)).toBe(true);
    expect(b.coins).toBe(before + 300);
  });

  it("盗贼：交宝石 / 花钱雇守夜 / 掉声望三选一", () => {
    const a = defaultState();
    a.resources.gem = 2;
    a.phase = "event";
    a.pendingEvent = { id: "gemThief", day: 1 };
    expect(chooseEventOption(a, CONFIG, 0)).toBe(true);
    expect(a.resources.gem).toBe(1);

    const b = defaultState();
    b.coins = 30;
    b.phase = "event";
    b.pendingEvent = { id: "gemThief", day: 1 };
    expect(chooseEventOption(b, CONFIG, 1)).toBe(true);
    expect(b.coins).toBe(10);
    expect(b.resources.gem).toBe(0);
  });

  it("商人访客：契约成交才扣 12 金币，谈崩分文不取", () => {
    const a = defaultState();
    a.coins = 20;
    a.phase = "event";
    a.pendingEvent = { id: "gemMerchant", day: 1 };
    expect(chooseEventOption(a, CONFIG, 0, () => 0.2)).toBe(true);
    expect(a.coins).toBe(8);
    expect(a.hand.some(c => c.key === "trade")).toBe(true);

    const b = defaultState();
    b.coins = 20;
    b.phase = "event";
    b.pendingEvent = { id: "gemMerchant", day: 1 };
    expect(chooseEventOption(b, CONFIG, 0, () => 0.5)).toBe(true);
    expect(b.coins).toBe(20);
    expect(b.hand.some(c => c.key === "trade")).toBe(false);
  });
});

describe("器物栏 · 装备与归还", () => {
  it("装备后从器物栏扣除，卸下后回到器物栏（不进手牌）", () => {
    const s = defaultState();
    s.artifacts = ["stoneHoe"];
    s.unlockedAttachments = [];
    const f = placeFacility(s, "farm", 3, 3);
    expect(equipAttachment(s, CONFIG, f.id, "stoneHoe")).toBe(true);
    expect(s.artifacts.length).toBe(0);
    expect(s.hand.length).toBe(0);
    expect(unequipAttachment(s, CONFIG, f.id, 0)).toBe(true);
    expect(s.artifacts).toEqual(["stoneHoe"]);
    expect(s.hand.length).toBe(0);
  });

  it("拆掉建筑，装备过的器物回到器物栏", () => {
    const s = defaultState();
    s.artifacts = ["stoneHoe"];
    const f = placeFacility(s, "farm", 3, 3);
    equipAttachment(s, CONFIG, f.id, "stoneHoe");
    expect(removeFacility(s, CONFIG, f.id)).toBe(true);
    expect(s.artifacts).toEqual(["stoneHoe"]);
  });

  it("化肥只给粮食建筑加产出，且不给设施凭空加它不产的资源", () => {
    const s = defaultState();
    s.artifacts = ["fertilizer", "fertilizer"];
    s.unlockedAttachments = [];
    const farm = placeFacility(s, "farm", 3, 3);
    expect(equipAttachment(s, CONFIG, farm.id, "fertilizer")).toBe(true);
    const out = computeOutputs(s, CONFIG, farm.tile, s.facilities[farm.id]);
    expect(out.grain).toBe(7); // 基础 2 + 化肥 5
    expect(out.food).toBeUndefined(); // farm 不产 food，不许凭空出现

    const q = placeFacility(s, "quarry", 5, 5);
    expect(equipAttachment(s, CONFIG, q.id, "fertilizer")).toBe(false); // 目标不符
  });

  it("官盐引给贸易站 +2 金币（含联合体）；王室特许状给全部产出 +1", () => {
    const s = defaultState();
    s.artifacts = ["saltLicense", "royalCharter"];
    s.unlockedAttachments = [];
    const trade = placeFacility(s, "trade", 3, 3);
    const before = computeOutputs(s, CONFIG, trade.tile, s.facilities[trade.id]).coin;
    expect(equipAttachment(s, CONFIG, trade.id, "saltLicense")).toBe(true);
    expect(computeOutputs(s, CONFIG, trade.tile, s.facilities[trade.id]).coin).toBe(before + 2);
    expect(effectiveUpkeep(CONFIG, s.facilities[trade.id])).toBe(0); // 器物不动维护费

    const farm = placeFacility(s, "farm", 5, 5);
    expect(equipAttachment(s, CONFIG, farm.id, "saltLicense")).toBe(false); // 只能贴贸易站
    const out = computeOutputs(s, CONFIG, farm.tile, s.facilities[farm.id]);
    expect(equipAttachment(s, CONFIG, farm.id, "royalCharter")).toBe(true);
    expect(computeOutputs(s, CONFIG, farm.tile, s.facilities[farm.id]).grain).toBe(out.grain + 1);
  });

  it("联合体贸易站（2×2）也能吃官盐引", () => {
    const s = defaultState();
    s.artifacts = ["saltLicense"];
    s.unlockedAttachments = [];
    const f = placeFacility(s, "trade", 3, 3);
    s.facilities[f.id].union = 1;
    const before = computeOutputs(s, CONFIG, f.tile, s.facilities[f.id]).coin;
    expect(equipAttachment(s, CONFIG, f.id, "saltLicense")).toBe(true);
    expect(computeOutputs(s, CONFIG, f.tile, s.facilities[f.id]).coin).toBe(before + 2);
  });

  it("器物栏不占手牌上限：抽到器物后手牌长度不变", () => {
    const s = defaultState();
    s.hand = new Array(10).fill(0).map((_, i) => ({ id: "c" + i, key: "lumberyard", day: 1 }));
    s.unlockedAttachments = ["stoneHoe"];
    s.artifacts = [];
    // 直接验证装备路径：器物栏里有货即可装，与手牌位无关
    const f = placeFacility(s, "farm", 3, 3);
    s.artifacts = ["stoneHoe"];
    expect(equipAttachment(s, CONFIG, f.id, "stoneHoe")).toBe(true);
    expect(s.hand.length).toBe(10);
    expect(s.artifacts.length).toBe(0);
  });
});

describe("托拉斯合并费下限", () => {
  it("贸易站 3×3 合并按最低价 120 金币，2×2 仍按造价 60%", () => {
    const s = defaultState();
    const cells: ReturnType<typeof getTile>[] = [];
    for (let dx = 0; dx < 3; dx++) {
      for (let dy = 0; dy < 3; dy++) {
        const f = placeFacility(s, "trade", 10 + dx, 10 + dy);
        cells.push(f.tile);
      }
    }
    expect(mergeUnionCost(CONFIG, cells as never, 3)).toBe(120);

    const s2 = defaultState();
    const q2: ReturnType<typeof getTile>[] = [];
    for (let dx = 0; dx < 2; dx++) {
      for (let dy = 0; dy < 2; dy++) {
        const f = placeFacility(s2, "trade", 10 + dx, 10 + dy);
        q2.push(f.tile);
      }
    }
    const cost2 = mergeUnionCost(CONFIG, q2 as never, 2);
    expect(cost2).toBeLessThan(120);
  });
});
