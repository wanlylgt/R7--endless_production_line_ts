// 第 11 条：宝石（奢侈品）掉落与商人资助。
import type { Config } from "./config";
import type { GameState } from "./state";
import { addRes, addLog } from "./util";

interface GemCfg {
  perGemStipend: number;
  drop: Record<string, number>;
  unionDrop: Record<string, Record<string, number>>;
}

function gemCfg(config: Config): GemCfg | null {
  const b = config.balance as unknown as { gems?: GemCfg };
  return b.gems || null;
}

/** 某座采矿设施每晚的宝石掉落概率（%）：联合体档位优先，其次基础档。 */
export function gemDropPct(config: Config, facilityKey: string, union: number): number {
  const cfg = gemCfg(config);
  if (!cfg) return 0;
  const tiered = union ? cfg.unionDrop[String(union)] : null;
  if (tiered && typeof tiered[facilityKey] === "number") return tiered[facilityKey];
  return cfg.drop[facilityKey] || 0;
}

/** 掷一次掉落；返回是否掉到（调用方负责加资源与日志）。 */
export function rollGem(config: Config, facilityKey: string, union: number, rng: () => number = Math.random): boolean {
  const pct = gemDropPct(config, facilityKey, union);
  if (pct <= 0) return false;
  return rng() * 100 < pct;
}

/** 掉落即入账并写日志（在夜间结算里调用）。 */
export function gainGem(state: GameState, config: Config, tileName: string, facilityName: string): void {
  addRes(state, "gem", 1);
  addLog(state, config, "💎 " + tileName + "·" + facilityName + " 挖到 1 颗宝石（奢侈品，可向商人换取长期资助）。", "money");
}

/** 每回合固定资助（结算时调用，返回本次发放金币）。 */
export function payMerchantStipend(state: GameState, config: Config): number {
  const amount = state.merchantStipend || 0;
  if (amount <= 0) return 0;
  state.coins += amount;
  addLog(state, config, "商人按约送来资助 +" + amount + " 金币。", "money");
  return amount;
}

/** 献上全部宝石后每回合的资助额度（每个宝石 = perGemStipend 金币）。 */
export function stipendPerGem(config: Config): number {
  const cfg = gemCfg(config);
  return cfg ? cfg.perGemStipend : 5;
}
