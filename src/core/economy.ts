// 阶段 3A：维护费 + 信用贷款 + 破产判定，不碰 DOM。
// 贷款部分已换成「按资产评估给额度、10 回合内还清、逐日复利」的信用制（core/loans.ts）。
import type { GameState } from "./state";
import type { Config } from "./config";
import type { ActiveFacility } from "./production";
import { facilityDef, effectiveUpkeep, totalUpkeepReduction } from "./facility";
import { addLog } from "./util";
import {
  takeCredit, repayCredit, debtOf, creditAvailable, accrueCredit, loanRatePct
} from "./loans";

export interface EconomySummary {
  upkeepTarget: number;
  upkeepPaid: number;
  unpaid: number;
  loans: string[];
  repay: number;
  disabled: string[];
  gameOver: boolean;
}

/**
 * 借一笔贷款。
 * - manual：want 为玩家指定金额，返回实际到账。
 * - auto：只借到「刚好补上缺口」为止，避免自动借满额度。
 */
export function takeLoan(
  state: GameState, config: Config, auto: boolean,
  summary: { loans: string[] } | null, want?: number
): number {
  const amount = takeCredit(state, config, want ?? config.balance.loan.minCredit, auto);
  if (amount > 0 && summary) {
    summary.loans.push((auto ? "自动" : "手动") + "贷款 +" + amount + " 金币");
  }
  return amount;
}

/** 抵押贷（仅黑暗时代）：额度 ×2、15 回合、10%/回合。给机会，但绝不便宜。 */
export function takeMortgage(state: GameState, config: Config, want: number): number {
  return takeCredit(state, config, want, false, "mortgage");
}

export function repayDebt(state: GameState, config: Config, amount: number, auto: boolean): number {
  const pay = repayCredit(state, config, amount);
  if (pay <= 0) return 0;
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
    // 自动救急：只借差额，且受信用额度约束（额度不够就真的周转不过来）。
    if (B.loan.autoWhenCannotPay) {
      const gap = upkeep - state.coins;
      const available = creditAvailable(state, config);
      if (available > 0) takeLoan(state, config, true, summary, Math.min(gap, available));
    }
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

  // 计息：先把债务滚到当天，再处理还款。
  const overdueDays = accrueCredit(state, config);
  if (overdueDays > 0 && !state.gameOver) {
    addLog(state, config, "有贷款已逾期 " + overdueDays + " 回合，利率翻倍且信用冻结。", "bad");
  }

  if (!state.gameOver && state.debt > 0 && state.coins > 0 && summary.loans.length === 0) {
    // 逾期状态下强制把可用金币全部拿去抵债。
    // 自动还款至少跟上当日利息，否则 5%/回合 的高息会让玩家在不知情时滚成死账。
    const dailyInterest = Math.ceil((state.debt * loanRatePct(state, config)) / 100);
    const pool = overdueDays > 0 ? state.coins : Math.min(state.coins, Math.max(B.debtRepayPerDay, dailyInterest));
    summary.repay = repayDebt(state, config, pool, true);
  }

  state.debt = debtOf(state, config);
  if (state.gameOver) summary.gameOver = true;
  return summary;
}
