// 阶段 3A/3C：夜间生产（自动投料、缺料停产归还、采集产出、器物加成、地力疲劳累积/恢复），不碰 DOM。
// 与 legacy settleNight 中「active 收集 + 生产循环」等价。
import type { GameState, FacilityState } from "./state";
import type { Config } from "./config";
import { getTile, type TileView } from "./tile";
import { facilityDef, facilityOutputs, effectiveOutputs, computeOutputs, unionTierOf } from "./facility";
import { unionBlockOf } from "./monopoly";
import { fatigueInfo, fatigueRecover } from "./fatigue";
import { getRes, addRes, addTo, fmtDelta, resName, addLog } from "./util";
import { rollGem } from "./gems";

export interface ActiveFacility {
  cellId: string;
  tile: TileView;
  facility: FacilityState;
}

export interface ProductionSummary {
  produced: Record<string, number>;
  consumed: Record<string, number>;
  penalties: string[];
  skipped: string[];
}

export interface ProductionResult {
  active: ActiveFacility[];
  summary: ProductionSummary;
}

function returnAllSlots(state: GameState, facility: FacilityState): void {
  (facility.slots || []).forEach(slot => {
    if (slot.resource) {
      addRes(state, slot.resource, 1);
      slot.resource = null;
    }
  });
}

export function endDayProduction(state: GameState, config: Config, rng: () => number = Math.random): ProductionResult {
  const summary: ProductionSummary = { produced: {}, consumed: {}, penalties: [], skipped: [] };
  const active: ActiveFacility[] = [];

  Object.keys(state.facilities).forEach(cellId => {
    const tile = getTile(state, cellId);
    const f = state.facilities[cellId];
    if (!tile || !f) return;
    const def = facilityDef(config, f.key);
    if (!def) return;
    if (f.disabledOnDay === state.day) {
      summary.skipped.push(tile.name + "·" + def.name);
      returnAllSlots(state, f);
      f.disabledOnDay = null;
      fatigueRecover(config, f); // 休耕一回合恢复地力
      return;
    }
    f.disabledOnDay = null;
    active.push({ cellId, tile, facility: f });
  });

  active.forEach(item => {
    const f = item.facility;
    const def = facilityDef(config, f.key)!;
    // 联合体专属配方（贸易站 2×2 / 3×3）：固定多资源产出，不走槽位与地块修正。
    // 当前口径为「纯增强」——tier 不带 inputs 时不扣任何料；若将来某档位带 inputs 仍走备货判定。
    const tier = unionTierOf(def, f);
    if (tier) {
      // 整块只结算一次：2×2 / 3×3 的档位产出是「整个方阵合计」，不是「每座各一份」。
      // 由方块左上角（锚点格）负责结算，其余成员本回合不产出。
      const block = unionBlockOf(state, item.cellId);
      if (block && block.leadId !== item.cellId) {
        const lead = getTile(state, block.leadId);
        f.lastOutput = "由联合体（" + (lead ? lead.name : block.leadId) + "）统一结算";
        return;
      }
      const ins = tier.inputs || {};
      const lacks = Object.keys(ins).filter(k => getRes(state, k) < ins[k]);
      if (lacks.length) {
        f.lastOutput = "备货不足，未开张（缺 " + lacks.map(k => resName(config, k)).join("、") + "）";
        return;
      }
      const outs = computeOutputs(state, config, item.tile, f);
      Object.keys(ins).forEach(k => {
        addRes(state, k, -ins[k]);
        addTo(summary.consumed, k, ins[k]);
      });
      Object.keys(outs).forEach(k => {
        addRes(state, k, outs[k]);
        addTo(summary.produced, k, outs[k]);
      });
      f.lastOutput = fmtDelta(config, outs);
      return;
    }
    // 自动投料：保留已投且合法的槽；空槽按 allowed 顺序从库存补齐。
    (f.slots || []).forEach(s => {
      if (s.resource && s.allowed.indexOf(s.resource) >= 0) return;
      s.resource = null;
      for (let i = 0; i < s.allowed.length; i++) {
        const r = s.allowed[i];
        if (getRes(state, r) >= 1) {
          addRes(state, r, -1);
          s.resource = r;
          break;
        }
      }
    });
    // 外销型设施（贸易站）：有几件卖几件，不要求凑满全部槽；其它设施仍需槽位全满才开工。
    const filled = (f.slots || []).filter(s => s.resource && s.allowed.indexOf(s.resource) >= 0).length;
    const ready = def.sellGoods
      ? filled > 0
      : (f.slots || []).every(s => s.resource && s.allowed.indexOf(s.resource) >= 0);
    if (!ready) {
      returnAllSlots(state, f);
      f.lastOutput = "输入不足，未运行";
      fatigueRecover(config, f); // 停产一回合恢复地力
      return;
    }
    const outputs = computeOutputs(state, config, item.tile, f);
    const baseOuts = facilityOutputs(def, f.level);
    const tileOuts = effectiveOutputs(config, item.tile, f.key, f.level);
    const penalties: string[] = [];
    Object.keys(baseOuts).forEach(res => {
      const got = tileOuts[res] || 0;
      if (got < baseOuts[res]) penalties.push(resName(config, res) + " " + (got - baseOuts[res]));
    });
    if (penalties.length) summary.penalties.push(item.tile.name + "·" + def.name + " " + penalties.join("，"));
    f.slots.forEach(s => {
      if (s.resource) addTo(summary.consumed, s.resource, 1);
      s.resource = null;
    });
    Object.keys(outputs).forEach(res => {
      addRes(state, res, outputs[res]);
      addTo(summary.produced, res, outputs[res]);
    });
    f.lastOutput = fmtDelta(config, outputs);

    // 宝石掉落：仅采矿类设施（石矿 / 煤矿 / 铁矿），概率按联合体档位分档。
    if (rollGem(config, f.key, f.union || 0, rng)) {
      addRes(state, "gem", 1);
      addTo(summary.produced, "gem", 1);
      addLog(state, config, "💎 " + item.tile.name + "·" + def.name + " 挖到 1 颗宝石（奢侈品）。", "money");
    }

    // 地力疲劳：开荒期（1-40）新手保护完全不累积；连续采同种资源每夜 +1，
    // 换产先恢复 2 点再计；沃地阈值 8（等效累积速度减半），普通地阈值 4。
    const fat = fatigueInfo(state, config, item.tile, f);
    if (fat) {
      if (typeof f.fatigue !== "number") f.fatigue = 0;
      if (state.day >= config.fatigue.startDay) {
        if (f.fatigueRes && f.fatigueRes !== fat.res) fatigueRecover(config, f);
        f.fatigueRes = fat.res;
        f.fatigue = (f.fatigue || 0) + 1;
        if (f.fatigue >= fat.threshold) {
          summary.penalties.push(
            item.tile.name + "·" + def.name + " 地力疲劳：" + resName(config, fat.res) +
            " 产出 -1（" + f.fatigue + "/" + fat.threshold + "）"
          );
        }
      }
    }
  });

  return { active, summary };
}
