// 阶段 3B：市场买卖（价格口径与 legacy 一致）。
import type { GameState } from "./state";
import type { Config } from "./config";
import { marketSellPrice } from "./facility";
import { getRes, addRes, addLog, resName } from "./util";

export function marketBuyPrice(config: Config, key: string): number {
  return (config.market.prices as unknown as Record<string, number>)[key] || 0;
}

export function sellResource(state: GameState, config: Config, key: string, qty: number = config.market.batch): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  const price = marketSellPrice(state, config, key);
  if (!price) return false;
  if (getRes(state, key) < qty) {
    addLog(state, config, resName(config, key) + " 库存不足，无法出售。", "warn");
    return false;
  }
  addRes(state, key, -qty);
  state.coins += price * qty;
  addLog(state, config, "市场卖出 " + qty + " " + resName(config, key) + "，获得 " + price * qty + " 金币。", "money");
  return true;
}

export function buyResource(state: GameState, config: Config, key: string, qty: number = config.market.batch): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  const price = marketBuyPrice(config, key);
  if (!price) return false;
  const cost = price * qty;
  if (state.coins < cost) {
    addLog(state, config, "金币不足，购买 " + qty + " " + resName(config, key) + " 需要 " + cost + " 金币。", "warn");
    return false;
  }
  state.coins -= cost;
  addRes(state, key, qty);
  addLog(state, config, "市场买入 " + qty + " " + resName(config, key) + "，花费 " + cost + " 金币。", "money");
  return true;
}
