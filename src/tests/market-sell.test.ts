import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { newGame } from "../core/turn";
import { marketSellPrice } from "../core/facility";

describe("市场卖出价：加工品能吃市集加成，原料不能", () => {
  it("无科技时按基准价：木材 1、木板 3", () => {
    const s = newGame(CONFIG);
    expect(marketSellPrice(s, CONFIG, "wood")).toBe(1);
    expect(marketSellPrice(s, CONFIG, "plank")).toBe(3);
  });

  it("研出市集制度（sellBonus +1）后原料不涨价、成品涨 1", () => {
    const s = newGame(CONFIG);
    s.unlockedTechs = ["commerceMarket"];
    expect(marketSellPrice(s, CONFIG, "wood")).toBe(1);
    expect(marketSellPrice(s, CONFIG, "grain")).toBe(1);
    expect(marketSellPrice(s, CONFIG, "ironOre")).toBe(2);
    expect(marketSellPrice(s, CONFIG, "plank")).toBe(4);
    expect(marketSellPrice(s, CONFIG, "cloth")).toBe(5);
    expect(marketSellPrice(s, CONFIG, "brick")).toBe(4);
  });

  it("4 木 → 2 木板在两种状态下都不亏", () => {
    const s = newGame(CONFIG);
    const baseMargin = 2 * marketSellPrice(s, CONFIG, "plank") - 4 * marketSellPrice(s, CONFIG, "wood");
    expect(baseMargin).toBeGreaterThan(0);

    s.unlockedTechs = ["commerceMarket"];
    const techMargin = 2 * marketSellPrice(s, CONFIG, "plank") - 4 * marketSellPrice(s, CONFIG, "wood");
    expect(techMargin).toBeGreaterThanOrEqual(baseMargin);
  });

  it("卖出价不超过买入价（堵住倒买倒卖）", () => {
    const s = newGame(CONFIG);
    s.unlockedTechs = ["commerceMarket", "commerceGuild"];
    const prices = CONFIG.market.prices as unknown as Record<string, number>;
    Object.keys(prices).forEach(k => {
      expect(marketSellPrice(s, CONFIG, k)).toBeLessThanOrEqual(prices[k]);
    });
  });
});

