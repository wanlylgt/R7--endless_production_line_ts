import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { setLang } from "../i18n";
import { T, TDeep } from "../i18n/phrases";

const CJK = /[\u4e00-\u9fff]/;

beforeEach(() => setLang("en"));
afterEach(() => setLang("zh"));

describe("English dynamic text (T / TDeep)", () => {
  it("中文模式下 T/TDeep 原样返回", () => {
    setLang("zh");
    const s = "在 河畔原野 建成 农田。";
    expect(T(s)).toBe(s);
    expect(TDeep(s)).toBe(s);
  });

  it("建造 / 卡牌 / 市场 / 结算等整句", () => {
    const cases: [string, string][] = [
      ["在 河畔原野 建成 农田。", "Built Farmland on Riverside Plains."],
      ["手牌已满，本回合少发 2 张。", "Hand full — drew 2 fewer card(s)."],
      ["木材 库存不足，无法出售。", "Not enough Wood to sell."],
      ["市场卖出 1 木材，获得 2 金币。", "Sold 1 Wood for 2 gold."],
      ["第 3 回合结算开始。", "Settlement for turn 3 begins."],
      ["结算完成：金币 +5，维护费 2/2。", "Settlement done: gold +5, upkeep 2/2."],
      ["连续 2 回合完全无法支付维护费，产线破产。", "Upkeep unpaid for 2 turns in a row — the line went bankrupt."],
      ["获得器物/书籍「石斧」，已放入器物栏。", "Acquired \"Stone Axe\" — stored in the artifact rack."],
      ["农田 尚未解锁（🔒）。", "Farmland is locked (🔒)."],
      ["该设施本回合停摆，无法投料。", "This facility is idle this turn — cannot feed it."],
      ["此槽不接受 木材，需要 铁矿/煤。", null as unknown as string]
    ];
    for (const [zh, en] of cases) {
      const out = TDeep(zh);
      expect(CJK.test(out), zh + " -> " + out).toBe(false);
      if (en) expect(out).toBe(en);
      else expect(out).toContain("Wood");
    }
  });

  it("拼接类提示不留中文", () => {
    const list = [
      "第 1 回合发牌 4 张设施卡 + 1 张器物卡。",
      "「河畔原野」尚未踏勘，需先完成区域探索科技：区域探索，之后才可购买。",
      "解锁区域：河畔原野（花费 12 金币）。",
      "升级到 铁犁牛耕起步 需先解锁前置科技。",
      "河畔原野 的 农田 升级为 铁犁牛耕起步。",
      "从 河畔原野 卸下 石斧，已放回器物栏。",
      "为 河畔原野 的 农田 装备 石斧（已从器物栏取出）。",
      "无法为 农田 装备 石斧（目标不符/已装备/槽满）。",
      "把「农田」从 河畔原野 移到 沃野平原。",
      "「农田」是联合体成员，不能单独搬家。",
      "从 河畔原野 取下 农田 卡牌，已放回手牌；槽内原料退回，器物回到器物栏。",
      "弃掉 1 张 农田，换得 2 金币（腾出手牌空间）。",
      "开局赠送 3 张骨架卡（伐木场 / 采石场 / 农田）。",
      "经营评分达到 250/1000，距离结算胜利还差 750 分。",
      "🏆 第 150 回合：经营评分 1000/1000，达成胜利结算，结局「工业帝国」！",
      "贸易站可 2×2 合并为「联合体」、3×3 合并为「托拉斯」，需先研究垄断科技。",
      "手牌已超过上限（10），在降到上限以下前暂停每回合发牌。",
      "订单完成：木材收购，获得 12 金币（本日已交付）。",
      "订单 木材收购 本日已交付，明天再来。",
      "供货协议违约：逾期未交齐，追回预付 30 金币（实收 10）。",
      "供货协议履行完毕！尾款 +20 金币。",
      "加急单按期交付，加急奖励按 +50% 结算。",
      "加急单「加急」逾期：罚金 10 金币，下周期该栏位锁定。",
      "协议交付第 2/3 批（5 木材），+12 金币。",
      "材料不足：木材 3/1，铁锭 0/2",
      "金币不足（需 30，现有 10）。",
      "把 河畔原野 的一块森林改造成农田，耗 20 金币。",
      "天赋加成已生效：金币 +2。",
      "地图 62×49 · 65 个区域。",
      "商会送来一份长期供货协议报价（3 回合内有效），可在订单面板查看。",
      "🏆 第 150 回合：经营评分 1000/1000，达成胜利结算，结局「工业帝国」！",
      "「装配总厂」开工：连续 3 回合供料，断供则进度清零。",
      "「装配总厂」推进 1/3。",
      "「装配总厂」供料中断，进度清零（需 铁锭 6 / 钢 3 / 机械 2）。",
      "🏆 第 12 回合：建成「装配总厂」，达成科技胜利，结局「工业标准化」！",
      "「产业交割」库存不足：钢锭 60/100 · 布料 40/60。",
      "🏆 第 20 回合：完成「产业交割」，达成资源胜利，结局「产业巨擘」！",
      "事件「旱灾」→ 忍受旱情：农场产出 -1，持续 3 回合",
      "💰 河畔原野·农田 挖到 1 颗宝石（奢侈品，可向商人换取长期资助）。"
    ];
    for (const zh of list) {
      const out = TDeep(zh);
      expect(CJK.test(out), zh + "  ==>  " + out).toBe(false);
    }
  });

  it("事件效果预览不留中文", () => {
    const list = [
      "献上 1 颗宝石 → 此后每回合 +5 金币（可叠加）",
      "农场产出 -1，持续 3 回合",
      "损失最多 5 单位最大库存资源",
      "3% 概率 +10 金币",
      "获得 2 张「农田」卡",
      "获得 1 件「石斧」器物",
      "金币 +10",
      "无直接影响"
    ];
    for (const zh of list) {
      const out = TDeep(zh);
      expect(CJK.test(out), zh + "  ==>  " + out).toBe(false);
    }
  });
});







