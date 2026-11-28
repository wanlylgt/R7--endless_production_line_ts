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
  "tradeDrawPct": 4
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
  "upkeepGrowthEveryDays": 12,
  "upkeepGrowthAmount": 1,
  "debtRepayPerDay": 3,
  "manualRepayAmount": 5,
  "disabledPerDeficit": 2,
  "bankruptcyUnpaidDays": 3,
  "loan": {
    "amount": 10,
    "interest": 1,
    "maxDebt": 50,
    "maxPerDay": 2,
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

export const victoryDay = 360 as const;

export const endless = {
  "enabled": true,
  "upkeepGrowthCap": 30
} as const;
