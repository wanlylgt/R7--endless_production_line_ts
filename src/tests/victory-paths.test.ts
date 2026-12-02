import { describe, it, expect } from "vitest";
import CONFIG from "../config/index";
import { defaultState, type GameState } from "../core/state";
import { settleNight } from "../core/settlement";
import {
  techProjectReady, techProjectMissing, startTechProject, advanceTechProject,
  resourceReady, resourceGap, deliverResourceVictory
} from "../core/victory";

function fresh(): GameState {
  const s = defaultState();
  s.phase = "day";
  return s;
}

const P = CONFIG.victoryPaths;


describe("科技胜利：装配总厂", () => {
  it("前置科技未齐不能开工，缺项可点名", () => {
    const s = fresh();
    expect(techProjectReady(s, CONFIG)).toBe(false);
    expect(techProjectMissing(s, CONFIG).length).toBe(P.tech.requiredTechs.length);
    expect(startTechProject(s, CONFIG)).toBe(false);
    expect(s.techProject).toBeNull();
  });

  it("前置齐了可开工，供料够则 3 晚推进后完工", () => {
    const s = fresh();
    s.unlockedTechs = [...P.tech.requiredTechs];
    Object.keys(P.tech.perTurn).forEach(k => { s.resources[k] = 40; });
    expect(startTechProject(s, CONFIG)).toBe(true);
    expect(s.techProject!.turnsDone).toBe(0);

    expect(advanceTechProject(s, CONFIG)).toBe(false);
    expect(s.techProject!.turnsDone).toBe(1);
    expect(s.resources.ironIngot).toBe(40 - P.tech.perTurn.ironIngot);

    expect(advanceTechProject(s, CONFIG)).toBe(false);
    expect(advanceTechProject(s, CONFIG)).toBe(true); // 第 3 晚完工
    expect(s.techProject).toBeNull();
  });

  it("供料断掉则进度清零", () => {
    const s = fresh();
    s.unlockedTechs = [...P.tech.requiredTechs];
    s.resources.ironIngot = 0;
    startTechProject(s, CONFIG);
    s.techProject!.turnsDone = 2;
    expect(advanceTechProject(s, CONFIG)).toBe(false);
    expect(s.techProject).toBeNull();
  });

  it("结算夜里完工即判科技胜利，结局为工业标准化", () => {
    const s = fresh();
    s.unlockedTechs = [...P.tech.requiredTechs];
    Object.keys(P.tech.perTurn).forEach(k => { s.resources[k] = 40; });
    startTechProject(s, CONFIG);
    s.techProject!.turnsDone = 2; // 只差最后一晚

    const summary = settleNight(s, CONFIG, () => 1);
    expect(summary).not.toBeNull();
    expect(s.victory).toBe(true);
    expect(s.ending).toBe(P.tech.ending);
    expect(summary!.victory).toBe(true);
  });
});

describe("资源胜利：产业交割", () => {
  it("只看成品库存，够不够一眼可判", () => {
    const s = fresh();
    expect(resourceReady(s, CONFIG)).toBe(false);
    expect(resourceGap(s, CONFIG)).toContain("/");
    Object.keys(P.resource.needs).forEach(k => { s.resources[k] = (P.resource.needs as unknown as Record<string, number>)[k]; });
    expect(resourceReady(s, CONFIG)).toBe(true);
  });

  it("交割一次性扣光库存并判胜，金币与联合体都不参与", () => {
    const s = fresh();
    s.coins = 0; // 克隆币也要能赢
    Object.keys(P.resource.needs).forEach(k => { s.resources[k] = (P.resource.needs as unknown as Record<string, number>)[k] + 10; });
    expect(deliverResourceVictory(s, CONFIG)).toBe(true);
    Object.keys(P.resource.needs).forEach(k => { expect(s.resources[k]).toBe(10); });
  });

  it("库存不足时只报缺口、不扣任何东西", () => {
    const s = fresh();
    s.resources.steel = 0;
    s.resources.furniture = 60;
    s.resources.cloth = 60;
    expect(deliverResourceVictory(s, CONFIG)).toBe(false);
    expect(s.resources.furniture).toBe(60);
    expect(resourceGap(s, CONFIG)).not.toBe("");
  });
});

