import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { defaultState, type GameState } from "../core/state";
import { addScore, scoreBonusPct } from "../core/score";
import { settleNight } from "../core/settlement";
import { newGame } from "../core/turn";
import { buildFacility } from "../core/cards";
import { getTile } from "../core/tile";
import { facilityDef } from "../core/defs";

function fresh(): GameState {
  const s = defaultState();
  s.phase = "day";
  return s;
}

const FAC8 = {
  "c1_1": {} as never, "c2_2": {} as never, "c3_3": {} as never, "c4_4": {} as never,
  "c5_5": {} as never, "c6_6": {} as never, "c7_7": {} as never, "c8_8": {} as never
};

describe("评分：分值与累计", () => {
  it("各来源按配置加分", () => {
    const s = fresh();
    expect(addScore(s, CONFIG, "facility")).toBe(CONFIG.scoreValues.facility);
    expect(addScore(s, CONFIG, "tech")).toBe(CONFIG.scoreValues.tech);
    expect(addScore(s, CONFIG, "order")).toBe(CONFIG.scoreValues.order);
    expect(addScore(s, CONFIG, "union")).toBe(CONFIG.scoreValues.union);
    expect(addScore(s, CONFIG, "region")).toBe(CONFIG.scoreValues.region);
    expect(addScore(s, CONFIG, "nightGood")).toBe(CONFIG.scoreValues.nightGood);
    expect(s.score).toBe(
      CONFIG.scoreValues.facility + CONFIG.scoreValues.tech + CONFIG.scoreValues.order +
      CONFIG.scoreValues.union + CONFIG.scoreValues.region + CONFIG.scoreValues.nightGood
    );
  });

  it("跨过 25% 时记一条进度日志，只记一次", () => {    const s = fresh();
    const mark = Math.ceil(CONFIG.victoryScore * 0.25);
    s.score = mark - CONFIG.scoreValues.tech;
    const logsBefore = s.logs.length;
    addScore(s, CONFIG, "tech");
    expect(s.logs.length).toBe(logsBefore + 1);
    expect(s.scoreNotice).toBe(mark);
    addScore(s, CONFIG, "tech");
    expect(s.logs.length).toBe(logsBefore + 1); // 同档不重复刷
  });
});

describe("胜利：评分达标即刻结算", () => {
  it("没有回合上限：熬到很深也不判胜、不弹「还差多少分」的批注", () => {
    const s = fresh();
    s.day = 400;
    s.coins = 50;
    s.facilities = {};
    s.unlockedTechs = [];
    s.logs = [];
    settleNight(s, CONFIG, () => 0.99);
    expect(s.victory).toBeFalsy();
    expect(s.gameOver).toBeFalsy();
    const logs = JSON.stringify(s.logs);
    expect(logs).not.toContain("还差");
  });

  it("评分刚好达标（早于第 150 回合）→ 立即判胜利", () => {
    const s = fresh();
    s.day = 80;
    s.coins = 500;
    s.facilities = FAC8;
    s.score = CONFIG.victoryScore;
    settleNight(s, CONFIG, () => 0.99);
    expect(s.victory).toBe(true);
    expect(s.gameOver).toBe(true);
    expect(s.victoryPts).toBeGreaterThanOrEqual(1);
    expect(["大业功成", "工业帝国", "无债巨富"]).toContain(s.ending);
  });

  it("差 1 分（计入当夜 +2）不判胜利", () => {
    const s = fresh();
    s.day = 140;
    s.coins = 500;
    s.facilities = FAC8;
    s.score = CONFIG.victoryScore - 12; // 当夜良好夜晚 +10 也还差 2 分
    settleNight(s, CONFIG, () => 0.99);
    expect(s.victory).toBeFalsy();
  });

  it("良好夜晚（无贷款 / 无停用 / 无欠缴）+2 分", () => {
    const s = fresh();
    s.day = 5;
    s.coins = 200;
    settleNight(s, CONFIG, () => 0.99);
    expect(s.score).toBeGreaterThanOrEqual(CONFIG.scoreValues.nightGood);
  });
});


describe("评分挂点：真实建造流程", () => {
  it("newGame 后建成一座设施 → +6 分，且手牌少一张", () => {
    const s = newGame(CONFIG);
    const handBefore = s.hand.length;
    let built = false;
    for (const c of s.hand) {
      const def = facilityDef(CONFIG, c.key);
      if (!def) continue;
      const wanted = (def as unknown as { tileTypes?: string[] }).tileTypes;
      for (let y = 0; y < s.map.height && !built; y++) {
        for (let x = 0; x < s.map.width && !built; x++) {
          const t = getTile(s, "c" + x + "_" + y);
          if (!t || !t.unlocked || t.facility || t.type === "ocean") continue;
          if (wanted && wanted.indexOf(t.type) < 0) continue;
          built = buildFacility(s, CONFIG, t.id, c.id);
        }
      }
      if (built) break;
    }
    expect(built).toBe(true);
    expect(s.score).toBeGreaterThanOrEqual(CONFIG.scoreValues.facility);
    expect(s.hand.length).toBe(handBefore - 1);
  });
});


describe("评分百分比加成", () => {
  it("每座贸易站 +3%、联合体格 +2%，入账时四舍五入", () => {
    const s = fresh();
    s.facilities = {
      a: { key: "trade" } as never,
      b: { key: "trade" } as never,
      c: { key: "farm", union: 1 } as never
    };
    expect(scoreBonusPct(s, CONFIG)).toBe(3 * 2 + 2);
    const before = s.score;
    const gain = addScore(s, CONFIG, "facility");
    expect(gain).toBe(Math.round(CONFIG.scoreValues.facility * 1.08));
    expect(s.score).toBe(before + gain);
  });

  it("加成封顶 60%", () => {
    const s = fresh();
    const many: Record<string, never> = {};
    for (let i = 0; i < 40; i++) (many as Record<string, { key: string }>)["k" + i] = { key: "trade" };
    s.facilities = many as never;
    expect(scoreBonusPct(s, CONFIG)).toBe(CONFIG.scoreBonus.capPct);
  });
});
