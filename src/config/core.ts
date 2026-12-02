// 由 legacy CONFIG 自动抽离，数值零改动（阶段 1）。

// 类型定义见 ./types.ts；本文件只放数据。

export const version = 5 as const;

export const saveKey = "endlessProductionLine.save.v5" as const;

export const handLimit = 10 as const;

export const logLimit = 120 as const;

export const cards = {
  "attachmentChancePct": 60,
  // 贸易站：前 4 回合仍按固定牌表发（含 1 张），第 5 回合起不再固定给，只按小概率补发。
  "tradeFreeDays": 4,
  "tradeDrawPct": 4,
  // 弃牌补偿：弃掉 1 张设施卡换 2 金币，避免「手牌满 = 死局」。
  "discardGold": 2,
  // 开局保底：固定 3 张骨架牌，避免随机牌表手气差时前三回合建不出东西。
  "starterCards": ["lumberyard", "quarry", "farm"]
} as const;

export const start = {
  "day": 1,
  "coins": 10,
  "era": "stone",
  "resources": {
    "wood": 0,
    "stone": 0,
    "ironOre": 0,
    "coal": 0,
    "grain": 0,
    "fiber": 0,
    "clay": 0,
    "sand": 0,
    "plank": 0,
    "brick": 0,
    "cloth": 0,
    "ironIngot": 0,
    "steel": 0,
    "food": 0,
    "tool": 0,
    "furniture": 0,
    "machine": 0,
    "gem": 0
  }
} as const;

export const balance = {
  // 维护费每 5 天 +1，爬到 upkeepGrowthCap 封顶。
  "upkeepGrowthEveryDays": 5,
  "upkeepGrowthAmount": 1,
  "debtRepayPerDay": 3,
  "manualRepayAmount": 5,
  "disabledPerDeficit": 2,
  "bankruptcyUnpaidDays": 3,
  "loan": {
    // 信用贷款：额度 = 剩余资产评估 × assetPct，夹在 minCredit–maxCredit 之间（取整到 10）。
    // 资产评估 = 金币 + 库存按卖价折算 + 已建设施建造成本的 50%。
    "maxCredit": 500,
    "minCredit": 50,
    "creditStep": 10,
    "assetPct": 50,
    // 设施按建造成本的这一比例计入资产（折旧，不按原价算）。
    "facilityAssetPct": 50,
    // 期限：放款后 10 回合内必须还清。
    "termDays": 10,
    // 普通信用贷：每回合复利 5%：借 100 → 1 回合 105 → 2 回合 110。
    "perTurnPct": 5,
    "overdueRateMult": 2,
    "overdueGraceDays": 5,
    "maxPerDay": 3,
    // 结清后冷却：一次贷款还完，N 回合内不能再借。
    "cooldownDays": 5,
    // 典当（仅黑暗时代）：把一座设施变现，设施消失、不留债务。
    // 设施建造本身不花钱，所以按「净产出价值 × 回收回合数 × 折价」定价，
    // 拿到的钱一定远低于它继续生产能带来的收益。
    "pawnPct": 60,
    "pawnTurns": 5,
    "pawnMin": 5,
    // 抵押贷（仅黑暗时代）：给落后玩家的「最后一条路」，但不是补贴 ——
    // 额度按押品（资产）翻倍给，利率 10%/回合（普通贷的两倍），期限 15 回合。
    // 没有前期低息窗口：借一天就按高价计一天。
    "mortgageCapMult": 2,
    "mortgageTermDays": 15,
    "mortgagePct": 10,
    "autoWhenCannotPay": true
  },
  // 宝石掉落：按采矿设施类型与联合体档位分档（每晚每座各掷一次）。
  "gems": {
    "perGemStipend": 5,
    "drop": {
      "quarry": 1,
      "coalMine": 4,
      "ironMine": 7
    },
    "unionDrop": {
      "1": {
        "quarry": 3,
        "coalMine": 6,
        "ironMine": 10
      },
      "2": {
        "quarry": 4,
        "coalMine": 8,
        "ironMine": 15
      }
    }
  }
} as const;

/**
 * 胜利条件：经营评分（Score）累计到 victoryScore 即结算胜利。
 * 本作没有回合上限，也不存在「第 N 回合」这种截止点；评分不到就继续经营。
 */
export const victoryScore = 5000 as const;

/**
 * 评分来源。全部挂在玩家本来就会做的动作上，不额外增加操作。
 * 数值刻意放大 5 倍（对应 victoryScore 5000）：大数字才吃得下百分比加成，
 * 避免「+10% 落到 1 分上等于没加」。
 */
export const scoreValues = {
  "facility": 30,
  "tech": 50,
  "order": 60,
  "union": 150,
  "region": 25,
  "nightGood": 10,
  "achievement": 40
} as const;

/**
 * 评分百分比加成：让百分比类效果真正作用到分数上（原来只能作用于产量，整数太小）。
 * 每座贸易站 +3%、每个处于联合体/托拉斯中的格子 +2%（2×2=+8%、3×3=+18%），封顶 +60%。
 */
export const scoreBonus = {
  "perTradePct": 3,
  "perUnionCellPct": 2,
  "capPct": 60
} as const;

export const endless = {
  "enabled": true,
  "upkeepGrowthCap": 30
} as const;

/**
 * 时代兴衰（黑暗 / 普通 / 光明）：按「预期回合曲线」判定，而不是固定阈值。
 *
 * 曲线是 回合(可小数) → 该时点的累计评分基准。锚点故意不是整回合、间隔也不均匀，
 * 因为各时代发展速度不同（开荒慢、扩张最快、垄断期趋于平缓）：
 *   1 → 0          刚开局
 *   18.5 → 320     开荒期（18.5 回合，约 17 分/回合）
 *   50.4 → 1250    成长期（31.9 回合，约 29 分/回合）
 *   100.3 → 3050   扩张期（49.9 回合，约 36 分/回合）
 *   150 → 5000     垄断期（49.7 回合，约 39 分/回合）
 *
 * 判定看「当前评分 / 基准评分」：落后 15% 以上 → 黑暗（×75%），
 * 超前 15% 以上 → 光明（×125%），其余普通（×100%）。倍率只作用于之后新得的分。
 *
 * 游戏没有回合上限：末锚点之后基准**不再上涨**（停在同一水平），
 * 因此长期落后的玩家不会因为「时间过去了」被越推越远，靠持续生产仍能爬回来。
 */
export const ages = {
  "curve": [
    { "day": 1, "score": 0 },
    { "day": 18.5, "score": 320 },
    { "day": 50.4, "score": 1250 },
    { "day": 100.3, "score": 3050 },
    { "day": 150, "score": 5000 }
  ],
  "darkBelow": 0.85,
  "lightAbove": 1.15,
  "multPct": { "dark": 75, "normal": 100, "light": 125 },
  // 开局宽限：前 6 回合一律普通时代。0 分起步时曲线上的预期分还不高，
  // 但玩家此时必然一分没有，不宽限会「开局即黑暗」。
  "graceDays": 6
} as const;
