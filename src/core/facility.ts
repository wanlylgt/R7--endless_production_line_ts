// 阶段 3A-3C：设施产出 / 器物加成 / 维护费 / 市场卖价 / computeOutputs（完整版）。
// 与 legacy 同名函数等价，包含地力疲劳、旱灾、垄断 / 奇观加成。
import type { GameState, FacilityState } from "./state";
import type { Config } from "./config";
import { getTile, type TileView } from "./tile";
import { techEffect, talentEffect } from "./effects";
import {
  facilityDef, attachmentList, facilityOutputs,
  type FacilityDef, type AttachmentDef, type TileModifier
} from "./defs";
import { fatigueInfo } from "./fatigue";
import { applyUnionAndWonderBonus } from "./monopoly";
import { activePolicy } from "./policy";

export { facilityDef, facilityOutputs };

function tileModifier(tile: TileView | null, key: string): TileModifier | null {
  return tile && tile.modifiers && tile.modifiers[key] ? tile.modifiers[key] : null;
}

export function effectiveOutputs(config: Config, tile: TileView | null, key: string, level: number): Record<string, number> {
  const def = facilityDef(config, key);
  if (!def) return {};
  const mod = tileModifier(tile, key);
  const outputs = facilityOutputs(def, level);
  const result: Record<string, number> = {};
  Object.keys(outputs).forEach(res => {
    const base = outputs[res];
    const mult = mod && typeof mod.mult === "number" ? mod.mult : 1;
    const flat = mod && mod.flat && typeof mod.flat[res] === "number" ? mod.flat[res] : 0;
    result[res] = Math.max(1, Math.floor(base * mult + flat));
  });
  return result;
}

export function attachmentEffects(config: Config, facility: FacilityState): Record<string, number> {
  const bonus: Record<string, number> = {};
  const def = facilityDef(config, facility.key);
  if (!def) return bonus;
  const outs = facilityOutputs(def, facility.level);
  const attachments = attachmentList(config);
  (facility.equipped || []).forEach(attId => {
    const a = attachments.find(x => x.id === attId);
    if (!a || !a.effect) return;
    const flat = a.effect.flat;
    const all = a.effect.allOutputs;
    if (flat) Object.keys(flat).forEach(res => {
      // 只对该设施本来就产的资源加：一个器物同时写 grain/food 时，farm 只吃 grain，kitchen 只吃 food，
      // 避免凭空造出设施原本不产的资源（化肥的跨建筑共用就靠这条）。
      if (typeof outs[res] !== "number") return;
      bonus[res] = (bonus[res] || 0) + flat[res];
    });
    if (all) Object.keys(outs).forEach(res => { bonus[res] = (bonus[res] || 0) + all; });
  });
  return bonus;
}

export function effectiveUpkeep(config: Config, facility: FacilityState): number {
  const def = facilityDef(config, facility.key);
  let up = def ? (def.upkeep || 0) : 0;
  const attachments = attachmentList(config);
  (facility.equipped || []).forEach(attId => {
    const a = attachments.find(x => x.id === attId);
    if (a && a.effect && typeof a.effect.upkeep === "number") up += a.effect.upkeep;
  });
  return Math.max(0, up);
}

export function totalUpkeepReduction(state: GameState): number {
  return Math.min(5, talentEffect(state, "upkeepReduce"));
}

export function marketSellPrice(state: GameState, config: Config, key: string): number {
  const prices = config.market.prices as unknown as Record<string, number>;
  const sellPrices = config.market.sellPrices as unknown as Record<string, number>;
  const buy = prices[key] || 0;
  const base = sellPrices[key];
  if (!buy || !base) return 0;
  // 「市集制度 / 商业行会」的卖出加成只作用于加工品与商品，不作用于原料。
  // 原因：加成是每单位固定 +N，而加工是 4→2，若原料也吃加成，就会
  // 「卖 4 原料」比「卖 2 成品」更值钱，把整条加工链变成负收益。
  const raw = (config.resCategories as unknown as Record<string, { res: readonly string[] }>).raw;
  const isRaw = (raw?.res || []).indexOf(key) >= 0;
  const bonus = isRaw ? 0 : techEffect(state, config, "sellBonus") + talentEffect(state, "sellBonus");
  return Math.min(buy, base + bonus);
}

export function producedResourceMap(state: GameState, config: Config): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  Object.keys(state.facilities).forEach(cellId => {
    const tile = getTile(state, cellId);
    const f = state.facilities[cellId];
    if (!tile || !f) return;
    const def = facilityDef(config, f.key);
    if (!def) return;
    if (def.sellGoods) {
      def.sellGoods.forEach(res => { out[res] = true; });
      return;
    }
    Object.keys(facilityOutputs(def, f.level || 1)).forEach(res => { out[res] = true; });
  });
  return out;
}

export function unionTierOf(def: FacilityDef, facility: FacilityState | { union?: number }): { outputs: Record<string, number>; inputs?: Record<string, number> } | null {
  const u = (facility as { union?: number }).union || 0;
  if (!u || !def.unionTiers) return null;
  return def.unionTiers[String(u)] || null;
}

export function computeOutputs(state: GameState, config: Config, tile: TileView | null, facility: FacilityState): Record<string, number> {
  const def = facilityDef(config, facility.key);
  if (!def) return {};
  // 贸易站走「固定收益」模型：monopoly「商路开通」的 tradeBonus 直接加在金币产出上。
  const tradeBonus = facility.key === "trade" ? techEffect(state, config, "tradeBonus") : 0;
  // 联合体专属配方优先（贸易站 2×2 / 3×3）；固定档位不受 tradeBonus 影响，保证 +10 / +20 口径稳定。
  const tier = unionTierOf(def, facility);
  if (tier) {
    // 联合体固定档位不吃 techBonus，但器物（如官盐引给贸易站 +2 金币）照常叠加。
    const out = Object.assign({}, tier.outputs);
    const tierAtt = attachmentEffects(config, facility);
    Object.keys(tierAtt).forEach(res => { out[res] = (out[res] || 0) + tierAtt[res]; });
    return out;
  }
  if (def.sellGoods) {
    const out: Record<string, number> = {};
    const sellGoods = def.sellGoods;
    const buyPrices = config.market.prices as unknown as Record<string, number>;
    (facility.slots || []).forEach(s => {
      if (s.resource && sellGoods.indexOf(s.resource) >= 0) {
        const base = marketSellPrice(state, config, s.resource);
        const extra = (def.premium || 0) + techEffect(state, config, "tradeBonus");
        // 结算价不得触及市场买价，堵住「市场买入 → 贸易站卖出」的无成本套利
        const buy = buyPrices[s.resource] || 0;
        const price = buy > 0 ? Math.min(base + extra, buy - 1) : base + extra;
        out.coin = (out.coin || 0) + Math.max(0, price);
      }
    });
    return out;
  }
  const outputs = effectiveOutputs(config, tile, facility.key, facility.level);
  if (tradeBonus) outputs.coin = (outputs.coin || 0) + tradeBonus;
  const att = attachmentEffects(config, facility);
  Object.keys(att).forEach(res => { outputs[res] = (outputs[res] || 0) + att[res]; });
  const fi = fatigueInfo(state, config, tile, facility);
  if (fi && facility.fatigueRes === fi.res) {
    const over = Math.max(0, (facility.fatigue || 0) - fi.threshold + 1);
    if (over > 0) outputs[fi.res] = Math.max(1, (outputs[fi.res] || 0) - over);
  }
  if (state.drought && state.drought.until >= state.day && state.drought.key === facility.key) {
    Object.keys(outputs).forEach(res => { outputs[res] = Math.max(1, outputs[res] - 1); });
  }
  applyUnionAndWonderBonus(state, config, facility, def, outputs);
  // 时代政策（农业）：只对采集粮食 / 纤维的两类农业设施生效，不影响加工链。
  const pol = activePolicy(state);
  if (pol && pol.farmBonus) {
    if (facility.key === "farm" && typeof outputs.grain === "number") outputs.grain += pol.farmBonus;
    if (facility.key === "hempField" && typeof outputs.fiber === "number") outputs.fiber += pol.farmBonus;
  }
  return outputs;
}

// 仅类型引用，避免 FacilityDef 被 tree-shake 误判为未用。
export type { FacilityDef, AttachmentDef, TileModifier };
