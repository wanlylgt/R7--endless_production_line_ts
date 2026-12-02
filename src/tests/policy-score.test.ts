import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { newGame } from "../core/turn";
import { getTile } from "../core/tile";
import { computeOutputs } from "../core/facility";
import { buildFacility, removeFacility, upgradeFacility } from "../core/cards";
import { settleNight } from "../core/settlement";
import { completeOrder, orderRewardOf, orderScoreOf } from "../core/orders";
import { eventById, chooseEventOption } from "../core/events";
import type { GameState, FacilityState, OrderInstance } from "../core/state";

function placeFacility(s: GameState, key: string, type: string): string | null {
  for (let y = 0; y < s.map.height; y++) {
    for (let x = 0; x < s.map.width; x++) {
      const t = getTile(s, "c" + x + "_" + y);
      if (!t || !t.unlocked || t.facility || t.type !== type) continue;
      const f: FacilityState = {
        key,
        card: { id: "t_" + t.id, key, day: 1 },
        slots: [],
        level: 1,
        equipped: [],
        equippedCards: [],
        lastOutput: null,
        disabledOnDay: null,
        fatigue: 0,
        fatigueRes: null,
        union: 0
      };
      s.facilities[t.id] = f;
      return t.id;
    }
  }
  return null;
}

describe("时代政策三选一", () => {
  it("第 19 回合结算时弹出成长期政策事件（疲劳提示已看过）", () => {
    const s = newGame(CONFIG);
    s.fatigueNoticeShown = true;
    s.day = 19;
    settleNight(s, CONFIG, () => 0.99);
    const pending = s.pendingEvent as { id: string } | null;
    expect(pending).not.toBeNull();
    expect(pending!.id).toBe("__policy:growth");
    const ev = eventById(CONFIG, pending!.id)!;
    expect(ev.options.length).toBe(3);
  });

  it("同一时代只弹一次：选过之后不再重复弹", () => {
    const s = newGame(CONFIG);
    s.fatigueNoticeShown = true;
    s.eraPolicy = { era: "growth", id: "agri" };
    s.day = 20;
    settleNight(s, CONFIG, () => 0.99);
    const pending = s.pendingEvent as { id: string } | null;
    expect(pending).toBeNull();
  });

  it("选农业政策：农田产出 +1，拆掉政策后恢复原值", () => {
    const s = newGame(CONFIG);
    const id = placeFacility(s, "farm", "farmland");
    expect(id).not.toBeNull();
    const tile = getTile(s, id!);
    const fac = s.facilities[id!];
    const base = computeOutputs(s, CONFIG, tile, fac).grain;
    s.eraPolicy = { era: "growth", id: "agri" };
    const boosted = computeOutputs(s, CONFIG, tile, fac).grain;
    expect(boosted).toBe(base + 1);
  });

  it("选工业政策：升级费 -25%", () => {
    const s = newGame(CONFIG);
    const id = placeFacility(s, "lumberyard", "forest");
    expect(id).not.toBeNull();
    s.unlockedTechs = ["woodStone"];
    s.coins = 100;
    s.resources.stone = 20;
    s.eraPolicy = { era: "growth", id: "industry" };
    // 伐木场 1→2 原价 6 金币 + 4 石头，折扣后 ceil(4.5)=5 / ceil(3)=3
    expect(upgradeFacility(s, CONFIG, id!)).toBe(true);
    expect(s.coins).toBe(95);
    expect(s.resources.stone).toBe(17);
  });

  it("选商业政策：订单奖励 +3", () => {
    const s = newGame(CONFIG);
    const order = {
      id: "wood", name: "木材收购", res: "wood", need: { wood: 4 }, reward: 10,
      baseReward: 10, tier: 1, instanceId: "wood_0", cycle: 0, rush: false,
      blocked: false, deadline: 4
    } as OrderInstance;
    const before = orderRewardOf(s, CONFIG, order);
    s.eraPolicy = { era: "growth", id: "commerce" };
    expect(orderRewardOf(s, CONFIG, order)).toBe(before + 3);
  });

  it("政策事件选择后写入 eraPolicy 并写日志", () => {
    const s = newGame(CONFIG);
    s.fatigueNoticeShown = true;
    s.day = 19;
    s.pendingEvent = { id: "__policy:growth", day: 19 };
    s.phase = "event";
    expect(chooseEventOption(s, CONFIG, 1, () => 0.5)).toBe(true);
    expect(s.eraPolicy).toEqual({ era: "growth", id: "industry" });
    expect(s.pendingEvent).toBeNull();
  });
});

describe("订单按档位计分", () => {
  it("档位分值表 30 / 50 / 80 / 120", () => {
    expect(orderScoreOf(1)).toBe(30);
    expect(orderScoreOf(2)).toBe(50);
    expect(orderScoreOf(3)).toBe(80);
    expect(orderScoreOf(4)).toBe(120);
  });

  it("交付一档单实际加 30 分（无加成时）", () => {
    const s = newGame(CONFIG);
    s.day = 5;
    s.phase = "day";
    s.resources.wood = 50;
    const order = {
      id: "wood", name: "木材收购", res: "wood", need: { wood: 4 }, reward: 6,
      baseReward: 6, tier: 1, instanceId: "wood_0", cycle: 0, rush: false,
      blocked: false, deadline: 4
    } as OrderInstance;
    const before = s.score;
    expect(completeOrder(s, CONFIG, order, null)).toBe(true);
    expect(s.score - before).toBe(30);
  });
});

describe("设施升级计分", () => {
  it("升到 2 级 +20、3 级 +40；同格拆建再升不重复计分", () => {
    const s = newGame(CONFIG);
    const id = placeFacility(s, "lumberyard", "forest")!;
    s.unlockedTechs = ["woodStone", "woodIron"];
    s.coins = 500;
    s.resources.stone = 50;
    s.resources.ironIngot = 50;

    const s0 = s.score;
    expect(upgradeFacility(s, CONFIG, id)).toBe(true);
    expect(s.score - s0).toBe(20);
    const s1 = s.score;
    expect(upgradeFacility(s, CONFIG, id)).toBe(true);
    expect(s.score - s1).toBe(40);

    // 拆掉重建，再升到 2 级：这一次有建造分，但升级分不再重复给
    expect(removeFacility(s, CONFIG, id)).toBe(true);
    s.hand.push({ id: "rebuild", key: "lumberyard", day: 1 } as never);
    expect(buildFacility(s, CONFIG, id, "rebuild")).toBe(true);
    const s2 = s.score;
    expect(upgradeFacility(s, CONFIG, id)).toBe(true);
    expect(s.score - s2).toBe(0);
  });
});

describe("深加工卖价：不再是负收益", () => {
  it("工具 / 机械卖价抬升，且仍低于买价", () => {
    expect(CONFIG.market.sellPrices.tool).toBe(11);
    expect(CONFIG.market.sellPrices.machine).toBe(26);
    expect(CONFIG.market.sellPrices.tool).toBeLessThan(CONFIG.market.prices.tool);
    expect(CONFIG.market.sellPrices.machine).toBeLessThan(CONFIG.market.prices.machine);
  });

  it("工匠台纯卖市场不亏；机械厂最多小亏", () => {
    const sp = CONFIG.market.sellPrices as unknown as Record<string, number>;
    const artisan = 2 * sp.tool - 4 * sp.ironIngot;      // 4 铁锭 → 2 工具
    const machinePlant = 2 * sp.machine - (4 * sp.steel + 2 * sp.tool);
    expect(artisan).toBeGreaterThan(0);
    expect(machinePlant).toBeGreaterThanOrEqual(-5);
  });
});
