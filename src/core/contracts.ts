// 阶段 3B：长期供货协议（报价 / 签约 / 交付 / 违约），与 legacy 等价。
import type { GameState, ContractState } from "./state";
import type { Config } from "./config";
import { talentEffect } from "./effects";
import { producedResourceMap } from "./facility";
import { getRes, addRes, addLog } from "./util";

export interface ContractSummarySink {
  penalties: string[];
}

export function genContractOffer(state: GameState, config: Config, rng: () => number = Math.random): ContractState {
  const C = config.contracts;
  const produced = producedResourceMap(state, config);
  const owned = Object.keys(state.resources).filter(r => state.resources[r] > 0);
  const goods = C.goods as unknown as { res: string; per: number; reward: number; prepaid: number }[];
  const pool = goods.filter(g => produced[g.res] || owned.indexOf(g.res) >= 0);
  const list = pool.length ? pool : goods;
  const pick = list[Math.floor(rng() * list.length)];
  return {
    res: pick.res,
    per: pick.per,
    reward: pick.reward,
    prepaid: pick.prepaid,
    deliveries: C.deliveries,
    done: 0,
    startDay: state.day,
    dueDay: state.day + C.lengthTurns
  };
}

export function signContract(state: GameState, config: Config): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  if (state.contract) {
    addLog(state, config, "已有履约中的供货协议。", "warn");
    return false;
  }
  if (!state.contractOffer) return false;
  const offer = state.contractOffer;
  state.contract = { ...offer };
  state.contractOffer = null;
  state.coins += offer.prepaid;
  addLog(
    state, config,
    "签订供货协议：每回合最多交付 " + offer.per + " " + offer.res + " × " + offer.deliveries +
    " 次，预付 +" + offer.prepaid + " 金币，第 " + offer.dueDay + " 回合前须完成。",
    "money"
  );
  return true;
}

export function deliverContract(state: GameState, config: Config): boolean {
  if (state.phase !== "day" || state.gameOver || !state.contract) return false;
  const c = state.contract;
  const todayKey = state.day + "|contract";
  if (state.orderDailyCounts[todayKey]) {
    addLog(state, config, "供货协议本回合已交付过，明天再来。", "warn");
    return false;
  }
  if (getRes(state, c.res) < c.per) {
    addLog(state, config, "库存 " + c.res + " 不足 " + c.per + "，无法向协议交付。", "warn");
    return false;
  }
  addRes(state, c.res, -c.per);
  const reward = c.reward + talentEffect(state, "contractBonus");
  state.coins += reward;
  c.done += 1;
  state.orderDailyCounts[todayKey] = 1;
  addLog(state, config, "协议交付第 " + c.done + "/" + c.deliveries + " 批（" + c.per + " " + c.res + "），+" + reward + " 金币。", "money");
  if (c.done >= c.deliveries) {
    const bonus = c.reward + talentEffect(state, "contractBonus");
    state.coins += bonus;
    state.reputation += config.contracts.finalRep;
    state.contractDoneCount += 1;
    state.contract = null;
    addLog(state, config, "供货协议履行完毕！尾款 +" + bonus + " 金币，声望 +" + config.contracts.finalRep + "。", "money");
  }
  return true;
}

/** 结算时检查协议违约（day > dueDay 且未交付完）。 */
export function settleContractCheck(state: GameState, config: Config, summary: ContractSummarySink | null): void {
  const c = state.contract;
  if (!c) return;
  if (state.day <= c.dueDay) return;
  const claw = c.prepaid * config.contracts.breachClaw;
  const paid = Math.min(claw, state.coins);
  state.coins -= paid;
  const shortfall = claw - paid;
  if (shortfall > 0) state.debt += shortfall;
  state.reputation += config.contracts.breachRep;
  state.contract = null;
  const text = "供货协议违约：逾期未交齐，追回预付 " + claw + " 金币（实收 " + paid + "），声望 " + config.contracts.breachRep + "。";
  addLog(state, config, text, "bad");
  if (summary) summary.penalties.push(text);
}
