// 阶段 3B/6：开局与回合推进（新游戏 / 下一回合 / 事件阻断 / 无尽模式）。
import type { GameState } from "./state";
import type { Config } from "./config";
import { defaultState } from "./state";
import { computeTalentBonus } from "./talents";
import { drawDailyCards } from "./cards";
import { unlockNearestRegions } from "./regions";
import { genContractOffer } from "./contracts";
import { addLog } from "./util";

export function newGame(config: Config): GameState {
  const state = defaultState();
  // 天赋加成（跨局）：开局一次性应用资源/金币，并免费解锁最近区域。
  state.talentBonus = computeTalentBonus(config);
  const tb = state.talentBonus;
  state.coins += tb.coin || 0;
  Object.keys(tb.res || {}).forEach(r => {
    if (tb.res[r]) state.resources[r] = (state.resources[r] || 0) + tb.res[r];
  });
  state.unlockedRegions = state.map.ringIds.slice();
  if (tb.freeRegions > 0) {
    const before = state.unlockedRegions.length;
    unlockNearestRegions(state, config, tb.freeRegions);
    if (state.unlockedRegions.length > before) {
      addLog(state, config, "天赋「探险」：额外免费解锁 " + (state.unlockedRegions.length - before) + " 个区域。", "tech");
    }
  }
  if (state.coins !== config.start.coins) {
    addLog(state, config, "天赋加成已生效：金币 +" + tb.coin + "。", "tech");
  }
  addLog(state, config, "地图 " + config.map.width + "×" + config.map.height + " · " + state.map.regions.length + " 个区域。", "info");
  // 开局保底骨架：固定给 伐木场 / 采石场 / 农田，保证前三回合一定能动起来。
  const starter = config.cards.starterCards || [];
  starter.forEach((key, i) => {
    state.hand.push({ id: "s_1_" + i + "_" + key, key, day: 1 });
  });
  if (starter.length) {
    addLog(state, config, "开局赠送 " + starter.length + " 张骨架卡（伐木场 / 采石场 / 农田）。", "draw");
  }
  drawDailyCards(state, config);
  return state;
}

/** 进入下一回合：重置当日计数、刷新协议报价、发牌。 */
export function advanceDay(state: GameState, config: Config): void {
  state.day += 1;
  state.loansToday = 0;
  state.phase = "day";
  state.lastSummary = null;
  // 供货协议报价：每逢 7 的倍数回合且无协议时给出，3 回合内有效。
  const C = config.contracts;
  if (!state.contract && !state.contractOffer && state.day >= C.minDay && state.day % C.offerEvery === 0) {
    state.contractOffer = genContractOffer(state, config);
    addLog(state, config, "商会送来一份长期供货协议报价（" + C.offerWindow + " 回合内有效），可在订单面板查看。", "money");
  }
  if (state.contractOffer && state.day > state.contractOffer.startDay + C.offerWindow) {
    state.contractOffer = null;
    addLog(state, config, "供货协议报价已过期作废。", "warn");
  }
  drawDailyCards(state, config);
}

/**
 * 结算画面点「继续」：
 * - 有待处理事件 → 进入 event 阶段，等待玩家选择；
 * - 否则直接推进到下一回合。
 */
export function continueDay(state: GameState, config: Config): "event" | "next" | "blocked" {
  if (state.phase !== "summary" || state.gameOver) return "blocked";
  if (state.pendingEvent) {
    state.phase = "event";
    return "event";
  }
  advanceDay(state, config);
  return "next";
}

/** 胜利后继续无尽沙盒：解除停局，保留已发天赋点与成就；维护费增长已封顶。 */
export function continueEndless(state: GameState, config: Config): boolean {
  if (!state.victory || !state.gameOver) return false;
  state.gameOver = false;
  state.endlessMode = true;
  state.phase = "day";
  state.lastSummary = null;
  drawDailyCards(state, config);
  addLog(state, config, "进入无尽经营模式：维护费附加已封顶 +" + config.endless.upkeepGrowthCap + "，继续拓展你的产线。", "money");
  return true;
}
