// 由 legacy CONFIG 自动抽离，数值零改动（阶段 1）。

// 类型定义见 ./types.ts；本文件只放数据。

export const eras = {
  "pioneer": {
    "key": "pioneer",
    "name": "开荒期",
    "startDay": 1,
    "endDay": 40,
    "minEvents": 3
  },
  "growth": {
    "key": "growth",
    "name": "成长期",
    "startDay": 41,
    "endDay": 120,
    "minEvents": 4
  },
  "expansion": {
    "key": "expansion",
    "name": "扩张期",
    "startDay": 121,
    "endDay": 240,
    "minEvents": 4
  },
  "monopoly": {
    "key": "monopoly",
    "name": "垄断期",
    "startDay": 241,
    "endDay": 9999,
    "minEvents": 4
  }
} as const;

export const fatigue = {
  "startDay": 41,
  "threshold": 4,
  "richThreshold": 8,
  "recoverPerNight": 1
} as const;

export const events = {
  "chancePct": 8,
  "pityStreak": 10,
  "tradeTensionPct": 4,
  "tradeTensionCap": 20,
  // 宝石引来的访客（第 12 条）：身上有宝石才可能来，宝石越多概率越高（8% 底 + 每颗 12%，封顶 72%）。
  "gemVisitors": {
    "weights": [
      { "id": "gemMerchant", "pct": 50 },
      { "id": "gemLandlord", "pct": 20 },
      { "id": "gemOfficial", "pct": 15 },
      { "id": "gemKing", "pct": 10 },
      { "id": "gemThief", "pct": 5 }
    ],
    "minGems": 1,
    "basePct": 8,
    "perGemPct": 12,
    "capPct": 72
  },
  "pool": {
    "pioneer": [
      {
        "id": "harvestFestival",
        "art": "ev_harvestFestival",
        "title": "丰收祭",
        "icon": "🌾",
        "kind": "opportunity",
        "desc": "今年风调雨顺，收成远超预期。村民们提议办一场丰收祭，也有人劝你把余粮卖个好价钱。",
        "options": [
          {
            "label": "举办祭典",
            "require": {
              "grain": 4
            },
            "effect": {
              "res": {
                "grain": -4
              },
              "rep": 2
            }
          },
          {
            "label": "顺势售卖余粮",
            "effect": {
              "coins": 5
            }
          }
        ]
      },
      {
        "id": "caravan",
        "art": "ev_caravan",
        "title": "商队路过",
        "icon": "🛒",
        "kind": "normal",
        "desc": "一支远道而来的商队在镇外扎营，希望与你以物易物，顺便打探各处的物产。",
        "options": [
          {
            "label": "热情接待",
            "require": {
              "coins": 3
            },
            "effect": {
              "coins": -3,
              "rep": 2
            }
          },
          {
            "label": "收取过路费",
            "effect": {
              "coins": 4,
              "rep": -1
            }
          }
        ]
      },
      {
        "id": "wildfire",
        "art": "ev_wildfire",
        "title": "小型火灾",
        "icon": "🔥",
        "kind": "urgent",
        "desc": "深夜，堆场的木料意外起火！扑救已经来不及完全避免损失。",
        "options": [
          {
            "label": "紧急雇人扑救",
            "require": {
              "coins": 4
            },
            "effect": {
              "coins": -4,
              "res": {
                "wood": -2
              }
            }
          },
          {
            "label": "只抢救一部分",
            "effect": {
              "res": {
                "wood": -6
              }
            }
          }
        ]
      }
    ],
    "growth": [
      {
        "id": "drought",
        "art": "ev_drought",
        "title": "旱灾",
        "icon": "☀️",
        "kind": "urgent",
        "desc": "入夏以来滴雨未下，田里的作物开始打蔫，再不想办法这一季就危险了。",
        "options": [
          {
            "label": "出钱打井",
            "require": {
              "coins": 12
            },
            "effect": {
              "coins": -12
            }
          },
          {
            "label": "忍受旱情",
            "effect": {
              "droughtDays": 2
            }
          }
        ]
      },
      {
        "id": "laborFair",
        "art": "ev_laborFair",
        "title": "工人集市",
        "icon": "👷",
        "kind": "opportunity",
        "desc": "各地的工匠涌入城镇，一年一度的集市开张了，正是招人和出货的好时候。",
        "options": [
          {
            "label": "招募熟练工",
            "require": {
              "coins": 8
            },
            "effect": {
              "coins": -8,
              "rep": 1
            }
          },
          {
            "label": "摆摊卖工具",
            "require": {
              "tool": 2
            },
            "effect": {
              "res": {
                "tool": -2
              },
              "coins": 6
            }
          },
          {
            "label": "只逛不买",
            "effect": {}
          }
        ]
      },
      {
        "id": "settlers",
        "art": "ev_settlers",
        "title": "移民潮",
        "icon": "🏠",
        "kind": "normal",
        "desc": "北边闹了灾荒，一支移民队伍带着家当请求在你的地界落脚。",
        "options": [
          {
            "label": "接纳移民",
            "require": {
              "grain": 4
            },
            "effect": {
              "res": {
                "grain": -4,
                "fiber": 4
              },
              "rep": 1
            }
          },
          {
            "label": "婉拒",
            "effect": {
              "rep": -1
            }
          }
        ]
      },
      {
        "id": "tradeFire",
        "art": "ev_tradeFire",
        "title": "账房失火",
        "icon": "🔥",
        "kind": "urgent",
        "requireFacility": "trade",
        "desc": "贸易站的账房夜里走了火，半本账册烧成灰。谁也说不清这半个月的货款进了谁的口袋，伙计们开始互相猜疑。",
        "options": [
          {
            "label": "花钱重查旧账",
            "require": {
              "coins": 4
            },
            "effect": {
              "coins": -4,
              "rep": 1
            }
          },
          {
            "label": "一把火烧干净，认了",
            "effect": {
              "coins": -10,
              "rep": -1
            }
          }
        ]
      },
      {
        "id": "tradeBigOrder",
        "art": "ev_tradeBigOrder",
        "title": "港口大单",
        "icon": "🚢",
        "kind": "opportunity",
        "requireFacility": "trade",
        "desc": "远洋船队赶在封港前要一批成品，肯出高于市价的价钱，只是要得急。备不备得齐，今晚就得给答复。",
        "options": [
          {
            "label": "接单，连夜备货",
            "require": {
              "food": 3
            },
            "effect": {
              "res": {
                "food": -3
              },
              "coins": 15,
              "rep": 1
            }
          },
          {
            "label": "稳妥推掉这单",
            "effect": {
              "rep": 1
            }
          }
        ]
      },
      {
        "id": "merchantVisit",
        "art": "ev_merchantVisit",
        "title": "走商叩门",
        "icon": "🎩",
        "kind": "opportunity",
        "desc": "一个披旧斗篷的商人把马车停在你门口。他什么都收、什么都卖，只是价钱要谈。",
        "options": [
          {
            "label": "用食物换矿石",
            "require": {
              "food": 3
            },
            "effect": {
              "random": [
                {
                  "pct": 70,
                  "effect": {
                    "res": {
                      "food": -3,
                      "stone": 3
                    }
                  }
                },
                {
                  "pct": 100,
                  "effect": {
                    "res": {
                      "food": -3,
                      "coal": 3
                    }
                  }
                }
              ]
            }
          },
          {
            "label": "用矿石换食物",
            "require": {
              "stone": 2
            },
            "effect": {
              "res": {
                "stone": -2,
                "food": 3
              },
              "rep": 1
            }
          },
          {
            "label": "献上宝石，换长期资助",
            "require": {
              "gem": 1
            },
            "effect": {
              "stipendPerGem": 5
            }
          },
          {
            "label": "谈他的贸易站契约（成交才付 12 金币）",
            "require": {
              "coins": 12
            },
            "effect": {
              "random": [
                {
                  "pct": 30,
                  "effect": {
                    "coins": -12,
                    "grantCard": {
                      "key": "trade"
                    }
                  }
                },
                { "pct": 100, "effect": {} }
              ]
            }
          }
        ]
      }
    ],
    "expansion": [
      {
        "id": "expo",
        "art": "ev_expo",
        "title": "技术博览会",
        "icon": "🏭",
        "kind": "opportunity",
        "desc": "邻城举办技术博览会，各地的厂商都会参展，是打响名号的好机会。",
        "options": [
          {
            "label": "派团参展",
            "require": {
              "coins": 10
            },
            "effect": {
              "coins": -10,
              "rep": 2,
              "res": {
                "tool": 2
              }
            }
          },
          {
            "label": "缺席",
            "effect": {}
          }
        ]
      },
      {
        "id": "merchantFleet",
        "art": "ev_merchantFleet",
        "title": "码头商船",
        "icon": "🚢",
        "kind": "normal",
        "desc": "一支满载的商船队停靠码头，船长想就地收购一批修船用的木材。",
        "options": [
          {
            "label": "帮忙装卸",
            "require": {
              "wood": 4
            },
            "effect": {
              "res": {
                "wood": -4
              },
              "coins": 10
            }
          },
          {
            "label": "只卖些特产",
            "effect": {
              "coins": 3
            }
          }
        ]
      },
      {
        "id": "poachers",
        "art": "ev_poachers",
        "title": "私伐者",
        "icon": "🪓",
        "kind": "urgent",
        "desc": "有人在你的林区盗伐木材，还打伤了护林员。工人们等你拿主意。",
        "options": [
          {
            "label": "雇佣巡逻队",
            "require": {
              "coins": 6
            },
            "effect": {
              "coins": -6
            }
          },
          {
            "label": "睁一只眼闭一只眼",
            "effect": {
              "res": {
                "wood": -5
              },
              "rep": -1
            }
          }
        ]
      },
      {
        "id": "tradeDebt",
        "art": "ev_tradeDebt",
        "title": "欠账的地主",
        "icon": "📜",
        "kind": "normal",
        "requireFacility": "trade",
        "desc": "邻镇地主赊走一批货，到期却闭门不见。伙计在你门口蹲了一整天，等一个说法。",
        "options": [
          {
            "label": "带人上门讨",
            "effect": {
              "coins": 9,
              "rep": -1
            }
          },
          {
            "label": "记成坏账",
            "effect": {
              "coins": -5,
              "rep": 1
            }
          }
        ]
      },
      {
        "id": "tradeSilver",
        "art": "ev_tradeSilver",
        "title": "银根松动",
        "icon": "💰",
        "kind": "opportunity",
        "requireFacility": "trade",
        "desc": "商帮放出风声，市面银根松动，钱庄愿意低息拆借。同行的钱都在流动，你手里的现金忽然变得金贵。",
        "options": [
          {
            "label": "趁低息拆借周转",
            "effect": {
              "coins": 7,
              "rep": -1
            }
          },
          {
            "label": "按兵不动",
            "effect": {
              "rep": 1
            }
          }
        ]
      },
      {
        "id": "merchantVisit",
        "art": "ev_merchantVisit",
        "title": "走商叩门",
        "icon": "🎩",
        "kind": "opportunity",
        "desc": "那个披旧斗篷的商人又来了，马车停在老地方。他记得你，也记得你手里的宝石。",
        "options": [
          {
            "label": "用食物换矿石",
            "require": {
              "food": 3
            },
            "effect": {
              "random": [
                {
                  "pct": 70,
                  "effect": {
                    "res": {
                      "food": -3,
                      "stone": 3
                    }
                  }
                },
                {
                  "pct": 100,
                  "effect": {
                    "res": {
                      "food": -3,
                      "coal": 3
                    }
                  }
                }
              ]
            }
          },
          {
            "label": "用矿石换食物",
            "require": {
              "stone": 2
            },
            "effect": {
              "res": {
                "stone": -2,
                "food": 3
              },
              "rep": 1
            }
          },
          {
            "label": "再献一次宝石，加码资助",
            "require": {
              "gem": 1
            },
            "effect": {
              "stipendPerGem": 5
            }
          },
          {
            "label": "谈他的贸易站契约（成交才付 12 金币）",
            "require": {
              "coins": 12
            },
            "effect": {
              "random": [
                {
                  "pct": 30,
                  "effect": {
                    "coins": -12,
                    "grantCard": {
                      "key": "trade"
                    }
                  }
                },
                { "pct": 100, "effect": {} }
              ]
            }
          }
        ]
      }
    ],
    "monopoly": [
      {
        "id": "antitrust",
        "art": "ev_antitrust",
        "title": "反垄断调查",
        "icon": "⚖️",
        "kind": "urgent",
        "desc": "监管机构盯上了你庞大的产业，调查组已经进驻。是破财免灾还是据理力争？",
        "options": [
          {
            "label": "配合调查，缴了罚款",
            "require": {
              "coins": 20
            },
            "effect": {
              "coins": -20
            }
          },
          {
            "label": "据理力争",
            "effect": {
              "random": [
                {
                  "pct": 50,
                  "effect": {}
                },
                {
                  "pct": 100,
                  "effect": {
                    "coins": -30,
                    "rep": -2
                  }
                }
              ]
            }
          }
        ]
      },
      {
        "id": "supplyCrisis",
        "art": "ev_supplyCrisis",
        "title": "供应链危机",
        "icon": "🚧",
        "kind": "urgent",
        "desc": "上游供应商突然断供，产线原料告急，每拖一天损失都在扩大。",
        "options": [
          {
            "label": "高价买替代原料",
            "require": {
              "coins": 12
            },
            "effect": {
              "coins": -12
            }
          },
          {
            "label": "接受停工损失",
            "effect": {
              "loseMaxStock": 4
            }
          }
        ]
      },
      {
        "id": "stockMarket",
        "art": "ev_stockMarket",
        "title": "股市波动",
        "icon": "📈",
        "kind": "opportunity",
        "desc": "交易所里人心浮动，有人一夜暴富，也有人血本无归。要不要赌一把？",
        "options": [
          {
            "label": "投机抄底",
            "require": {
              "coins": 8
            },
            "effect": {
              "random": [
                {
                  "pct": 50,
                  "effect": {
                    "coins": 8
                  }
                },
                {
                  "pct": 100,
                  "effect": {
                    "coins": -8
                  }
                }
              ]
            }
          },
          {
            "label": "观望",
            "effect": {}
          }
        ]
      }
    ]
  },
  // 宝石访客池：不进随机事件池，只在「身上有宝石」时由结算逻辑按权重单独抽。
  "visitors": [
    {
      "id": "gemMerchant",
      "art": "ev_arrive_merchant",
      "title": "闻宝而来的商人",
      "icon": "🎩",
      "kind": "opportunity",
      "desc": "你挖到宝石的消息顺着商路传了出去。一个商人连夜赶到，斗篷上还挂着露水：他不看宝石，只求跟你做一笔生意。",
      "options": [
        {
          "label": "谈他的贸易站契约（成交才付 12 金币）",
          "require": { "coins": 12 },
          "effect": {
            "random": [
              { "pct": 30, "effect": { "coins": -12, "grantCard": { "key": "trade" } } },
              { "pct": 100, "effect": {} }
            ]
          }
        },
        {
          "label": "用食物换矿石",
          "require": { "food": 3 },
          "effect": {
            "random": [
              { "pct": 70, "effect": { "res": { "food": -3, "stone": 3 } } },
              { "pct": 100, "effect": { "res": { "food": -3, "coal": 3 } } }
            ]
          }
        },
        {
          "label": "献上 1 颗宝石，换长期资助",
          "require": { "gem": 1 },
          "effect": { "stipendPerGem": 5 }
        },
        {
          "label": "让他在门外等着",
          "effect": { "rep": -1 }
        }
      ]
    },
    {
      "id": "gemLandlord",
      "art": "ev_arrive_landlord",
      "title": "地主登门",
      "icon": "🏰",
      "kind": "opportunity",
      "desc": "本地的地主坐着轿子来了，眼睛盯着你仓房里那点火光。他不缺钱，缺的是能拿出去炫耀的东西。",
      "options": [
        {
          "label": "收下他递来的钱袋（+50 金币）",
          "effect": { "coins": 50 }
        },
        {
          "label": "只要 3 袋化肥（粮食建筑 +5 产出）",
          "effect": { "grantArtifact": { "key": "fertilizer", "count": 3 } }
        },
        {
          "label": "什么都不要，送客",
          "effect": { "rep": 1 }
        }
      ]
    },
    {
      "id": "gemOfficial",
      "art": "ev_arrive_official",
      "title": "官府的税吏",
      "icon": "🎖",
      "kind": "opportunity",
      "desc": "税吏带着两名差役上门，手里拿着空白账簿。他说得很客气：只要你「懂事」，这一年的账怎么做都好说。",
      "options": [
        {
          "label": "收下 40 金币的「修缮拨款」",
          "effect": { "coins": 40 }
        },
        {
          "label": "要 5 张官盐引（贸易站 +2 金币）",
          "effect": { "grantArtifact": { "key": "saltLicense", "count": 5 } }
        },
        {
          "label": "照章纳税，不沾这趟浑水",
          "effect": { "rep": 2 }
        }
      ]
    },
    {
      "id": "gemKing",
      "art": "ev_arrive_king",
      "title": "国王的使节",
      "icon": "👑",
      "kind": "opportunity",
      "desc": "使节捧着盖了火漆的文书而来：国王听闻有人献上宝石，愿以王权相许。这既是恩典，也是试探。",
      "options": [
        {
          "label": "受封「王室特许状」（全部建筑产出 +1）",
          "effect": { "grantArtifact": { "key": "royalCharter", "count": 1 } }
        },
        {
          "label": "请国王折成现钱（+300 金币）",
          "effect": { "coins": 300 }
        },
        {
          "label": "把宝石留在自己手里，婉谢",
          "effect": { "rep": 3 }
        }
      ]
    },
    {
      "id": "gemThief",
      "art": "ev_arrive_thief",
      "title": "摸黑的手",
      "icon": "🕵️",
      "kind": "crisis",
      "desc": "半夜仓库里有响动。宝石在黑暗里发光，也把不该来的人引来了——绳子已经搭上墙头。",
      "options": [
        {
          "label": "丢 1 颗宝石，破财免灾",
          "require": { "gem": 1 },
          "effect": { "res": { "gem": -1 } }
        },
        {
          "label": "花 20 金币雇守夜人",
          "require": { "coins": 20 },
          "effect": { "coins": -20 }
        },
        {
          "label": "硬扛一夜（声望 -2）",
          "effect": { "rep": -2 }
        }
      ]
    }
  ]
} as const;
