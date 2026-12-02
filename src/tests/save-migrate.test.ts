import { describe, it, expect, beforeEach } from "vitest";
import { defaultState } from "../core/state";
import CONFIG from "../config/index";
import v5Fixture from "./v5-save.fixture.json";
import { migrateState } from "../save/migrate";
import {
  LEGACY_SAVE_KEY, NEW_SAVE_KEY, TALENTS_KEY, ACHIEVEMENTS_KEY,
  loadFromLegacy, loadGame, saveGame, saveToSlot, loadFromSlot,
  talentsStore, achievementsStore, saveJsonStore, storageErrors, rawGet
} from "../save/storage";

// 内存版 localStorage（每个测试前重置）。
function installMemoryStorage() {
  const store = new Map<string, string>();
  const ls = {
    getItem: (k: string) => store.has(k) ? store.get(k)! : null,
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); }
  };
  Object.defineProperty(globalThis, "localStorage", { value: ls, configurable: true });
  return store;
}

describe("阶段 2 · GameState 初始状态", () => {
  it("defaultState 覆盖全部字段且地图为 49×62", () => {
    const s = defaultState();
    expect(s.version).toBe(5);
    expect(s.day).toBe(1);
    expect(s.coins).toBe(10);
    expect(s.map.width).toBe(62);
    expect(s.map.height).toBe(49);
    expect(Object.keys(CONFIG.resources).length).toBe(19); // 资源定义 19 种（含 coin 与宝石）
    expect(Object.keys(s.resources).length).toBe(18);      // 开局库存 18 种（coin 单独记账）
    expect(s.unlockedRegions.length).toBe(0);
    expect(s.phase).toBe("day");
    expect(s.gameOver).toBe(false);
  });
});

describe("阶段 2 · v5 存档迁移", () => {
  it("真实 v5 字段迁移后关键值一致，旧键不删", () => {
    const store = installMemoryStorage();
    const raw: Record<string, unknown> = JSON.parse(JSON.stringify(defaultState()));
    raw.day = 42; raw.coins = 123; raw.debt = 7;
    raw.unlockedTechs = ["commerceMarket", "agriStone"];
    raw.rushBlocked = { wood: 9 };
    raw.endlessMode = true; raw.victoryPts = 2;
    raw.talentBonus = { ...(raw.talentBonus as object), sellBonus: 3, upkeepReduce: 2 };
    store.set(LEGACY_SAVE_KEY, JSON.stringify(raw));

    const s = loadFromLegacy();
    expect(s).not.toBeNull();
    expect(s!.day).toBe(42);
    expect(s!.coins).toBe(123);
    expect(s!.debt).toBe(7);
    // 旧档 reputation 字段已废弃，迁移后不再保留
    expect(s!.unlockedTechs).toEqual(["commerceMarket", "agriStone"]);
    expect(s!.rushBlocked.wood).toBe(9);
    expect(s!.endlessMode).toBe(true);
    expect(s!.victoryPts).toBe(2);
    expect(s!.talentBonus.sellBonus).toBe(3);
    expect(store.has(LEGACY_SAVE_KEY)).toBe(true);
    expect(store.has(NEW_SAVE_KEY)).toBe(false); // 阶段 2 读取时不主动写新键
  });

  it("迁移幂等：migrate(migrate(x)) 与首次一致", () => {
    const raw = JSON.parse(JSON.stringify(defaultState()));
    raw.day = 100; raw.coins = 55; raw.facilities = {};
    const first = migrateState(raw)!;
    const second = migrateState(JSON.parse(JSON.stringify(first)))!;
    expect(second.day).toBe(first.day);
    expect(second.coins).toBe(first.coins);
    expect(second.resources).toEqual(first.resources);
    expect(second.unlockedRegions).toEqual(first.unlockedRegions);
    expect(second.rushBlocked).toEqual(first.rushBlocked);
    expect(second.talentBonus).toEqual(first.talentBonus);
  });

  it("旧档 spreadPct 迁移为 sellBonus 且字段清除", () => {
    const raw = JSON.parse(JSON.stringify(defaultState()));
    raw.talentBonus.spreadPct = 4;
    const s = migrateState(raw)!;
    expect(s.talentBonus.sellBonus).toBe(2);
    expect("spreadPct" in s.talentBonus).toBe(false);
  });

  it("真实 v5 fixture（51 字段 + cardSeq + score + eraAge + creditLoans + loanCooldownUntil）迁移不丢字段", () => {
    const parsed = JSON.parse(JSON.stringify(v5Fixture));
    const s = migrateState(parsed)!;
    expect(s.version).toBe(5);
    expect(s.day).toBe(7);
    expect(s.coins).toBe(42);
    expect(s.unlockedTechs).toEqual(["commerceMarket"]);
    expect(s.rushBlocked.wood).toBe(2);
    expect(s.map.width).toBe(62);
    expect(s.map.height).toBe(49);
    expect(Object.keys(s).length).toBe(60);
    expect(s.map.cellModifiers.length).toBe(s.map.width * s.map.height);
  });

  it("非法存档返回 null 不崩溃", () => {
    expect(migrateState(null)).toBeNull();
    expect(migrateState({ version: 999 })).toBeNull();
    expect(migrateState({})).toBeNull();
  });
});

describe("阶段 2 · 新档存读与天赋成就独立", () => {
  beforeEach(() => { installMemoryStorage(); storageErrors.count = 0; });

  it("新档能存能读，且优先读新键", () => {
    const s = defaultState();
    s.day = 7; s.coins = 88;
    expect(saveGame(s)).toBe(true);
    const loaded = loadGame()!;
    expect(loaded.day).toBe(7);
    expect(loaded.coins).toBe(88);
  });

  it("新键不存在时回退旧键迁移", () => {
    const store = installMemoryStorage();
    const raw = JSON.parse(JSON.stringify(defaultState()));
    raw.day = 13;
    store.set(LEGACY_SAVE_KEY, JSON.stringify(raw));
    expect(loadGame()!.day).toBe(13);
  });

  it("天赋/成就独立键读写不丢", () => {
    saveJsonStore(TALENTS_KEY, { spent: { ag_a1: 1 }, totalEarned: 3 });
    saveJsonStore(ACHIEVEMENTS_KEY, { unlocked: { firstBuild: 123 }, victories: 2 });
    const talents = talentsStore<{ spent: Record<string, number>; totalEarned: number }>();
    const ach = achievementsStore<{ unlocked: Record<string, number>; victories: number }>();
    expect(talents.spent.ag_a1).toBe(1);
    expect(ach.victories).toBe(2);
    expect(rawGet(TALENTS_KEY)).toContain("totalEarned");
  });

  it("存档槽读写使用旧槽键且互不影响", () => {
    const s = defaultState(); s.day = 21; s.coins = 66;
    expect(saveToSlot(1, s)).toBe(true);
    expect(loadFromSlot(1)!.day).toBe(21);
    expect(loadFromSlot(2)).toBeNull();
  });

  it("localStorage 抛异常时返回失败但不抛出", () => {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem() { throw new Error("denied"); },
        setItem() { throw new Error("denied"); },
        removeItem() { throw new Error("denied"); }
      }
    });
    const before = storageErrors.count;
    const s = defaultState();
    expect(saveGame(s)).toBe(false);
    expect(loadGame()).toBeNull();
    expect(storageErrors.count).toBeGreaterThan(before);
  });
});






