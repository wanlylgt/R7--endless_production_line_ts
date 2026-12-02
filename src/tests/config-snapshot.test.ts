import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import legacyFixture from "./legacy-config.fixture.json";

describe("阶段 1 · CONFIG 与 legacy fixture 逐项一致", () => {
  it("顶层键集合完全一致（victoryScore / scoreValues / scoreBonus / victoryPaths / ages 为新增键）", () => {
    // 第 18 轮：为胜利加了建筑/科技/金币里程碑，CONFIG 顶层多一个 victoryReq，
    // 其余键仍必须与 legacy 基线逐项一致（防止误删/误加）。
    // 评审：游戏没有回合上限，victoryDay 已删除，不再作为顶层键。
    const expected = [
      ...legacyFixture.keys.filter((k) => k !== "victoryDay"),
      "victoryScore", "scoreValues", "scoreBonus", "victoryPaths", "ages"
    ].sort();
    expect(Object.keys(CONFIG).sort()).toEqual(expected);
  });

  it("数量快照与 legacy 基线相同", () => {
    const c = legacyFixture.counts;
    expect(Object.keys(CONFIG.resources).length).toBe(c.resources);
    expect(Object.keys(CONFIG.tileTypes).length).toBe(c.tileTypes);
    expect(Object.keys(CONFIG.facilities).length).toBe(c.facilities);
    expect(CONFIG.attachments.length).toBe(c.attachments);
    expect(CONFIG.techs.length).toBe(c.techs);
    // 声望系统移除后，成就「名声远扬」(rep30) 一并删除：17 → 16。
    expect(CONFIG.orders.catalog.length).toBe(c.orderCatalog);
    expect(Object.values(CONFIG.events.pool).reduce((n, p) => n + p.length, 0)).toBe(c.events);
    expect(Object.values(CONFIG.talents.nodes).reduce((n, b) => n + b.reduce((m, l) => m + l.length, 0), 0)).toBe(c.talentNodes);
  });
});

describe("阶段 1 · CONFIG 数量快照（与 legacy 基线一致）", () => {
  it("资源 / 地形 / 设施数量", () => {
    expect(Object.keys(CONFIG.resources).length).toBe(19);
    expect(Object.keys(CONFIG.tileTypes).length).toBe(9);
    expect(Object.keys(CONFIG.facilities).length).toBe(18);
  });

  it("器物书籍 37（器物 34 + 书籍 3）", () => {
    expect(CONFIG.attachments.length).toBe(37);
    expect(CONFIG.attachments.filter(a => a.kind === "artifact").length).toBe(34);
    expect(CONFIG.attachments.filter(a => a.kind === "book").length).toBe(3);
  });

  it("科技 51（农 11 / 工 18 / 商 7 / 探 5 / 资 10）", () => {
    expect(CONFIG.techs.length).toBe(51);
    const counts: Record<string, number> = {};
    for (const ids of Object.values(CONFIG.techTree.tiers)) {
      for (const tier of ids) for (const id of tier) counts[id] = (counts[id] || 0) + 1;
    }
    expect(Object.keys(counts).length).toBe(51);
  });

  it("天赋 48 节点 / 成就 16 / 订单模板 19 / 事件 18", () => {
    const talentNodes = Object.values(CONFIG.talents.nodes)
      .reduce((n, branches) => n + branches.reduce((m, limb) => m + limb.length, 0), 0);
    expect(talentNodes).toBe(48);
    expect(CONFIG.achievements.length).toBe(16); // 删除 rep30 成就
    expect(CONFIG.orders.catalog.length).toBe(19); // 新增「家具套件」「重工合同」两张组合单
    const events = Object.values(CONFIG.events.pool).reduce((n, pool) => n + pool.length, 0);
    expect(events).toBe(18);
  });

  it("地图 49×62 / 64 区域 / 存档键", () => {
    expect(CONFIG.map.width).toBe(62);
    expect(CONFIG.map.height).toBe(49);
    expect(CONFIG.map.regionCount).toBe(64);
    expect(CONFIG.saveKey).toBe("endlessProductionLine.save.v5");
  });
});

describe("阶段 1 · 配置值零改动抽检", () => {
  it("贸易站：平原/农田可建 / 固定 +3 金币 / 0 维护 / 联合体配方", () => {
    expect(CONFIG.facilities.trade.tileTypes).toEqual(["empty", "farmland"]);
    expect((CONFIG.facilities.trade as unknown as { outputs: Record<string, number> }).outputs.coin).toBe(3);
    expect(CONFIG.facilities.trade.upkeep).toBe(0);
    const tiers = (CONFIG.facilities.trade as unknown as {
      unionTiers: Record<string, { outputs: Record<string, number>; inputs?: Record<string, number> }>;
    }).unionTiers;
    expect(tiers["1"].outputs).toEqual({ coin: 10, food: 2 });
    expect(tiers["1"].inputs).toBeUndefined();
    expect(tiers["2"].outputs).toEqual({ coin: 20, food: 4 });
    expect(tiers["2"].inputs).toBeUndefined();
  });

  it("整数化经济参数与 legacy fixture 一致", () => {
    expect(CONFIG.market.sellPrices.wood).toBe(legacyFixture.samplePrices.wood);
    expect(CONFIG.market.sellPrices.machine).toBe(legacyFixture.samplePrices.machine);
    expect(CONFIG.fatigue.recoverPerNight).toBe(legacyFixture.balance.fatigueRecover);
    expect(CONFIG.endless.upkeepGrowthCap).toBe(legacyFixture.balance.endlessCap);
    expect(CONFIG.orders.rush.breachCoinPct).toBe(legacyFixture.balance.rushBreach);
  });
});




