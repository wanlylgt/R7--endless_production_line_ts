import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { defaultState, type GameState } from "../core/state";
import {
  assetValue, creditLimit, creditAvailable, takeCredit, repayCredit,
  debtOf, loanOutstanding, loanRatePct, overdueOf, accrueCredit, cooldownLeft,
  mortgageOpen, termDaysOf
} from "../core/loans";

function fresh(): GameState {
  return defaultState();
}

/** 造一笔指定金额、指定放款日的贷款，便于测余额与逾期。 */
function withLoan(s: GameState, principal: number, day: number): GameState {
  s.creditLoans = [{ principal, day }];
  s.debt = debtOf(s, CONFIG);
  return s;
}

describe("信用贷款：额度按资产评估", () => {
  it("空资产也有保底额度（minCredit）", () => {
    const s = fresh();
    s.coins = 0;
    expect(assetValue(s, CONFIG)).toBe(0);
    expect(creditLimit(s, CONFIG)).toBe(CONFIG.balance.loan.minCredit);
  });

  it("资产越高额度越高，且不超过 maxCredit", () => {
    const s = fresh();
    s.coins = 400;
    const low = creditLimit(s, CONFIG);
    s.coins = 10000;
    const high = creditLimit(s, CONFIG);
    expect(low).toBe(200); // 400 × 50%
    expect(high).toBe(CONFIG.balance.loan.maxCredit);
    expect(high).toBeLessThanOrEqual(500);
  });

  it("库存按卖价计入资产", () => {
    const s = fresh();
    s.coins = 0;
    s.resources.steel = 10; // 卖价 8
    expect(assetValue(s, CONFIG)).toBe(80);
  });

  it("可借额度 = 额度 - 负债", () => {
    const s = fresh();
    s.coins = 400; // 额度 200
    withLoan(s, 120, s.day);
    expect(creditAvailable(s, CONFIG)).toBe(80);
  });
});

describe("信用贷款：借款与利息", () => {
  it("借款不超过可用额度，且金额进金币", () => {
    const s = fresh();
    s.coins = 0; // 额度 50
    const got = takeCredit(s, CONFIG, 999, false);
    expect(got).toBe(50);
    expect(s.coins).toBe(50);
    expect(s.debt).toBe(50);
  });

  it("借 100：1 回合后 105，2 回合后 110（5% 复利）", () => {
    const s = fresh();
    s.coins = 0;
    withLoan(s, 100, 1);
    const rate = loanRatePct(s, CONFIG);
    expect(rate).toBe(5);
    expect(loanOutstanding(s.creditLoans[0], 1, CONFIG, rate, false)).toBe(100);
    expect(loanOutstanding(s.creditLoans[0], 2, CONFIG, rate, false)).toBe(105);
    expect(loanOutstanding(s.creditLoans[0], 3, CONFIG, rate, false)).toBe(110);
  });

  it("还款按最早到期的一笔核销", () => {
    const s = fresh();
    s.creditLoans = [{ principal: 100, day: 1 }, { principal: 60, day: 5 }];
    s.coins = 120;
    const paid = repayCredit(s, CONFIG, 120);
    expect(paid).toBe(120);
    // 第 1 笔 100 结清，剩余 20 抵第 2 笔 → 60-20=40
    expect(s.creditLoans.length).toBe(1);
    expect(s.creditLoans[0].principal).toBe(40);
    expect(s.coins).toBe(0);
  });

  it("还款不会超过金币或债务", () => {
    const s = fresh();
    withLoan(s, 30, 1);
    s.coins = 10;
    expect(repayCredit(s, CONFIG, 999)).toBe(10);
    expect(s.debt).toBe(20);
  });
});

describe("信用贷款：期限与逾期", () => {
  it("10 回合内不算逾期，第 11 回合开始算", () => {
    const s = fresh();
    withLoan(s, 100, 1);
    s.day = 11; // 10 回合
    expect(overdueOf(s, CONFIG)).toBe(false);
    s.day = 12; // 11 回合
    expect(overdueOf(s, CONFIG)).toBe(true);
  });

  it("逾期后利率翻倍", () => {
    const s = fresh();
    const rate = loanRatePct(s, CONFIG);
    expect(loanOutstanding({ principal: 100, day: 1 }, 2, CONFIG, rate, true))
      .toBe(Math.round(100 * (1 + (rate * 2) / 100)));
  });

  it("逾期时信用冻结，借不到钱", () => {
    const s = fresh();
    withLoan(s, 100, 1);
    s.day = 20;
    expect(creditAvailable(s, CONFIG)).toBe(0);
    expect(takeCredit(s, CONFIG, 50, false)).toBe(0);
  });

  it("逾期超过宽限天数触发违约终局", () => {
    const s = fresh();
    const L = CONFIG.balance.loan;
    withLoan(s, 100, 1);
    s.day = 1 + L.termDays + L.overdueGraceDays + 1;
    accrueCredit(s, CONFIG);
    expect(s.gameOver).toBe(true);
  });

  it("借入当天不计息", () => {
    const s = fresh();
    withLoan(s, 100, 7);
    s.day = 7;
    expect(debtOf(s, CONFIG)).toBe(100);
  });
});

describe("信用贷款：结清冷却", () => {
  it("结清后 5 回合内不能再借", () => {
    const s = fresh();
    s.coins = 200;
    withLoan(s, 50, 1);
    expect(repayCredit(s, CONFIG, 999)).toBe(50);
    expect(s.creditLoans.length).toBe(0);
    expect(cooldownLeft(s)).toBe(5);
    expect(creditAvailable(s, CONFIG)).toBe(0);
    expect(takeCredit(s, CONFIG, 10, false)).toBe(0);
  });

  it("冷却结束后恢复可借", () => {
    const s = fresh();
    s.coins = 200;
    withLoan(s, 50, 1);
    repayCredit(s, CONFIG, 999);
    s.day = s.loanCooldownUntil;
    expect(cooldownLeft(s)).toBe(0);
    expect(creditAvailable(s, CONFIG)).toBeGreaterThan(0);
  });
});

describe("抵押贷：黑暗时代的最后一条路", () => {
  it("非黑暗时代借不到", () => {
    const s = fresh();
    s.coins = 0;
    s.eraAge = "normal";
    expect(mortgageOpen(s)).toBe(false);
    expect(takeCredit(s, CONFIG, 10, false, "mortgage")).toBe(0);
  });

  it("黑暗时代可借，额度是普通额度的 2 倍", () => {
    const s = fresh();
    s.coins = 400; // 普通额度 200
    s.eraAge = "dark";
    expect(mortgageOpen(s)).toBe(true);
    expect(creditLimit(s, CONFIG, "mortgage")).toBe(400);
  });

  it("期限 15 回合，利率 10%/回合（不打折）", () => {
    expect(termDaysOf({ principal: 100, day: 1, kind: "mortgage" }, CONFIG)).toBe(15);
    expect(termDaysOf({ principal: 100, day: 1 }, CONFIG)).toBe(10);
    // 第 1 回合就按 10% 计，没有前期低息
    expect(loanOutstanding({ principal: 100, day: 1, kind: "mortgage" }, 2, CONFIG, 5, false)).toBe(110);
    expect(loanOutstanding({ principal: 100, day: 1, kind: "mortgage" }, 3, CONFIG, 5, false)).toBe(121);
  });

  it("抵押贷不吃减利率科技（固定 10%）", () => {
    const s = fresh();
    s.unlockedTechs = ["loanDiscount"];
    // 普通贷会因科技降低，抵押贷不受影响
    const mortgage = loanOutstanding({ principal: 100, day: 1, kind: "mortgage" }, 2, CONFIG, loanRatePct(s, CONFIG), false);
    expect(mortgage).toBe(110);
  });
});

