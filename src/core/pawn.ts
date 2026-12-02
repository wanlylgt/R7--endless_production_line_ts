// 典当：黑暗时代的唯一「急救」手段。
// 不是借款 —— 是把一座设施变现，设施直接消失、不留任何债务。
//
// 注意：这个游戏的设施**建造不花钱**（只消耗手牌与地块），所以不存在「建造成本」。
// 价值按「净产出」估：每回合产出的资源按卖价折算，减去投料成本，再乘回收回合数。
// 否则免费建筑（伐木场 / 采石场 / 农田）的典当价会永远等于 0。
import type { GameState } from "./state";
import type { Config } from "./config";
import { getTile } from "./tile";
import { facilityDef } from "./defs";
import { addLog } from "./util";

type Tier = { outputs?: Record<string, number> };

function sellPrices(config: Config): Record<string, number> {
  return config.market.sellPrices as unknown as Record<string, number>;
}

/** 该设施在当前等级下的每回合净产出价值（产出按卖价，投入按卖价扣）。 */
export function netOutputValue(config: Config, key: string, level = 1): number {
  const def = facilityDef(config, key);
  if (!def) return 0;
  const tiers = (def.upgrades || []) as unknown as Tier[];
  const tier = tiers[Math.max(0, Math.min(level, tiers.length) - 1)];
  const outputs = (tier?.outputs || def.outputs || {}) as Record<string, number>;
  const inputs = (def.inputs || {}) as Record<string, number>;
  const prices = sellPrices(config);
  let gross = 0;
  Object.keys(outputs).forEach(k => { gross += (outputs[k] || 0) * (prices[k] || 0); });
  let spend = 0;
  Object.keys(inputs).forEach(k => { spend += (inputs[k] || 0) * (prices[k] || 0); });
  return Math.max(1, gross - spend);
}

/** 典当能拿到的金币：净产出 × 回收回合数 × 折价。 */
export function pawnValue(config: Config, key: string, level = 1): number {
  const L = config.balance.loan;
  const raw = netOutputValue(config, key, level) * L.pawnTurns * (L.pawnPct / 100);
  return Math.max(L.pawnMin, Math.round(raw));
}

/** 典当是否开放：只有黑暗时代。 */
export function pawnOpen(state: GameState): boolean {
  return !state.gameOver && state.eraAge === "dark";
}

/**
 * 典当一座设施。成功返回拿到的金币，失败返回 0。
 * - 只在黑暗时代、白天可操作；
 * - 联合体 / 托拉斯成员不能典当（和拆除规则一致）；
 * - 设施消失，不回手牌、不退还升级投入；
 * - 槽内原料退回库存，器物回到器物栏（不吞玩家的东西）。
 */
export function pawnFacility(state: GameState, config: Config, tileId: string): number {
  if (state.phase !== "day" || state.gameOver) return 0;
  if (!pawnOpen(state)) {
    addLog(state, config, "只有黑暗时代才能典当设施。", "warn");
    return 0;
  }
  const tile = getTile(state, tileId);
  if (!tile || !tile.facility) return 0;
  const facility = tile.facility;
  const def = facilityDef(config, facility.key);
  if (!def) return 0;
  if (facility.union) {
    addLog(state, config, "「" + def.name + "」是联合体 / 托拉斯成员，不能典当。", "warn");
    return 0;
  }

  const gold = pawnValue(config, facility.key, facility.level);
  const before = facility.slots.filter(s => s.resource).length;

  // 槽内原料退回，器物回器物栏 —— 典当的是建筑本身，不是玩家的库存。
  facility.slots.forEach(slot => {
    if (!slot.resource) return;
    state.resources[slot.resource] = (state.resources[slot.resource] || 0) + 1;
    slot.resource = null;
  });
  (facility.equipped || []).forEach(attId => {
    state.artifacts.push(attId);
  });

  delete state.facilities[tileId];
  state.coins += gold;
  addLog(state, config, "典当 " + tile.name + " 的 " + def.name + (facility.level > 1 ? " L" + facility.level : "") +
    "，得 " + gold + " 金币；设施已拆除" + (before > 0 ? "，槽内原料与器物已退回" : "") + "。", "money");
  return gold;
}
