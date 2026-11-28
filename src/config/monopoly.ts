// 由 legacy CONFIG 自动抽离，数值零改动（阶段 1）。

// 类型定义见 ./types.ts；本文件只放数据。

export const monopoly = {
  "flatI": 3,
  "pctIIPct": 75,
  "pctTable": {
    "1": 1,
    "2": 2,
    "3": 2,
    "4": 3,
    "5": 4,
    "6": 5,
    "7": 5,
    "8": 6,
    "9": 7,
    "10": 8
  },
  "costPct": 60,
  "minBuildValue": 2,
  "tortMinCost": {
    "trade": 120
  }
} as const;
