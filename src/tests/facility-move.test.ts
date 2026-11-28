import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { defaultState, type GameState } from "../core/state";
import { cellId, getTile } from "../core/tile";
import { makeInputSlots } from "../core/map";
import { moveFacility, canMoveFacilityTo, removeFacility } from "../core/cards";

/** 找出指定地形、未占用、非海洋的地块，并顺便把所在区域加入已解锁列表。 */
function pickCells(state: GameState, types: string[], need: number): string[] {
  const out: string[] = [];
  for (let y = 0; y < state.map.height; y++) {
    for (let x = 0; x < state.map.width; x++) {
      const id = cellId(x, y);
      const t = getTile(state, id);
      if (!t || t.type === "ocean" || t.facility) continue;
      if (types.indexOf(t.type) < 0) continue;
      if (state.unlockedRegions.indexOf(t.region) < 0) state.unlockedRegions.push(t.region);
      if (out.indexOf(id) < 0) out.push(id);
      if (out.length >= need) return out;
    }
  }
  return out;
}

function put(state: GameState, id: string, key = "trade", slotRes: string | null = null): void {
  const t = getTile(state, id)!;
  state.map.cellModifiers[t.y * state.map.width + t.x] = {};
  const slots = makeInputSlots(key);
  if (slotRes && slots[0]) slots[0].resource = slotRes;
  state.facilities[id] = {
    key,
    card: { id: "t_" + key + "_" + id, key, day: state.day },
    slots,
    level: 2,
    equipped: [],
    equippedCards: [],
    lastOutput: null,
    disabledOnDay: null,
    fatigue: 0,
    fatigueRes: null,
    union: 0
  };
}

function lastLogText(state: GameState): string {
  const last = state.logs[state.logs.length - 1] as { text?: string } | undefined;
  return last && last.text ? last.text : "";
}

describe("已建设施 · 拖动搬家 / 取回手牌", () => {
  it("搬到同类空地块：等级、槽内原料、疲劳全部保留，旧格清空", () => {
    const state = defaultState();
    const [a, b] = pickCells(state, ["empty", "farmland"], 2);
    put(state, a, "furnace", "ironOre");
    expect(moveFacility(state, CONFIG, a, b)).toBe(true);
    expect(state.facilities[a]).toBeUndefined();
    const moved = state.facilities[b];
    expect(moved.key).toBe("furnace");
    expect(moved.level).toBe(2);
    expect(moved.slots[0].resource).toBe("ironOre"); // 已投的料跟着搬走，不退回
    expect(lastLogText(state)).toContain("移到");
  });

  it("目标格已有设施 → 拒绝，且原地不动", () => {
    const state = defaultState();
    const [a, b] = pickCells(state, ["empty", "farmland"], 2);
    put(state, a);
    put(state, b, "trade");
    expect(moveFacility(state, CONFIG, a, b)).toBe(false);
    expect(state.facilities[a]).toBeDefined();
    expect(state.facilities[b]).toBeDefined();
    expect(state.facilities[b].key).toBe("trade");
  });

  it("目标地形不符（森林）→ 贸易站被拒，并写一条 warn 日志", () => {
    const state = defaultState();
    const [a] = pickCells(state, ["empty", "farmland"], 1);
    const [forest] = pickCells(state, ["forest"], 1);
    put(state, a);
    const logsBefore = state.logs.length;
    expect(moveFacility(state, CONFIG, a, forest)).toBe(false);
    expect(state.logs.length).toBeGreaterThan(logsBefore);
    expect(lastLogText(state)).toContain("不能放在");
  });

  it("canMoveFacilityTo 是静默判定：不写日志，也不改状态", () => {
    const state = defaultState();
    const [a, b] = pickCells(state, ["empty", "farmland"], 2);
    put(state, a);
    const logsBefore = state.logs.length;
    expect(canMoveFacilityTo(state, CONFIG, a, b)).toBe(true);
    expect(canMoveFacilityTo(state, CONFIG, a, a)).toBe(false);
    expect(state.logs.length).toBe(logsBefore);
    expect(state.facilities[a]).toBeDefined();
  });

  it("拖到手牌区取回：设施消失、卡牌回到手牌、槽内原料退回库存", () => {
    const state = defaultState();
    const [a] = pickCells(state, ["empty", "farmland"], 1);
    put(state, a, "furnace", "ironOre");
    state.resources.ironOre = 0;
    const handBefore = state.hand.length;
    expect(removeFacility(state, CONFIG, a)).toBe(true);
    expect(state.facilities[a]).toBeUndefined();
    expect(state.hand.length).toBe(handBefore + 1);
    expect(state.hand[state.hand.length - 1].key).toBe("furnace");
    expect(state.resources.ironOre).toBe(1);
  });
});
