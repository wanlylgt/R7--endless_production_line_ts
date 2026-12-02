// 阶段 5：面板渲染（顶部 / 资源 / 市场 / 财务 / 手牌 / 订单 / 日志 / 地块详情）。
// 只读状态并输出 HTML；所有写操作都通过 data-act 交给 app 层执行。
import type { GameState } from "../core/state";
import type { Config } from "../core/config";
import { getTile, facilityTiles } from "../core/tile";
import { facilityDef, facilityOutputs } from "../core/defs";
import { computeOutputs, effectiveUpkeep, marketSellPrice, unionTierOf } from "../core/facility";
import { fatigueInfo } from "../core/fatigue";
import { findUnionSquare, mergeUnionCost } from "../core/monopoly";
import { activeOrderList, orderRewardOf, orderDeliveredToday, orderSlotCount, orderCycleOfDay } from "../core/orders";
import { scoreBonusPct } from "../core/score";
import { ageOfState, ageLabel } from "../core/ages";
import { activePolicy } from "../core/policy";
import { assetValue, creditLimit, creditAvailable, debtOf, loanRatePct, loanOutstanding, overdueDaysOf, cooldownLeft, termDaysOf, mortgageOpen } from "../core/loans";
import { pawnOpen, pawnValue } from "../core/pawn";


import { regionUnlockCost } from "../core/regions";
import { marketBuyPrice } from "../core/market";
import { cardName, attachmentDef } from "../core/cards";
import { branchTechIds, techName } from "../core/tech";
import { terraformOptions } from "../core/terraform";
import type { GameEventDef, EventEffect } from "../core/events";
import { esc, fmtCost, fmtAmounts, fmtDelta, resIcon, tileImg } from "./format";
import { assetUrl } from "../render/assets";
import { L, placeName, turnText, dayText, turnHtml, isEn } from "../i18n";
import { TDeep } from "../i18n/phrases";

export interface PanelContext {
  state: GameState;
  config: Config;
  buildCardId: string | null;
  slotMenu: { cell: string; index: number; allowed: string[] } | null;
  terraformMenu: { cell: string } | null;
}

export function phaseText(state: GameState): string {
  if (state.gameOver) return L(state.victory ? (state.ending || "大业功成") : "破产");
  if (state.endlessMode) return L("无尽经营");
  if (state.phase === "day") return L("建设阶段");
  if (state.phase === "summary") return L("结算阶段");
  if (state.phase === "event") return L("事件待处理");
  return L("结束");
}

export function renderTop(ctx: PanelContext): string {
  const { state, config } = ctx;
  const eraName = (config.decks as unknown as Record<string, { name: string }>)[state.era]?.name || state.era;
  const rate = loanRatePct(state, config);
  const canEnd = state.phase === "day" && !state.gameOver;
  const policy = activePolicy(state);
  // 时代兴衰：黑暗 / 光明在 HUD 直接标出倍率，普通时代不占位置。
  const age = ageOfState(state, config);
  const agePct = (config.ages.multPct as unknown as Record<string, number>)[age];
  const ageTag = age === "normal"
    ? ""
    : ` <small class="${age === "light" ? "ok" : "bad"}" title="${esc(L(ageLabel(age)))}">×${(agePct / 100).toFixed(2)}</small>`;
  return `
    <div class="top-left">
      <div class="top-day">${turnHtml(state.day)}</div>
      <div class="top-meta">${esc(eraName)} · <span class="phase">${phaseText(state)}</span></div>
    </div>
    <div class="top-stats">
      <span class="stat coin">${resIcon("coin")}<b>${state.coins}</b> ${L("金币")}</span>
      <span class="stat ${state.debt > 0 ? "bad" : ""}">${L("债务")} <b>${state.debt}</b></span>
      <span class="stat">${L("评分")} <b>${state.score || 0}</b>/${config.victoryScore}${scoreBonusPct(state, config) > 0 ? ` <small class="ok">+${scoreBonusPct(state, config)}%</small>` : ""}${ageTag}</span>
      ${policy ? `<span class="stat" title="${esc(L(policy.desc))}">${L("政策")} <b>${esc(L(policy.name))}</b></span>` : ""}
      <span class="stat">${L("设施")} <b>${Object.keys(state.facilities).length}</b></span>
      <span class="stat">${L("利率")} <b>${rate.toFixed(1)}%</b></span>
    </div>
    <div class="top-actions">
      <button class="btn primary" data-act="settle" ${canEnd ? "" : "disabled"}>${L("结束本日 · 结算")}</button>
      <button class="btn" data-act="tech-open">${L("科技树")}</button>
      <button class="btn" data-act="slots-open-save">${L("保存")}</button>
      <button class="btn ghost" data-act="menu-open">${L("菜单")}</button>
    </div>`;
}

export function renderAssets(ctx: PanelContext): string {
  const { state, config } = ctx;
  const keys = Object.keys(state.resources);
  const rows = keys.map(k => `
      <button class="asset" draggable="true" data-drag-res="${k}" data-act="res-click" data-res="${esc(k)}" title="${L("点击：自动投入第一个需要的空槽 · 也可拖到设施槽位")}">
        ${resIcon(k)}
        <span class="asset-name">${esc((config.resources as unknown as Record<string, { name: string }>)[k]?.name || k)}</span>
        <b class="asset-count">${state.resources[k] || 0}</b>
      </button>`).join("");
  return `
    <div class="panel-head"><h3>${L("资源")}</h3><small>${L("库存 · 点击可投料")}</small></div>
    <div class="asset-grid">${rows}</div>`;
}

export function renderMarket(ctx: PanelContext): string {
  const { state, config } = ctx;
  const keys = Object.keys(config.market.prices as unknown as Record<string, number>);
  const rows = keys.map(k => {
    const buy = marketBuyPrice(config, k);
    const sell = marketSellPrice(state, config, k);
    if (!buy && !sell) return "";
    const stock = state.resources[k] || 0;
    return `
      <div class="mrow">
        <span class="mname" title="${L("库存")} ${stock}">${resIcon(k)}${esc((config.resources as unknown as Record<string, { name: string }>)[k]?.name || k)}</span>
        <span class="mprice">${L("买")} ${buy} · ${L("卖")} ${sell}</span>
        <span class="mbtns">
          <button class="mini buy" data-act="market-buy" data-res="${esc(k)}" ${state.coins < buy || state.phase !== "day" || state.gameOver ? "disabled" : ""}>${L("买1")}</button>
          <button class="mini sell" data-act="market-sell" data-res="${esc(k)}" ${stock < 1 || state.phase !== "day" || state.gameOver ? "disabled" : ""}>${L("卖1")}</button>
        </span>
      </div>`;
  }).join("");
  return `<div class="panel-head"><h3>${L("市场")}</h3><small>${L("买卖 1 单位")}</small></div><div class="market">${rows}</div>`;
}

export function renderFinance(ctx: PanelContext): string {
  const { state, config } = ctx;
  const LN = config.balance.loan;
  const rate = loanRatePct(state, config);
  const debt = debtOf(state, config);
  const assets = assetValue(state, config);
  const limit = creditLimit(state, config);
  const available = creditAvailable(state, config);
  const overdueDays = overdueDaysOf(state, config);
  const locked = overdueDays > 0;
  const cool = cooldownLeft(state);
  const mOpen = mortgageOpen(state);
  const mLimit = creditLimit(state, config, "mortgage");
  const mAvailable = creditAvailable(state, config, "mortgage");
  // 单笔上限：一次别让人借到 0 或者超过可用额度。
  const maxOne = Math.max(1, Math.min(available, limit));
  const maxMortgage = Math.max(1, Math.min(mAvailable, mLimit));
  const suggest = Math.min(maxOne, Math.max(10, Math.round(maxOne / 2)));
  const book = state.creditLoans.slice().sort((a, b) => a.day - b.day).slice(0, 4).map(l => {
    const bal = loanOutstanding(l, state.day, config, rate, locked);
    const due = l.day + termDaysOf(l, config);
    const left = due - state.day;
    const tail = locked ? `${L("逾期")} ${Math.max(0, -left)} ${L("回合")}`
      : left <= 0 ? L("今日到期") : `${L("余")} ${left} ${L("回合")}`;
    const tag = l.kind === "mortgage" ? ` <small class="bad">${L("抵押")}</small>` : "";
    return `<div class="fin-line">${L("借")} ${l.principal}${tag} · ${L("欠")} <b>${bal}</b> · ${tail}</div>`;
  }).join("");
  const pending = state.lastSummary as { coinChange?: number; upkeepPaid?: number; upkeepTarget?: number } | null;
  const maxAbs = Math.max(1, ...state.reportHistory.map(h => Math.abs(h.change)));
  const bars = state.reportHistory.length
    ? state.reportHistory.map(h => {
        const hgt = Math.round(Math.abs(h.change) / maxAbs * 46) + 4;
        const cls = h.change >= 0 ? "up" : "down";
        return `<i class="bar ${cls}" style="height:${hgt}px" title="${dayText(h.day)}：${h.change >= 0 ? "+" : ""}${h.change}"></i>`;
      }).join("")
    : `<span class="hint">${L("尚无结算记录")}</span>`;
  const canBorrow = !locked && cool <= 0 && available > 0 && state.loansToday < LN.maxPerDay && state.phase === "day" && !state.gameOver;
  const canMortgage = !locked && cool <= 0 && mOpen && mAvailable > 0 && state.loansToday < LN.maxPerDay && state.phase === "day" && !state.gameOver;
  return `
    <div class="panel-head"><h3>${L("财务")}</h3><small>${L("信用")} ${limit} · ${rate.toFixed(1)}%/${L("回合")} · ${LN.termDays} ${L("回合内还清")}</small></div>
    <div class="fin-line">${L("资产")} <b>${assets}</b> · ${L("可借")} <b class="${locked || cool > 0 ? "bad" : "ok"}">${available}</b> · ${L("债务")} <b class="${debt > 0 ? "bad" : ""}">${debt}</b></div>
    <div class="fin-line">${L("本日已贷")} <b>${state.loansToday}</b>/${LN.maxPerDay} · ${L("累计")} <b>${state.loansTotal}</b> ${L("次")}</div>
    ${locked ? `<div class="fin-line bad">${L("逾期")} ${overdueDays} ${L("回合")} · ${L("信用冻结")}</div>` : ""}
    ${!locked && cool > 0 ? `<div class="fin-line bad">${L("冷却")} ${cool} ${L("回合")}</div>` : ""}
    ${mOpen ? `<div class="fin-line">${L("抵押额度")} <b>${mLimit}</b> · ${LN.mortgagePct}%/${L("回合")} · ${LN.mortgageTermDays} ${L("回合")}</div>` : ""}
    ${book}
    ${state.merchantStipend > 0 ? `<div class="fin-line ok">${L("商人资助")} <b>+${state.merchantStipend}</b> ${L("金币/回合")}</div>` : ""}
    <div class="fin-btns">
      <input class="loan-amt" type="number" min="1" max="${canMortgage && !canBorrow ? maxMortgage : maxOne}" step="10" value="${suggest}" ${canBorrow || canMortgage ? "" : "disabled"} style="width:68px" aria-label="${L("贷款金额")}" />
      <button class="mini" data-act="loan" ${canBorrow ? "" : "disabled"}>${L("借款")}</button>
      ${mOpen ? `<button class="mini" data-act="mortgage" ${canMortgage ? "" : "disabled"}>${L("抵押")}</button>` : ""}
      <button class="mini" data-act="repay" ${debt <= 0 || state.phase !== "day" || state.gameOver ? "disabled" : ""}>${L("还款")}</button>
    </div>
    <div class="fin-summary">${pending ? `${L("上日")} ${L("金币")} ${pending.coinChange !== undefined && pending.coinChange >= 0 ? "+" : ""}${pending.coinChange} · ${L("维护")} ${pending.upkeepPaid}/${pending.upkeepTarget}` : "—"}</div>
    <div class="spark">${bars}</div>`;
}

export function renderHand(ctx: PanelContext): string {
  const { state, config, buildCardId } = ctx;
  // 手牌只放设施卡；器物 / 书籍走独立的「器物栏」，不占这 10 个位置。
  const groups: { key: string; cards: typeof state.hand }[] = [];
  state.hand.forEach(card => {
    const g = groups.find(x => x.key === card.key);
    if (g) g.cards.push(card);
    else groups.push({ key: card.key, cards: [card] });
  });
  const cards = groups.map(g => {
    const card = g.cards[0];
    const n = g.cards.length;
    const name = cardName(config, card);
    const def = facilityDef(config, card.key);
    const icoUrl = assetUrl("f_" + card.key);
    const ico = icoUrl ? `<img class="card-ico" src="${esc(icoUrl)}" alt="" draggable="false" />` : "";
    const body = `<div class="card-sub">${def ? esc(fmtAmounts(config, facilityOutputs(def, 1))) : esc(L("未知卡牌"))}</div>
        <div class="card-actions">
          <button class="mini ${buildCardId === card.id ? "active" : ""}" data-act="card-build" data-card="${esc(card.id)}" ${state.phase !== "day" ? "disabled" : ""}>${buildCardId === card.id ? L("取消选址") : L("建造")}</button>
          <button class="mini ghost" data-act="card-discard" data-card="${esc(card.id)}">${L("弃")}</button>
        </div>`;
    return `<div class="card ${buildCardId === card.id ? "selected" : ""}"
      draggable="true" data-drag-card="${esc(card.id)}" data-drag-kind="facility">
      ${n > 1 ? `<span class="card-count" title="${L("持有")} ${n} ${L("张")}">${n}</span>` : ""}
      <div class="card-main">${ico}<div class="card-text"><div class="card-title">${esc(name)}</div>${body}</div></div>
    </div>`;
  }).join("");
  return `
    <div class="panel-head"><h3>${L("手牌")} <small>${state.hand.length}/${config.handLimit}</small></h3>
      ${buildCardId ? `<span class="badge warn">${L("选址中：点地图建造")}</span>` : ""}</div>
    <div class="hand">${cards || `<span class="hint">${L("手牌为空")}</span>`}</div>`;
}

/** 器物栏：已获得、未装备的器物 / 书籍（不占手牌上限）。 */
export function renderArtifacts(ctx: PanelContext): string {
  const { state, config } = ctx;
  const groups: { id: string; n: number }[] = [];
  state.artifacts.forEach(id => {
    const g = groups.find(x => x.id === id);
    if (g) g.n++;
    else groups.push({ id, n: 1 });
  });
  const equippedCount = (id: string) => {
    let n = 0;
    Object.keys(state.facilities).forEach(cid => {
      if ((state.facilities[cid].equipped || []).indexOf(id) >= 0) n++;
    });
    return n;
  };
  const items = groups.map(g => {
    const a = attachmentDef(config, g.id);
    const name = a ? a.name : g.id;
    const eff = a && a.effect ? [
      a.effect.flat ? Object.keys(a.effect.flat).map(k => "+" + a.effect.flat![k] + " " + ((config.resources as unknown as Record<string, { name: string }>)[k]?.name || k)).join(" ") : "",
      a.effect.allOutputs ? L("全部产出 +") + a.effect.allOutputs : "",
      typeof a.effect.upkeep === "number" ? (a.effect.upkeep < 0 ? L("维护归零") : a.effect.upkeep + " " + L("维护")) : ""
    ].filter(Boolean).join(" · ") : "";
    const eq = equippedCount(g.id);
    return `<div class="art-chip" draggable="true" data-drag-att="${esc(g.id)}" data-drag-kind="attachment"
        title="${esc(name)}${eff ? " · " + esc(eff) : ""}">
      ${g.n > 1 ? `<span class="card-count">${g.n}</span>` : ""}
      <div class="art-name">${esc(name)}</div>
      <div class="art-sub">${esc(eff || L("无效果"))}${eq ? ` · ${L("已装")} ${eq}` : ""}</div>
      <button class="mini" data-act="artifact-equip" data-att="${esc(g.id)}" ${state.phase !== "day" ? "disabled" : ""}>${L("装")}</button>
    </div>`;
  }).join("");
  return `
    <div class="panel-head"><h3>${L("器物栏")} <small>${state.artifacts.length} ${L("件")}</small></h3>
      <small>${L("不占手牌 · 拖到建筑")}</small></div>
    <div class="art-list">${items || `<span class="hint">${L("暂无器物")}</span>`}</div>`;
}

export function renderOrders(ctx: PanelContext): string {
  const { state, config } = ctx;
  const O = config.orders;
  let body = "";
  if (state.day < O.startDay) {
    body = `<div class="hint">${turnText(O.startDay)} ${L("起开放订单。")}</div>`;
  } else {
    const list = activeOrderList(state, config);
    const cycle = orderCycleOfDay(config, state.day);
    body = `<div class="order-meta">${isEn() ? `Cycle ${cycle + 1}` : `第 ${cycle + 1} 期`} · ${L("栏位")} ${orderSlotCount(state, config)} · ${L("每单每日限交 1 次")}</div>`;
    body += list.map(o => {
      const delivered = orderDeliveredToday(state, o);
      const afford = Object.keys(o.need).every(k => (state.resources[k] || 0) >= o.need[k]);
      const reward = orderRewardOf(state, config, o);
      const need = Object.keys(o.need).map(k => {
        const have = state.resources[k] || 0;
        return `<span class="${have >= o.need[k] ? "ok" : "bad"}">${esc((config.resources as unknown as Record<string, { name: string }>)[k]?.name || k)} ${have}/${o.need[k]}</span>`;
      }).join(" · ");
      return `<div class="order ${o.rush ? "rush" : ""} ${o.blocked ? "blocked" : ""}">
        <div class="order-title">${esc(o.name)}
          ${o.rush ? `<span class="badge warn">${L("加急 ×1.5")}</span>` : ""}
          ${o.blocked ? `<span class="badge bad">${L("上期逾期·锁定")}</span>` : ""}
          <span class="reward">+${reward} ${L("金币")}</span>
        </div>
        <div class="order-need">${need}</div>
        <button class="mini" data-act="order-deliver" data-id="${esc(o.instanceId)}"
          ${delivered || o.blocked || !afford || state.phase !== "day" || state.gameOver ? "disabled" : ""}>
          ${delivered ? L("本日已交付") : L("交付")}</button>
      </div>`;
    }).join("");
    if (!list.length) body += `<div class="hint">${L("本期暂无订单。")}</div>`;
  }

  // 长期供货协议
  const C = config.contracts;
  let contract = "";
  if (state.contract) {
    const c = state.contract;
    const canDeliver = !state.orderDailyCounts[state.day + "|contract"] && (state.resources[c.res] || 0) >= c.per;
    contract = `<div class="contract">
      <div class="order-title">${L("供货协议")} · ${L("进行中")} <span class="reward">${L("第")} ${c.done}/${c.deliveries} ${L("批")}</span></div>
      <div class="order-need">${L("每批")} ${c.per} ${esc((config.resources as unknown as Record<string, { name: string }>)[c.res]?.name || c.res)} · ${L("每批")} +${c.reward} · ${L("截止")} ${turnText(c.dueDay)}</div>
      <button class="mini" data-act="contract-deliver" ${canDeliver && state.phase === "day" ? "" : "disabled"}>${L("交付一批")}</button>
    </div>`;
  } else if (state.contractOffer) {
    const o = state.contractOffer;
    contract = `<div class="contract">
      <div class="order-title">${L("供货协议")} · ${L("报价")} <span class="reward">${L("预付")} +${o.prepaid}</span></div>
      <div class="order-need">${o.per} ${esc((config.resources as unknown as Record<string, { name: string }>)[o.res]?.name || o.res)} × ${o.deliveries} ${L("批")} · ${L("每批")} +${o.reward} · ${C.offerWindow} ${L("回合内有效")}</div>
      <button class="mini" data-act="contract-sign" ${state.phase === "day" ? "" : "disabled"}>${L("签订")}</button>
    </div>`;
  }
  // 资源胜利：一次性交割一批成品库存，达成即胜（不看联合体、不扣金币、无期限）。
  const R = config.victoryPaths.resource;
  const need = R.needs as unknown as Record<string, number>;
  const ready = Object.keys(need).every(k => (state.resources[k] || 0) >= need[k]);
  const needHtml = Object.keys(need).map(k => {
    const have = state.resources[k] || 0;
    return `<span class="${have >= need[k] ? "ok" : "bad"}">${esc((config.resources as unknown as Record<string, { name: string }>)[k]?.name || k)} ${have}/${need[k]}</span>`;
  }).join(" · ");
  const resourceCard = `<div class="contract ${ready ? "" : "blocked"}">
      <div class="order-title">${L(R.name)}</div>
      <div class="order-need">${needHtml}</div>
      <button class="mini" data-act="resource-win" ${ready && state.phase === "day" && !state.gameOver && !state.victory ? "" : "disabled"}>${L("交割")}</button>
    </div>`;
  return `<div class="panel-head"><h3>${L("订单")}</h3></div>${body}${contract}${resourceCard}`;
}
export function renderLog(ctx: PanelContext): string {
  const logs = (ctx.state.logs as { day: number; text: string; type?: string }[]).slice(-45).reverse();
  const rows = logs.map(l => `<div class="log-line ${esc(l.type || "info")}"><span class="log-day">D${l.day}</span>${esc(TDeep(l.text))}</div>`).join("");
  return `<div class="panel-head"><h3>${L("日志")}</h3><small>${L("最近")} ${logs.length} ${L("条")}</small></div><div class="log">${rows || `<span class="hint">${L("暂无记录")}</span>`}</div>`;
}

export function renderTileDetail(ctx: PanelContext): string {
  const { state, config, buildCardId } = ctx;
  const id = state.selectedCellId;
  if (!id) {
    return `<div class="tile-empty">${L("点击地图上任意地块查看详情。")}</div>`;
  }
  const tile = getTile(state, id);
  if (!tile) return `<div class="tile-empty">${L("地块无效。")}</div>`;
  const region = state.map.regions.find(r => r.id === tile.region);
  const header = `<div class="tile-head">
      ${tileImg(tile.type, config)}
      <div><div class="tile-name">${esc(placeName(tile.name))} <span class="mono">${tile.x},${tile.y}</span></div>
      <div class="tile-sub">${esc((config.tileTypes as unknown as Record<string, { name: string }>)[tile.type]?.name || tile.type)} · ${L("区域")} ${esc(placeName(region ? region.name : tile.region))}</div></div>
    </div>`;

  if (tile.type === "ocean") {
    return `<div class="tile">${header}<div class="tile-sub">${L("海洋 · 不可建造")}</div></div>`;
  }

  if (!tile.unlocked) {
    const cost = region ? regionUnlockCost(state, config, region) : 0;
    const exploreTech = region?.exploreTech || null;
    const explored = !exploreTech || state.unlockedTechs.indexOf(exploreTech) >= 0;
    const techNameText = exploreTech ? techName(config, exploreTech) : "";
    return `<div class="tile">${header}
      <div class="tile-sub">${L("未解锁区域")}</div>
      ${explored ? "" : `<div class="tile-sub bad">${L("尚未踏勘：需先研究科技")}「${esc(techNameText)}」</div>`}
      <button class="btn unlock" data-act="unlock-region" data-region="${esc(tile.region)}"
        ${!explored || state.coins < cost || state.phase !== "day" ? "disabled" : ""}>
        ${explored ? `${L("解锁")} ${esc(placeName(region ? region.name : ""))}（${cost} ${L("金币")}）` : `${L("未踏勘")} · ${esc(techNameText)}`}
      </button>
    </div>`;
  }

  if (!tile.facility) {
    const modKeys = Object.keys(tile.modifiers || {});
    const mods = modKeys.map(key => {
      const def = facilityDef(config, key);
      if (!def) return "";
      const m = (tile.modifiers as unknown as Record<string, { label?: string; flat?: Record<string, number> }>)[key];
      const flat = m.flat ? Object.keys(m.flat).map(r => (m.flat![r] > 0 ? "+" : "") + m.flat![r] + " " + ((config.resources as unknown as Record<string, { name: string }>)[r]?.name || r)).join("，") : "";
      return `<div class="tile-sub">${esc(def.name)}：${esc(m.label || "")}${flat ? "（" + esc(flat) + "）" : ""}</div>`;
    }).join("");
    const card = buildCardId ? state.hand.find(c => c.id === buildCardId) : null;
    const cardDef = card ? facilityDef(config, card.key) : null;
    const canPlace = cardDef ? (!cardDef.tileTypes || cardDef.tileTypes.indexOf(tile.type) >= 0) : false;
    const tfOpts = terraformOptions(state, config, tile.id);
    const tfUnlocked = tfOpts.some(o => (state.unlockedTechs || []).indexOf(o.tech) >= 0);
    const tfLine = tfUnlocked
      ? `<button class="btn ghost" data-act="terraform-open" data-cell="${esc(tile.id)}">${L("地形改造")}（${tfOpts.length} ${L("种可选")}）</button>`
      : `<div class="tile-sub">${L("地形改造需先研究整地工程")}。</div>`;
    return `<div class="tile">${header}
      <div class="tile-sub">${L("空置")}</div>
      ${mods}
      ${tfLine}
      ${buildCardId ? `<button class="btn primary" data-act="build-here" data-cell="${esc(tile.id)}" ${canPlace ? "" : "disabled"}>${canPlace ? L("在此建造") + " " + esc(cardDef ? cardDef.name : "") : L("此地形不可建造该设施")}</button>` : ""}
    </div>`;
  }

  const f = tile.facility;
  const def = facilityDef(config, f.key);
  if (!def) return `<div class="tile">${header}<div class="tile-sub bad">${L("未知设施")}：${esc(f.key)}</div></div>`;
  const disabled = f.disabledOnDay === state.day;
  const level = f.level || 1;
  const outs = computeOutputs(state, config, tile, f);
  const upkeep = effectiveUpkeep(config, f);
  const mod = (tile.modifiers as unknown as Record<string, { label?: string; mult?: number; flat?: Record<string, number> }>)[f.key];
  const modText = mod ? [mod.label, mod.flat ? Object.keys(mod.flat).map(r => (mod.flat![r] > 0 ? "+" : "") + mod.flat![r] + " " + ((config.resources as unknown as Record<string, { name: string }>)[r]?.name || r)).join("，") : ""].filter(Boolean).join("：") : "";
  const fat = fatigueInfo(state, config, tile, f);
  // 疲劳可视化：4 个圆点（阈值内灰→黄，满值转红），纯文字提示玩家基本不看。
  const fatVal = f.fatigue || 0;
  const fatDots = (max: number, val: number) =>
    `<span class="fat-dots">${Array.from({ length: max }).map((_, i) => `<i class="fd${i < val ? " on" : ""}${val >= max ? " max" : ""}"></i>`).join("")}</span>`;
  const fatLine = fat
    ? (state.day >= config.fatigue.startDay
        ? (isEn()
          ? `<div class="tile-sub">${fatDots(fat.threshold, fatVal)}Fatigue ${fatVal}/${fat.threshold}${fatVal >= fat.threshold ? ' <span class="badge warn">−1 output</span>' : ""}</div>`
          : `<div class="tile-sub">${fatDots(fat.threshold, fatVal)}地力疲劳 ${fatVal}/${fat.threshold}${fatVal >= fat.threshold ? ' <span class="badge warn">产出 -1</span>' : ""}</div>`)
        : (isEn()
          ? `<div class="tile-sub">${fatDots(fat.threshold, fatVal)}Grace period</div>`
          : `<div class="tile-sub">${fatDots(fat.threshold, fatVal)}保护期</div>`))
    : "";

  const stageName = def.upgrades && def.upgrades.length ? def.upgrades[Math.min(level, def.upgrades.length) - 1].name : L("固定设施");
  const slots = f.slots.length
    ? f.slots.map((s, i) => {
        const filled = !!s.resource;
        const label = filled
          ? (config.resources as unknown as Record<string, { name: string }>)[s.resource!]?.name || s.resource
          : s.allowed.map(r => (config.resources as unknown as Record<string, { name: string }>)[r]?.name || r).join("/");
        return `<button class="slot ${filled ? "filled" : "empty"}" data-act="slot" data-cell="${esc(tile.id)}" data-index="${i}" data-drop-slot="1"
          title="${filled ? L("点击取回") : L("点击投料，或把资源拖到这里")}"><span class="slot-i">${i + 1}</span>${esc(label)}</button>`;
      }).join("")
    : `<span class="tile-sub">${L("无输入")}</span>`;

  const equipSlots = def.equipSlots
    ? `<div class="tile-sub">${L("器物槽（最多")} ${def.equipSlots}）</div><div class="equip">${Array.from({ length: def.equipSlots }).map((_, i) => {
        const attId = f.equipped[i];
        if (attId) {
          const a = attachmentDef(config, attId);
          return `<button class="equip-slot filled" data-act="unequip" data-cell="${esc(tile.id)}" data-index="${i}">${esc(a ? a.name : attId)}<small>${L("点击卸下")}</small></button>`;
        }
        return `<div class="equip-slot empty" data-drop-equip="1" data-cell="${esc(tile.id)}" data-index="${i}" title="${L("可把器物卡拖到这里")}">${L("空槽")}</div>`;
      }).join("")}</div>`
    : "";

  let upgrade = "";
  if (def.upgrades) {
    if (level < def.upgrades.length) {
      const next = def.upgrades[level];
      const techOk = !next.requiresTech || state.unlockedTechs.indexOf(next.requiresTech) >= 0;
      const afford = Object.keys(next.cost || {}).every(k => (k === "coin" ? state.coins : state.resources[k] || 0) >= (next.cost || {})[k]);
      upgrade = `<button class="btn build" data-act="tile-upgrade" data-cell="${esc(tile.id)}" ${state.phase !== "day" || !techOk || !afford ? "disabled" : ""}>
        ${L("升级到")} ${esc(next.name)}（${esc(fmtCost(config, next.cost || {}))}${techOk ? "" : " · " + L("需科技")}）</button>`;
    } else {
      upgrade = `<div class="tile-sub ok">${L("已达最高阶段")}</div>`;
    }
  }

  let union = "";
  const tier = unionTierOf(def, f);
  const resNameOf = (r: string) => (config.resources as unknown as Record<string, { name: string }>)[r]?.name || r;
  if (f.union) {
    if (tier) {
      const insTxt = tier.inputs && Object.keys(tier.inputs).length
        ? Object.keys(tier.inputs).map(r => `${tier.inputs![r]} ${resNameOf(r)}`).join(" + ")
        : "";
      const insPart = insTxt ? `${L("每回合备货")} ${esc(insTxt)}，` : "";
      union = `<div class="tile-sub"><span class="union-badge">${f.union === 2 ? L("托拉斯 3×3") : L("联合体 2×2")}</span> ${insPart}<b>${L("整块")}</b>${L("每回合产出")} ${esc(fmtDelta(config, outs))}；${L("不可拆除")}。</div>`;
    } else {
      union = `<div class="tile-sub"><span class="union-badge">${f.union === 2 ? L("托拉斯 3×3") : L("联合体 2×2")}</span> ${L("每项产出")} +${f.union === 2 ? "75%" : config.monopoly.flatI}，${L("不可拆除")}。</div>`;
    }
  } else if (state.unlockedTechs.indexOf("monopolyI") >= 0) {
    const sq2 = findUnionSquare(state, tile.id, 2);
    const sq3 = state.unlockedTechs.indexOf("monopolyII") >= 0 ? findUnionSquare(state, tile.id, 3) : null;
    const b2 = sq2 ? `<button class="mini" data-act="merge" data-cell="${esc(tile.id)}" data-size="2">${L("合并")} 2×2（${mergeUnionCost(config, sq2.cells, 2)} ${L("金币")}）</button>` : "";
    const b3 = sq3 ? `<button class="mini" data-act="merge" data-cell="${esc(tile.id)}" data-size="3">${L("合并")} 3×3（${mergeUnionCost(config, sq3.cells, 3)} ${L("金币")}）</button>` : "";
    if (b2 || b3) union = `<div class="tile-sub">${L("资本垄断")}：${b2}${b3}</div>`;
  }

  const facArt = assetUrl("f_" + f.key);
  return `<div class="tile">
    ${header}
    <div class="facility-head">
      ${facArt ? `<img class="fac-ico" src="${esc(facArt)}" alt="" draggable="false" />` : ""}
      <span class="fac-name">${esc(def.name)}</span>
      <span class="badge ${disabled ? "warn" : "good"}">${disabled ? L("本回合停摆") : L("运行中")}</span>
      <span class="badge">L${level} · ${esc(stageName)}</span>
    </div>
    <div class="tile-sub">${L("产出")}：<b class="ok">${esc(fmtDelta(config, outs))}</b> · ${L("维护")} ${upkeep}${f.lastOutput ? ` · ${L("上日")} ${esc(f.lastOutput)}` : ""}</div>
    ${def.desc ? `<div class="tile-sub">${esc(def.desc)}</div>` : ""}
    ${modText ? `<div class="tile-sub">${esc(modText)}</div>` : ""}
    ${fatLine}
    <div class="slot-row">${slots}</div>
    ${equipSlots}
    ${union}
    <div class="tile-sub hint">${L("拖动可搬家 · 拖到手牌区即取回")}</div>
    <div class="tile-actions">${upgrade}
      <button class="btn danger" data-act="tile-remove" data-cell="${esc(tile.id)}" ${state.phase !== "day" || f.union ? "disabled" : ""}>${L("拆除回手牌")}</button>
      ${pawnOpen(state) ? `<button class="btn danger" data-act="tile-pawn" data-cell="${esc(tile.id)}" ${state.phase !== "day" || f.union ? "disabled" : ""}>${L("典当")} +${pawnValue(config, f.key, f.level)}</button>` : ""}
    </div>
  </div>`;
}

/** 资源投入菜单（多选一时的小浮层）。 */
export function renderSlotMenu(ctx: PanelContext): string {
  const m = ctx.slotMenu;
  if (!m) return "";
  const { state, config } = ctx;
  const options = m.allowed.map(r => {
    const have = state.resources[r] || 0;
    return `<button class="mini" data-act="slot-put" data-cell="${esc(m.cell)}" data-index="${m.index}" data-res="${esc(r)}" ${have < 1 ? "disabled" : ""}>
      ${resIcon(r)}${esc((config.resources as unknown as Record<string, { name: string }>)[r]?.name || r)} (${have})</button>`;
  }).join("");
  return `<div class="popover-mask" data-act="slot-cancel">
    <div class="popover" onclick="event.stopPropagation()">
      <div class="popover-title">${L("选择投入资源")}</div>
      <div class="popover-body">${options}</div>
      <button class="mini ghost" data-act="slot-cancel">${L("取消")}</button>
    </div>
  </div>`;
}

/** 地形改造浮层：列出所有可改目标、价格与不可用原因。 */
export function renderTerraformMenu(ctx: PanelContext): string {
  const m = ctx.terraformMenu;
  if (!m) return "";
  const { state, config } = ctx;
  const opts = terraformOptions(state, config, m.cell);
  const resNameOf = (k: string) => (config.resources as unknown as Record<string, { name: string }>)[k]?.name || k;
  const rows = opts.map(o => {
    const resTxt = Object.keys(o.resources).map(k => resNameOf(k) + "×" + o.resources[k]).join(" + ");
    const need = [o.coin + " " + L("金币"), resTxt].filter(Boolean).join(" + ");
    return `<button class="mini tf-row" data-act="terraform-apply" data-cell="${esc(m.cell)}" data-type="${esc(o.type)}"
      ${o.ok ? "" : "disabled"}>
      <b>${esc(o.name)}</b><span>${esc(need)}</span>${o.ok ? "" : `<i>${esc(o.reason || "")}</i>`}
    </button>`;
  }).join("");
  return `<div class="popover-mask" data-act="terraform-cancel">
    <div class="popover tf" onclick="event.stopPropagation()">
      <div class="popover-title">${L("地形改造")}</div>
      <div class="popover-body">${rows}</div>
      <div class="popover-note">${L("消耗建材 · 该格需腾空")}</div>
      <button class="mini ghost" data-act="terraform-cancel">${L("取消")}</button>
    </div>
  </div>`;
}

export function renderModal(ctx: PanelContext): string {  const { state, config } = ctx;
  if (state.phase === "summary" && state.lastSummary) {
    return renderSummaryModal(state, config);
  }
  if (state.phase === "event" && state.pendingEvent) {
    return renderEventModal(ctx);
  }
  if (state.gameOver) {
    return renderGameOverModal(state, config);
  }
  return "";
}

function renderSummaryModal(state: GameState, config: Config): string {
  const goalLine = `<div class="sum-line hint">${L("评分")} ${state.score || 0}/${config.victoryScore}</div>`;
  const s = state.lastSummary as {
    day: number; produced: Record<string, number>; consumed: Record<string, number>;
    penalties: string[]; upkeepPaid: number; upkeepTarget: number; coinChange: number;
    orders: { name: string; reward: number }[]; loans: string[]; repay: number;
    disabled: string[]; skipped: string[]; unpaid: number; coinEnd: number; victory?: boolean;
  };
  const orders = s.orders && s.orders.length
    ? s.orders.map(o => `<div class="sum-line">${L("订单")} ${esc(o.name)} +${o.reward}</div>`).join("")
    : "";
  const penalties = s.penalties && s.penalties.length
    ? s.penalties.map(p => `<div class="sum-line bad">${esc(TDeep(p))}</div>`).join("")
    : "";
  return `<div class="modal-back">
    <div class="modal summary">
      <h2>${turnText(s.day)} ${L("结算")}</h2>
      <div class="sum-grid">
        <div><small>${L("产出")}</small><b class="ok">${esc(fmtAmounts(config, s.produced))}</b></div>
        <div><small>${L("消耗")}</small><b>${esc(fmtAmounts(config, s.consumed))}</b></div>
        <div><small>${L("维护费")}</small><b>${s.upkeepPaid}/${s.upkeepTarget}</b></div>
        <div><small>${L("金币变化")}</small><b class="${s.coinChange >= 0 ? "ok" : "bad"}">${s.coinChange >= 0 ? "+" : ""}${s.coinChange}</b></div>
      </div>
      ${orders}${penalties}
      ${s.loans.length ? `<div class="sum-line">${esc(s.loans.join("；"))}</div>` : ""}
      ${s.repay ? `<div class="sum-line">${L("自动还债")} ${s.repay}</div>` : ""}
      ${s.disabled.length ? `<div class="sum-line bad">${L("停摆：")}${esc(s.disabled.join("、"))}</div>` : ""}
      ${s.skipped.length ? `<div class="sum-line">${L("跳过：")}${esc(s.skipped.join("、"))}</div>` : ""}
      ${goalLine}
      <div class="modal-actions"><button class="btn primary" data-act="continue">${L("继续（进入下一回合）")}</button></div>
    </div>
  </div>`;
}

function renderEventModal(ctx: PanelContext): string {
  const { state, config } = ctx;
  const pending = state.pendingEvent as { id: string; day: number };
  const ev = eventLookup(pending.id);
  if (!ev) {
    return `<div class="modal-back"><div class="modal"><h2>${L("事件数据缺失")}</h2>
      <div class="modal-actions"><button class="btn primary" data-act="event-skip">${L("继续")}</button></div></div></div>`;
  }
  const opts = ev.options.map((opt, i) => {
    const req = opt.require ? Object.keys(opt.require).map(k => {
      const key = k === "coins" ? "coin" : k;
      const need = (opt.require || {})[k];
      const have = key === "coin" ? state.coins : state.resources[key] || 0;
      return `${esc((config.resources as unknown as Record<string, { name: string }>)[key]?.name || key)} ${have}/${need}`;
    }).join(" · ") : "";
    const affordable = !opt.require || Object.keys(opt.require).every(k => {
      const key = k === "coins" ? "coin" : k;
      const need = (opt.require || {})[k];
      const have = key === "coin" ? state.coins : state.resources[key] || 0;
      return have >= need;
    });
    const preview = previewParts(config, opt.effect).map(p => `<span class="${p.tone}">${esc(TDeep(p.text))}</span>`).join(" · ");
    return `<button class="evt-opt" data-act="event-option" data-index="${i}" ${affordable ? "" : "disabled"}>
      <span class="evt-label">${esc(opt.label)}</span>
      <span class="evt-preview">${preview}${req ? " · " + L("门槛") + " " + req : ""}</span>
    </button>`;
  }).join("");
  // 声明了 art 但素材缺失时，回落到通用「有人叩门」横幅（没声明 art 的事件仍然只显示文字）。
  const artUrl = ev.art ? (assetUrl(ev.art) || assetUrl("ev_arrive")) : null;
  return `<div class="modal-back">
    <div class="modal event">
      ${artUrl ? `<div class="evt-art"><img src="${artUrl}" alt=""></div>` : ""}
      <div class="evt-body">
        <div class="evt-kind">${esc(ev.kind || "")}</div>
        <h2>${esc(ev.icon || "")} ${esc(ev.title)}</h2>
        <p class="evt-desc">${esc(ev.desc)}</p>
        <div class="evt-opts">${opts}</div>
      </div>
    </div>
  </div>`;
}

// 事件定义由 app 初始化时注入，面板层只负责渲染。
let eventLookup: (id: string) => GameEventDef | null = () => null;
export function setEventLookup(fn: (id: string) => GameEventDef | null): void {
  eventLookup = fn;
}

type PreviewFn = (config: Config, effect: EventEffect) => { text: string; tone: "gain" | "cost" | "neutral" }[];
let previewParts: PreviewFn = () => [];
export function setPreview(fn: PreviewFn): void {
  previewParts = fn;
}

function renderGameOverModal(state: GameState, config: Config): string {
  if (state.victory) {
    const built = Object.keys(state.facilities).length;
    const techs = (state.unlockedTechs || []).length;
    return `<div class="modal-back"><div class="modal victory">
      <h2>🏆 ${L(state.ending || "大业功成")}</h2>
      <p>${turnText(state.day)}${L("达成胜利结算，获得天赋点")} ${state.victoryPts}。</p>
      <div class="sum-line hint">${L("评分")} ${state.score || 0}/${config.victoryScore} · ${L("建筑")} ${built} · ${L("科技")} ${techs}</div>
      <div class="modal-actions">
        <button class="btn primary" data-act="endless">${L("继续无尽经营")}</button>
        <button class="btn ghost" data-act="new-game">${L("重开一局")}</button>
      </div></div></div>`;
  }
  const facs = Object.keys(state.facilities).length;
  return `<div class="modal-back"><div class="modal gameover">
    <h2>${L("产线破产")}</h2>
    <p>${turnText(state.day)}${L("，连续无法支付维护费。共运营")} ${facs} ${L("座设施，持有")} ${state.coins} ${L("金币")}。</p>
    <div class="modal-actions"><button class="btn primary" data-act="new-game">${L("重新开始")}</button>
      <button class="btn ghost" data-act="menu-open">${L("返回菜单")}</button></div>
  </div></div>`;
}

/** 供 app 使用：科技树、天赋、成就的可复用小组件。 */
export function techProgress(state: GameState, config: Config, branchId: string): string {
  const ids = branchTechIds(config, branchId);
  const done = ids.filter(id => state.unlockedTechs.indexOf(id) >= 0).length;
  return done + "/" + ids.length;
}

export function facilityCountText(state: GameState): string {
  const n = facilityTiles(state).length;
  return isEn() ? `${n} bldg.` : n + " 座";
}






