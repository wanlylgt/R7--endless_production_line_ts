import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { newGame } from "../core/turn";
import { getTile } from "../core/tile";
import { facilityDef } from "../core/defs";
import { buildFacility, removeFacility } from "../core/cards";
import type { GameState } from "../core/state";

/** 找一张能建在该格的设施卡 + 一座空的可建格，返回两者。 */
function findSpot(s: GameState): { tileId: string; cardId: string; key: string } | null {
  for (const c of s.hand) {
    const def = facilityDef(CONFIG, c.key);
    if (!def) continue;
    const wanted = (def as unknown as { tileTypes?: string[] }).tileTypes;
    for (let y = 0; y < s.map.height; y++) {
      for (let x = 0; x < s.map.width; x++) {
        const t = getTile(s, "c" + x + "_" + y);
        if (!t || !t.unlocked || t.facility || t.type === "ocean") continue;
        if (wanted && wanted.indexOf(t.type) < 0) continue;
        return { tileId: t.id, cardId: c.id, key: c.key };
      }
    }
  }
  return null;
}

describe("建造评分防刷分", () => {
  it("同一格拆了重建不再加分", () => {
    const s = newGame(CONFIG);
    const spot = findSpot(s);
    expect(spot).not.toBeNull();
    const before = s.score;
    expect(buildFacility(s, CONFIG, spot!.tileId, spot!.cardId)).toBe(true);
    const afterFirst = s.score;
    expect(afterFirst).toBeGreaterThan(before);

    expect(removeFacility(s, CONFIG, spot!.tileId)).toBe(true);
    expect(s.score).toBe(afterFirst); // 拆除不扣分

    // 再发一张同类型卡（同格可建），建回同一格：分数原地不动
    s.hand.push({ id: "test-rebuild", key: spot!.key, day: 1 } as never);
    expect(buildFacility(s, CONFIG, spot!.tileId, "test-rebuild")).toBe(true);
    expect(s.score).toBe(afterFirst);
  });

  it("换一格新建照常加分", () => {
    const s = newGame(CONFIG);
    const first = findSpot(s);
    expect(first).not.toBeNull();
    buildFacility(s, CONFIG, first!.tileId, first!.cardId);
    const afterFirst = s.score;

    const second = findSpot(s);
    if (!second) return;
    expect(buildFacility(s, CONFIG, second!.tileId, second!.cardId)).toBe(true);
    expect(s.score).toBeGreaterThan(afterFirst);
  });
});



