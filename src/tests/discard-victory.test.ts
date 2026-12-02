import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { defaultState, type GameState } from "../core/state";
import { discardCard } from "../core/cards";


function fresh(): GameState {
  const s = defaultState();
  s.phase = "day";
  return s;
}

describe("弃牌：一次只弃一张", () => {
  it("同名一叠 n 张，弃一次只掉 1 张", () => {
    const s = fresh();
    s.hand = [
      { id: "a1", key: "lumber", day: 1 },
      { id: "a2", key: "lumber", day: 1 },
      { id: "a3", key: "lumber", day: 1 }
    ];
    expect(discardCard(s, CONFIG, "a1")).toBe(true);
    expect(s.hand.length).toBe(2);
    expect(s.hand.map(c => c.id)).toEqual(["a2", "a3"]);
  });

  it("即使 id 撞车（同回合二次发牌的旧存档），也只弃一张", () => {
    const s = fresh();
    s.hand = [
      { id: "dup", key: "lumber", day: 1 },
      { id: "dup", key: "lumber", day: 1 },
      { id: "other", key: "quarry", day: 1 }
    ];
    discardCard(s, CONFIG, "dup");
    expect(s.hand.length).toBe(2);
    expect(s.hand.filter(c => c.id === "dup").length).toBe(1);
  });
});


