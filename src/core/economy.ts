// 阶段 3A：维护费、自动贷款、自动还债、破产判定，不碰 DOM。
// 与 legacy settleNight 中经济段 + takeLoan + repayDebt 等价。
import type { GameState } from "./state";
import type { Config } from "./config";
import type { ActiveFacility } from "./production";
import { facilityDef, effectiveUpkeep, totalUpkeepReduction } from "./facility";
import { techEffect, talentEffect } from "./effects";
import { addLog } from "./util";

export interface EconomySummary {
  upkeepTarget: number;
  upkeepPaid: number;
  unpaid: number;
  loans: string[];
  repay: number;
  disabled: string[];
  gameOver: boolean;
}

export function takeLoan(state: GameState, config: Config, auto: boolean, summary: { loans: string[] } | null): boolean {
  const L = config.balance.loan;
  if (state.loansToday >= L.maxPerDay) {
    if (!auto) addLog(state, config, "本回合贷款次数已用完。", "warn");
    return false;
  }
  const interest = Math.max(0, L.interest - techEffect(state, config, "loanInterestReduce") - talentEffect(state, "loanInterestReduce"));
  if (state.debt + L.amount + interest > L.maxDebt + techEffect(state, config, "maxDebtBonus")) {
    if (!auto) addLog(state, config, "债务上限已满，无法继续贷款。", "warn");
    return false;
  }
  state.coins += L.amount;
  state.debt += L.amount + interest;
  state.loansToday += 1;
  state.loansTotal = (state.loansTotal || 0) + 1;
  const text = (auto ? "自动" : "手动") + "贷款 +" + L.amount + " 金币，债务 +" + (L.amount + interest);
  addLog(state, config, text, "money");
  if (summary) summary.loans.push(text);
  return true;
}

export function repayDebt(state: GameState, config: Config, amount: number, auto: boolean): number {
  const pay = Math.min(amount + techEffect(state, config, "repayBonus"), state.debt, state.coins);
  if (pay <= 0) return 0;
  state.coins -= pay;
  state.debt -= pay;
  addLog(state, config, (auto ? "自动" : "手动") + "还债 " + pay + " 金币。", "money");
  return pay;
}

export function endDayEconomy(state: GameState, config: Config, active: ActiveFacility[]): EconomySummary {
  const B = config.balance;
  const summary: EconomySummary = {
    upkeepTarget: 0, upkeepPaid: 0, unpaid: 0,
    loans: [], repay: 0, disabled: [], gameOver: false
  };

  const growth = Math.min(
    config.endless.upkeepGrowthCap,
    Math.floor((state.day - 1) / B.upkeepGrowthEveryDays) * B.upkeepGrowthAmount
  );
  const facilityUpkeep = active.reduce((sum, item) => sum + effectiveUpkeep(config, item.facility), 0);
  // 天赋减免只作用于设施维护部分，时代附加维护不减免；下限 0。
  const upkeep = Math.max(0, facilityUpkeep - totalUpkeepReduction(state)) + growth;
  summary.upkeepTarget = upkeep;

  if (state.coins >= upkeep) {
    state.coins -= upkeep;
    summary.upkeepPaid = upkeep;
    state.unpaidDays = 0;
  } else {
    if (B.loan.autoWhenCannotPay) takeLoan(state, config, true, summary);
    if (state.coins >= upkeep) {
      state.coins -= upkeep;
      summary.upkeepPaid = upkeep;
      state.unpaidDays = 0;
    } else {
      const paid = state.coins;
      state.coins = 0;
      summary.upkeepPaid = paid;
      summary.unpaid = upkeep - paid;
      state.unpaidDays = paid === 0 ? state.unpaidDays + 1 : 0;

      const candidates = active.slice().sort((a, b) => {
        // 按「实际维护费」排序（含器物减免），否则带减维护器物的建筑会被优先停掉。
        return effectiveUpkeep(config, b.facility) - effectiveUpkeep(config, a.facility);
      });
      const count = Math.min(candidates.length, Math.max(1, Math.ceil(summary.unpaid / B.disabledPerDeficit)));
      for (let i = 0; i < count; i++) {
        candidates[i].facility.disabledOnDay = state.day + 1;
        summary.disabled.push(candidates[i].tile.name + "·" + facilityDef(config, candidates[i].facility.key)!.name);
      }
      if (state.unpaidDays >= B.bankruptcyUnpaidDays) {
        state.gameOver = true;
        summary.gameOver = true;
        addLog(state, config, "连续 " + state.unpaidDays + " 回合完全无法支付维护费，产线破产。", "bad");
      }
    }
  }

  if (!state.gameOver && state.debt > 0 && state.coins > 0 && summary.loans.length === 0) {
    summary.repay = repayDebt(state, config, B.debtRepayPerDay, true);
  }

  return summary;
}
