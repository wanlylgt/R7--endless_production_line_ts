// 由 legacy CONFIG 自动抽离，数值零改动（阶段 1）。

// 类型定义见 ./types.ts；本文件只放数据。

export const talents = {
  "maxEarn": 60,
  "branches": [
    {
      "id": "agri",
      "name": "沃土",
      "icon": "🌾",
      "color": "#15803d",
      "dir": [
        0,
        -1
      ]
    },
    {
      "id": "industry",
      "name": "巧匠",
      "icon": "⚒️",
      "color": "#b45309",
      "dir": [
        1,
        0
      ]
    },
    {
      "id": "commerce",
      "name": "巨贾",
      "icon": "💎",
      "color": "#2563eb",
      "dir": [
        0,
        1
      ]
    },
    {
      "id": "explore",
      "name": "开拓",
      "icon": "🧭",
      "color": "#7c3aed",
      "dir": [
        -1,
        0
      ]
    }
  ],
  "nodes": {
    "agri": [
      [
        {
          "id": "ag_a1",
          "name": "粮种优选",
          "icon": "🌱",
          "effect": {
            "res": {
              "grain": 2
            }
          },
          "desc": "开局粮食 +2"
        },
        {
          "id": "ag_c1",
          "name": "节水灌溉",
          "icon": "💧",
          "core": true,
          "effect": {
            "fatigueThreshold": 1
          },
          "desc": "地力疲劳阈值 +1/级"
        },
        {
          "id": "ag_a3",
          "name": "生态轮作",
          "icon": "🔄",
          "effect": {
            "res": {
              "grain": 2
            }
          },
          "desc": "开局粮食 +2"
        },
        {
          "id": "ag_a4",
          "name": "万亩良田",
          "icon": "🌾",
          "effect": {
            "res": {
              "grain": 3
            }
          },
          "desc": "开局粮食 +3"
        }
      ],
      [
        {
          "id": "ag_b1",
          "name": "采种贮粮",
          "icon": "🧺",
          "effect": {
            "res": {
              "fiber": 2
            }
          },
          "desc": "开局纤维 +2"
        },
        {
          "id": "ag_c2",
          "name": "农田水利",
          "icon": "🚜",
          "core": true,
          "effect": {
            "freeRegions": 1
          },
          "desc": "开局免费解锁 1 个最近区域/级"
        },
        {
          "id": "ag_b3",
          "name": "集市粮行",
          "icon": "🏪",
          "effect": {
            "coin": 2
          },
          "desc": "开局金币 +2"
        },
        {
          "id": "ag_b4",
          "name": "粮仓满盈",
          "icon": "🏛️",
          "effect": {
            "res": {
              "grain": 2
            },
            "coin": 2
          },
          "desc": "开局粮食 +2 · 金币 +2"
        }
      ],
      [
        {
          "id": "ag_d1",
          "name": "铁犁牛耕",
          "icon": "🐂",
          "effect": {
            "res": {
              "grain": 2
            }
          },
          "desc": "开局粮食 +2"
        },
        {
          "id": "ag_c3",
          "name": "沃土祝福",
          "icon": "✨",
          "core": true,
          "effect": {
            "res": {
              "grain": 3
            },
            "fatigueThreshold": 1
          },
          "desc": "开局粮食 +3 · 阈值 +1/级"
        },
        {
          "id": "ag_d3",
          "name": "育秧移栽",
          "icon": "🌿",
          "effect": {
            "res": {
              "fiber": 2
            }
          },
          "desc": "开局纤维 +2"
        },
        {
          "id": "ag_d4",
          "name": "五谷丰登",
          "icon": "🎑",
          "effect": {
            "res": {
              "grain": 4
            }
          },
          "desc": "开局粮食 +4"
        }
      ]
    ],
    "industry": [
      [
        {
          "id": "in_a1",
          "name": "原木初加工",
          "icon": "🪵",
          "effect": {
            "res": {
              "wood": 2
            }
          },
          "desc": "开局木材 +2"
        },
        {
          "id": "in_c1",
          "name": "工匠行会",
          "icon": "🔧",
          "core": true,
          "effect": {
            "upkeepReduce": 1
          },
          "desc": "每回合总维护费 -1/级（最多 -5）"
        },
        {
          "id": "in_a3",
          "name": "石料切割",
          "icon": "🪨",
          "effect": {
            "res": {
              "stone": 2
            }
          },
          "desc": "开局石料 +2"
        },
        {
          "id": "in_a4",
          "name": "木材储备",
          "icon": "📦",
          "effect": {
            "res": {
              "plank": 2
            }
          },
          "desc": "开局木板 +2"
        }
      ],
      [
        {
          "id": "in_b1",
          "name": "黏土砖窑",
          "icon": "🧱",
          "effect": {
            "res": {
              "brick": 2
            }
          },
          "desc": "开局砖 +2"
        },
        {
          "id": "in_c2",
          "name": "矿业特许",
          "icon": "⛏️",
          "core": true,
          "effect": {
            "res": {
              "ironOre": 2
            },
            "coin": 2
          },
          "desc": "开局铁矿 +2 · 金币 +2/级"
        },
        {
          "id": "in_b3",
          "name": "铁料堆场",
          "icon": "🏭",
          "effect": {
            "res": {
              "ironOre": 1
            }
          },
          "desc": "开局铁矿 +1"
        },
        {
          "id": "in_b4",
          "name": "工具作坊",
          "icon": "🛠️",
          "effect": {
            "res": {
              "tool": 1
            }
          },
          "desc": "开局工具 +1"
        }
      ],
      [
        {
          "id": "in_d1",
          "name": "炼钢高炉",
          "icon": "🔥",
          "effect": {
            "res": {
              "ironIngot": 2
            }
          },
          "desc": "开局铁锭 +2"
        },
        {
          "id": "in_c3",
          "name": "机械化改造",
          "icon": "⚙️",
          "core": true,
          "effect": {
            "coin": 3,
            "res": {
              "coal": 2
            }
          },
          "desc": "开局金币 +3 · 煤 +2/级"
        },
        {
          "id": "in_d3",
          "name": "煤焦储备",
          "icon": "🛢️",
          "effect": {
            "res": {
              "coal": 2
            }
          },
          "desc": "开局煤 +2"
        },
        {
          "id": "in_d4",
          "name": "重工基地",
          "icon": "🏗️",
          "effect": {
            "res": {
              "steel": 1
            },
            "coin": 2
          },
          "desc": "开局钢锭 +1 · 金币 +2"
        }
      ]
    ],
    "commerce": [
      [
        {
          "id": "co_a1",
          "name": "小本经营",
          "icon": "🪙",
          "effect": {
            "coin": 2
          },
          "desc": "开局金币 +2"
        },
        {
          "id": "co_c1",
          "name": "钱庄票据",
          "icon": "🧾",
          "core": true,
          "effect": {
            "coin": 3
          },
          "desc": "开局金币 +3/级"
        },
        {
          "id": "co_a3",
          "name": "集市摊位",
          "icon": "⛺",
          "effect": {
            "coin": 2
          },
          "desc": "开局金币 +2"
        },
        {
          "id": "co_a4",
          "name": "商队护佑",
          "icon": "🐫",
          "effect": {
            "orderBonus": 1
          },
          "desc": "订单奖励 +1"
        }
      ],
      [
        {
          "id": "co_b1",
          "name": "定价权",
          "icon": "📈",
          "effect": {
            "sellBonus": 1
          },
          "desc": "所有资源卖价 +1 金币/级"
        },
        {
          "id": "co_c2",
          "name": "商会联盟",
          "icon": "🤝",
          "core": true,
          "effect": {
            "orderBonus": 1,
            "coin": 2
          },
          "desc": "订单奖励 +1 · 金币 +2/级"
        },
        {
          "id": "co_b3",
          "name": "账房先生",
          "icon": "🧮",
          "effect": {
            "coin": 2
          },
          "desc": "开局金币 +2"
        },
        {
          "id": "co_b4",
          "name": "长约网络",
          "icon": "📜",
          "effect": {
            "contractBonus": 1
          },
          "desc": "供货协议每次交付 +1 金币"
        }
      ],
      [
        {
          "id": "co_d1",
          "name": "期货交易",
          "icon": "💹",
          "effect": {
            "coin": 3
          },
          "desc": "开局金币 +3"
        },
        {
          "id": "co_c3",
          "name": "中央银行",
          "icon": "🏦",
          "core": true,
          "effect": {
            "loanInterestReduce": 1,
            "coin": 2
          },
          "desc": "贷款利率 -0.5%/回合 · 金币 +2/级"
        },
        {
          "id": "co_d3",
          "name": "保险柜",
          "icon": "🔐",
          "effect": {
            "coin": 2
          },
          "desc": "开局金币 +2"
        },
        {
          "id": "co_d4",
          "name": "巨贾之家",
          "icon": "💎",
          "effect": {
            "coin": 4
          },
          "desc": "开局金币 +4"
        }
      ]
    ],
    "explore": [
      [
        {
          "id": "ex_a1",
          "name": "近郊地图",
          "icon": "🗺️",
          "effect": {
            "unlockDiscount": 1
          },
          "desc": "区域解锁费用 -1/级"
        },
        {
          "id": "ex_c1",
          "name": "探险家协会",
          "icon": "🧭",
          "core": true,
          "effect": {
            "freeRegions": 1
          },
          "desc": "开局免费解锁 1 个最近区域/级"
        },
        {
          "id": "ex_a3",
          "name": "行脚商路",
          "icon": "🥾",
          "effect": {
            "coin": 2
          },
          "desc": "开局金币 +2"
        },
        {
          "id": "ex_a4",
          "name": "地界丈量",
          "icon": "📐",
          "effect": {
            "unlockDiscount": 1
          },
          "desc": "区域解锁费用 -1/级"
        }
      ],
      [
        {
          "id": "ex_b1",
          "name": "罗盘仪",
          "icon": "🧲",
          "effect": {
            "unlockDiscount": 1
          },
          "desc": "区域解锁费用 -1/级"
        },
        {
          "id": "ex_c2",
          "name": "远征队",
          "icon": "🏕️",
          "core": true,
          "effect": {
            "coin": 3
          },
          "desc": "开局金币 +3/级"
        },
        {
          "id": "ex_b3",
          "name": "向导契约",
          "icon": "🧑‍🌾",
          "effect": {
            "coin": 2
          },
          "desc": "开局金币 +2"
        },
        {
          "id": "ex_b4",
          "name": "边贸站",
          "icon": "🛖",
          "effect": {
            "orderBonus": 1
          },
          "desc": "订单奖励 +1"
        }
      ],
      [
        {
          "id": "ex_d1",
          "name": "铁路勘测",
          "icon": "🛤️",
          "effect": {
            "unlockDiscount": 1
          },
          "desc": "区域解锁费用 -1/级"
        },
        {
          "id": "ex_c3",
          "name": "开拓者纪念碑",
          "icon": "🗽",
          "core": true,
          "effect": {
            "freeRegions": 1,
            "coin": 2
          },
          "desc": "免费区域 +1 · 金币 +2/级"
        },
        {
          "id": "ex_d3",
          "name": "星图",
          "icon": "🌌",
          "effect": {
            "coin": 2
          },
          "desc": "开局金币 +2"
        },
        {
          "id": "ex_d4",
          "name": "新疆界",
          "icon": "🌋",
          "effect": {
            "unlockDiscount": 2
          },
          "desc": "区域解锁费用 -2/级"
        }
      ]
    ]
  }
} as const;
