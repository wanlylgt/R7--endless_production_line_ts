// 阶段 2：v5 存档迁移（hydrateState 等价实现，保持幂等）。
// 规则从 legacy 原样搬，不改数值、不动结算。
import CONFIG from "../config/index";
import { defaultState, type GameState, type FacilityState, type TalentBonus } from "../core/state";
import { exploreTechForRegion, makeInputSlots } from "../core/map";
import { debtOf } from "../core/loans";

function isObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

export function migrateState(data: unknown): GameState | null {
  if (!isObj(data) || data.version !== CONFIG.version) return null;
  const base = defaultState();
  const s: GameState = { ...base, ...(data as Partial<GameState>) } as GameState;

  s.resources = { ...base.resources, ...(isObj(data.resources) ? data.resources : {}) } as Record<string, number>;
  s.map = (isObj(data.map) && data.map.regions && data.map.cellRegion)
    ? (data.map as unknown as GameState["map"]) : base.map;
  if (!s.map.cellSize) s.map.cellSize = 26;
  if (!s.map.spawn) s.map.spawn = { x: s.map.width / 2, y: s.map.height / 2 };

  const totalCells = s.map.width * s.map.height;
  if (!Array.isArray(s.map.cellModifiers) || s.map.cellModifiers.length !== totalCells) {
    const migrated: GameState["map"]["cellModifiers"] = new Array(totalCells);
    for (let i = 0; i < totalCells; i++) {
      const r = s.map.regions[s.map.cellRegion[i]];
      migrated[i] = r && (r as unknown as { modifiers?: unknown }).modifiers
        ? JSON.parse(JSON.stringify((r as unknown as { modifiers: unknown }).modifiers))
        : {};
    }
    s.map.cellModifiers = migrated;
  }
  // 地形改造引入的单格覆盖：老存档没有这个字段，补成全 null。
  if (!Array.isArray(s.map.tileOverride) || s.map.tileOverride.length !== totalCells) {
    s.map.tileOverride = new Array<string | null>(totalCells).fill(null);
  }
  if (Array.isArray(s.map.regions)) {
    s.map.regions.forEach(r => {
      if (r.type !== "ocean" && !r.exploreTech) r.exploreTech = exploreTechForRegion(r.type, r.cx, r.cy);
    });
  }

  function cellInMap(id: unknown): id is string {
    if (typeof id !== "string") return false;
    const m = /^c(\d+)_(\d+)$/.exec(id);
    if (!m) return false;
    return Number(m[1]) >= 0 && Number(m[2]) >= 0 && Number(m[1]) < s.map.width && Number(m[2]) < s.map.height;
  }

  s.unlockedRegions = Array.isArray(data.unlockedRegions)
    ? (data.unlockedRegions as unknown[]).filter((id): id is string =>
        typeof id === "string" && s.map.regions.some(r => r.id === id))
    : [];

  // 老存档修复：出生圈缺基础资源地形时免费补最近的一块。
  const essential: readonly string[] = CONFIG.map.startTerrains.slice(0, 8);
  essential.forEach(type => {
    const has = s.unlockedRegions.some(id => s.map.regions.find(r => r.id === id)?.type === type);
    if (has) return;
    const sp = CONFIG.map.spawn;
    const candidate = s.map.regions
      .filter(r => r.type === type && s.unlockedRegions.indexOf(r.id) < 0)
      .sort((a, b) => {
        const da = (a.cx - sp.x) ** 2 + (a.cy - sp.y) ** 2;
        const db = (b.cx - sp.x) ** 2 + (b.cy - sp.y) ** 2;
        return da - db;
      })[0];
    if (candidate) s.unlockedRegions.push(candidate.id);
  });

  const facilities = isObj(data.facilities) ? data.facilities : {};
  s.facilities = {};
  const facilityDefs = CONFIG.facilities as unknown as Record<string, unknown>;
  const attachDefs = CONFIG.attachments as unknown as { id: string }[];
  Object.keys(facilities).forEach(cellId => {
    const f = facilities[cellId];
    if (!isObj(f) || typeof f.key !== "string" || !facilityDefs[f.key]) return;
    if (!cellInMap(cellId)) return;
    const expected = makeInputSlots(f.key);
    const savedSlots = Array.isArray(f.slots) ? f.slots : [];
    const slots = savedSlots.length === expected.length
      ? expected.map((slot, i) => {
          const saved = isObj(savedSlots[i]) ? savedSlots[i] : {};
          return {
            allowed: slot.allowed.slice(),
            resource: typeof saved.resource === "string" && slot.allowed.indexOf(saved.resource) >= 0
              ? saved.resource : null
          };
        })
      : expected;
    const savedCard = isObj(f.card) ? f.card : null;
    const card = savedCard && savedCard.key === f.key
      ? { id: String(savedCard.id), key: f.key, day: Number(savedCard.day) || s.day }
      : { id: "restored_" + cellId + "_" + f.key, key: f.key, day: s.day };
    const equipped = Array.isArray(f.equipped)
      ? (f.equipped as unknown[]).filter((id): id is string =>
          typeof id === "string" && attachDefs.some(a => a.id === id))
      : [];
    s.facilities[cellId] = {
      key: f.key,
      card,
      slots,
      level: typeof f.level === "number" ? f.level : 1,
      equipped,
      equippedCards: Array.isArray(f.equippedCards) ? (f.equippedCards as string[]).slice() : [],
      lastOutput: typeof f.lastOutput === "string" ? f.lastOutput : null,
      disabledOnDay: typeof f.disabledOnDay === "number" ? f.disabledOnDay : null,
      fatigue: typeof f.fatigue === "number" ? f.fatigue : 0,
      fatigueRes: typeof f.fatigueRes === "string" ? f.fatigueRes : null,
      union: f.union === 1 || f.union === 2 ? f.union : 0
    } as FacilityState;
  });

  s.hand = Array.isArray(data.hand)
    ? (data.hand as unknown[]).filter((c): c is GameState["hand"][number] =>
        !!c && typeof c === "object" && typeof (c as { key?: unknown }).key === "string" &&
        !!facilityDefs[(c as { key: string }).key])
    : [];
  if (s.hand.length > 99) s.hand = s.hand.slice(0, 99);

  // 器物栏（第 12 条）：老存档的器物卡在手里，迁移到独立器物栏并从手牌摘掉。
  const handArtifacts: string[] = Array.isArray(data.hand)
    ? (data.hand as unknown[])
        .map(c => (isObj(c) && typeof c.key === "string" && attachDefs.some(a => a.id === c.key) ? c.key : null))
        .filter((x): x is string => !!x)
    : [];
  const savedArtifacts = Array.isArray(data.artifacts)
    ? (data.artifacts as unknown[]).filter((id): id is string =>
        typeof id === "string" && attachDefs.some(a => a.id === id))
    : [];
  s.artifacts = savedArtifacts.concat(handArtifacts);
  if (!(CONFIG.decks as unknown as Record<string, unknown>)[s.era]) s.era = CONFIG.start.era;
  s.unlockedTechs = Array.isArray(data.unlockedTechs) ? (data.unlockedTechs as string[]) : [];
  s.unlockedAttachments = Array.isArray(data.unlockedAttachments)
    ? (data.unlockedAttachments as unknown[]).filter((id): id is string =>
        typeof id === "string" && attachDefs.some(a => a.id === id))
    : [];

  Object.keys(s.facilities).forEach(cid => {
    const f = s.facilities[cid];
    f.equipped.forEach((attId, i) => {
      if (!f.equippedCards[i]) f.equippedCards[i] = "a_restore_" + cid + "_" + i + "_" + attId;
    });
  });

  s.completedOrderIds = Array.isArray(data.completedOrderIds) ? (data.completedOrderIds as string[]) : [];
  s.orderCounts = isObj(data.orderCounts) ? data.orderCounts as Record<string, number> : {};
  s.orderDailyCounts = isObj(data.orderDailyCounts) ? data.orderDailyCounts as Record<string, number> : {};
  s.dayOrders = Array.isArray(data.dayOrders) ? (data.dayOrders as GameState["dayOrders"]).slice() : [];
  s.rushExpired = isObj(data.rushExpired) ? data.rushExpired as Record<string, number> : {};
  s.rushBlocked = isObj(data.rushBlocked) ? data.rushBlocked as Record<string, number> : {};
  // 声望系统已移除（旧档里的 reputation 字段直接忽略）。
  s.fatigueNoticeShown = !!data.fatigueNoticeShown;
  s.contract = isObj(data.contract) && typeof data.contract.res === "string"
    ? data.contract as unknown as GameState["contract"] : null;
  s.contractOffer = isObj(data.contractOffer) && typeof data.contractOffer.res === "string"
    ? data.contractOffer as unknown as GameState["contractOffer"] : null;
  s.contractDoneCount = typeof data.contractDoneCount === "number" ? data.contractDoneCount : 0;
  s.reportHistory = Array.isArray(data.reportHistory)
    ? (data.reportHistory as GameState["reportHistory"]).slice(-14) : [];
  s.loansTotal = typeof data.loansTotal === "number" ? data.loansTotal : 0;
  s.runAchievements = Array.isArray(data.runAchievements) ? (data.runAchievements as string[]).slice() : [];
  s.victory = !!data.victory;
  s.victoryRewarded = !!data.victoryRewarded;
  s.victoryPts = typeof data.victoryPts === "number" ? data.victoryPts : 0;
  s.endlessMode = !!data.endlessMode;

  const tb: Record<string, unknown> = isObj(data.talentBonus)
    ? { ...(base.talentBonus as unknown as Record<string, unknown>), ...data.talentBonus }
    : { ...(base.talentBonus as unknown as Record<string, unknown>) };
  if (typeof tb.spreadPct === "number") {
    tb.sellBonus = Math.max(0, Math.floor(tb.spreadPct / 2));
    delete tb.spreadPct;
  }
  if (typeof tb.sellBonus !== "number") tb.sellBonus = 0;
  s.talentBonus = tb as unknown as TalentBonus;

  s.eventStreak = typeof data.eventStreak === "number" ? data.eventStreak : 0;
  s.eventEraCounts = isObj(data.eventEraCounts) ? data.eventEraCounts as Record<string, number> : {};
  s.eventSeenIds = Array.isArray(data.eventSeenIds) ? (data.eventSeenIds as string[]) : [];
  s.eventLog = Array.isArray(data.eventLog) ? (data.eventLog as unknown[]).slice(-40) : [];
  s.pendingEvent = isObj(data.pendingEvent) && typeof data.pendingEvent.id === "string" ? data.pendingEvent : null;
  // 时代政策：老存档没有该字段，补 null（下次进入新时代时正常弹出三选一）。
  const policyRaw = data.eraPolicy;
  s.eraPolicy = isObj(policyRaw) && typeof policyRaw.era === "string" && typeof policyRaw.id === "string"
    ? { era: policyRaw.era, id: policyRaw.id } : null;
  // 时代兴衰：老存档没有该字段，按普通时代起步（下次结算会自动重算）。
  s.eraAge = data.eraAge === "dark" || data.eraAge === "light" ? data.eraAge : "normal";
  // 信用贷款：老存档只有单个 debt 数字，没有逐笔记录。
  // 老档的 debt 视为一笔「当天放款」的贷款，余额按它继续滚，避免直接抹掉玩家的欠款。
  const savedLoans = Array.isArray(data.creditLoans) ? (data.creditLoans as unknown[]) : [];
  s.creditLoans = savedLoans
    .map(l => {
      const obj = l as { principal?: unknown; day?: unknown; kind?: unknown };
      const principal = typeof obj.principal === "number" ? Math.max(0, Math.floor(obj.principal)) : 0;
      const day = typeof obj.day === "number" ? obj.day : s.day;
      const kind = obj.kind === "mortgage" ? "mortgage" as const : "normal" as const;
      return principal > 0 ? { principal, day, kind } : null;
    })
    .filter((l): l is { principal: number; day: number; kind: "normal" | "mortgage" } => !!l);
  if (!s.creditLoans.length) {
    const legacyDebt = typeof data.debt === "number" ? Math.floor(data.debt) : 0;
    s.creditLoans = legacyDebt > 0 ? [{ principal: legacyDebt, day: s.day, kind: "normal" }] : [];
  }
  s.loanCooldownUntil = typeof data.loanCooldownUntil === "number" ? Math.max(0, data.loanCooldownUntil) : 0;
  s.debt = debtOf(s, CONFIG);
  s.drought = isObj(data.drought) && typeof data.drought.key === "string" && typeof data.drought.until === "number" && data.drought.until > 0
    ? data.drought as unknown as GameState["drought"] : null;
  s.merchantStipend = typeof data.merchantStipend === "number" && data.merchantStipend > 0 ? data.merchantStipend : 0;
  // 老存档没有宝石：补 0，避免 undefined 参与运算。
  if (typeof s.resources.gem !== "number") s.resources.gem = 0;

  Object.keys(s.facilities).forEach(cid => {
    const f = s.facilities[cid];
    if (typeof f.fatigue !== "number") f.fatigue = 0;
    if (typeof f.fatigueRes !== "string") f.fatigueRes = null;
  });

  // 订单需求随配置调整，读档时重建缓存（同周期哈希固定，内容不变）。
  s.orderCycle = -1;
  s.orderList = [];
  s.logs = Array.isArray(data.logs) ? (data.logs as unknown[]) : [];
  s.selectedCellId = cellInMap(data.selectedCellId) ? data.selectedCellId : null;
  s.buildModeCardId = null;
  s.mapZoom = typeof data.mapZoom === "number" && data.mapZoom > 0
    ? Math.max(0.15, Math.min(2.5, data.mapZoom)) : CONFIG.map.defaultZoom;
  s.showRegionLabels = data.showRegionLabels !== false;
  s.phase = s.gameOver ? "gameover" : (typeof data.phase === "string" ? data.phase : "day");
  if (s.phase === "event" && !s.pendingEvent) s.phase = s.lastSummary ? "summary" : "day";
  if (s.phase === "summary" && !s.lastSummary) s.phase = "day";
  return s;
}

