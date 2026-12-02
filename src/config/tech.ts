// 由 legacy CONFIG 自动抽离，数值零改动（阶段 1）。

// 类型定义见 ./types.ts；本文件只放数据。

export const techs = [
  {
    "id": "unlockSurvey",
    "name": "勘探拓疆",
    "desc": "免费解锁出生地最近的 2 个未解锁区域；开启区域探索分支「近郊踏勘」。",
    "cost": {
      "coin": 5,
      "stone": 6
    },
    "requires": [],
    "effects": {
      "unlockRegions": 2
    }
  },
  {
    "id": "unlockBrick",
    "name": "制砖工艺",
    "desc": "解锁砖窑：4 黏土 → 2 砖。",
    "cost": {
      "coin": 8,
      "clay": 6
    },
    "requires": [],
    "effects": {}
  },
  {
    "id": "unlockCloth",
    "name": "纺织工艺",
    "desc": "解锁纺织机：4 纤维 → 2 布料。",
    "cost": {
      "coin": 8,
      "fiber": 6
    },
    "requires": [],
    "effects": {}
  },
  {
    "id": "unlockFurniture",
    "name": "木器工艺",
    "desc": "解锁家具坊：4 木板 → 2 家具。",
    "cost": {
      "coin": 8,
      "plank": 8
    },
    "requires": [],
    "effects": {}
  },
  {
    "id": "unlockFurnace",
    "name": "解锁熔炉",
    "desc": "解锁矿井、煤矿、熔炉卡牌，开始铁锭生产；并解锁铁斧、双人拉锯、火药爆破。",
    "cost": {
      "coin": 10,
      "plank": 10
    },
    "requires": [],
    "effects": {
      "unlockAttachments": [
        "ironAxe",
        "twoManSaw",
        "blasting"
      ]
    }
  },
  {
    "id": "unlockSteel",
    "name": "炼钢技术",
    "desc": "解锁炼钢炉：2 铁锭 + 2 煤 → 2 钢锭；并解锁蒸汽抽水机。",
    "cost": {
      "coin": 15,
      "ironIngot": 8
    },
    "requires": [
      "unlockFurnace"
    ],
    "effects": {
      "unlockAttachments": [
        "steamPump"
      ]
    }
  },
  {
    "id": "unlockIronAge",
    "name": "进入铁器时代",
    "desc": "下回合起，每回合固定牌表切换为铁器时代牌表。",
    "cost": {
      "coin": 20,
      "ironIngot": 10
    },
    "requires": [
      "unlockFurnace"
    ],
    "effects": {
      "setEra": "iron"
    }
  },
  {
    "id": "unlockArtisan",
    "name": "精密工匠",
    "desc": "解锁工匠台卡牌：4 铁锭 → 2 工具。",
    "cost": {
      "coin": 12,
      "ironIngot": 6
    },
    "requires": [
      "unlockIronAge"
    ],
    "effects": {}
  },
  {
    "id": "unlockMachine",
    "name": "机械工业",
    "desc": "解锁机械厂：4 钢锭 + 2 工具 → 2 机械。",
    "cost": {
      "coin": 20,
      "steel": 8
    },
    "requires": [
      "unlockSteel"
    ],
    "effects": {}
  },
  {
    "id": "agriStone",
    "name": "石器农业",
    "desc": "抽牌池加入：水稻粟黍驯化、采集转栽培、耒耜、石器锄耕、沟洫灌溉。",
    "cost": {
      "coin": 6,
      "grain": 4
    },
    "requires": [],
    "effects": {
      "unlockAttachments": [
        "riceMillet",
        "gatherToCultivate",
        "leisiPlow",
        "stoneHoe",
        "ditchIrrigation"
      ]
    }
  },
  {
    "id": "agriBronze",
    "name": "青铜农业",
    "desc": "抽牌池加入：青铜农具、五谷作物体系、垄作法（畎亩法）。",
    "cost": {
      "coin": 10,
      "grain": 8
    },
    "requires": [
      "agriStone"
    ],
    "effects": {
      "unlockAttachments": [
        "bronzeTools",
        "fiveGrains",
        "ridgeFarming"
      ]
    }
  },
  {
    "id": "agriIron",
    "name": "铁器农业",
    "desc": "抽牌池加入：铁农具牛耕、代田法、耦犁耧车翻车。",
    "cost": {
      "coin": 15,
      "grain": 12
    },
    "requires": [
      "agriBronze"
    ],
    "effects": {
      "unlockAttachments": [
        "ironOxPlow",
        "daitian",
        "ouliLouche"
      ]
    }
  },
  {
    "id": "agriWater",
    "name": "水利工程",
    "desc": "抽牌池加入：都江堰郑国渠、耕耙耱保墒体系、二十四节气。",
    "cost": {
      "coin": 18,
      "grain": 16
    },
    "requires": [
      "agriIron"
    ],
    "effects": {
      "unlockAttachments": [
        "dujiangyan",
        "gengBaMo",
        "solarTerms"
      ]
    }
  },
  {
    "id": "agriTang",
    "name": "精耕细作",
    "desc": "抽牌池加入：曲辕犁（江东犁）、筒车、施肥选种连作。",
    "cost": {
      "coin": 20,
      "grain": 20
    },
    "requires": [
      "agriWater"
    ],
    "effects": {
      "unlockAttachments": [
        "quyuanPlow",
        "tongche",
        "fertilitySeed"
      ]
    }
  },
  {
    "id": "agriSong",
    "name": "多熟农业",
    "desc": "抽牌池加入：占城稻引种、育秧移栽一年两熟。",
    "cost": {
      "coin": 25,
      "grain": 24
    },
    "requires": [
      "agriTang"
    ],
    "effects": {
      "unlockAttachments": [
        "champaRice",
        "yuyangDouble"
      ]
    }
  },
  {
    "id": "agriMing",
    "name": "新大陆作物",
    "desc": "抽牌池加入：玉米甘薯马铃薯、多熟集约种植技术。",
    "cost": {
      "coin": 30,
      "grain": 30
    },
    "requires": [
      "agriSong"
    ],
    "effects": {
      "unlockAttachments": [
        "newWorldCrops",
        "intensiveMulti"
      ]
    }
  },
  {
    "id": "agriModern",
    "name": "现代农业",
    "desc": "抽牌池加入：家庭联产承包、杂交水稻、《齐民要术》《农政全书》《天工开物》。",
    "cost": {
      "coin": 40,
      "grain": 40
    },
    "requires": [
      "agriMing"
    ],
    "effects": {
      "unlockAttachments": [
        "householdResponsibility",
        "hybridRice",
        "qimin",
        "nongzheng",
        "tiangong"
      ]
    }
  },
  {
    "id": "woodStone",
    "name": "石器伐木",
    "desc": "解锁伐木场「石斧伐木」阶段；抽牌池加入石斧、木支架支护。",
    "cost": {
      "coin": 6,
      "stone": 4
    },
    "requires": [],
    "effects": {
      "unlockAttachments": [
        "stoneAxe",
        "mineTimber"
      ]
    }
  },
  {
    "id": "quarryBronze",
    "name": "青铜采石",
    "desc": "解锁采石场「青铜凿岩」阶段；抽牌池加入青铜斧、辘轳绞车。",
    "cost": {
      "coin": 8,
      "wood": 6
    },
    "requires": [],
    "effects": {
      "unlockAttachments": [
        "bronzeAxe",
        "winch"
      ]
    }
  },
  {
    "id": "gatherStone",
    "name": "原始采集术",
    "desc": "解锁麻田/黏土坑/采砂场第 2 阶段（麻作栽培、淘洗黏土、筛砂淘洗）。",
    "cost": {
      "coin": 6,
      "grain": 4
    },
    "requires": [],
    "effects": {}
  },
  {
    "id": "miningBronze",
    "name": "青铜矿业",
    "desc": "解锁矿井/煤矿第 2 阶段（竖井开采、竖井掘煤）。",
    "cost": {
      "coin": 12,
      "plank": 6
    },
    "requires": [],
    "effects": {}
  },
  {
    "id": "woodIron",
    "name": "铁器伐木",
    "desc": "解锁伐木场「铁斧伐木」阶段（木材 6/回合）。",
    "cost": {
      "coin": 14,
      "ironIngot": 4
    },
    "requires": [
      "unlockFurnace"
    ],
    "effects": {}
  },
  {
    "id": "miningIron",
    "name": "铁器采矿",
    "desc": "解锁采石场「铁钎爆破」及黏土坑/采砂场第 3 阶段。",
    "cost": {
      "coin": 16,
      "ironIngot": 6
    },
    "requires": [
      "unlockFurnace"
    ],
    "effects": {}
  },
  {
    "id": "gatherIron",
    "name": "铁器采集",
    "desc": "解锁麻田「沤麻分级」阶段（纤维 6/回合）。",
    "cost": {
      "coin": 14,
      "ironIngot": 4
    },
    "requires": [
      "unlockFurnace"
    ],
    "effects": {}
  },
  {
    "id": "miningSteam",
    "name": "蒸汽矿业",
    "desc": "解锁矿井/煤矿「蒸汽排水 / 蒸汽抽水」阶段（铁矿/煤 6/回合）。",
    "cost": {
      "coin": 22,
      "ironIngot": 10,
      "coal": 6
    },
    "requires": [
      "unlockSteel"
    ],
    "effects": {}
  },
  {
    "id": "woodMachine",
    "name": "机械伐木",
    "desc": "解锁伐木场「机械化伐木」阶段（木材 10/回合）。",
    "cost": {
      "coin": 26,
      "steel": 6
    },
    "requires": [
      "unlockMachine"
    ],
    "effects": {}
  },
  {
    "id": "miningMachine",
    "name": "机械化矿业",
    "desc": "解锁采石场、矿井、煤矿最高阶段（10/回合）。",
    "cost": {
      "coin": 30,
      "steel": 8,
      "tool": 2
    },
    "requires": [
      "unlockMachine"
    ],
    "effects": {}
  },
  {
    "id": "gatherMachine",
    "name": "规模化采集",
    "desc": "解锁麻田、黏土坑、采砂场最高阶段（10/回合）。",
    "cost": {
      "coin": 24,
      "steel": 6
    },
    "requires": [
      "unlockMachine"
    ],
    "effects": {}
  },
  {
    "id": "commerceMarket",
    "name": "市集制度",
    "desc": "所有资源卖价 +1 金币（整数加成，低价资源同样生效）。",
    "cost": {
      "coin": 8,
      "wood": 4
    },
    "requires": [],
    "effects": {
      "sellBonus": 1
    }
  },
  {
    "id": "commerceOrders",
    "name": "契约制度",
    "desc": "订单栏位 3→4；每次交付奖励 +2 金币。",
    "cost": {
      "coin": 10,
      "cloth": 4
    },
    "requires": [
      "commerceMarket"
    ],
    "effects": {
      "orderBonus": 2,
      "orderSlots": 1
    }
  },
  {
    "id": "commerceUnlock",
    "name": "地籍登记",
    "desc": "解锁区域所需金币 -3（最低 1）。",
    "cost": {
      "coin": 12,
      "stone": 6
    },
    "requires": [
      "commerceMarket"
    ],
    "effects": {
      "unlockDiscount": 3
    }
  },
  {
    "id": "commerceTrade",
    "name": "商路开通",
    "desc": "订单栏位 4→5；贸易站基础收益 +2 金币（联合体/托拉斯的固定档位不受影响）。",
    "cost": {
      "coin": 16,
      "plank": 8
    },
    "requires": [
      "commerceOrders"
    ],
    "effects": {
      "tradeBonus": 2,
      "orderSlots": 1
    }
  },
  {
    "id": "commerceCredit",
    "name": "钱庄票号",
    "desc": "每回合贷款利率 -0.5%（最低 0.2%）。",
    "cost": {
      "coin": 18,
      "ironIngot": 4
    },
    "requires": [
      "commerceUnlock"
    ],
    "effects": {
      "loanInterestReduce": 1
    }
  },
  {
    "id": "commerceGuild",
    "name": "行会制度",
    "desc": "订单栏位 5→6（最终体）；交付奖励再 +3，所有资源卖价再 +1 金币。",
    "cost": {
      "coin": 25,
      "tool": 2
    },
    "requires": [
      "commerceTrade",
      "commerceCredit"
    ],
    "effects": {
      "orderBonus": 3,
      "sellBonus": 1,
      "orderSlots": 1
    }
  },
  {
    "id": "exploreLocal",
    "name": "近郊踏勘",
    "desc": "完成区域探索：空地类区域可购买。",
    "cost": {
      "coin": 8,
      "wood": 6
    },
    "requires": [
      "unlockSurvey"
    ],
    "effects": {}
  },
  {
    "id": "exploreForest",
    "name": "林地踏勘",
    "desc": "完成区域探索：森林区域可购买。",
    "cost": {
      "coin": 10,
      "stone": 6
    },
    "requires": [
      "agriStone",
      "woodStone"
    ],
    "effects": {}
  },
  {
    "id": "exploreFields",
    "name": "田野踏勘",
    "desc": "完成区域探索：农田、黏土、沙地区域可购买。",
    "cost": {
      "coin": 12,
      "grain": 8
    },
    "requires": [
      "agriIron",
      "gatherStone"
    ],
    "effects": {}
  },
  {
    "id": "exploreMines",
    "name": "矿脉踏勘",
    "desc": "完成区域探索：石矿、铁矿、煤矿区域可购买。",
    "cost": {
      "coin": 15,
      "plank": 8
    },
    "requires": [
      "quarryBronze",
      "miningBronze"
    ],
    "effects": {}
  },
  {
    "id": "exploreFar",
    "name": "远疆开拓",
    "desc": "完成区域探索：所有远疆区域可购买（最终解锁）。",
    "cost": {
      "coin": 30,
      "tool": 4
    },
    "requires": [
      "unlockIronAge",
      "commerceTrade",
      "exploreLocal",
      "exploreForest",
      "exploreFields",
      "exploreMines"
    ],
    "effects": {}
  },
  {
    "id": "monopolyI",
    "name": "资本垄断·卡特尔",
    "desc": "解锁 2×2 合并：4 座相邻设施组成联合体，每块每项产出 +3（4 块合计 +12）；合并费 = 成员总造价 60%（向上取整），合并后不可拆分。",
    "cost": {
      "coin": 35,
      "tool": 2
    },
    "requires": [
      "commerceGuild"
    ],
    "effects": {}
  },
  {
    "id": "monopolyII",
    "name": "托拉斯组织",
    "desc": "解锁 3×3 合并：9 座设施组成托拉斯，每块产出 +75% 基础（查表整数化：基础2→+2、4→+3、6→+5、10→+8）。",
    "cost": {
      "coin": 60,
      "steel": 6
    },
    "requires": [
      "monopolyI"
    ],
    "effects": {}
  },
  {
    "id": "monopolyIII",
    "name": "垄断法团",
    "desc": "所有联合体 / 托拉斯成员每项产出再 +1。",
    "cost": {
      "coin": 80,
      "machine": 2
    },
    "requires": [
      "monopolyII"
    ],
    "effects": {
      "unionTrust": 1
    }
  },
  {
    "id": "wonderGranary",
    "name": "奇观·大粮仓",
    "desc": "奇观：所有产粮食 / 食物的设施，对应产出 +1。",
    "cost": {
      "coin": 60,
      "grain": 30,
      "plank": 15
    },
    "requires": [
      "agriWater"
    ],
    "effects": {
      "granaryBonus": 1
    }
  },
  {
    "id": "wonderSteelHub",
    "name": "奇观·钢铁枢纽",
    "desc": "奇观：产铁锭 / 钢锭的设施对应产出 +1；设施达到最高阶段改为 +2。",
    "cost": {
      "coin": 70,
      "ironIngot": 20,
      "coal": 20
    },
    "requires": [
      "unlockMachine"
    ],
    "effects": {
      "steelBonus": 1
    }
  },
  {
    "id": "wonderExchange",
    "name": "奇观·中央交易所",
    "desc": "奇观：每次订单交付奖励 +2。",
    "cost": {
      "coin": 80,
      "tool": 5,
      "cloth": 10
    },
    "requires": [
      "commerceGuild"
    ],
    "effects": {
      "exchangeBonus": 2
    }
  },
  {
    "id": "wonderRailway",
    "name": "奇观·远疆铁路",
    "desc": "奇观：所有联合体 / 托拉斯成员产出再 +1；区域解锁费用 -3。",
    "cost": {
      "coin": 100,
      "steel": 10,
      "brick": 20,
      "machine": 2
    },
    "requires": [
      "exploreFar"
    ],
    "effects": {
      "unionRail": 1,
      "unlockDiscount": 3
    }
  },
  {
    "id": "financeFutures",
    "name": "期货市场",
    "desc": "所有资源卖价再 +2 金币，囤货变现更划算。",
    "cost": {
      "coin": 40,
      "tool": 3
    },
    "requires": [
      "commerceGuild"
    ],
    "effects": {
      "sellBonus": 2
    }
  },
  {
    "id": "financeInsurance",
    "name": "保险制度",
    "desc": "每回合自动还债额 +2（金币维度）。",
    "cost": {
      "coin": 45,
      "cloth": 8
    },
    "requires": [
      "financeFutures"
    ],
    "effects": {
      "repayBonus": 2
    }
  },
  {
    "id": "financeCentral",
    "name": "中央银行",
    "desc": "信用额度基数 +60，每回合利率 -0.5%（最低 0.2%）。",
    "cost": {
      "coin": 70,
      "machine": 2
    },
    "requires": [
      "financeInsurance"
    ],
    "effects": {
      "loanInterestReduce": 1,
      "maxDebtBonus": 60
    }
  },
  {
    "id": "terraBasic",
    "name": "整地工程",
    "desc": "解锁地形改造：可把已探明地块整成空地 / 农田 / 森林 / 石矿，消耗建材与金币。",
    "cost": {
      "coin": 15,
      "stone": 12,
      "plank": 8
    },
    "requires": [
      "unlockFurnace"
    ],
    "effects": {
      "terraform": 1
    }
  },
  {
    "id": "terraDeep",
    "name": "深层地质勘探",
    "desc": "解锁深层改造：可把地块改成沙地 / 黏土矿 / 煤矿脉 / 铁矿脉（更贵，需铁锭与砖）。",
    "cost": {
      "coin": 35,
      "steel": 6,
      "brick": 10
    },
    "requires": [
      "terraBasic",
      "unlockSteel"
    ],
    "effects": {
      "terraform": 2
    }
  }
] as const;

export const techTree = {
  "branches": [
    {
      "id": "agri",
      "name": "农业",
      "short": "农",
      "desc": "耕作、采集与水利，决定粮食与原料的基础产能。"
    },
    {
      "id": "industry",
      "name": "工业",
      "short": "工",
      "desc": "伐木、采矿、冶炼与制造，决定加工链与高阶产能。"
    },
    {
      "id": "commerce",
      "name": "商业",
      "short": "商",
      "desc": "市场、订单、地籍与金融，决定金币流通与交易效率。"
    },
    {
      "id": "explore",
      "name": "区域探索",
      "short": "探",
      "desc": "依赖农工商前置；完成对应踏勘后，区域才凭金币购买。"
    },
    {
      "id": "capital",
      "name": "资本",
      "short": "资",
      "desc": "垄断合并、四大奇观与高级金融，产线的终局形态。"
    }
  ],
  "tiers": {
    "capital": [
      [
        "wonderGranary",
        "wonderSteelHub",
        "financeFutures"
      ],
      [
        "monopolyI",
        "wonderExchange",
        "financeInsurance"
      ],
      [
        "monopolyII",
        "financeCentral",
        "wonderRailway"
      ],
      [
        "monopolyIII"
      ]
    ],
    "agri": [
      [
        "agriStone",
        "gatherStone"
      ],
      [
        "agriBronze"
      ],
      [
        "agriIron",
        "gatherIron"
      ],
      [
        "agriWater"
      ],
      [
        "agriTang"
      ],
      [
        "agriSong"
      ],
      [
        "agriMing"
      ],
      [
        "agriModern",
        "gatherMachine"
      ]
    ],
    "industry": [
      [
        "unlockBrick",
        "unlockCloth",
        "unlockFurniture",
        "woodStone",
        "quarryBronze",
        "miningBronze"
      ],
      [
        "unlockFurnace"
      ],
      [
        "unlockSteel",
        "unlockIronAge",
        "woodIron",
        "miningIron",
        "miningSteam",
        "terraBasic"
      ],
      [
        "unlockArtisan",
        "unlockMachine",
        "woodMachine",
        "miningMachine",
        "terraDeep"
      ]
    ],
    "commerce": [
      [
        "unlockSurvey",
        "commerceMarket"
      ],
      [
        "commerceOrders",
        "commerceUnlock"
      ],
      [
        "commerceTrade",
        "commerceCredit"
      ],
      [
        "commerceGuild"
      ]
    ],
    "explore": [
      [
        "exploreLocal"
      ],
      [
        "exploreForest"
      ],
      [
        "exploreFields"
      ],
      [
        "exploreMines"
      ],
      [
        "exploreFar"
      ]
    ]
  },
  "eraNames": [
    "远古",
    "古典",
    "中世",
    "近世",
    "工业",
    "现代",
    "当代",
    "未来"
  ]
} as const;


