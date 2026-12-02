import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { defaultState, type GameState, type FacilityState } from "../core/state";
import { cellId, getTile } from "../core/tile";
import { makeInputSlots } from "../core/map";
import { netOutputValue, pawnValue, pawnOpen, pawnFacility } from "../core/pawn";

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

function place(state: GameState, id: string, key: string): FacilityState {
  const t = getTile(state, id)!;
  state.map.cellModifiers[t.y * state.map.width + t.x] = {};
  const f: FacilityState = {
    key,
    card: { id: "p_" + id, key, day: state.day },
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
  state.facilities[id] = f;
  return f;
}

describe("典当：只在黑暗时代", () => {
  it("普通 / 光明时代不能典当", () => {
    const s = fresh();
    const id = findLandCell(s);
    place(s, id, "lumberyard");
    s.eraAge = "normal";
    expect(pawnOpen(s)).toBe(false);
    expect(pawnFacility(s, CONFIG, id)).toBe(0);
    expect(s.facilities[id]).toBeTruthy();

    s.eraAge = "light";
    expect(pawnOpen(s)).toBe(false);
    expect(pawnFacility(s, CONFIG, id)).toBe(0);
    expect(s.facilities[id]).toBeTruthy();
  });

  it("黑暗时代可以典当，设施消失、金币到账", () => {
    const s = fresh();
    const id = findLandCell(s);
    place(s, id, "lumberyard");
    s.eraAge = "dark";
    s.coins = 0;
    const gold = pawnFacility(s, CONFIG, id);
    expect(gold).toBeGreaterThan(0);
    expect(s.coins).toBe(gold);
    expect(s.facilities[id]).toBeUndefined();
  });

  it("典当价按净产出估值，且低于继续生产 5 回合的收益", () => {
    const perTurn = netOutputValue(CONFIG, "lumberyard");
    expect(perTurn).toBeGreaterThan(0);
    const gold = pawnValue(CONFIG, "lumberyard");
    // 60% 折价：典当价 < 5 回合满产收益
    expect(gold).toBeLessThan(perTurn * 5);
    expect(gold).toBeGreaterThan(0);
  });

  it("等级越高估值越高", () => {
    const low = pawnValue(CONFIG, "lumberyard", 1);
    const high = pawnValue(CONFIG, "lumberyard", 3);
    expect(high).toBeGreaterThanOrEqual(low);
  });

  it("联合体成员不能典当", () => {
    const s = fresh();
    const id = findLandCell(s);
    const f = place(s, id, "lumberyard");
    f.union = 1;
    s.eraAge = "dark";
    expect(pawnFacility(s, CONFIG, id)).toBe(0);
    expect(s.facilities[id]).toBeTruthy();
  });

  it("槽内原料退回、器物回器物栏，不吞玩家东西", () => {
    const s = fresh();
    const id = findLandCell(s);
    const f = place(s, id, "lumberyard");
    s.eraAge = "dark";
    const hadSlot = f.slots.length > 0;
    if (hadSlot) f.slots[0].resource = "wood";
    f.equipped = ["a_some_artifact"];
    s.resources.wood = 0;

    const before = s.artifacts.length;
    pawnFacility(s, CONFIG, id);
    if (hadSlot) expect(s.resources.wood).toBe(1);
    expect(s.artifacts.length).toBe(before + 1);
    expect(s.artifacts).toContain("a_some_artifact");
  });
});
