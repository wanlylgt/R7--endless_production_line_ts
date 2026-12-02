// 阶段 3C：随机事件系统（时代判定 / 触发保底 / 效果结算 / 选项）。
// 与 legacy eraKeyOfDay / maybePrepareEvent / applyEventEffect / chooseEventOption 等价，不碰 DOM。
import type { GameState } from "./state";
import type { Config } from "./config";
import { getRes, addRes, canAfford, addLog, resName } from "./util";
import { facilityDef } from "./defs";
import { addScoreFlat } from "./score";
import { POLICY_DEFS, policyById, policyOfferedFor } from "./policy";

export interface EventOptionDef {
  label: string;
  require?: Record<string, number>;
  effect: EventEffect;
}

export interface EventEffect {
  coins?: number;
  res?: Record<string, number>;
  droughtDays?: number;
  loseMaxStock?: number;
  random?: { pct: number; effect: EventEffect }[];
  /** 交出全部宝石，换取此后每回合 = 宝石数 × 该值 的金币资助（可累加）。 */
  stipendPerGem?: number;
  /** 直接获得一张设施卡（如商人卖给你贸易站契约）。 */
  grantCard?: { key: string; count?: number };
  /** 直接获得若干件器物（进器物栏，不占手牌），如地主给的化肥 / 官府的官盐引。 */
  grantArtifact?: { key: string; count?: number };
  /** 直接加经营评分（庆典、名声这类「花钱换声望」的选项）。 */
  score?: number;
  /** 选择一项时代政策（政策事件专用）。 */
  policy?: string;
}

export interface GameEventDef {
  id: string;
  title: string;
  icon: string;
  kind: string;
  desc: string;
  /** 事件卡片插画资源 key（assets/ev_*.png），渲染在弹窗顶部横幅，不覆盖正文。 */
  art?: string;
  /** 仅当玩家拥有该设施时才进入候选池（如金钱纠纷事件需要贸易站）。 */
  requireFacility?: string;
  options: EventOptionDef[];
}

export interface PendingEvent {
  id: string;
  day: number;
}

export interface PreviewPart {
  text: string;
  tone: "gain" | "cost" | "neutral";
}

const NOTICE_EVENTS: Record<string, GameEventDef> = {
  __fatigueNotice: {
    id: "__fatigueNotice",
    title: "地力疲劳开始生效",
    icon: "🌱",
    kind: "normal",
    desc: "开荒保护期（第 1-40 回合）已结束。从今晚起，同一地块连续采集同种资源会累积地力疲劳；疲劳满时该地产出 -1。切换采集的资源、或让地块停产一回合可恢复。沃地累积更慢。",
    options: [{ label: "知道了", effect: {} }]
  }
};

export function eraKeyOfDay(config: Config, day: number): string {
  const es = config.eras;
  if (day <= es.pioneer.endDay) return "pioneer";
  if (day <= es.growth.endDay) return "growth";
  if (day <= es.expansion.endDay) return "expansion";
  return "monopoly";
}

/** 时代政策事件的前缀：id 形如 "__policy:growth"。 */
export const POLICY_EVENT_PREFIX = "__policy:";

/**
 * 时代政策三选一（第 19 / 51 / 101 回合进入新时代时弹一次）。
 * 复用事件卡 UI：desc 说明当前时代，三个选项各对应一条政策，
 * 选择结果写进 state.eraPolicy（只保留最近一次，不叠加）。
 */
export function makePolicyEvent(config: Config, eraKey: string): GameEventDef {
  const era = (config.eras as unknown as Record<string, { name: string }>)[eraKey];
  return {
    id: POLICY_EVENT_PREFIX + eraKey,
    title: "时代更替 · 政策抉择",
    icon: "📜",
    kind: "opportunity",
    desc:
      "你的事业进入了「" + (era ? era.name : eraKey) + "」。往哪边使力，这一年就按哪边的规矩走：" +
      "农业稳住粮仓，工业压低成本，商业放大订单。政策只保留最近一次选择，下次时代更替还能重选。",
    options: POLICY_DEFS.map(p => ({
      label: p.name + "（" + p.desc + "）",
      effect: { policy: p.id } as EventEffect
    }))
  };
}

/** 结算时调用：跨进新时代且还没选过政策，就弹三选一（已有事件在弹时不叠加）。 */
export function maybePreparePolicy(state: GameState, config: Config): void {
  if (state.pendingEvent) return;
  const eraKey = eraKeyOfDay(config, state.day);
  if (eraKey === "pioneer") return;
  if (policyOfferedFor(state, eraKey)) return;
  state.pendingEvent = { id: POLICY_EVENT_PREFIX + eraKey, day: state.day };
}

export function eventById(config: Config, id: string): GameEventDef | null {
  if (id.indexOf(POLICY_EVENT_PREFIX) === 0) {
    return makePolicyEvent(config, id.slice(POLICY_EVENT_PREFIX.length));
  }
  if (NOTICE_EVENTS[id]) return NOTICE_EVENTS[id];
  const visitors = (config.events as unknown as { visitors?: GameEventDef[] }).visitors || [];
  const v = visitors.find(e => e.id === id);
  if (v) return v;
  const pool = config.events.pool as unknown as Record<string, GameEventDef[]>;
  for (const eraKey in pool) {
    const ev = pool[eraKey].find(e => e.id === id);
    if (ev) return ev;
  }
  return null;
}

/** 宝石访客：身上有宝石时按权重抽一位。返回访客 id 或 null。 */
type GemVisitorCfg = {
  weights: { id: string; pct: number }[];
  minGems?: number;
  basePct?: number;
  perGemPct?: number;
  capPct?: number;
};

/** 今晚招来访客的概率（%）：宝石越多越高，8% 底 + 每颗 +12%，封顶 72%；没有宝石为 0。 */
export function gemVisitorChance(state: GameState, config: Config): number {
  const cfg = (config.events as unknown as { gemVisitors?: GemVisitorCfg }).gemVisitors;
  if (!cfg || !cfg.weights || !cfg.weights.length) return 0;
  const gems = getRes(state, "gem");
  if (gems < (cfg.minGems || 1)) return 0;
  const chance = (cfg.basePct || 0) + (cfg.perGemPct || 0) * gems;
  return Math.min(cfg.capPct === undefined ? 100 : cfg.capPct, chance);
}

export function rollGemVisitor(state: GameState, config: Config, rng: () => number = Math.random): string | null {
  const cfg = (config.events as unknown as { gemVisitors?: GemVisitorCfg }).gemVisitors;
  if (!cfg || !cfg.weights || !cfg.weights.length) return null;
  const chance = gemVisitorChance(state, config);
  if (chance <= 0) return null;
  // 先掷「今晚来不来」，再掷「来的是谁」，两次独立。
  if (rng() * 100 >= chance) return null;
  const r = rng() * 100;
  let acc = 0;
  for (let i = 0; i < cfg.weights.length; i++) {
    acc += cfg.weights[i].pct;
    if (r < acc) return cfg.weights[i].id;
  }
  return cfg.weights[cfg.weights.length - 1].id;
}

/** 结算时调用：若有宝石且没有别的待处理事件，来一位访客（每天最多一位）。 */
export function prepareGemVisitor(state: GameState, config: Config, rng: () => number = Math.random): void {
  if (state.pendingEvent) return;
  const id = rollGemVisitor(state, config, rng);
  if (!id) return;
  state.pendingEvent = { id, day: state.day };
}

/** 晚间决定是否触发事件：8% 基础概率 + 连空保底 + 每时代最少次数保底。 */
export function maybePrepareEvent(state: GameState, config: Config, rng: () => number = Math.random): void {
  // 开荒期结束的第一夜：弹一次地力疲劳提示（优先于随机事件）。
  if (!state.fatigueNoticeShown && state.day >= config.fatigue.startDay) {
    state.fatigueNoticeShown = true;
    state.pendingEvent = { id: "__fatigueNotice", day: state.day };
    return;
  }
  const eraKey = eraKeyOfDay(config, state.day);
  const era = (config.eras as unknown as Record<string, { endDay: number; minEvents: number }>)[eraKey];
  const pool = (config.events.pool as unknown as Record<string, GameEventDef[]>)[eraKey] || [];
  if (!pool.length) return;
  // 贸易站会拉高事件概率：银钱往来最容易吵起来。
  const tradeCount = Object.keys(state.facilities || {}).filter(id => {
    const f = state.facilities[id];
    return f && f.key === "trade";
  }).length;
  const tension = Math.min(config.events.tradeTensionCap, tradeCount * config.events.tradeTensionPct);
  state.eventStreak = (state.eventStreak || 0) + 1;
  const count = state.eventEraCounts[eraKey] || 0;
  const need = Math.max(0, era.minEvents - count);
  const remainingNights = Math.max(0, era.endDay - state.day);
  let trigger = rng() * 100 < config.events.chancePct + tension;
  if (!trigger && state.eventStreak >= config.events.pityStreak) trigger = true;
  if (!trigger && need > 0 && remainingNights < need) trigger = true;
  if (!trigger) return;
  const urgentFrom = (config.events as unknown as { urgentFromDay?: number }).urgentFromDay || 0;
  const usable = (list: GameEventDef[]) => list.filter(e => {
    if (e.requireFacility && !hasFacility(state, e.requireFacility)) return false;
    // 灾害类（urgent）在开荒前期不出现：新玩家刚建两座就被火烧，等于劝退。
    if (e.kind === "urgent" && state.day < urgentFrom) return false;
    return true;
  });
  const unseen = usable(pool).filter(e => state.eventSeenIds.indexOf(e.id) < 0);
  const candidates = unseen.length ? unseen : usable(pool);
  if (!candidates.length) return;
  // 有贸易站时，金钱纠纷类事件权重翻倍。
  const weighted = tradeCount > 0
    ? candidates.concat(candidates.filter(e => e.requireFacility === "trade"))
    : candidates;
  const ev = weighted[Math.floor(rng() * weighted.length)];
  if (state.eventSeenIds.indexOf(ev.id) < 0) state.eventSeenIds.push(ev.id);
  state.eventEraCounts[eraKey] = count + 1;
  state.eventStreak = 0;
  state.pendingEvent = { id: ev.id, day: state.day };
}

function hasFacility(state: GameState, key: string): boolean {
  const fs = state.facilities || {};
  return Object.keys(fs).some(id => fs[id] && fs[id].key === key);
}

/** 效果预览（结构化，交给 UI 上色；不含 DOM）。 */
export function previewEffect(config: Config, effect: EventEffect): PreviewPart[] {
  const leaf = (e: EventEffect): PreviewPart[] => {
    const lines: PreviewPart[] = [];
    if (typeof e.coins === "number") {
      lines.push({ text: (e.coins > 0 ? "+" : "") + e.coins + " 金币", tone: e.coins > 0 ? "gain" : "cost" });
    }
    if (e.res) {
      Object.keys(e.res).forEach(k => {
        const n = e.res![k];
        lines.push({ text: (n > 0 ? "+" : "") + n + " " + resName(config, k), tone: n > 0 ? "gain" : "cost" });
      });
    }
    if (typeof e.droughtDays === "number") {
      lines.push({ text: "农场产出 -1，持续 " + e.droughtDays + " 回合", tone: "cost" });
    }
    if (typeof e.loseMaxStock === "number") {
      lines.push({ text: "损失最多 " + e.loseMaxStock + " 单位最大库存资源", tone: "cost" });
    }
    if (typeof e.stipendPerGem === "number") {
      lines.push({
        text: "献上 1 颗宝石 → 此后每回合 +" + e.stipendPerGem + " 金币（可叠加）",
        tone: "gain"
      });
    }
    if (e.grantCard) {
      const fdef = facilityDef(config, e.grantCard.key);
      lines.push({ text: "获得 " + (e.grantCard.count || 1) + " 张「" + (fdef ? fdef.name : e.grantCard.key) + "」卡", tone: "gain" });
    }
    if (e.grantArtifact) {
      const adef = (config.attachments as unknown as { id: string; name: string }[]).find(a => a.id === e.grantArtifact!.key);
      lines.push({ text: "获得 " + (e.grantArtifact.count || 1) + " 件「" + (adef ? adef.name : e.grantArtifact.key) + "」器物", tone: "gain" });
    }
    if (typeof e.score === "number" && e.score !== 0) {
      lines.push({ text: "经营评分 +" + e.score, tone: "gain" });
    }
    if (e.policy) {
      const p = policyById(e.policy);
      lines.push({ text: "时代政策：" + (p ? p.name : e.policy) + "（" + (p ? p.desc : "") + "）", tone: "gain" });
    }
    return lines;
  };
  if (effect.random) {
    // pct 是累计分界（30, 100 = 30% / 70%），按下限差值还原真实概率。
    const parts: PreviewPart[] = [];
    let prev = 0;
    effect.random.forEach(b => {
      const span = Math.max(0, b.pct - prev);
      prev = b.pct;
      const txt = leaf(b.effect).map(p => p.text).join("，") || "无事";
      if (span > 0) parts.push({ text: span + "% 概率 " + txt, tone: "neutral" });
    });
    return parts.length ? parts : [{ text: "无直接影响", tone: "neutral" }];
  }
  const parts = leaf(effect);
  if (!parts.length) return [{ text: "无直接影响", tone: "neutral" }];
  return parts;
}

/** 应用事件效果：金币/资源惩罚 clamp 到 0，绝不出现负数或小数。 */
export function applyEventEffect(
  state: GameState,
  config: Config,
  effect: EventEffect,
  texts: string[],
  rng: () => number = Math.random
): void {
  let e = effect;
  if (e.random) {
    const branches = e.random;
    const r = rng() * 100;
    let acc = 0;
    let picked: EventEffect | null = null;
    for (let i = 0; i < branches.length; i++) {
      acc = branches[i].pct;
      if (r < acc) {
        picked = branches[i].effect;
        break;
      }
    }
    if (!picked) picked = branches[branches.length - 1].effect;
    e = picked;
    texts.push("（结果：" + previewEffect(config, e).map(p => p.text).join("，") + "）");
  }
  if (typeof e.coins === "number") {
    if (e.coins < 0) {
      const paid = Math.min(-e.coins, state.coins);
      state.coins -= paid;
      if (paid) texts.push("金币 -" + paid);
    } else {
      state.coins += e.coins;
      if (e.coins) texts.push("金币 +" + e.coins);
    }
  }
  if (e.res) {
    Object.keys(e.res).forEach(k => {
      const n = e.res![k];
      if (n > 0) {
        addRes(state, k, n);
        texts.push(resName(config, k) + " +" + n);
      } else {
        const lost = Math.min(-n, getRes(state, k));
        if (lost) {
          addRes(state, k, -lost);
          texts.push(resName(config, k) + " -" + lost);
        }
      }
    });
  }
  if (typeof e.droughtDays === "number") {
    state.drought = { key: "farm", until: state.day + e.droughtDays };
    texts.push("农场旱情持续至第 " + state.drought.until + " 回合");
  }
  if (typeof e.loseMaxStock === "number") {
    let bestKey: string | null = null;
    let bestVal = 0;
    Object.keys(config.start.resources).forEach(k => {
      if ((state.resources[k] || 0) > bestVal) {
        bestVal = state.resources[k] || 0;
        bestKey = k;
      }
    });
    if (bestKey) {
      const lost = Math.min(e.loseMaxStock, bestVal);
      addRes(state, bestKey, -lost);
      texts.push(resName(config, bestKey) + " -" + lost);
    }
  }
  if (typeof e.stipendPerGem === "number") {
    const gems = getRes(state, "gem");
    if (gems > 0) {
      // 一次只献 1 颗（文案写的就是「献上 1 颗」）；想多换就多来几次访客。
      addRes(state, "gem", -1);
      state.merchantStipend = (state.merchantStipend || 0) + e.stipendPerGem;
      texts.push("交出 1 颗宝石，商人此后每回合资助 " + state.merchantStipend + " 金币");
    } else {
      texts.push("你没有宝石可献");
    }
  }
  if (e.grantCard) {
    const count = e.grantCard.count || 1;
    for (let i = 0; i < count; i++) {
      state.hand.push({
        id: "ev_" + state.day + "_" + e.grantCard.key + "_" + Math.floor(rng() * 1e6).toString(36),
        key: e.grantCard.key,
        day: state.day
      });
    }
    const fdef = facilityDef(config, e.grantCard.key);
    texts.push("获得 " + count + " 张「" + (fdef ? fdef.name : e.grantCard.key) + "」卡");
    if (state.hand.length > config.handLimit) texts.push("手牌已超上限（" + config.handLimit + "）");
  }
  if (e.grantArtifact) {
    const count = e.grantArtifact.count || 1;
    const adef = (config.attachments as unknown as { id: string; name: string }[]).find(a => a.id === e.grantArtifact!.key);
    for (let i = 0; i < count; i++) state.artifacts.push(e.grantArtifact.key);
    texts.push("获得 " + count + " 件「" + (adef ? adef.name : e.grantArtifact.key) + "」，已放入器物栏");
  }
  if (typeof e.score === "number" && e.score !== 0) {
    const gain = addScoreFlat(state, config, e.score);
    if (gain) texts.push("经营评分 +" + gain);
  }
  if (e.policy) {
    const p = policyById(e.policy);
    if (p) {
      // 只保留最近一次选择：新时代的政策会覆盖旧政策，不叠加。
      state.eraPolicy = { era: eraKeyOfDay(config, state.day), id: p.id };
      texts.push("时代政策生效：" + p.name + "（" + p.desc + "）");
    }
  }
}

/**
 * 事件选项门槛归一化。legacy 配置里金币门槛写成 "coins"，而 getRes 只认 "coin"，
 * 导致旧版所有金币门槛选项永久禁用；这里在边界处把 "coins" 映射到 "coin"（不改变数值）。
 */
export function eventRequirement(require?: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  if (!require) return out;
  Object.keys(require).forEach(k => {
    const key = k === "coins" ? "coin" : k;
    out[key] = (out[key] || 0) + require[k];
  });
  return out;
}

/**
 * 选择事件选项。返回 true 表示已处理（调用方随后需要推进天数）。
 * 选项门槛不足时直接拒绝，防止脚本绕过 UI 禁用态。
 */
export function chooseEventOption(
  state: GameState,
  config: Config,
  index: number,
  rng: () => number = Math.random
): boolean {
  if (state.phase !== "event" || !state.pendingEvent) return false;
  const pending = state.pendingEvent as PendingEvent;
  const ev = eventById(config, pending.id);
  if (!ev) {
    state.pendingEvent = null;
    return true;
  }
  const opt = ev.options[index];
  if (!opt) return false;
  if (opt.require && !canAfford(state, eventRequirement(opt.require))) return false;
  const texts: string[] = [];
  if (opt.effect) applyEventEffect(state, config, opt.effect, texts, rng);
  state.eventLog.push({
    day: pending.day, title: ev.title, choice: opt.label, result: texts.join("，")
  });
  if (state.eventLog.length > 40) state.eventLog.splice(0, state.eventLog.length - 40);
  addLog(state, config, "事件「" + ev.title + "」→ " + opt.label + (texts.length ? "：" + texts.join("，") : ""), "draw");
  state.pendingEvent = null;
  return true;
}
