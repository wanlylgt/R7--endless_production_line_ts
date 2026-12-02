// 经营评分：胜利的唯一判据。
// 设计口径（休闲向）：
//   1. 所有加分都挂在玩家本来就会做的动作上（建、研、交单、合并、解锁区域、过好一天），不新增操作；
//   2. 只加不减——拆建筑、停用、破产都不扣分，避免"惩罚叠加"让休闲玩家挫败；
//   3. 每跨过 25/50/75% 记一条进度日志，其余不刷屏（HUD 常驻显示分数）。
import type { GameState } from "./state";
import type { Config } from "./config";
import { addLog } from "./util";
import { ageOfState } from "./ages";

export type ScoreKey = "facility" | "tech" | "order" | "union" | "region" | "nightGood" | "achievement";

/** 评分百分比加成：贸易站 +3%/座，联合体格子 +2%/格，封顶 60%。 */
export function scoreBonusPct(state: GameState, config: Config): number {
  const S = config.scoreBonus;
  let pct = 0;
  const facilities = Object.keys(state.facilities || {}).map(k => state.facilities[k]);
  for (const f of facilities) {
    if (!f) continue;
    if (f.key === "trade") pct += S.perTradePct;
    if (f.union) pct += S.perUnionCellPct;
  }
  return Math.min(S.capPct, pct);
}

/** 加一次分，返回实际增量（未配置或非法参数返回 0）。百分比加成在入账时结算。 */
export function addScore(state: GameState, config: Config, key: ScoreKey, times = 1): number {
  const per = (config.scoreValues as unknown as Record<string, number>)[key];
  if (!per || per <= 0 || times <= 0) return 0;
  return addScoreFlat(state, config, per * times);
}

/**
 * 直接加一笔固定分（订单按档位、设施升级、事件奖励都走这里）。
 * 与 addScore 共用同一套百分比加成与 25/50/75% 进度日志，避免两套口径漂移。
 */
export function addScoreFlat(state: GameState, config: Config, amount: number): number {
  if (!amount || amount <= 0) return 0;
  const bonus = scoreBonusPct(state, config);
  // 时代兴衰：黑暗 ×75% / 普通 ×100% / 光明 ×125%，只作用于「这一次新入账的分」。
  const agePct = (config.ages?.multPct as unknown as Record<string, number> | undefined)?.[ageOfState(state, config)] || 100;
  const gain = Math.round(amount * (1 + bonus / 100) * (agePct / 100));
  const before = state.score || 0;
  const target = config.victoryScore;
  state.score = before + gain;
  if (target > 0) {
    const marks = [0.25, 0.5, 0.75].map(p => Math.ceil(target * p));
    for (const mark of marks) {
      if (before < mark && state.score >= mark && (state.scoreNotice || 0) < mark) {
        state.scoreNotice = mark;
        addLog(
          state, config,
          "经营评分达到 " + state.score + "/" + target + "，距离结算胜利还差 " + Math.max(0, target - state.score) + " 分。",
          "tech"
        );
      }
    }
  }
  return gain;
}

/** 只读：当前评分（老存档没有该字段时按 0）。 */
export function currentScore(state: GameState): number {
  return state.score || 0;
}
