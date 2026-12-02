// 英文模式下，把 core 层「拼接出来的」动态文案（日志 / 提示 / 效果预览）转成英文。
// 策略：先查词表精确命中，再按「整句正则规则」（带捕获组、可保语序），最后兜底替换零散中文片段。
// 中文模式完全不启用（T 直接原样返回），因此中文输出与改动前逐字一致。
import { isEn } from "./index";
import { ZH_EN } from "./dict";

type Rule = [RegExp, string];

// 1) 整句规则：能拿到完整句式的，直接按语义重排成英文。
const SENTENCES: Rule[] = [
  // ---- 多路线胜利：科技项目 / 资源交割 ----
  [/^「(.+?)」前置未完成：还需解锁 (\d+) 项高阶科技。$/, "\"$1\" prerequisites unmet: $2 top-tier techs still missing."],
  [/^「(.+?)」开工：连续 (\d+) 回合供料，断供则进度清零。$/, "\"$1\" started: keep it fed for $2 consecutive turns — a missed supply resets progress."],
  [/^「(.+?)」供料中断，进度清零（需 (.+?)）。$/, "\"$1\" supply cut — progress reset (needs $2)."],
  [/^「(.+?)」推进 (\d+)\/(\d+)。$/, "\"$1\" progress $2\/$3."],
  [/^「(.+?)」库存不足：(.+?)。$/, "\"$1\": stock too low ($2)."],
  [/^🏆 第 (\d+) 回合：建成「(.+?)」，达成科技胜利，结局「(.+?)」！$/, "🏆 Turn $1: \"$2\" completed — science victory, ending \"$3\"!"],
  [/^🏆 第 (\d+) 回合：完成「(.+?)」，达成资源胜利，结局「(.+?)」！$/, "🏆 Turn $1: \"$2\" fulfilled — resource victory, ending \"$3\"!"],
  // ---- cards ----
  [/^手牌已满，本回合少发 (\d+) 张。$/, "Hand full — drew $1 fewer card(s)."],
  [/^获得器物\/书籍「(.+?)」，已放入器物栏。$/, "Acquired \"$1\" — stored in the artifact rack."],
  [/^第 (\d+) 回合发牌 (\d+) 张设施卡 \+ 1 张器物卡 \+ 1 张贸易站。$/,
    "Turn $1: drew $2 facility card(s) + 1 artifact card + 1 Trade Post."],
  [/^第 (\d+) 回合发牌 (\d+) 张设施卡 \+ 1 张器物卡。$/,
    "Turn $1: drew $2 facility card(s) + 1 artifact card."],
  [/^第 (\d+) 回合发牌 (\d+) 张设施卡 \+ 1 张贸易站。$/,
    "Turn $1: drew $2 facility card(s) + 1 Trade Post."],
  [/^第 (\d+) 回合发牌 (\d+) 张设施卡。$/,
    "Turn $1: drew $2 facility card(s)."],
  [/ \+ 1 张器物卡/g, " + 1 artifact card"],
  [/ \+ 1 张贸易站/g, " + 1 Trade Post"],
  [/^(.+?) 尚未解锁（🔒）。$/, "$1 is locked (🔒)."],
  [/^(.+?) 已有设施，不能重复建造。$/, "$1 already has a facility."],
  [/^(.+?) 已有设施，不能再放一座$/, "$1 already has a facility — cannot place another"],
  [/^(.+?) 不能建在(.+?)上。$/, "$1 cannot be built on $2."],
  [/^在 (.+?) 建成 (.+?)。$/, "Built $2 on $1."],
  [/^「(.+?)」是联合体成员，不能单独搬家。$/, "\"$1\" is a union member — cannot be moved alone."],
  [/^把「(.+?)」从 (.+?) 移到 (.+?)。$/, "Moved \"$1\" from $2 to $3."],
  [/^「(.+?)」已是联合体 \/ 托拉斯成员，合并后不可单独拆除。$/, "\"$1\" belongs to a union / trust — cannot be demolished separately."],
  [/^从 (.+?) 取下 (.+?) 卡牌，已放回手牌；槽内原料退回，器物回到器物栏。$/,
    "Picked up \"$2\" from $1 — card back to hand; inputs refunded, artifacts back to the rack."],
  [/^手牌已超过上限（(\d+)），在降到上限以下前暂停每回合发牌。$/,
    "Hand over the limit ($1) — draws are paused until it drops below."],
  [/^弃掉 1 张 (.+?)，腾出手牌空间。$/, "Discarded 1 $1 to free hand space."],
  [/^弃掉 1 张 (.+?)，换得 (\d+) 金币（腾出手牌空间）。$/, "Discarded 1 $1 for $2 gold (frees hand space)."],
  [/^开局赠送 (\d+) 张骨架卡（(.+?)）。$/, "Starting bonus: $1 backbone cards ($2)."],
  [/^贸易站可 2×2 合并为「联合体」、3×3 合并为「托拉斯」，需先研究垄断科技。$/,
    "Trade Posts merge 2×2 into a Cooperative or 3×3 into a Trust — requires the monopoly tech."],
  [/^尚未解锁「(.+?)」器物对应的科技，或该器物不存在。$/, "The tech for artifact \"$1\" is not unlocked, or that artifact does not exist."],
  [/^无法为 (.+?) 装备 (.+?)（目标不符\/已装备\/槽满）。$/, "Cannot equip $2 on $1 (wrong target / already equipped / slots full)."],
  [/^为 (.+?) 的 (.+?) 装备 (.+?)（已从器物栏取出）。$/, "Equipped $3 on $2 at $1 (taken from the rack)."],
  [/^没有可装备 (.+?) 的空槽。$/, "No empty slot can take $1."],
  [/^从 (.+?) 卸下 (.+?)，已放回器物栏。$/, "Unequipped $2 from $1 — returned to the rack."],
  // ---- 典当（黑暗时代急救）----
  [/^典当 (.+?) 的 (.+?)，得 (\d+) 金币；设施已拆除，槽内原料与器物已退回。$/, "Pawned $2 at $1 for $3 gold — dismantled; inputs and gear returned."],
  [/^典当 (.+?) 的 (.+?)，得 (\d+) 金币；设施已拆除。$/, "Pawned $2 at $1 for $3 gold — dismantled."],
  [/只有黑暗时代才能典当设施。/g, "Facilities can only be pawned in a Dark Age."],
  [/^「(.+?)」是联合体 \/ 托拉斯成员，不能典当。$/g, "\"$1\" is a Union / Trust member — cannot be pawned."],
  [/^(.+?) 不可升级。$/, "$1 cannot be upgraded."],
  [/^(.+?) 已达最高阶段。$/, "$1 is already at its top stage."],
  [/^升级到 (.+?) 需先解锁前置科技。$/, "Upgrading to $1 needs a prerequisite tech."],
  [/^资源不足，无法升级到 (.+?)。$/, "Not enough resources to upgrade to $1."],
  [/^(.+?) 的 (.+?) 升级为 (.+?)。$/, "$2 on $1 upgraded to $3."],
  [/^该输入槽已有 (.+?)。$/, "That input slot already holds $1."],
  [/^此槽不接受 (.+?)，需要 (.+?)。$/, "This slot does not accept $1 — it needs $2."],
  [/^(.+?) 库存不足。$/, "Not enough $1."],
  [/^向 (.+?) 的 (.+?) 投入 1 (.+?)。$/, "Fed 1 $3 into $2 at $1."],
  [/^从 (.+?) 取回 1 (.+?)。$/, "Took back 1 $2 from $1."],
  [/^没有找到需要 (.+?) 的空输入槽。$/, "No empty input slot needs $1."],

  // ---- contracts ----
  [/^签订供货协议：每回合最多交付 (\d+) (.+?) × (\d+) 次，预付 \+(\d+) 金币，第 (\d+) 回合前须完成。$/,
    "Supply contract signed: up to $1 $2 per turn for $3 deliveries; prepaid +$4 gold; due before turn $5."],
  [/^库存 (.+?) 不足 (\d+)，无法向协议交付。$/, "Not enough $1 ($2 needed) — cannot deliver to the contract."],
  [/^协议交付第 (\d+)\/(\d+) 批（(\d+) (.+?)），\+(\d+) 金币。$/, "Contract delivery $1/$2 ($3 $4), +$5 gold."],
  [/^供货协议履行完毕！尾款 \+(\d+) 金币。$/, "Supply contract completed! Final payment +$1 gold."],
  [/^供货协议违约：逾期未交齐，追回预付 (\d+) 金币（实收 (\d+)）。$/,
    "Supply contract breached: prepaid $1 gold reclaimed (kept $2)."],

  // ---- economy ----
  [/^(手动|自动)贷款 \+(\d+) 金币，第 (\d+) 回合前需偿还（约 (\d+)）。$/, "$1 loan +$2 gold, repay by turn $3 (about $4)."],
  [/^连续 (\d+) 回合完全无法支付维护费，产线破产。$/, "Upkeep unpaid for $1 turns in a row — the line went bankrupt."],
  [/^第 (\d+) 回合到了，但胜利条件尚未达成：建筑 (\d+)\/(\d+)、科技 (\d+)\/(\d+)、金币 (\d+)\/(\d+)。继续经营，达标后自动结算胜利。$/,
    "Turn $1 reached, but the victory milestones are not met yet: buildings $2/$3, techs $4/$5, gold $6/$7. Keep playing — victory settles automatically once they are met."],
  [/^胜利条件未达成：建筑 (\d+)\/(\d+) · 科技 (\d+)\/(\d+) · 金币 (\d+)\/(\d+)$/,
    "Victory milestones not met: buildings $1/$2 · techs $3/$4 · gold $5/$6"],
  [/建筑 (\d+)\/(\d+)/g, "buildings $1/$2"],
  [/科技 (\d+)\/(\d+)/g, "techs $1/$2"],
  [/金币 (\d+)\/(\d+)/g, "gold $1/$2"],

  // ---- market ----
  [/^(.+?) 库存不足，无法出售。$/, "Not enough $1 to sell."],
  [/^市场卖出 (\d+) (.+?)，获得 (\d+) 金币。$/, "Sold $1 $2 for $3 gold."],
  [/^金币不足，购买 (\d+) (.+?) 需要 (\d+) 金币。$/, "Not enough gold: buying $1 $2 costs $3."],
  [/^市场买入 (\d+) (.+?)，花费 (\d+) 金币。$/, "Bought $1 $2 for $3 gold."],

  // ---- monopoly ----
  [/^没有包含该设施的 (\d+)×(\d+) 可合并方阵（要求全部解锁、已建设施且未合并过）。$/,
    "No mergeable $1×$2 block around that facility (all tiles must be unlocked, built and unmerged)."],
  [/^金币不足：合并需要 (\d+) 金币（成员总造价 × 60% 向上取整）。$/,
    "Not enough gold: merging costs $1 (60% of members' build cost, rounded up)."],
  [/^完成(.+?)合并：(.+?)，支付 (\d+) 金币；成员每项产出永久加成，且不可再拆除。$/,
    "Completed $1 merge: $2, paid $3 gold; members keep a permanent output bonus and can never be split."],

  // ---- regions ----
  [/^「(.+?)」尚未踏勘，需先完成区域探索科技：(.+?)，之后才可购买。$/,
    "\"$1\" is unsurveyed — research $2 first, then it can be bought."],
  [/^金币不足，解锁 (.+?) 需要 (\d+) 金币。$/, "Not enough gold: unlocking $1 costs $2."],
  [/^解锁区域：(.+?)（花费 (\d+) 金币）。$/, "Region unlocked: $1 (cost $2 gold)."],
  [/^解锁区域：(.+?)。$/, "Region unlocked: $1."],

  // ---- terraform ----
  [/^(.+?) 上有设施，先拆下或搬走再改造。$/, "$1 has a facility — remove or move it before terraforming."],
  [/^已经是(.+?)了。$/, "It is already $1."],
  [/^需要科技「(.+?)」。$/, "Needs the tech \"$1\"."],
  [/^金币不足（需 (\d+)，现有 (\d+)）。$/, "Not enough gold (need $1, have $2)."],
  [/^材料不足：(.+?)$/, "Missing materials: $1"],
  [/^把 (.+?) 的一块(.+?)改造成(.+?)，耗 (\d+) 金币。$/, "Terraformed a tile of $1 at $2 into $3 for $4 gold."],

  // ---- turn ----
  [/^天赋「探险」：额外免费解锁 (\d+) 个区域。$/, "Talent Explorer: $1 more region(s) unlocked for free."],
  [/^天赋加成已生效：金币 \+(\d+)。$/, "Talent bonus applied: +$1 gold."],
  // ---- 时代兴衰 ----
  [/^迈入光明时代：之后新获得的评分 ×(\d+)%。$/, "Entered a Golden Age: score gained from now on is ×$1%."],
  [/^跌入黑暗时代：之后新获得的评分 ×(\d+)%。$/, "Fell into a Dark Age: score gained from now on is ×$1%."],
  [/^回到普通时代：之后新获得的评分 ×(\d+)%。$/, "Back to a Normal Age: score gained from now on is ×$1%."],
  [/^地图 (\d+)×(\d+) · (\d+) 个区域。$/, "Map $1×$2 · $3 regions."],
  [/^商会送来一份长期供货协议报价（(\d+) 回合内有效），可在订单面板查看。$/,
    "The guild sends a long-term supply offer (valid $1 turns) — see the Orders panel."],
  [/^进入无尽经营模式：维护费附加已封顶 \+(\d+)，继续拓展你的产线。$/,
    "Endless mode: upkeep surcharge capped at +$1. Keep expanding your line."],

  // ---- settlement ----
  [/^第 (\d+) 回合结算开始。$/, "Settlement for turn $1 begins."],
  [/^🏆 第 (\d+) 回合：经营评分 (\d+)\/(\d+)，达成胜利结算，结局「(.+?)」！$/, "🏆 Turn $1: management score $2/$3 — victory settlement reached, ending \"$4\"!"],
  [/^经营评分达到 (\d+)\/(\d+)，距离结算胜利还差 (\d+) 分。$/, "Management score reached $1\/$2 — $3 points short of a victory settlement."],
  // ---- 时代政策 / 事件加分 ----
  [/^经营评分 \+(\d+)$/, "Score +$1"],
  [/^时代政策生效：(.+?)（(.+?)）$/, "Policy in effect: $1 ($2)"],
  [/^时代政策：(.+?)（(.+?)）$/, "Policy: $1 ($2)"],
  [/^你的事业进入了「(.+?)」。往哪边使力.*$/, "Your enterprise has entered \"$1\". Choose a focus for this era — farming steadies the granary, industry trims costs, commerce fattens orders. Only the latest policy stays active; you can re-pick when the next era begins."],


  [/^结算完成：金币 (.+?)，维护费 (\d+)\/(\d+)。$/, "Settlement done: gold $1, upkeep $2/$3."],
  [/^加急单「(.+?)」逾期：罚金 (\d+) 金币，下周期该栏位锁定。$/,
    "Rush order \"$1\" overdue: fine $2 gold; that slot is locked next cycle."],

  // ---- orders ----
  [/^订单「(.+?)」因上期加急单逾期被锁定，本周期无法交付。$/,
    "Order \"$1\" is locked because a rush order was late — cannot deliver this cycle."],
  [/^加急单按期交付，加急奖励按 \+(\d+)% 结算。$/, "Rush order delivered on time — rush bonus paid at +$1%."],
  [/^订单完成：(.+?)，获得 (\d+) 金币（本日已交付）。$/, "Order complete: $1, +$2 gold (already delivered today)."],
  [/^订单 (.+?) 本日已交付，明天再来。$/, "Order $1 already delivered today — come back tomorrow."],
  [/^订单 (.+?) 资源不足，暂时无法交付。$/, "Order $1: not enough resources to deliver yet."],

  // ---- events ----
  [/^损失最多 (\d+) 单位最大库存资源$/, "Lose up to $1 unit of your largest stock"],
  [/^农场产出 -1，持续 (\d+) 回合$/, "Farm output −1 for $1 turn(s)"],
  [/^献上 1 颗宝石 → 此后每回合 \+(\d+) 金币（可叠加）$/,
    "Offer 1 gem → +$1 gold every turn from now on (stacks)"],
  [/^获得 (\d+) 张「(.+?)」卡$/, "Gain $1 × \"$2\" card(s)"],
  [/^获得 (\d+) 件「(.+?)」器物$/, "Gain $1 × \"$2\" artifact(s)"],
  [/(\d+)% 概率 (.+)$/, "$1% chance: $2"],
  [/^（结果：(.+?)）$/, "(Result: $1)"],

  // ---- gems ----
  [/^💎 (.+?) 挖到 1 颗宝石（奢侈品，可向商人换取长期资助）。$/,
    "💎 $1 struck a gem (a luxury — trade it to a merchant for long-term funding)."],
  [/^💎 (.+?) 挖到 1 颗宝石（奢侈品）。$/, "💎 $1 struck a gem (a luxury)."],
  [/^商人按约送来资助 \+(\d+) 金币。$/, "The merchant sends his agreed funding: +$1 gold."],
  [/^(.+?) 挖到 1 颗宝石（奢侈品，可向商人换取长期资助）。$/,
    "$1 struck a gem (a luxury — trade it to a merchant for long-term funding)."],

  // ---- productions ----
  [/^(.+?) 地力疲劳：(.+?) 产出 -1（(\d+)\/(\d+)）$/, "$1 soil fatigue: $2 output −1 ($3/$4)"]
];

// 2) 兜底片段：句子里剩下的固定中文小块（顺序由长到短，避免被短词先吃掉）。
const FRAGMENTS: Rule[] = [
  [/农场产出 -1，持续 /g, "farm output −1 for "],
  [/地力疲劳：/g, "soil fatigue: "],
  [/：/g, ": "],
  [/海洋区域无法建造设施。/g, "Cannot build on ocean tiles."],
  [/海洋区域无法放置设施。/g, "Cannot place on ocean tiles."],
  [/该设施本回合停摆，无法投料。/g, "This facility is idle this turn — cannot feed it."],
  [/器物栏里没有这件器物（可能已装到别的建筑上）。/g, "That artifact is not in the rack (maybe it is equipped elsewhere)."],
  [/路过的商队塞给你一张「贸易站」契约（小概率补发）。/g, "A passing caravan slips you a Trade Post contract (rare top-up)."],
  [/地块不存在。/g, "Tile does not exist."],
  [/未知设施。/g, "Unknown facility."],
  [/已有履约中的供货协议。/g, "A supply contract is already in progress."],
  [/供货协议本回合已交付过，明天再来。/g, "Already delivered this turn — come back tomorrow."],
  [/供货协议报价已过期作废。/g, "The supply offer has expired."],
  [/本回合贷款次数已用完。/g, "No loans left this turn."],
  [/有贷款已逾期 (\d+) 回合，利率翻倍且信用冻结。/g, "A loan is $1 turns overdue — rate doubled, credit frozen."],
  [/贷款逾期 (\d+) 回合未清，资产被债权人接管，经营终止。/g, "Debt $1 turns overdue — creditors have taken over the works. Run over."],
  [/有贷款已逾期，信用被冻结，先还清再借。/g, "A loan is overdue — credit frozen until it is repaid."],
  [/信用额度已用尽，无法继续贷款。/g, "Credit limit reached — no more loans."],
  [/只有黑暗时代才能办理抵押贷款。/g, "Mortgage loans are only available in a Dark Age."],
  [/^抵押贷款 \+(\d+) 金币，第 (\d+) 回合前需偿还（约 (\d+)）；每回合 (\d+)%。$/, "Mortgage +$1 gold, repay by turn $2 (about $3); $4% per turn."],
  [/^贷款已结清，(\d+) 回合后才能再借。$/, "Loan repaid — new loans unlock in $1 turns."],
  [/^贷款已结清，还要 (\d+) 回合才能再借。$/, "Loan repaid — $1 turns of cooldown left."],
  [/债务上限已满，无法继续贷款。/g, "Debt cap reached — no more loans."],
  [/只能在建设阶段改造地形。/g, "Terraforming is only possible during the build phase."],
  [/该地形不可改造。/g, "That terrain cannot be terraformed."],
  [/地块尚未解锁（🔒）。/g, "Tile is locked (🔒)."],
  [/海洋无法改造。/g, "Ocean cannot be terraformed."],
  [/需先研究「资本垄断·卡特尔」才能合并联合体。/g, "Research Capital Monopoly · Cartel to merge unions."],
  [/3×3 托拉斯需先研究「托拉斯组织」。/g, "3×3 trusts need the Trust Organization tech."],
  [/联合体（2×2）/g, "Union (2×2)"],
  [/托拉斯（3×3）/g, "Trust (3×3)"],
  [/市场卖出 /g, "Sold "],
  [/市场买入 /g, "Bought "],
  [/自动还债 /g, "Auto repayment "],
  [/手动还债 /g, "Manual repayment "],
  [/自动/g, "Auto"],
  [/手动/g, "Manual"],
  [/还债 /g, "debt repayment of "],
  [/贷款 \+/g, "Loan +"],
  [/金币，债务 \+/g, " gold, debt +"],
  [/金币。/g, " gold."],
  [/金币 -/g, "gold −"],
  [/金币 \+/g, "gold +"],
  [/\+ 金币/g, " gold"],
  [/ 金币/g, " gold"],
  [/（可叠加）/g, " (stacks)"],
  [/无直接影响/g, "No direct effect"],
  [/无事/g, "Nothing happens"],
  [/事件「/g, "Event \""],
  [/」→ /g, "\" → "],
  [/」/g, "\""],
  [/「/g, "\""],
  [/（结果：/g, "(Result: "],
  [/，下周期该栏位锁定。$/g, "; that slot is locked next cycle."],
  [/维护费 /g, "upkeep "],
  [/结算完成：金币 /g, "Settlement done: gold "],
  [/，维护费 /g, ", upkeep "],
  [/ 回合/g, " turn(s)"],
  [/回合/g, "turn"],
  [/个单位/g, " unit(s)"],
  [/个月/g, " month(s)"],
  [/、/g, ", "],
  [/，/g, ", "]
];

export function T(text: string): string {
  if (!isEn() || !text) return text;
  const exact = ZH_EN[text];
  if (exact) return exact;
  let out = text;
  for (const [re, rep] of SENTENCES) {
    if (re.test(out)) {
      out = out.replace(re, rep);
      return out;
    }
  }
  for (const [re, rep] of FRAGMENTS) out = out.replace(re, rep);
  return out;
}

/** 段落里若只剩中文（说明漏词），英文模式下用词表逐词兜底，避免出现中文残留。 */
export function TDeep(text: string): string {
  let out = T(text);
  if (!isEn()) return out;
  if (!/[\u4e00-\u9fff]/.test(out)) return out;
  // 最长优先替换：常见的中文名称（≥2 字）尽量落到英文。
  const keys = Object.keys(ZH_EN)
    .filter(k => k.length >= 2 && /[\u4e00-\u9fff]/.test(k))
    .sort((a, b) => b.length - a.length);
  for (const k of keys) {
    if (out.indexOf(k) >= 0) out = out.split(k).join(ZH_EN[k]);
  }
  // 最后一轮：单个汉字（资源/设施图记等）也可能残留，逐个兜底替换。
  for (const k of Object.keys(ZH_EN)) {
    if (k.length !== 1) continue;
    if (!/[\u4e00-\u9fff]/.test(k)) continue;
    if (out.indexOf(k) >= 0) out = out.split(k).join(ZH_EN[k]);
  }
  return out;
}



