// 阶段 3B/3C：卡牌（每日发牌 / 建造 / 拆除 / 弃牌 / 器物装备 / 升级 / 投料）。
// 与 legacy drawDailyCards 及设施操作方法等价，不碰 DOM。
import type { GameState, FacilityState } from "./state";
import type { Config } from "./config";
import { getTile, facilityTiles } from "./tile";
import { facilityDef, attachmentList, type AttachmentDef, type FacilityDef } from "./defs";
import { makeInputSlots } from "./map";
import { getRes, addRes, canAfford, spendCost, addLog, resName } from "./util";
import { addScore, addScoreFlat } from "./score";
import { activePolicy } from "./policy";

export interface HandCard {
  id: string;
  key: string;
  day: number;
  type?: string;
}

export function attachmentDef(config: Config, id: string): AttachmentDef | undefined {
  return attachmentList(config).find(a => a.id === id);
}

export function isAttachmentCard(config: Config, card: HandCard | null | undefined): boolean {
  if (!card) return false;
  if (card.type === "attachment") return true;
  return !facilityDef(config, card.key) && !!attachmentDef(config, card.key);
}

export function cardName(config: Config, card: HandCard | null | undefined): string {
  if (!card) return "卡牌";
  if (isAttachmentCard(config, card)) {
    const a = attachmentDef(config, card.key);
    return a ? a.name : "器物卡";
  }
  const def = facilityDef(config, card.key);
  return def ? def.name : "卡牌";
}

export function attachmentDrawPool(state: GameState, config: Config): string[] {
  return (state.unlockedAttachments || []).filter(id => !!attachmentDef(config, id));
}

/** 固定牌表 + 科技条件牌，过滤未解锁设施。 */
export function dailyDrawByEra(state: GameState, config: Config, era: string, day: number): string[] {
  const deck = (config.decks as unknown as Record<string, {
    hands: readonly (readonly string[])[];
    conditional: readonly { tech: string; eras?: readonly string[]; cards: readonly string[] }[];
  }>)[era] || config.decks.stone;
  const base = (deck.hands[(day - 1) % deck.hands.length] || []).slice() as string[];
  deck.conditional.forEach(rule => {
    const eraOk = !rule.eras || rule.eras.indexOf(era) >= 0;
    if (eraOk && state.unlockedTechs.indexOf(rule.tech) >= 0) base.push(...rule.cards);
  });
  return base.filter(key => {
    const def = facilityDef(config, key);
    if (!def) return false;
    if (def.unlockedBy && state.unlockedTechs.indexOf(def.unlockedBy) < 0) return false;
    // 贸易站不再长期靠发牌供给：只有前 freeDays 回合按固定牌表给，之后只能靠商人或小概率补发。
    if (key === "trade" && day > config.cards.tradeFreeDays) return false;
    return true;
  });
}

export function drawDailyCards(state: GameState, config: Config, rng: () => number = Math.random): void {
  const keys = dailyDrawByEra(state, config, state.era, state.day);
  const space = Math.max(0, config.handLimit - state.hand.length);
  const take = Math.min(keys.length, space);
  for (let i = 0; i < take; i++) {
    // 序号保证唯一：同一天二次发牌（无尽模式开局、读档补发）也不会撞 id。
    state.cardSeq = (state.cardSeq || 0) + 1;
    state.hand.push({ id: "c_" + state.day + "_" + state.cardSeq + "_" + keys[i], key: keys[i], day: state.day });
  }
  if (keys.length > take) {
    addLog(state, config, "手牌已满，本回合少发 " + (keys.length - take) + " 张。", "warn");
  }
  // 器物/书籍：科技把它们放进抽牌池，抽到直接进「器物栏」（不占手牌 10 个位置）。
  const pool = attachmentDrawPool(state, config);
  let extra = 0;
  if (pool.length && rng() * 100 < config.cards.attachmentChancePct) {
    const attId = pool[Math.floor(rng() * pool.length)];
    state.artifacts.push(attId);
    extra = 1;
    addLog(state, config, "获得器物/书籍「" + cardName(config, { id: "", key: attId, day: state.day, type: "attachment" }) + "」，已放入器物栏。", "draw");
  }
  // 稀有设施补发：贸易站过了保护期后只按小概率出现（主要来源改为商人）。
  let rare = 0;
  if (state.day > config.cards.tradeFreeDays && state.hand.length < config.handLimit && rng() * 100 < config.cards.tradeDrawPct) {
    state.hand.push({
      id: "r_" + state.day + "_trade_" + Math.floor(rng() * 1e6).toString(36),
      key: "trade",
      day: state.day
    });
    rare = 1;
    addLog(state, config, "路过的商队塞给你一张「贸易站」契约（小概率补发）。", "draw");
  }
  addLog(
    state, config,
    "第 " + state.day + " 回合发牌 " + take + " 张设施卡" + (extra ? " + 1 张器物卡" : "") + (rare ? " + 1 张贸易站" : "") + "。",
    "draw"
  );
}

export function buildFacility(state: GameState, config: Config, tileId: string, cardId: string): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  const tile = getTile(state, tileId);
  const card = state.hand.find(c => c.id === cardId);
  if (!tile || !card || isAttachmentCard(config, card)) return false;
  const def = facilityDef(config, card.key);
  if (!def) return false;
  if (tile.type === "ocean") {
    addLog(state, config, "海洋区域无法建造设施。", "warn");
    return false;
  }
  if (!tile.unlocked) {
    addLog(state, config, tile.name + " 尚未解锁（🔒）。", "warn");
    return false;
  }
  if (tile.facility) {
    addLog(state, config, tile.name + " 已有设施，不能重复建造。", "warn");
    return false;
  }
  if (def.tileTypes && def.tileTypes.indexOf(tile.type) < 0) {
    addLog(state, config, def.name + " 不能建在" + (config.tileTypes as unknown as Record<string, { name: string }>)[tile.type].name + "上。", "warn");
    return false;
  }
  state.facilities[tileId] = {
    key: card.key,
    card: { id: card.id, key: card.key, day: card.day },
    slots: makeInputSlots(card.key),
    level: 1,
    equipped: [],
    equippedCards: [],
    lastOutput: null,
    disabledOnDay: null,
    fatigue: 0,
    fatigueRes: null,
    union: 0
  };
  state.hand = state.hand.filter(c => c.id !== cardId);
  addLog(state, config, "在 " + tile.name + " 建成 " + def.name + "。", "info");
  // 评分按「格子」只记一次：同一格拆了重建不再加分（堵住刷分），
  // 但任何一格第一次建成都照常 +30，不会误伤正常建造。
  const scored = state.scoredTiles || (state.scoredTiles = []);
  if (scored.indexOf(tileId) < 0) {
    scored.push(tileId);
    addScore(state, config, "facility");
  }
  // 首次建成贸易站时讲一次联合体 / 托拉斯，否则很多玩家整局都不知道有这个机制。
  if (card.key === "trade" && !state.unionHintShown) {
    state.unionHintShown = true;
    addLog(
      state, config,
      "贸易站可 2×2 合并为「联合体」、3×3 合并为「托拉斯」，需先研究垄断科技。",
      "tech"
    );
  }
  return true;
}

/** 校验「某类设施」能否放在 tileId；返回失败原因，null 表示可放。静默，不写日志。 */
export function facilityPlaceError(state: GameState, config: Config, tileId: string, key: string): string | null {
  const tile = getTile(state, tileId);
  if (!tile) return "地块不存在。";
  const def = facilityDef(config, key);
  if (!def) return "未知设施。";
  if (tile.type === "ocean") return "海洋区域无法放置设施。";
  if (!tile.unlocked) return tile.name + " 尚未解锁（🔒）。";
  if (tile.facility) return tile.name + " 已有设施，不能再放一座" + def.name + "。";
  if (def.tileTypes && def.tileTypes.indexOf(tile.type) < 0) {
    const tt = (config.tileTypes as unknown as Record<string, { name: string }>)[tile.type];
    return def.name + " 不能放在" + (tt ? tt.name : tile.type) + "上。";
  }
  return null;
}

/** 拖动时的高亮判定：只做静默可行性检查。 */
export function canMoveFacilityTo(state: GameState, config: Config, fromId: string, toId: string): boolean {
  if (!fromId || !toId || fromId === toId) return false;
  const from = getTile(state, fromId);
  if (!from || !from.facility) return false;
  // 联合体成员不能单独搬走：搬走一座会让方阵缺格，整块结算随之失效。
  if (from.facility.union) return false;
  return facilityPlaceError(state, config, toId, from.facility.key) === null;
}

/** 把已建设施整体搬到另一个地块：等级、槽内原料、器物、疲劳全部跟着走，地块环境修正按新地块生效。 */
export function moveFacility(state: GameState, config: Config, fromId: string, toId: string): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  if (!fromId || !toId || fromId === toId) return false;
  const from = getTile(state, fromId);
  if (!from || !from.facility) return false;
  const facility = from.facility;
  const def = facilityDef(config, facility.key);
  if (!def) return false;
  if (facility.union) {
    addLog(state, config, "「" + def.name + "」是联合体成员，不能单独搬家。", "warn");
    return false;
  }
  const err = facilityPlaceError(state, config, toId, facility.key);
  if (err) {
    addLog(state, config, err, "warn");
    return false;
  }
  const to = getTile(state, toId)!;
  delete state.facilities[fromId];
  state.facilities[toId] = facility;
  addLog(state, config, "把「" + def.name + "」从 " + from.name + " 移到 " + to.name + "。", "info");
  return true;
}

export function returnAllSlots(state: GameState, facility: FacilityState): void {  (facility.slots || []).forEach(slot => {
    if (slot.resource) {
      addRes(state, slot.resource, 1);
      slot.resource = null;
    }
  });
}

export function removeFacility(state: GameState, config: Config, tileId: string): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  const tile = getTile(state, tileId);
  if (!tile || !tile.facility) return false;
  const facility = tile.facility;
  const def = facilityDef(config, facility.key);
  if (!def) return false;
  if (facility.union) {
    addLog(state, config, "「" + def.name + "」已是联合体 / 托拉斯成员，合并后不可单独拆除。", "warn");
    return false;
  }
  returnAllSlots(state, facility);
  const card = facility.card || { id: "restored_" + tile.id + "_" + facility.key, key: facility.key, day: state.day };
  state.hand.push({ id: card.id, key: card.key, day: card.day });
  (facility.equipped || []).forEach(attId => {
    state.artifacts.push(attId);
  });
  delete state.facilities[tileId];
  addLog(state, config, "从 " + tile.name + " 取下 " + def.name + " 卡牌，已放回手牌；槽内原料退回，器物回到器物栏。", "info");
  if (state.hand.length > config.handLimit) {
    addLog(state, config, "手牌已超过上限（" + config.handLimit + "），在降到上限以下前暂停每回合发牌。", "warn");
  }
  return true;
}

export function discardCard(state: GameState, config: Config, cardId: string): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  // 按「第一张匹配」删除，而不是按 id 全量过滤：手牌里若出现重复 id（同一天重复发牌、
  // 拆除回手牌），旧写法会把同名的一整叠一起弃掉，玩家看到的就是「一次弃了 n 张」。
  const idx = state.hand.findIndex(c => c.id === cardId);
  if (idx < 0) return false;
  const card = state.hand[idx];
  const name = cardName(config, card);
  state.hand.splice(idx, 1);
  // 弃牌不是纯亏：换 2 金币，避免手牌满时的死局。
  const gold = config.cards.discardGold || 0;
  if (gold > 0) state.coins += gold;
  addLog(
    state, config,
    gold > 0
      ? "弃掉 1 张 " + name + "，换得 " + gold + " 金币（腾出手牌空间）。"
      : "弃掉 1 张 " + name + "，腾出手牌空间。",
    "info"
  );
  return true;
}

export function countEquipped(state: GameState, attId: string): number {
  let n = 0;
  facilityTiles(state).forEach(t => {
    if ((t.facility.equipped || []).indexOf(attId) >= 0) n++;
  });
  return n;
}

export function canEquipAttachment(state: GameState, config: Config, facility: FacilityState, attId: string): boolean {
  const def = facilityDef(config, facility.key);
  if (!def || !def.equipSlots) return false;
  const a = attachmentDef(config, attId);
  if (!a) return false;
  // 科技解锁 或 已持有（事件/赠予得来的器物不需要科技）
  if (state.unlockedAttachments.indexOf(attId) < 0 && state.artifacts.indexOf(attId) < 0) return false;
  // target 为空数组 = 任意建筑可装（化肥 / 王室特许状这类通用器物）
  if (a.target && a.target.length && a.target.indexOf(facility.key) < 0) return false;
  if ((facility.equipped || []).indexOf(attId) >= 0) return false;
  return (facility.equipped || []).length < def.equipSlots;
}

export function equipAttachment(state: GameState, config: Config, tileId: string, attId: string, _legacyCardId?: string): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  const tile = getTile(state, tileId);
  if (!tile || !tile.facility) return false;
  const def = facilityDef(config, tile.facility.key);
  if (!def) return false;
  const idx = state.artifacts.indexOf(attId);
  if (idx < 0) {
    addLog(state, config, "器物栏里没有这件器物（可能已装到别的建筑上）。", "warn");
    return false;
  }
  const a = attachmentDef(config, attId);
  if (!a) {
    addLog(state, config, "尚未解锁「" + attId + "」器物对应的科技，或该器物不存在。", "warn");
    return false;
  }
  if (!canEquipAttachment(state, config, tile.facility, attId)) {
    addLog(state, config, "无法为 " + def.name + " 装备 " + a.name + "（目标不符/已装备/槽满）。", "warn");
    return false;
  }
  state.artifacts.splice(idx, 1);
  tile.facility.equipped.push(attId);
  tile.facility.equippedCards = tile.facility.equippedCards || [];
  tile.facility.equippedCards.push("eq_" + tileId + "_" + tile.facility.equipped.length + "_" + attId);
  addLog(state, config, "为 " + tile.name + " 的 " + def.name + " 装备 " + a.name + "（已从器物栏取出）。", "info");
  return true;
}

/** 器物栏里某件器物的持有数量（含已装备的？否，只数栏里的）。 */
export function artifactCount(state: GameState, attId: string): number {
  return state.artifacts.filter(x => x === attId).length;
}

/** 把器物栏中的某件器物装到指定建筑（点选式，不依赖拖拽）。 */
export function equipArtifactToTile(state: GameState, config: Config, attId: string, tileId: string): boolean {
  return equipAttachment(state, config, tileId, attId);
}

/** 把器物栏中的某件器物自动装到第一座可装建筑（「装备到空槽」按钮用）。 */
export function equipArtifactAnywhere(state: GameState, config: Config, attId: string): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  const tiles = facilityTiles(state);
  for (let i = 0; i < tiles.length; i++) {
    if (canEquipAttachment(state, config, tiles[i].facility, attId)) {
      return equipAttachment(state, config, tiles[i].id, attId);
    }
  }
  const a = attachmentDef(config, attId);
  addLog(state, config, "没有可装备 " + (a ? a.name : attId) + " 的空槽。", "warn");
  return false;
}

export function unequipAttachment(state: GameState, config: Config, tileId: string, slotIndex: number): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  const tile = getTile(state, tileId);
  if (!tile || !tile.facility) return false;
  const attId = (tile.facility.equipped || [])[slotIndex];
  if (!attId) return false;
  const a = attachmentDef(config, attId);
  tile.facility.equipped.splice(slotIndex, 1);
  (tile.facility.equippedCards || []).splice(slotIndex, 1);
  state.artifacts.push(attId);
  addLog(state, config, "从 " + tile.name + " 卸下 " + (a ? a.name : attId) + "，已放回器物栏。", "info");
  return true;
}

export function equipAttachmentCard(state: GameState, config: Config, cardId: string): boolean {
  // 兼容旧调用：手牌里不再有器物卡，改为「把器物栏中能装的第一件装到第一个空槽」意义不大，直接交给器物栏按钮。
  const card = state.hand.find(c => c.id === cardId && isAttachmentCard(config, c));
  if (!card) return false;
  return equipArtifactAnywhere(state, config, card.key);
}

export function upgradeFacility(state: GameState, config: Config, tileId: string): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  const tile = getTile(state, tileId);
  if (!tile || !tile.facility) return false;
  const def = facilityDef(config, tile.facility.key);
  if (!def) return false;
  if (!def.upgrades) {
    addLog(state, config, def.name + " 不可升级。", "warn");
    return false;
  }
  const level = tile.facility.level || 1;
  if (level >= def.upgrades.length) {
    addLog(state, config, def.name + " 已达最高阶段。", "warn");
    return false;
  }
  const next = def.upgrades[level];
  if (next.requiresTech && state.unlockedTechs.indexOf(next.requiresTech) < 0) {
    addLog(state, config, "升级到 " + next.name + " 需先解锁前置科技。", "warn");
    return false;
  }
  // 工业政策「工坊之政」：升级费 -25%（逐项向上取整到整数，最低 0）。
  const pol = activePolicy(state);
  const discount = pol && pol.upgradeDiscountPct ? pol.upgradeDiscountPct : 0;
  let cost: Record<string, number> = { ...(next.cost || {}) };
  if (discount > 0) {
    const scaled: Record<string, number> = {};
    Object.keys(cost).forEach(k => {
      scaled[k] = Math.max(0, Math.ceil(cost[k] * (100 - discount) / 100));
    });
    cost = scaled;
  }
  if (!canAfford(state, cost)) {
    addLog(state, config, "资源不足，无法升级到 " + next.name + "。", "warn");
    return false;
  }
  spendCost(state, cost);
  tile.facility.level = level + 1;
  addLog(state, config, tile.name + " 的 " + def.name + " 升级为 " + next.name + "。", "tech");
  // 升级加分：同一格同一阶段只记一次（scoredTiles 里用 "tileId@level" 标记），
  // 拆掉重建只能拿到第 1 级的建造分，再升上去要重新付费，不存在刷分空间。
  const mark = tileId + "@" + tile.facility.level;
  const scored = state.scoredTiles || (state.scoredTiles = []);
  if (scored.indexOf(mark) < 0) {
    scored.push(mark);
    addScoreFlat(state, config, (tile.facility.level - 1) * 20);
  }
  return true;
}

export function dropResource(state: GameState, config: Config, tileId: string, slotIndex: number, resource: string): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  const tile = getTile(state, tileId);
  if (!tile || !tile.facility) return false;
  if (tile.facility.disabledOnDay === state.day) {
    addLog(state, config, "该设施本回合停摆，无法投料。", "warn");
    return false;
  }
  const slot = tile.facility.slots[slotIndex];
  if (!slot) return false;
  if (slot.resource) {
    addLog(state, config, "该输入槽已有 " + resName(config, slot.resource) + "。", "warn");
    return false;
  }
  if (slot.allowed.indexOf(resource) < 0) {
    addLog(state, config, "此槽不接受 " + resName(config, resource) + "，需要 " + slot.allowed.map(r => resName(config, r)).join("/") + "。", "warn");
    return false;
  }
  if (getRes(state, resource) < 1) {
    addLog(state, config, resName(config, resource) + " 库存不足。", "warn");
    return false;
  }
  addRes(state, resource, -1);
  slot.resource = resource;
  const def = facilityDef(config, tile.facility.key);
  addLog(state, config, "向 " + tile.name + " 的 " + (def ? def.name : tile.facility.key) + " 投入 1 " + resName(config, resource) + "。", "info");
  return true;
}

export function returnSlotResource(state: GameState, config: Config, tileId: string, slotIndex: number): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  const tile = getTile(state, tileId);
  if (!tile || !tile.facility) return false;
  const slot = tile.facility.slots[slotIndex];
  if (!slot || !slot.resource) return false;
  addRes(state, slot.resource, 1);
  addLog(state, config, "从 " + tile.name + " 取回 1 " + resName(config, slot.resource) + "。", "info");
  slot.resource = null;
  return true;
}

export function fillFirstMatchingSlot(state: GameState, config: Config, resource: string): boolean {
  if (state.phase !== "day" || state.gameOver) return false;
  if (getRes(state, resource) < 1) {
    addLog(state, config, resName(config, resource) + " 库存不足。", "warn");
    return false;
  }
  const tiles = facilityTiles(state);
  if (state.selectedCellId) {
    const sel = tiles.find(t => t.id === state.selectedCellId);
    if (sel) {
      tiles.splice(tiles.indexOf(sel), 1);
      tiles.unshift(sel);
    }
  }
  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    if (tile.facility.disabledOnDay === state.day) continue;
    const idx = tile.facility.slots.findIndex(s => !s.resource && s.allowed.indexOf(resource) >= 0);
    if (idx >= 0) return dropResource(state, config, tile.id, idx, resource);
  }
  addLog(state, config, "没有找到需要 " + resName(config, resource) + " 的空输入槽。", "warn");
  return false;
}

/** 设施阶段名（用于详情面板）。 */
export function facilityStageName(def: FacilityDef, level: number): string {
  if (!def.upgrades || !def.upgrades.length) return "—";
  const idx = Math.max(0, Math.min(level || 1, def.upgrades.length) - 1);
  return def.upgrades[idx] ? def.upgrades[idx].name : "—";
}

