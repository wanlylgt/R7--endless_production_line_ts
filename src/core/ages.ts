// 时代兴衰：黑暗 / 普通 / 光明。
//
// 口径：不设固定分数门槛，而是拿「当前评分」对比「该回合的预期评分」。
// 预期评分由 config.ages.curve 分段线性插值得到——锚点可以是小数回合、间隔也不均匀，
// 用来表达「开荒慢、扩张快、垄断期趋缓」这种发展速度不均。
//
// 玩家当前评分 / 预期评分：
//   < darkBelow  → 黑暗时代，之后新得的分 ×75%
//   ≥ lightAbove → 光明时代，之后新得的分 ×125%
//   其余         → 普通时代 ×100%
//
// 只影响「之后新获得的分」：已入账的分数不回滚，避免读档或时代切换时分数跳变。
import type { GameState } from "./state";
import type { Config } from "./config";

export type EraAge = "dark" | "normal" | "light";

interface Anchor {
  day: number;
  score: number;
}

/** 取配置里的锚点曲线（按 day 升序）。 */
function curveOf(config: Config): readonly Anchor[] {
  return (config.ages?.curve || []) as readonly Anchor[];
}

/**
 * 第 day 回合的预期累计评分。day 可带小数。
 * 曲线两端：早于首锚点按 0，晚于末锚点按末锚点（不外推，防止后期分数把比例顶到无穷）。
 */
export function expectScoreAt(config: Config, day: number): number {
  const curve = curveOf(config);
  if (!curve.length) return 0;
  if (!(day > curve[0].day)) return curve[0].score;
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1];
    const b = curve[i];
    if (day <= b.day) {
      const span = b.day - a.day;
      if (span <= 0) return b.score;
      const t = (day - a.day) / span;
      return a.score + (b.score - a.score) * t;
    }
  }
  return curve[curve.length - 1].score;
}

/** 评分相对预期曲线的比值（预期为 0 时返回 1，即刚开局的普通时代）。 */
export function progressRatio(score: number, expect: number): number {
  if (!(expect > 0)) return 1;
  return Math.max(0, score) / expect;
}

/** 按「分数 + 回合」判定时代。开局宽限期内一律普通时代。 */
export function ageOf(config: Config, score: number, day: number): EraAge {
  const A = config.ages;
  const grace = typeof A.graceDays === "number" ? A.graceDays : 0;
  if (day <= grace) return "normal";
  const ratio = progressRatio(score || 0, expectScoreAt(config, day));
  if (ratio < A.darkBelow) return "dark";
  if (ratio >= A.lightAbove) return "light";
  return "normal";
}

/** 当前存档的时代（供渲染与日志使用）。 */
export function ageOfState(state: GameState, config: Config): EraAge {
  return ageOf(config, state.score || 0, state.day);
}

/** 时代倍率：0.75 / 1 / 1.25。 */
export function ageMultiplier(config: Config, age: EraAge): number {
  const pct = (config.ages.multPct as unknown as Record<string, number>)[age];
  return typeof pct === "number" && pct > 0 ? pct / 100 : 1;
}

/** 时代中文名的 i18n 源文（渲染层再翻译）。 */
export function ageLabel(age: EraAge): string {
  return age === "dark" ? "黑暗时代" : age === "light" ? "光明时代" : "普通时代";
}

/**
 * 结算后刷新 state.eraAge，返回变化前后的时代与倍率变化（变化时才写日志，由调用方决定）。
 */
export function refreshEraAge(state: GameState, config: Config): { from: EraAge; to: EraAge; changed: boolean } {
  const prev: EraAge = (state.eraAge as EraAge) || "normal";
  const next = ageOfState(state, config);
  state.eraAge = next;
  return { from: prev, to: next, changed: prev !== next };
}
