import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { newGame } from "../core/turn";
import { expectScoreAt, ageOf, ageMultiplier, refreshEraAge, progressRatio } from "../core/ages";
import { addScore, addScoreFlat } from "../core/score";

describe("时代兴衰：预期曲线", () => {
  it("锚点上是精确值（锚点允许小数回合）", () => {
    expect(expectScoreAt(CONFIG, 1)).toBe(0);
    expect(expectScoreAt(CONFIG, 18.5)).toBe(320);
    expect(expectScoreAt(CONFIG, 50.4)).toBe(1250);
    expect(expectScoreAt(CONFIG, 100.3)).toBe(3050);
    expect(expectScoreAt(CONFIG, 150)).toBe(5000);
  });

  it("锚点之间线性插值：9.75 回合 = 开荒段中点 160", () => {
    expect(expectScoreAt(CONFIG, 9.75)).toBeCloseTo(160, 5);
  });

  it("发展速度不均：各段斜率互不相同", () => {
    const c = CONFIG.ages.curve;
    const slopes = [];
    for (let i = 1; i < c.length; i++) {
      slopes.push((c[i].score - c[i - 1].score) / (c[i].day - c[i - 1].day));
    }
    const uniq = new Set(slopes.map(v => v.toFixed(2)));
    expect(uniq.size).toBe(slopes.length);
    // 扩张段（3050-1250 / 100.3-50.4）最快
    expect(slopes[2]).toBeGreaterThan(slopes[0]);
  });

  it("曲线两端不外推：第 1 回合为 0，超过 150 回合按末锚点", () => {
    expect(expectScoreAt(CONFIG, 0)).toBe(0);
    expect(expectScoreAt(CONFIG, 400)).toBe(5000);
  });
});

describe("时代兴衰：判定", () => {
  it("正好踩在基准线上是普通时代", () => {
    expect(ageOf(CONFIG, 1250, 50)).toBe("normal");
    expect(progressRatio(1250, expectScoreAt(CONFIG, 50))).toBeGreaterThan(0.99);
  });

  it("落后 15% 以上进入黑暗时代", () => {
    // 50.4 回合基准 1250，0.8 倍 = 1000
    expect(ageOf(CONFIG, 1000, 50)).toBe("dark");
    expect(ageOf(CONFIG, 1050, 50)).toBe("dark"); // 0.848 倍，刚好低于 0.85
  });

  it("超前 15% 以上进入光明时代", () => {
    expect(ageOf(CONFIG, 1440, 50)).toBe("light"); // 1.152 倍
    expect(ageOf(CONFIG, 1250, 50)).toBe("normal");
  });

  it("开局 0 分也是普通时代（预期为 0 时比值按 1 处理，不会误判光明）", () => {
    expect(ageOf(CONFIG, 0, 1)).toBe("normal");
    expect(progressRatio(0, 0)).toBe(1);
  });

  it("倍率：黑暗 0.75 / 普通 1 / 光明 1.25", () => {
    expect(ageMultiplier(CONFIG, "dark")).toBe(0.75);
    expect(ageMultiplier(CONFIG, "normal")).toBe(1);
    expect(ageMultiplier(CONFIG, "light")).toBe(1.25);
  });
});

describe("时代兴衰：只影响之后新得的分", () => {
  it("黑暗时代建一座设施只得 75%（30 → 23）", () => {
    const s = newGame(CONFIG);
    s.day = 50;
    s.score = 900; // 0.72 倍，黑暗
    expect(s.eraAge).toBe("normal"); // 还没结算，字段是旧值
    const gain = addScore(s, CONFIG, "facility");
    expect(gain).toBe(23);
    expect(s.score).toBe(923);
  });

  it("光明时代建一座设施得 125%（30 → 38）", () => {
    const s = newGame(CONFIG);
    s.day = 50;
    s.score = 1600; // 1.28 倍，光明
    expect(addScore(s, CONFIG, "facility")).toBe(38);
  });

  it("普通时代不变（30 → 30）", () => {
    const s = newGame(CONFIG);
    s.day = 50;
    s.score = 1250;
    expect(addScore(s, CONFIG, "facility")).toBe(30);
  });

  it("已入账的分数不回滚：切换时代不改动 state.score 的存量", () => {
    const s = newGame(CONFIG);
    s.day = 50;
    s.score = 500;
    const before = s.score;
    const shift = refreshEraAge(s, CONFIG);
    expect(shift.to).toBe("dark");
    expect(shift.changed).toBe(true);
    expect(s.score).toBe(before);
  });

  it("固定分（订单/升级）同样吃时代倍率", () => {
    const s = newGame(CONFIG);
    s.day = 50;
    s.score = 900;
    expect(addScoreFlat(s, CONFIG, 100)).toBe(75);
  });

  it("时代倍率与贸易站/联合体加成叠乘", () => {
    const s = newGame(CONFIG);
    s.day = 50;
    s.score = 900; // 黑暗 0.75
    // 造 3 座贸易站 +30%
    let n = 0;
    for (let y = 0; y < s.map.height && n < 3; y++) {
      for (let x = 0; x < s.map.width && n < 3; x++) {
        const id = "c" + x + "_" + y;
        if (s.facilities[id]) continue;
        s.facilities[id] = {
          key: "trade", card: { id: "t" + n, key: "trade", day: 1 }, slots: [], level: 1,
          equipped: [], equippedCards: [], lastOutput: null, disabledOnDay: null,
          fatigue: 0, fatigueRes: null, union: 0
        };
        n++;
      }
    }
    const gain = addScoreFlat(s, CONFIG, 100);
    // 3 座贸易站 = +9%，再乘黑暗 0.75：100 × 1.09 × 0.75 = 81.75 → 82
    expect(gain).toBe(82);
  });
});
