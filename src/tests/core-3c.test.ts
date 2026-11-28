import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { defaultState, type GameState, type FacilityState } from "../core/state";
import { cellId, getTile } from "../core/tile";
import { makeInputSlots } from "../core/map";
import { endDayProduction } from "../core/production";
import { computeOutputs } from "../core/facility";
import { fatigueRecover } from "../core/fatigue";
import { monopolyPctBonus } from "../core/monopoly";
import {
  eraKeyOfDay, maybePrepareEvent, applyEventEffect, chooseEventOption,
  eventById, type PendingEvent
} from "../core/events";

function fresh(): GameState {
  return defaultState();
}

function cellOfType(state: GameState, type: string): string {
  for (let y = 0; y < state.map.height; y++) {
    for (let x = 0; x < state.map.width; x++) {
      const id = cellId(x, y);
      const t = getTile(state, id);
      if (t && t.type === type) return id;
    }
  }
  throw new Error("no cell of type " + type);
}

function place(state: GameState, id: string, key: string, extra: Partial<FacilityState> = {}): FacilityState {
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

describe("3C · 地力疲劳", () => {
  it("开荒保护期（第 40 回合）不累积", () => {
    const s = fresh();
    s.day = 40;
    place(s, cellOfType(s, "farmland"), "farm");
    endDayProduction(s, CONFIG);
    const f = Object.values(s.facilities)[0];
    expect(f.fatigue).toBe(0);
    expect(f.fatigueRes).toBeNull();
  });

  it("第 41 回合起每夜 +1，满 4 后产出 -1", () => {
    const s = fresh();
    s.day = 41;
    const id = cellOfType(s, "farmland");
    place(s, id, "farm");
    const outs: number[] = [];
    const pen: string[] = [];
    for (let i = 0; i < 5; i++) {
      const r = endDayProduction(s, CONFIG);
      outs.push(r.summary.produced.grain || 0);
      r.summary.penalties.forEach(p => pen.push(p));
      s.day += 1;
    }
    expect(s.facilities[id].fatigue).toBe(5);
    expect(outs).toEqual([2, 2, 2, 2, 1]);
    expect(pen.some(p => p.indexOf("地力疲劳") >= 0)).toBe(true);
  });

  it("沃地阈值 8，产量 3 地且累积更慢触发", () => {
    const s = fresh();
    s.day = 41;
    const id = cellOfType(s, "farmland");
    place(s, id, "farm");
    const t = getTile(s, id)!;
    s.map.cellModifiers[t.y * s.map.width + t.x] = { farm: { label: "沃土良田", flat: { grain: 1 } } };
    for (let i = 0; i < 7; i++) {
      endDayProduction(s, CONFIG);
      s.day += 1;
    }
    const f = s.facilities[id];
    expect(f.fatigue).toBe(7);
    expect(f.lastOutput).toBe("+3 粮食");
  });

  it("停产与休耕各恢复 1 点", () => {
    const s = fresh();
    s.day = 41;
    const id = cellOfType(s, "farmland");
    place(s, id, "farm", { fatigue: 4, fatigueRes: "grain" });
    const f = s.facilities[id];
    fatigueRecover(CONFIG, f);
    expect(f.fatigue).toBe(3);
    // 缺料停产：熔炉无输入即停产
    const fid = cellOfType(s, "stoneOre");
    place(s, fid, "furnace", { fatigue: 3, fatigueRes: "ironIngot" });
    endDayProduction(s, CONFIG);
    expect(s.facilities[fid].fatigue).toBe(2);
  });
});

describe("3C · 旱灾 / 垄断 / 奇观", () => {
  it("旱灾：农场产出 -1", () => {
    const s = fresh();
    const id = cellOfType(s, "farmland");
    const f = place(s, id, "farm");
    s.drought = { key: "farm", until: s.day + 1 };
    expect(computeOutputs(s, CONFIG, getTile(s, id), f).grain).toBe(1);
    s.drought = { key: "farm", until: s.day - 1 };
    expect(computeOutputs(s, CONFIG, getTile(s, id), f).grain).toBe(2);
  });

  it("联合体 2×2：每项产出 +3；托拉斯按查表", () => {
    const s = fresh();
    const id = cellOfType(s, "forest");
    const f = place(s, id, "lumberyard", { union: 1 });
    expect(computeOutputs(s, CONFIG, getTile(s, id), f).wood).toBe(5);
    f.union = 2;
    expect(monopolyPctBonus(CONFIG, 2)).toBe(2);
    expect(computeOutputs(s, CONFIG, getTile(s, id), f).wood).toBe(4);
    f.level = 3; // 6 木
    expect(monopolyPctBonus(CONFIG, 6)).toBe(5);
    expect(computeOutputs(s, CONFIG, getTile(s, id), f).wood).toBe(11);
  });

  it("大粮仓奇观：粮食 +1", () => {
    const s = fresh();
    s.unlockedTechs = ["wonderGranary"];
    const id = cellOfType(s, "farmland");
    const f = place(s, id, "farm");
    expect(computeOutputs(s, CONFIG, getTile(s, id), f).grain).toBe(3);
  });
});

describe("3C · 随机事件", () => {
  it("时代判定", () => {
    expect(eraKeyOfDay(CONFIG, 1)).toBe("pioneer");
    expect(eraKeyOfDay(CONFIG, 40)).toBe("pioneer");
    expect(eraKeyOfDay(CONFIG, 41)).toBe("growth");
    expect(eraKeyOfDay(CONFIG, 121)).toBe("expansion");
    expect(eraKeyOfDay(CONFIG, 241)).toBe("monopoly");
  });

  it("第 41 夜先弹地力疲劳提示", () => {
    const s = fresh();
    s.day = 41;
    maybePrepareEvent(s, CONFIG, () => 0.99);
    expect((s.pendingEvent as PendingEvent).id).toBe("__fatigueNotice");
    expect(s.fatigueNoticeShown).toBe(true);
  });

  it("连空 10 次保底触发事件", () => {
    const s = fresh();
    s.day = 5;
    s.fatigueNoticeShown = true;
    s.eventStreak = 9;
    maybePrepareEvent(s, CONFIG, () => 0.99);
    expect(s.pendingEvent).not.toBeNull();
    expect(s.eventStreak).toBe(0);
    expect(s.eventEraCounts.pioneer).toBe(1);
    expect(s.eventSeenIds.length).toBe(1);
  });

  it("金币惩罚 clamp 到 0，不出现负数", () => {
    const s = fresh();
    s.coins = 3;
    const texts: string[] = [];
    applyEventEffect(s, CONFIG, { coins: -10 }, texts);
    expect(s.coins).toBe(0);
    expect(texts.join("，")).toContain("金币 -3");
  });

  it("随机分支按 pct 命中；最大库存损失落在库存最多的资源", () => {
    const s = fresh();
    s.resources.wood = 5;
    s.resources.stone = 9;
    const texts: string[] = [];
    applyEventEffect(s, CONFIG, { random: [{ pct: 50, effect: { coins: 8 } }, { pct: 100, effect: { coins: -8 } }] }, texts, () => 0.2);
    expect(s.coins).toBe(CONFIG.start.coins + 8);
    applyEventEffect(s, CONFIG, { loseMaxStock: 4 }, texts);
    expect(s.resources.stone).toBe(5);
  });

  it("无门槛时拒绝选项，满足后结算并清空 pending", () => {
    const s = fresh();
    s.day = 5;
    s.phase = "event";
    s.pendingEvent = { id: "caravan", day: 5 };
    s.coins = 1;
    expect(chooseEventOption(s, CONFIG, 0)).toBe(false); // 热情接待需 3 金币
    expect(s.pendingEvent).not.toBeNull();
    s.coins = 5;
    expect(chooseEventOption(s, CONFIG, 0)).toBe(true);
    expect(s.coins).toBe(2);
    expect(s.reputation).toBe(2);
    expect(s.pendingEvent).toBeNull();
    expect(s.eventLog.length).toBe(1);
    expect(eventById(CONFIG, "caravan")?.title).toBe("商队路过");
  });
});
