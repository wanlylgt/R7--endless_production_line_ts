// 由 legacy CONFIG 自动抽离，数值零改动（阶段 1）。

// 类型定义见 ./types.ts；本文件只放数据。

export const orders = {
  "startDay": 2,
  "cycleDays": 3,
  "baseSlots": 3,
  "maxSlots": 6,
  "catalog": [
    {
      "id": "wood",
      "name": "木材收购",
      "res": "wood",
      "need": {
        "wood": 4
      },
      "reward": 6,
      "tier": 1
    },
    {
      "id": "stone",
      "name": "石料收购",
      "res": "stone",
      "need": {
        "stone": 4
      },
      "reward": 6,
      "tier": 1
    },
    {
      "id": "grain",
      "name": "粮食收购",
      "res": "grain",
      "need": {
        "grain": 4
      },
      "reward": 6,
      "tier": 1
    },
    {
      "id": "fiber",
      "name": "纤维收购",
      "res": "fiber",
      "need": {
        "fiber": 4
      },
      "reward": 7,
      "tier": 1
    },
    {
      "id": "clay",
      "name": "黏土收购",
      "res": "clay",
      "need": {
        "clay": 4
      },
      "reward": 7,
      "tier": 1
    },
    {
      "id": "sand",
      "name": "河砂收购",
      "res": "sand",
      "need": {
        "sand": 4
      },
      "reward": 7,
      "tier": 1
    },
    {
      "id": "ironOre",
      "name": "铁矿收购",
      "res": "ironOre",
      "need": {
        "ironOre": 4
      },
      "reward": 9,
      "tier": 2
    },
    {
      "id": "coal",
      "name": "煤炭收购",
      "res": "coal",
      "need": {
        "coal": 4
      },
      "reward": 9,
      "tier": 2
    },
    {
      "id": "plank",
      "name": "木板交付",
      "res": "plank",
      "need": {
        "plank": 4
      },
      "reward": 9,
      "tier": 2
    },
    {
      "id": "brick",
      "name": "砖块交付",
      "res": "brick",
      "need": {
        "brick": 4
      },
      "reward": 10,
      "tier": 2
    },
    {
      "id": "cloth",
      "name": "布料交付",
      "res": "cloth",
      "need": {
        "cloth": 4
      },
      "reward": 10,
      "tier": 2
    },
    {
      "id": "food",
      "name": "食物交付",
      "res": "food",
      "need": {
        "food": 4
      },
      "reward": 10,
      "tier": 2
    },
    {
      "id": "ironIngot",
      "name": "铁锭交付",
      "res": "ironIngot",
      "need": {
        "ironIngot": 4
      },
      "reward": 13,
      "tier": 3
    },
    {
      "id": "furniture",
      "name": "家具交付",
      "res": "furniture",
      "need": {
        "furniture": 2
      },
      "reward": 20,
      "tier": 3
    },
    {
      "id": "furnitureSet",
      "name": "家具套件",
      "res": "furniture",
      "need": {
        "furniture": 2,
        "cloth": 2
      },
      "reward": 26,
      "tier": 3
    },
    {
      "id": "tool",
      "name": "工具交付",
      "res": "tool",
      "need": {
        "tool": 2
      },
      "reward": 22,
      "tier": 3
    },
    {
      "id": "steel",
      "name": "钢锭交付",
      "res": "steel",
      "need": {
        "steel": 4
      },
      "reward": 28,
      "tier": 4
    },
    {
      "id": "machine",
      "name": "机械交付",
      "res": "machine",
      "need": {
        "machine": 2
      },
      "reward": 44,
      "tier": 4
    },
    {
      "id": "machineContract",
      "name": "重工合同",
      "res": "machine",
      "need": {
        "machine": 2,
        "steel": 2
      },
      "reward": 52,
      "tier": 4
    }
  ],
  "rush": {
    "chancePct": 40,
    "minCycle": 2,
    "rewardBonusPct": 50,
    "breachCoinPct": 50,
    "blockCycles": 1
  }
} as const;

export const contracts = {
  // 第 8 回合起开始报价，每 5 回合一次。
  "minDay": 8,
  "lengthTurns": 6,
  "deliveries": 3,
  "offerEvery": 5,
  "offerWindow": 3,
  "breachClaw": 2,
  "goods": [
    {
      "res": "wood",
      "per": 6,
      "reward": 9,
      "prepaid": 8
    },
    {
      "res": "stone",
      "per": 6,
      "reward": 9,
      "prepaid": 8
    },
    {
      "res": "grain",
      "per": 6,
      "reward": 8,
      "prepaid": 8
    },
    {
      "res": "food",
      "per": 4,
      "reward": 11,
      "prepaid": 10
    },
    {
      "res": "plank",
      "per": 4,
      "reward": 12,
      "prepaid": 10
    },
    {
      "res": "brick",
      "per": 4,
      "reward": 12,
      "prepaid": 10
    },
    {
      "res": "cloth",
      "per": 4,
      "reward": 13,
      "prepaid": 12
    },
    {
      "res": "ironIngot",
      "per": 4,
      "reward": 15,
      "prepaid": 12
    },
    {
      "res": "tool",
      "per": 2,
      "reward": 18,
      "prepaid": 14
    },
    {
      "res": "steel",
      "per": 3,
      "reward": 18,
      "prepaid": 15
    }
  ]
} as const;



