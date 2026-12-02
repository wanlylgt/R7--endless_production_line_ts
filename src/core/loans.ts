// 信用贷款：额度按剩余资产评估动态给出，逐笔计息，10 回合内必须还清。
// 与旧的「固定借 10 / 债务上限 50」不同：这里债务是 loans 数组的派生物，
// state.debt 只是缓存值（UI / 成就仍按单一数字读）。
import type { GameState, CreditLoan } from "./state";
import type { Config } from "./config";
import { addLog } from "./util";
import { techEffect } from "./effects";


type CostDef = { coin?: number } & Record<string, number>;

function sellPrices(config: Config): Record<string, number> {
  return config.market.sellPrices as unknown as Record<string, number>;
}

function facilityCosts(config: Config): Record<string, { cost?: CostDef | null }> {
  return config.facilities as unknown as Record<string, { cost?: CostDef | null }>;
}

/** 剩余资产评估：金币 + 库存按卖价 + 已建设施按建造成本折旧。 */
export function assetValue(state: GameState, config: Config): number {
  const L = config.balance.loan;
  const prices = sellPrices(config);
  let value = state.coins;

  Object.keys(state.resources).forEach(key => {
    const qty = state.resources[key] || 0;
    if (qty > 0) value += qty * (prices[key] || 0);
  });

  const defs = facilityCosts(config);
  let build = 0;
  Object.keys(state.facilities).forEach(cellId => {
    const f = state.facilities[cellId];
    const cost = defs[f.key]?.cost;
    if (!cost) return;
    let one = cost.coin || 0;
    Object.keys(cost).forEach(k => {
      if (k === "coin") return;
      one += (Number(cost[k]) || 0) * (prices[k] || 0);
    });
    build += one;
  });

  return Math.floor(value + build * (L.facilityAssetPct / 100));
}

/** 每回合利率（百分比）。科技/天赋的 loanInterestReduce 每点抵 0.5 个百分点，下限 0.2。 */
export function loanRatePct(state: GameState, config: Config): number {
  const L = config.balance.loan;
  const reduce = techEffect(state, config, "loanInterestReduce") + talentReduce(state);
  return Math.max(0.2, L.perTurnPct - reduce * 0.5);
}

function talentReduce(state: GameState): number {
  const tb = state.talentBonus as unknown as { loanInterestReduce?: number };
  return typeof tb?.loanInterestReduce === "number" ? tb.loanInterestReduce : 0;
}

/** 单笔贷款的当前应付余额（复利）。 */
export function loanOutstanding(loan: CreditLoan, day: number, config: Config, ratePct: number, overdue: boolean): number {
  const L = config.balance.loan;
  const turns = Math.max(0, day - loan.day);
  // 抵押贷固定 10%/回合（不吃科技/天赋减免），普通贷走 ratePct（含减免，逾期翻倍）。
  if (loan.kind === "mortgage") {
    return Math.round(loan.principal * Math.pow(1 + L.mortgagePct / 100, turns));
  }
  const pct = overdue ? ratePct * L.overdueRateMult : ratePct;
  return Math.round(loan.principal * Math.pow(1 + pct / 100, turns));
}

/** 这笔贷款的期限：抵押贷 15 回合，普通贷 10 回合。 */
export function termDaysOf(loan: CreditLoan, config: Config): number {
  const L = config.balance.loan;
  return loan.kind === "mortgage" ? L.mortgageTermDays : L.termDays;
}

/** 是否已有贷款逾期（最老的一笔超过期限）。 */
export function overdueOf(state: GameState, config: Config): boolean {
  return state.creditLoans.some(l => state.day - l.day > termDaysOf(l, config));
}

/** 逾期天数（按逾期最久的一笔算，0 表示未逾期）。 */
export function overdueDaysOf(state: GameState, config: Config): number {
  if (!state.creditLoans.length) return 0;
  return Math.max(0, ...state.creditLoans.map(l => state.day - l.day - termDaysOf(l, config)));
}

/** 全部贷款余额合计。 */
export function debtOf(state: GameState, config: Config): number {
  const rate = loanRatePct(state, config);
  const overdue = overdueOf(state, config);
  return state.creditLoans.reduce((sum, l) => sum + loanOutstanding(l, state.day, config, rate, overdue), 0);
}

/** 信用额度上限（随资产浮动，夹在 minCredit–maxCredit）。抵押贷额度 ×mortgageCapMult。 */
export function creditLimit(state: GameState, config: Config, kind: "normal" | "mortgage" = "normal"): number {
  const L = config.balance.loan;
  const step = Math.max(1, L.creditStep);
  const fromAssets = Math.floor((assetValue(state, config) * L.assetPct) / 100 / step) * step;
  const bonus = techEffect(state, config, "maxDebtBonus");
  const raw = Math.max(L.minCredit, fromAssets + bonus);
  const base = Math.min(L.maxCredit, raw);
  return kind === "mortgage" ? base * L.mortgageCapMult : base;
}

/** 结清后冷却剩余回合。 */
export function cooldownLeft(state: GameState): number {
  return Math.max(0, (state.loanCooldownUntil || 0) - state.day);
}

/** 还能借多少（逾期 / 冷却 / 终局时冻结为 0）。 */
export function creditAvailable(state: GameState, config: Config, kind: "normal" | "mortgage" = "normal"): number {
  if (state.gameOver) return 0;
  if (cooldownLeft(state) > 0) return 0;
  if (overdueOf(state, config)) return 0;
  return Math.max(0, creditLimit(state, config, kind) - debtOf(state, config));
}

/** 抵押贷是否可借：只有黑暗时代（用 HUD 显示的时代，所见即所得）。 */
export function mortgageOpen(state: GameState): boolean {
  if (state.gameOver) return false;
  return state.eraAge === "dark";
}

/** 借一笔。返回实际到账金额（0 表示失败）。kind=mortgage 仅黑暗时代可用。 */
export function takeCredit(
  state: GameState, config: Config, want: number, auto: boolean,
  kind: "normal" | "mortgage" = "normal"
): number {
  const L = config.balance.loan;
  if (state.gameOver) return 0;
  if (state.loansToday >= L.maxPerDay) {
    if (!auto) addLog(state, config, "本回合贷款次数已用完。", "warn");
    return 0;
  }
  if (kind === "mortgage" && !mortgageOpen(state)) {
    if (!auto) addLog(state, config, "只有黑暗时代才能办理抵押贷款。", "warn");
    return 0;
  }
  const cool = cooldownLeft(state);
  if (cool > 0) {
    if (!auto) addLog(state, config, "贷款已结清，还要 " + cool + " 回合才能再借。", "warn");
    return 0;
  }
  if (overdueOf(state, config)) {
    if (!auto) addLog(state, config, "有贷款已逾期，信用被冻结，先还清再借。", "bad");
    return 0;
  }
  const available = creditAvailable(state, config, kind);
  if (available < 1) {
    if (!auto) addLog(state, config, "信用额度已用尽，无法继续贷款。", "warn");
    return 0;
  }
  const amount = Math.max(1, Math.min(Math.floor(want), available));
  if (!auto && amount < 1) return 0;

  state.coins += amount;
  state.creditLoans.push({ principal: amount, day: state.day, kind });
  state.debt = debtOf(state, config);
  state.loansToday += 1;
  state.loansTotal = (state.loansTotal || 0) + 1;

  if (kind === "mortgage") {
    const due = state.day + L.mortgageTermDays;
    const total = loanOutstanding({ principal: amount, day: state.day, kind }, due, config, loanRatePct(state, config), false);
    addLog(state, config, "抵押贷款 +" + amount + " 金币，第 " + due + " 回合前需偿还（约 " + total +
      "）；每回合 " + L.mortgagePct + "%。", "money");
  } else {
    const due = state.day + L.termDays;
    const estimate = Math.round(amount * Math.pow(1 + loanRatePct(state, config) / 100, L.termDays));
    addLog(state, config, (auto ? "自动" : "手动") + "贷款 +" + amount + " 金币，第 " + due +
      " 回合前需偿还（约 " + estimate + "）。", "money");
  }
  return amount;
}

/** 还款：按放款日从早到晚逐笔核销，允许部分还款。返回实际支付金额。 */
export function repayCredit(state: GameState, config: Config, amount: number): number {
  const rate = loanRatePct(state, config);
  const overdue = overdueOf(state, config);
  const total = debtOf(state, config);
  let pool = Math.min(Math.floor(amount), state.coins, total);
  if (pool <= 0) return 0;
  const budget = pool;

  const ordered = state.creditLoans.slice().sort((a, b) => a.day - b.day);
  const kept: CreditLoan[] = [];
  ordered.forEach(loan => {
    if (pool <= 0) { kept.push(loan); return; }
    const bal = loanOutstanding(loan, state.day, config, rate, overdue);
    if (pool >= bal) { pool -= bal; return; }
    const rest = bal - pool;
    const nextPrincipal = Math.floor((loan.principal * rest) / bal);
    pool = 0;
    if (nextPrincipal > 0) kept.push({ principal: nextPrincipal, day: loan.day, kind: loan.kind });
  });

  const paid = budget - pool;
  const hadLoans = state.creditLoans.length > 0;
  state.creditLoans = kept;
  state.coins -= paid;
  state.debt = debtOf(state, config);
  // 全部结清 → 进入冷却，防止「借一笔立刻还、马上再借」刷额度。
  if (hadLoans && kept.length === 0 && paid > 0) {
    state.loanCooldownUntil = state.day + config.balance.loan.cooldownDays;
    addLog(state, config, "贷款已结清，" + config.balance.loan.cooldownDays + " 回合后才能再借。", "money");
  }
  return paid;
}

/**
 * 每夜计息 + 逾期判定。
 * 返回逾期天数；逾期超过宽限天数则置 gameOver（信用违约）。
 */
export function accrueCredit(state: GameState, config: Config): number {
  const L = config.balance.loan;
  if (!state.creditLoans.length) {
    state.debt = 0;
    return 0;
  }
  state.debt = debtOf(state, config);

  const overdueDays = overdueDaysOf(state, config);
  if (overdueDays > 0) {
    state.debt = debtOf(state, config);
    if (overdueDays >= L.overdueGraceDays && !state.gameOver) {
      state.gameOver = true;
      addLog(state, config, "贷款逾期 " + overdueDays + " 回合未清，资产被债权人接管，经营终止。", "bad");
    }
  }
  return overdueDays;
}
