// 由 legacy CONFIG 自动抽离，数值零改动（阶段 1）。

// 类型定义见 ./types.ts；本文件只放数据。

export const facilities = {
  "lumberyard": {
    "name": "伐木场",
    "mark": "伐",
    "color": "#16a34a",
    "tileTypes": [
      "forest"
    ],
    "inputs": {},
    "outputs": {
      "wood": 2
    },
    "upkeep": 1,
    "equipSlots": 3,
    "desc": "无输入，木材产出随伐木科技升级（普通地 2 / 瘠地 1 / 沃地 3）",
    "upgrades": [
      {
        "name": "原始伐木",
        "outputs": {
          "wood": 2
        },
        "cost": null
      },
      {
        "name": "石斧伐木",
        "outputs": {
          "wood": 4
        },
        "cost": {
          "coin": 6,
          "stone": 4
        },
        "requiresTech": "woodStone"
      },
      {
        "name": "铁斧伐木",
        "outputs": {
          "wood": 6
        },
        "cost": {
          "coin": 14,
          "ironIngot": 4
        },
        "requiresTech": "woodIron"
      },
      {
        "name": "机械化伐木",
        "outputs": {
          "wood": 10
        },
        "cost": {
          "coin": 26,
          "steel": 6
        },
        "requiresTech": "woodMachine"
      }
    ]
  },
  "quarry": {
    "name": "采石场",
    "mark": "石",
    "color": "#6b7280",
    "tileTypes": [
      "stoneOre"
    ],
    "inputs": {},
    "outputs": {
      "stone": 2
    },
    "upkeep": 1,
    "equipSlots": 3,
    "desc": "无输入，石头产出随采石科技升级",
    "upgrades": [
      {
        "name": "原始采石",
        "outputs": {
          "stone": 2
        },
        "cost": null
      },
      {
        "name": "青铜凿岩",
        "outputs": {
          "stone": 4
        },
        "cost": {
          "coin": 8,
          "wood": 6
        },
        "requiresTech": "quarryBronze"
      },
      {
        "name": "铁钎爆破",
        "outputs": {
          "stone": 6
        },
        "cost": {
          "coin": 16,
          "ironIngot": 4
        },
        "requiresTech": "miningIron"
      },
      {
        "name": "工业采石",
        "outputs": {
          "stone": 10
        },
        "cost": {
          "coin": 30,
          "steel": 8
        },
        "requiresTech": "miningMachine"
      }
    ]
  },
  "ironMine": {
    "name": "矿井",
    "mark": "铁",
    "color": "#ea580c",
    "tileTypes": [
      "ironOre"
    ],
    "inputs": {},
    "outputs": {
      "ironOre": 2
    },
    "upkeep": 1,
    "equipSlots": 3,
    "unlockedBy": "unlockFurnace",
    "desc": "无输入，铁矿产出随矿业科技升级",
    "upgrades": [
      {
        "name": "露天采矿",
        "outputs": {
          "ironOre": 2
        },
        "cost": null
      },
      {
        "name": "竖井开采",
        "outputs": {
          "ironOre": 4
        },
        "cost": {
          "coin": 12,
          "plank": 6
        },
        "requiresTech": "miningBronze"
      },
      {
        "name": "蒸汽排水",
        "outputs": {
          "ironOre": 6
        },
        "cost": {
          "coin": 20,
          "ironIngot": 6
        },
        "requiresTech": "miningSteam"
      },
      {
        "name": "机械化矿场",
        "outputs": {
          "ironOre": 10
        },
        "cost": {
          "coin": 34,
          "steel": 8,
          "tool": 2
        },
        "requiresTech": "miningMachine"
      }
    ]
  },
  "coalMine": {
    "name": "煤矿",
    "mark": "煤",
    "color": "#374151",
    "tileTypes": [
      "coalOre"
    ],
    "inputs": {},
    "outputs": {
      "coal": 2
    },
    "upkeep": 1,
    "equipSlots": 3,
    "unlockedBy": "unlockFurnace",
    "desc": "无输入，煤产出随矿业科技升级",
    "upgrades": [
      {
        "name": "手工挖煤",
        "outputs": {
          "coal": 2
        },
        "cost": null
      },
      {
        "name": "竖井掘煤",
        "outputs": {
          "coal": 4
        },
        "cost": {
          "coin": 12,
          "plank": 6
        },
        "requiresTech": "miningBronze"
      },
      {
        "name": "蒸汽抽水",
        "outputs": {
          "coal": 6
        },
        "cost": {
          "coin": 20,
          "ironIngot": 6
        },
        "requiresTech": "miningSteam"
      },
      {
        "name": "机械化煤井",
        "outputs": {
          "coal": 10
        },
        "cost": {
          "coin": 34,
          "steel": 8,
          "tool": 2
        },
        "requiresTech": "miningMachine"
      }
    ]
  },
  "farm": {
    "name": "农田",
    "mark": "田",
    "color": "#eab308",
    "tileTypes": [
      "farmland"
    ],
    "inputs": {},
    "outputs": {
      "grain": 2
    },
    "upkeep": 1,
    "equipSlots": 3,
    "desc": "无输入，每回合产粮食 2；可升级到现代农业",
    "upgrades": [
      {
        "name": "采集原始农耕",
        "outputs": {
          "grain": 2
        },
        "cost": null
      },
      {
        "name": "井田制农耕",
        "outputs": {
          "grain": 4
        },
        "cost": {
          "coin": 8,
          "wood": 6
        },
        "requiresTech": "agriStone"
      },
      {
        "name": "铁犁牛耕起步",
        "outputs": {
          "grain": 6
        },
        "cost": {
          "coin": 15,
          "wood": 10,
          "ironIngot": 4
        },
        "requiresTech": "agriIron"
      },
      {
        "name": "北方旱地精耕奠基",
        "outputs": {
          "grain": 8
        },
        "cost": {
          "coin": 25,
          "ironIngot": 8
        },
        "requiresTech": "agriIron"
      },
      {
        "name": "北方旱地精耕成熟",
        "outputs": {
          "grain": 10
        },
        "cost": {
          "coin": 40,
          "ironIngot": 12
        },
        "requiresTech": "agriIron"
      },
      {
        "name": "江南水田精耕成型",
        "outputs": {
          "grain": 12
        },
        "cost": {
          "coin": 60,
          "stone": 20
        },
        "requiresTech": "agriSong"
      },
      {
        "name": "水田精耕鼎盛",
        "outputs": {
          "grain": 14
        },
        "cost": {
          "coin": 80,
          "stone": 30
        },
        "requiresTech": "agriSong"
      },
      {
        "name": "多熟集约农耕",
        "outputs": {
          "grain": 16
        },
        "cost": {
          "coin": 110,
          "food": 10
        },
        "requiresTech": "agriMing"
      },
      {
        "name": "现代农业",
        "outputs": {
          "grain": 18
        },
        "cost": {
          "coin": 150,
          "machine": 4
        },
        "requiresTech": "agriModern"
      }
    ]
  },
  "hempField": {
    "name": "麻田",
    "mark": "麻",
    "color": "#84cc16",
    "tileTypes": [
      "farmland"
    ],
    "inputs": {},
    "outputs": {
      "fiber": 2
    },
    "upkeep": 1,
    "equipSlots": 3,
    "desc": "无输入，纤维产出随采集科技升级",
    "upgrades": [
      {
        "name": "野生采集",
        "outputs": {
          "fiber": 2
        },
        "cost": null
      },
      {
        "name": "麻作栽培",
        "outputs": {
          "fiber": 4
        },
        "cost": {
          "coin": 6,
          "grain": 4
        },
        "requiresTech": "gatherStone"
      },
      {
        "name": "沤麻分级",
        "outputs": {
          "fiber": 6
        },
        "cost": {
          "coin": 14,
          "ironIngot": 4
        },
        "requiresTech": "gatherIron"
      },
      {
        "name": "规模化麻田",
        "outputs": {
          "fiber": 10
        },
        "cost": {
          "coin": 24,
          "steel": 6
        },
        "requiresTech": "gatherMachine"
      }
    ]
  },
  "clayPit": {
    "name": "黏土坑",
    "mark": "土",
    "color": "#a16207",
    "tileTypes": [
      "clayOre"
    ],
    "inputs": {},
    "outputs": {
      "clay": 2
    },
    "upkeep": 1,
    "equipSlots": 3,
    "desc": "无输入，黏土产出随采集科技升级",
    "upgrades": [
      {
        "name": "随手挖取",
        "outputs": {
          "clay": 2
        },
        "cost": null
      },
      {
        "name": "淘洗黏土",
        "outputs": {
          "clay": 4
        },
        "cost": {
          "coin": 7,
          "wood": 4
        },
        "requiresTech": "gatherStone"
      },
      {
        "name": "分层取土",
        "outputs": {
          "clay": 6
        },
        "cost": {
          "coin": 14,
          "ironIngot": 4
        },
        "requiresTech": "miningIron"
      },
      {
        "name": "机械化取土",
        "outputs": {
          "clay": 10
        },
        "cost": {
          "coin": 24,
          "steel": 6
        },
        "requiresTech": "gatherMachine"
      }
    ]
  },
  "sandPit": {
    "name": "采砂场",
    "mark": "砂",
    "color": "#e7d5b0",
    "tileTypes": [
      "sandOre"
    ],
    "inputs": {},
    "outputs": {
      "sand": 2
    },
    "upkeep": 1,
    "equipSlots": 3,
    "desc": "无输入，砂产出随采集科技升级",
    "upgrades": [
      {
        "name": "河滩拾砂",
        "outputs": {
          "sand": 2
        },
        "cost": null
      },
      {
        "name": "筛砂淘洗",
        "outputs": {
          "sand": 4
        },
        "cost": {
          "coin": 7,
          "wood": 4
        },
        "requiresTech": "gatherStone"
      },
      {
        "name": "水力采砂",
        "outputs": {
          "sand": 6
        },
        "cost": {
          "coin": 14,
          "ironIngot": 4
        },
        "requiresTech": "miningIron"
      },
      {
        "name": "机械化采砂",
        "outputs": {
          "sand": 10
        },
        "cost": {
          "coin": 24,
          "steel": 6
        },
        "requiresTech": "gatherMachine"
      }
    ]
  },
  "workbench": {
    "name": "简易工作台",
    "mark": "工",
    "color": "#a16207",
    "tileTypes": null,
    "inputs": {
      "wood": 4
    },
    "outputs": {
      "plank": 2
    },
    "upkeep": 1,
    "desc": "输入 4 木材，输出 2 木板"
  },
  "kiln": {
    "name": "砖窑",
    "mark": "砖",
    "color": "#c2410c",
    "tileTypes": null,
    "inputs": {
      "clay": 4
    },
    "outputs": {
      "brick": 2
    },
    "upkeep": 1,
    "unlockedBy": "unlockBrick",
    "desc": "输入 4 黏土，输出 2 砖"
  },
  "loom": {
    "name": "纺织机",
    "mark": "织",
    "color": "#db2777",
    "tileTypes": null,
    "inputs": {
      "fiber": 4
    },
    "outputs": {
      "cloth": 2
    },
    "upkeep": 1,
    "unlockedBy": "unlockCloth",
    "desc": "输入 4 纤维，输出 2 布料"
  },
  "furnace": {
    "name": "熔炉",
    "mark": "炉",
    "color": "#dc2626",
    "tileTypes": null,
    "inputs": {
      "ironOre": 2,
      "coal": 2
    },
    "outputs": {
      "ironIngot": 2
    },
    "upkeep": 2,
    "unlockedBy": "unlockFurnace",
    "desc": "输入 2 铁矿 + 2 煤，输出 2 铁锭"
  },
  "steelFurnace": {
    "name": "炼钢炉",
    "mark": "钢",
    "color": "#94a3b8",
    "tileTypes": null,
    "inputs": {
      "ironIngot": 2,
      "coal": 2
    },
    "outputs": {
      "steel": 2
    },
    "upkeep": 2,
    "unlockedBy": "unlockSteel",
    "desc": "输入 2 铁锭 + 2 煤，输出 2 钢锭"
  },
  "kitchen": {
    "name": "厨房",
    "mark": "厨",
    "color": "#f43f5e",
    "tileTypes": null,
    "inputs": {
      "grain": 4
    },
    "outputs": {
      "food": 2
    },
    "upkeep": 1,
    "desc": "输入 4 粮食，输出 2 食物"
  },
  "furnitureShop": {
    "name": "家具坊",
    "mark": "具",
    "color": "#7c3aed",
    "tileTypes": null,
    "inputs": {
      "plank": 4
    },
    "outputs": {
      "furniture": 2
    },
    "upkeep": 1,
    "unlockedBy": "unlockFurniture",
    "desc": "科技解锁：输入 4 木板，输出 2 家具"
  },
  "artisan": {
    "name": "工匠台",
    "mark": "匠",
    "color": "#0891b2",
    "tileTypes": null,
    "inputs": {
      "ironIngot": 4
    },
    "outputs": {
      "tool": 2
    },
    "upkeep": 2,
    "unlockedBy": "unlockArtisan",
    "desc": "科技解锁：输入 4 铁锭，输出 2 工具"
  },
  "machineShop": {
    "name": "机械厂",
    "mark": "机",
    "color": "#0f766e",
    "tileTypes": null,
    "inputs": {
      "steel": 4,
      "tool": 2
    },
    "outputs": {
      "machine": 2
    },
    "upkeep": 3,
    "unlockedBy": "unlockMachine",
    "desc": "科技解锁：输入 4 钢锭 + 2 工具，输出 2 机械"
  },
  "trade": {
    "name": "贸易站",
    "mark": "贸",
    "color": "#0ea5e9",
    "tileTypes": [
      "empty",
      "farmland"
    ],
    "outputs": {
      "coin": 3
    },
    "upkeep": 0,
    "equipSlots": 1,
    "unionTiers": {
      "1": {
        "outputs": {
          "coin": 10,
          "food": 2
        }
      },
      "2": {
        "outputs": {
          "coin": 20,
          "food": 4
        }
      }
    },
    "desc": "每回合稳定 +3 金币，免维护。但银钱往来最易起纠纷：每座贸易站让夜间事件概率 +4%（最多 +20%）。2×2 联合体：每回合额外产 10 金币 + 2 食物；3×3 托拉斯：额外产 20 金币 + 4 食物（合并费 120 金币起）。纯增强，全程不消耗任何料。"
  }
} as const;

export const attachments = [
  {
    "id": "riceMillet",
    "name": "水稻、粟黍驯化",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 1
      }
    }
  },
  {
    "id": "gatherToCultivate",
    "name": "采集转人工栽培",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 1
      }
    }
  },
  {
    "id": "leisiPlow",
    "name": "耒耜",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 1
      }
    }
  },
  {
    "id": "stoneHoe",
    "name": "石器锄耕工具",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 1
      }
    }
  },
  {
    "id": "ditchIrrigation",
    "name": "沟洫灌溉系统",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 1
      }
    }
  },
  {
    "id": "bronzeTools",
    "name": "青铜农具",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 1
      }
    }
  },
  {
    "id": "fiveGrains",
    "name": "五谷作物体系",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 2
      }
    }
  },
  {
    "id": "ironOxPlow",
    "name": "铁农具、牛耕",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 2
      }
    }
  },
  {
    "id": "ridgeFarming",
    "name": "垄作法（畎亩法）",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 1
      }
    }
  },
  {
    "id": "dujiangyan",
    "name": "都江堰、郑国渠",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 2
      }
    }
  },
  {
    "id": "daitian",
    "name": "代田法",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 1
      }
    }
  },
  {
    "id": "ouliLouche",
    "name": "耦犁、耧车、翻车",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 2
      }
    }
  },
  {
    "id": "solarTerms",
    "name": "二十四节气",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 1
      }
    }
  },
  {
    "id": "fertilitySeed",
    "name": "施肥、选种、连作技术",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 2
      }
    }
  },
  {
    "id": "gengBaMo",
    "name": "耕—耙—耱保墒体系",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 1
      }
    }
  },
  {
    "id": "quyuanPlow",
    "name": "曲辕犁（江东犁）",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 2
      }
    }
  },
  {
    "id": "tongche",
    "name": "筒车",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 1
      }
    }
  },
  {
    "id": "champaRice",
    "name": "占城稻引种",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 2
      }
    }
  },
  {
    "id": "yuyangDouble",
    "name": "育秧移栽、一年两熟技术",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 3
      }
    }
  },
  {
    "id": "newWorldCrops",
    "name": "玉米、甘薯、马铃薯传入",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 2
      }
    }
  },
  {
    "id": "intensiveMulti",
    "name": "多熟集约种植技术",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 3
      }
    }
  },
  {
    "id": "householdResponsibility",
    "name": "家庭联产承包责任制",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 2
      }
    }
  },
  {
    "id": "hybridRice",
    "name": "杂交水稻",
    "kind": "artifact",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 4
      }
    }
  },
  {
    "id": "mineTimber",
    "name": "木支架支护",
    "kind": "artifact",
    "target": [
      "quarry",
      "ironMine",
      "coalMine",
      "clayPit",
      "sandPit"
    ],
    "effect": {
      "allOutputs": 1
    }
  },
  {
    "id": "winch",
    "name": "辘轳绞车",
    "kind": "artifact",
    "target": [
      "quarry",
      "ironMine",
      "coalMine",
      "clayPit",
      "sandPit"
    ],
    "effect": {
      "allOutputs": 1
    }
  },
  {
    "id": "blasting",
    "name": "火药爆破",
    "kind": "artifact",
    "target": [
      "quarry",
      "ironMine",
      "coalMine"
    ],
    "effect": {
      "allOutputs": 2
    }
  },
  {
    "id": "steamPump",
    "name": "蒸汽抽水机",
    "kind": "artifact",
    "target": [
      "coalMine",
      "ironMine"
    ],
    "effect": {
      "allOutputs": 2
    }
  },
  {
    "id": "stoneAxe",
    "name": "石斧",
    "kind": "artifact",
    "target": [
      "lumberyard"
    ],
    "effect": {
      "flat": {
        "wood": 1
      }
    }
  },
  {
    "id": "bronzeAxe",
    "name": "青铜斧",
    "kind": "artifact",
    "target": [
      "lumberyard"
    ],
    "effect": {
      "flat": {
        "wood": 1
      }
    }
  },
  {
    "id": "ironAxe",
    "name": "铁斧",
    "kind": "artifact",
    "target": [
      "lumberyard"
    ],
    "effect": {
      "flat": {
        "wood": 2
      }
    }
  },
  {
    "id": "twoManSaw",
    "name": "双人拉锯",
    "kind": "artifact",
    "target": [
      "lumberyard"
    ],
    "effect": {
      "flat": {
        "wood": 2
      }
    }
  },
  {
    "id": "qimin",
    "name": "《齐民要术》",
    "kind": "book",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 2
      }
    }
  },
  {
    "id": "nongzheng",
    "name": "《农政全书》",
    "kind": "book",
    "target": [
      "farm"
    ],
    "effect": {
      "flat": {
        "grain": 2
      }
    }
  },
  {
    "id": "tiangong",
    "name": "《天工开物》",
    "kind": "book",
    "target": [
      "lumberyard",
      "quarry",
      "ironMine",
      "coalMine",
      "farm",
      "hempField",
      "clayPit",
      "sandPit"
    ],
    "effect": {
      "allOutputs": 1
    }
  },
  {
    "id": "fertilizer",
    "name": "化肥",
    "kind": "artifact",
    "target": [
      "farm",
      "kitchen"
    ],
    "effect": {
      "flat": {
        "grain": 5,
        "food": 5
      }
    }
  },
  {
    "id": "saltLicense",
    "name": "官盐引",
    "kind": "artifact",
    "target": [
      "trade"
    ],
    "effect": {
      "flat": {
        "coin": 2
      }
    }
  },
  {
    "id": "royalCharter",
    "name": "王室特许状",
    "kind": "artifact",
    "target": [],
    "effect": {
      "allOutputs": 1
    }
  }
] as const;
