// 阶段 6：结算编排（生产 → 维护/债务 → 协议 → 加急逾期 → 事件 → 胜利 → 报表）。
// 纯编排，不碰 DOM；存档由调用方负责。
import type { GameState, DayOrderEntry } from "./state";
import type { Config } from "./config";
import { endDayProduction } from "./production";
import { endDayEconomy } from "./economy";
import { settleContractCheck } from "./contracts";
import { activeOrderList, orderCycleOfDay } from "./orders";
import { maybePrepareEvent, prepareGemVisitor } from "./events";
import { payMerchantStipend } from "./gems";
import { unlockAchievement, checkAchievements } from "./achievements";
import { addLog } from "./util";

export interface NightSummary {
  day: number;
  produced: Record<string, number>;
  consumed: Record<string, number>;
  penalties: string[];
  upkeepTarget: number;
  upkeepPaid: number;
  coinStart: number;
  coinEnd: number;
  coinChange: number;
  orders: DayOrderEntry[];
  loans: string[];
  repay: number;
  disabled: string[];
  skipped: string[];
  unpaid: number;
  gameOver: boolean;
  victory?: boolean;
}

export function settleNight(state: GameState, config: Config, rng: () => number = Math.random): NightSummary | null {
  if (state.phase !== "day" || state.gameOver) return null;
  const day = state.day;
  const summary: NightSummary = {
    day,
    produced: {},
    consumed: {},
    penalties: [],
    upkeepTarget: 0,
    upkeepPaid: 0,
    coinStart: state.coins,
    coinEnd: state.coins,
    coinChange: 0,
    orders: state.dayOrders.slice(),
    loans: [],
    repay: 0,
    disabled: [],
    skipped: [],
    unpaid: 0,
    gameOver: false
  };
  state.dayOrders = []; // 已并入当晚报表，清空暂存
  addLog(state, config, "第 " + day + " 回合结算开始。", "night");

  const production = endDayProduction(state, config, rng);
  Object.keys(production.summary.produced).forEach(k => { summary.produced[k] = production.summary.produced[k]; });
  Object.keys(production.summary.consumed).forEach(k => { summary.consumed[k] = production.summary.consumed[k]; });
  production.summary.penalties.forEach(p => summary.penalties.push(p));
  production.summary.skipped.forEach(s => summary.skipped.push(s));

  const economy = endDayEconomy(state, config, production.active);
  summary.upkeepTarget = economy.upkeepTarget;
  summary.upkeepPaid = economy.upkeepPaid;
  summary.unpaid = economy.unpaid;
  economy.loans.forEach(l => summary.loans.push(l));
  summary.repay = economy.repay;
  economy.disabled.forEach(d => summary.disabled.push(d));
  summary.gameOver = economy.gameOver;

  // 供货协议：逾期未交齐即违约（追回预付 + 扣声望）。
  settleContractCheck(state, config, summary);

  // 商人资助：献上宝石换来的长期约定，每晚固定到账。
  if (!state.gameOver) payMerchantStipend(state, config);
  // 加急单逾期检查：限期当晚仍未交付则扣声望，×1.5 奖励还原为基础值。
  activeOrderList(state, config).forEach(o => {
    if (!o.rush || state.rushExpired[o.instanceId]) return;
    if (state.completedOrderIds.indexOf(o.instanceId) >= 0) return;
    if (day >= o.deadline) {
      const R = config.orders.rush;
      state.rushExpired[o.instanceId] = 1;
      o.rush = false;
      o.reward = o.baseReward;
      state.reputation += R.repPenalty;
      // 逾期罚金：扣基础奖励的一定比例，金币不足则 clamp 到 0（不产生负金币）。
      const fine = Math.ceil(o.baseReward * R.breachCoinPct / 100);
      const paid = Math.min(fine, state.coins);
      state.coins -= paid;
      // 占栏位：该模板下一周期仍出现但锁定，无法交付。
      state.rushBlocked[o.id] = orderCycleOfDay(config, day) + R.blockCycles;
      const text = "加急单「" + o.name + "」逾期：罚金 " + paid + " 金币，声望 " + R.repPenalty + "，下周期该栏位锁定。";
      addLog(state, config, text, "bad");
      summary.penalties.push(text);
    }
  });

  // 事件卡：晚间结算后按概率/保底决定是否弹出（在「进入下一回合」前展示）。
  if (!state.gameOver) maybePrepareEvent(state, config, rng);
  // 宝石访客：身上有宝石时每晚都会来人（随机事件已经弹了就不再叠加）。
  if (!state.gameOver) prepareGemVisitor(state, config, rng);

  // 胜利结算：首次到达第 360 回合触发胜利画面；无尽模式下不再重复触发。
  if (!state.gameOver && !state.victory && day >= config.victoryDay) {
    state.victory = true;
    unlockAchievement(state, config, "victory");
    state.gameOver = true; // 暂停等待玩家选择「继续无尽」；画面按胜利渲染
    summary.victory = true;
    summary.gameOver = true;
    addLog(state, config, "🏆 第 " + day + " 回合：产线大业功成，达成胜利结算！", "money");
  }
  checkAchievements(state, config);

  // 金币变化先结算，再写入报表历史（趋势图不能再记到上一轮残留的 0）。
  summary.coinEnd = state.coins;
  summary.coinChange = summary.coinEnd - summary.coinStart;
  state.reportHistory.push({ day, change: summary.coinChange });
  if (state.reportHistory.length > 14) state.reportHistory = state.reportHistory.slice(-14);
  state.lastSummary = summary;
  state.phase = state.gameOver ? "gameover" : "summary";
  addLog(
    state, config,
    "结算完成：金币 " + (summary.coinChange >= 0 ? "+" : "") + summary.coinChange +
    "，维护费 " + summary.upkeepPaid + "/" + summary.upkeepTarget + "。",
    "night"
  );
  return summary;
}
