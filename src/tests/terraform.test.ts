import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { defaultState, type GameState } from "../core/state";
import { cellId, getTile } from "../core/tile";
import { makeInputSlots } from "../core/map";
import { terraformTile, terraformError, terraformPrice, terraformOptions } from "../core/terraform";

function pickCell(state: GameState, type: string): string {
  for (let y = 0; y < state.map.height; y++) {
    for (let x = 0; x < state.map.width; x++) {
      const id = cellId(x, y);
      const t = getTile(state, id);
      if (!t || t.type !== type || t.facility) continue;
      if (state.unlockedRegions.indexOf(t.region) < 0) state.unlockedRegions.push(t.region);
      return id;
    }
  }
  throw new Error("找不到地形 " + type);
}

function lastLogText(state: GameState): string {
  const last = state.logs[state.logs.length - 1] as { text?: string } | undefined;
  return last && last.text ? last.text : "";
}

describe("地形改造 · 科技解锁与成本", () => {
  it("配方符合规格：森林 6 木材 + 5 金币 / 石矿 5 石头 + 10 金币", () => {
    expect(terraformPrice(CONFIG, "forest")).toEqual({ coin: 5, resources: { wood: 6 } });
    expect(terraformPrice(CONFIG, "stoneOre")).toEqual({ coin: 10, resources: { stone: 5 } });
    expect(terraformPrice(CONFIG, "empty")).toEqual({ coin: 4, resources: { wood: 2 } });
    expect(terraformPrice(CONFIG, "ironOre")).toEqual({ coin: 30, resources: { plank: 10, ironIngot: 5 } });
    expect(terraformPrice(CONFIG, "ocean")).toBe(null);
  });

  it("没有科技时全部拒绝，原因指向科技名", () => {
    const state = defaultState();
    const a = pickCell(state, "empty");
    state.coins = 500;
    state.resources.wood = 99;
    expect(terraformError(state, CONFIG, a, "forest")).toContain("整地工程");
    expect(terraformTile(state, CONFIG, a, "forest")).toBe(false);
    expect(getTile(state, a)!.type).toBe("empty");
  });

  it("只有 terraBasic 时能改基础地形，改不了矿脉（需 terraDeep）", () => {
    const state = defaultState();
    const a = pickCell(state, "empty");
    state.unlockedTechs = ["unlockFurnace", "terraBasic"];
    state.coins = 500;
    state.resources.wood = 50;
    state.resources.plank = 50;
    state.resources.ironIngot = 50;
    expect(terraformError(state, CONFIG, a, "forest")).toBe(null);
    expect(terraformError(state, CONFIG, a, "ironOre")).toContain("深层地质勘探");
  });

  it("改造成功：扣金币与材料、地形生效、旧地块加成被清空、写日志", () => {
    const state = defaultState();
    const a = pickCell(state, "empty");
    state.unlockedTechs = ["unlockFurnace", "terraBasic"];
    state.coins = 100;
    state.resources.wood = 10;
    const t = getTile(state, a)!;
    const idx = t.y * state.map.width + t.x;
    state.map.cellModifiers[idx] = { farm: { label: "+1 粮食", flat: { grain: 1 } } };
    expect(terraformTile(state, CONFIG, a, "forest")).toBe(true);
    expect(getTile(state, a)!.type).toBe("forest");
    expect(state.coins).toBe(95);
    expect(state.resources.wood).toBe(4);
    expect(state.map.cellModifiers[idx]).toEqual({});
    expect(lastLogText(state)).toContain("改造成森林");
  });

  it("材料/金币不足时拒绝，且不扣任何东西", () => {
    const state = defaultState();
    const a = pickCell(state, "empty");
    state.unlockedTechs = ["unlockFurnace", "terraBasic"];
    state.coins = 100;
    state.resources.wood = 3; // 森林要 6
    expect(terraformError(state, CONFIG, a, "forest")).toContain("材料不足");
    expect(terraformTile(state, CONFIG, a, "forest")).toBe(false);
    expect(state.coins).toBe(100);
    expect(state.resources.wood).toBe(3);
  });

  it("格子上有设施 / 已经是该地形 / 海洋 → 拒绝", () => {
    const state = defaultState();
    const a = pickCell(state, "empty");
    state.unlockedTechs = ["unlockFurnace", "terraBasic"];
    state.coins = 500;
    state.resources.wood = 50;
    state.facilities[a] = {
      key: "lumberyard",
      card: { id: "c1", key: "lumberyard", day: 1 },
      slots: makeInputSlots("lumberyard"),
      level: 1, equipped: [], equippedCards: [], lastOutput: null,
      disabledOnDay: null, fatigue: 0, fatigueRes: null, union: 0
    };
    expect(terraformError(state, CONFIG, a, "forest")).toContain("有设施");
    const b = pickCell(state, "forest");
    expect(terraformError(state, CONFIG, b, "forest")).toContain("已经是");
  });

  it("options 列表给出每个目标的可行性，未解锁科技的行不可用", () => {
    const state = defaultState();
    const a = pickCell(state, "empty");
    const opts = terraformOptions(state, CONFIG, a);
    expect(opts.length).toBe(8); // 8 种陆地地形
    expect(opts.every(o => o.ok === false)).toBe(true); // 一个科技都没解锁
    state.unlockedTechs = ["unlockFurnace", "terraBasic"];
    state.coins = 500;
    state.resources.wood = 99;
    const opts2 = terraformOptions(state, CONFIG, a);
    const forest = opts2.find(o => o.type === "forest")!;
    expect(forest.ok).toBe(true);
    const iron = opts2.find(o => o.type === "ironOre")!;
    expect(iron.ok).toBe(false);
  });
});
