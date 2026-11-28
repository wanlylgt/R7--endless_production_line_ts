# 已知问题与遗留事项（R7 · 第五轮）

已解决的旧条目不再列出（拖拽、存档槽、事件弹窗、主界面/设置/背景音乐、界面拆分/缩放按钮/启动画面、第五轮的地图隔离/手牌角标/音效系统/新贴图与新 BGM 均已落地，见 `MIGRATION-REPORT.md`）。以下为仍然存在、且不影响当前可玩性的问题。

## 1. exe 产物与签名（低）

- 现状：`npm run dist` 已产出 `release/EndlessProductionLine-0.0.1.exe`（约 120 MB 单文件便携版）与 `release/win-unpacked/无尽产线.exe`（调试用目录版），内容与当前 `src/` 一致。
- 影响：**未做代码签名**，首次运行会被 SmartScreen 拦一次（更多信息 → 仍要运行）。
- 建议：分发前若要避免拦截，需代码签名证书；内部自用可忽略。

## 2. 资源图标 `r_*.png`（17 张）仍是旧美术（外观）

- 现状：第五轮只替换了 8 张地形瓦片与主菜单背景，左侧资源栏和市场里的资源图标未换。
- 建议：下次统一按同一手绘卡通风格生成 17 张 48×48 图标。

## 3. 天赋图标重复（外观）

- 现状：多个天赋节点共用同一组 emoji（🌱/💧/🔄 等），配置里没有逐节点图标字段。
- 建议：`config/talents.ts` 增加 `icon` 后即可区分。

## 4. 旧版 `verify.js` 的 DOM 断言未逐条移植（低）

- 现状：旧脚本 32 组断言中，依赖 `data-cell-id`、`region-label` DOM 节点的部分随 Canvas 渲染失效；纯逻辑部分由 55 例 Vitest 覆盖，交互部分由 `scripts/smoke-*.cjs` 覆盖。
- 建议：需要时把旧脚本拆成「逻辑断言 → Vitest、视觉断言 → 截图比对」两套。

## 5. 音乐为 AI 生成的 60 秒循环片段（内容）

- 现状：4 首 BGM（开拓民谣/工业机械/古典管弦/电子氛围）均为 AI 生成、60 秒、Opus 128kbps，`<audio loop>` 无缝循环；接缝处可能有轻微断感。
- 建议：正式发布时换成人工作曲或更长的分段循环。

## 6. 音效为程序化合成（内容）

- 现状：10 种音效由 Web Audio 实时合成，无采样素材；听感偏「电子提示音」。
- 建议：需要更写实的音色时，替换为采样音效（WAV/OGG）并保持 `SFX.play(name)` 接口不变。

## 7. 资源拖拽只做了接线验证（低）

- 现状：「设施卡→地图」由 `scripts/smoke-drag.cjs` 端到端断言（0→1 座设施），「资源→槽位」只验证了事件接线与投料函数本身。
- 建议：需要时用真实鼠标拖拽补一次人工回归。

## 8. 已验证做不通 / 注意事项（给后续维护）

- 地块 `+`/`−` 角标显示的是**净和**：同一格若对 A 设施 +1、对 B 设施 −1，净和为 0 则不显示标记；完整明细要在地块详情面板看。若要逐项显示需改成多标记布局。
- `getComputedStyle(overlay).backgroundColor` 对多层 gradient 背景返回 `rgba(0,0,0,0)`——不能用 alpha===1 判不透明；`smoke-round5.cjs` 改为截图像素判定。
- 锁图标像素回归不能用"亮灰"通配判定：解锁后的白色区域名（#f8fafc）抗锯齿会落进同一色域，必须只采锁体左半窄带。
- 生产 dist 无 `window.__epl/__bgm/__sfx`（仅 DEV），smoke 一律走 `EPL_DEV_URL` dev 服务器。
- 离屏 Electron 的 `localStorage` 跨进程保留；smoke 开头会 `localStorage.clear()`，并在结束时把音效开关切回。
- 本机无 ffmpeg/curl.exe；WAV→webm 用 `scripts/convert-music.cjs`（Electron MediaRecorder）转码。

## 9. 贸易站口径（第 10 条需求重做，已取代第 7 条的旧口径）

- 地形：仍只能建在 `平原/农田`（`tileTypes: ["empty","farmland"]`），森林/矿脉会被拒绝并提示「贸易站 不能建在森林上。」
- 基础档：`outputs: { coin: 3 }`、`upkeep: 0`、**无输入槽**（`inputOptions/inputCount/sellGoods/premium` 全部删除）。面板显示「产出：+3 金币 · 维护 0」「无输入」「L1 · 固定设施」。
- 联合体配方（**第 11 条修订为「纯增强」，第 12 条再削 3×3**）：`trade.unionTiers` —— `"1"`（2×2）每回合额外产 `10 金币 + 2 食物`；`"2"`（3×3 托拉斯）额外产 `20 金币 + 4 食物`（**不再产铁矿**，让铁矿仍必须靠矿脉）。两档都不带 `inputs`，任何库存（包括 0）都照产。
  - 托拉斯合并费下限：`monopoly.tortMinCost.trade = 120` —— 3×3 且成员全是贸易站时，合并费取「成员总造价 × 60%」与 120 的较大值（`mergeUnionCost(config, cells, size)` 新增 size 参数）。贸易站造价低，纯按 60% 只要几十金币、两回合就回本，抬价是为了换强度。
  - 实现：`production.ts` 在自动投料之前短路 `unionTierOf(def, f)` 分支；tier 不带 `inputs` 时不扣任何料，若将来某档位带 `inputs` 仍会走「备货不足不开张」的旧逻辑（代码保留）。
  - 联合体固定档位**不吃** `commerceTrade` 的 `tradeBonus`（保证 +10 / +20 不被科技顶高）；科技只把基础档 3 → 5。
- 事件风险：`events.tradeTensionPct = 4` / `tradeTensionCap = 20` —— 每座贸易站让夜间事件概率 +4 个百分点（8% → 12% / 16% … 封顶 +20），且金钱纠纷类事件在候选池里**权重翻倍**。
- 新增 4 个金钱纠纷事件（都带 `requireFacility: "trade"`，没有贸易站时不会出现）：`tradeFire`「账房失火」/ `tradeBigOrder`「港口大单」（成长期），`tradeDebt`「欠账的地主」/ `tradeSilver`「银根松动」（扩张期）。事件池 12 → 16，`legacy-config.fixture.json` 与 `config-snapshot.test.ts` 已同步。
- 旧机制残留（目前无设施再用，保留不删）：`facility.ts` 的 `sellGoods` 分支与 `marketSellPrice`；若将来再加"按件外销"设施可直接复用。
- 回归：`src/tests/trade-pricing.test.ts`（8 例：基础 +3 / 2×2 纯增强 / 2×2 库存 0 照产 / 3×3 纯增强 / 面板档位 / 科技只加基础档 / 概率 8%→12% / 事件池门槛）+ `scripts/smoke-trade.cjs`（真拖拽拒绝森林 → 空地建成 → 面板 → 三档结算 → 库存 0 照产，PASS）。
- 口径已于第 11 条按用户指令改定：三档全部是**净收益**，不存在「消耗换产出」，联合体相比基础档只增不减。

## 10. 已建建筑拖动（第 8 条需求，已实现）

- 交互：在地图上**左键按住已建成的建筑拖动**。源格亮金色描边，指针下方目标格绿框（可放）/ 红框（不可放）。
- 搬到另一格：`moveFacility()`（`core/cards.ts`），等级、槽内已投原料、器物、疲劳**整体跟着走**；地形合法性按目标区域类型判定（`facilityPlaceError` 单源校验，含海洋/未解锁/已占用/地形不符）。松手时非法落点只回弹、不写日志（`canMoveFacilityTo` 静默）。
- 拖到右侧手牌面板（`#handPanel`）：等同 `removeFacility()`，建筑变回手牌，槽内原料与器物卡退回，面板会亮金色高亮提示。
- 期间代码注意：`MapView.onDown` 只在 `!state.buildModeCardId` 时进入搬家模式，否则建造模式优先；`setPointerCapture` 已 try/catch，合成 PointerEvent 的 smoke 才不会崩。
- 取舍（未加成本）：搬家**免费且不限次数**，等于可以每回合把设施挪到地块加成的格子上规避 −1/+1。若后续要平衡，可在 `moveFacility` 里加金币/行动点消耗。
- 回归：`src/tests/facility-move.test.ts`（5 例）+ `scripts/smoke-facility-drag.cjs`（真指针拖拽，PASS）。

## 11. 地形改造（第 9 条需求，已实现）

- 科技位置：工业分支。`terraBasic`「整地工程」在第 3 层（与 `unlockSteel` / `miningIron` 同层），前置 `unlockFurnace`，价格 15 金币 + 12 石头 + 8 木板。`terraDeep`「深层地质勘探」在第 4 层（与 `unlockMachine` 同层），前置 `terraBasic` + `unlockSteel`，价格 35 金币 + 6 钢锭 + 10 砖。
- 改造对象：已探明、无设施、非海洋的地块。改造后**清空该格的 ± 地块加成**（地形换了，旧加成不成立）。
- 成本表（写在 `config/map.ts` 的 `tileTypes[类型].terraform`，不新增 CONFIG 顶层键以免破坏快照测试）：

| 目标地形 | 科技 | 成本 |
|---|---|---|
| 空地 | 整地工程 | 2 木材 + 4 金币 |
| 农田 | 整地工程 | 3 木材 + 2 粮食 + 6 金币 |
| 森林 | 整地工程 | 6 木材 + 5 金币 |
| 石矿 | 整地工程 | 5 石头 + 10 金币 |
| 沙地 | 深层勘探 | 6 木板 + 12 金币 |
| 黏土矿 | 深层勘探 | 5 木板 + 2 砖 + 14 金币 |
| 煤矿脉 | 深层勘探 | 8 木板 + 3 铁锭 + 22 金币 |
| 铁矿脉 | 深层勘探 | 10 木板 + 5 铁锭 + 30 金币 |

- 实现：`core/terraform.ts`（`terraformError` 静默校验 / `terraformTile` 执行 / `terraformOptions` 给 UI）；地块类型靠 `state.map.tileOverride[idx]` 单格覆盖，`getTile` 优先读覆盖，老存档由 `save/migrate.ts` 补 `null`。
- 已知取舍：**区域名与区域类型不变**，只有被改造的那一格换贴图/地形，所以会出现「苍翠林海里的一块沙地」这种混搭，这是刻意保留的改造痕迹。海洋与未解锁区域不可改造。
- 回归：`src/tests/terraform.test.ts`（7 例）+ `scripts/smoke-terraform.cjs`（科技树节点可见 → 浮层 8 行 → 改森林实扣 5 金币/6 木材，PASS）。

## 12. 测试脚本 flake（已知，非产品缺陷）

- `scripts/smoke-round5.cjs` 的 `gameHasMap` 原用颜色阈值（绿/土黄）判断地图像素，第 4 条美术升级后地图配色变了（灰棕淤泥地、浅绿草地都不命中阈值），导致**每次都误判**而非偶发。已改成「采样点里 ≥3 个不是界面深底色（r≥30 / g≥40 / b≥55）且颜色至少 2 种不同」，连跑稳定 PASS。
- 同脚本原断言 `musicFiles.length === 4`、`trackOptions === 4`、`tracks.length === 4`；第 11 条音乐扩到 10 首后已改为 `>= 10`。
- `smoke-event.cjs` 原来硬点第一个事件选项，遇到门槛不足（如丰收祭「举办祭典」需食物 4 而玩家 0）会点不动 → 已改为「点第一个未 disabled 的选项」。
- `smoke-trade.cjs` 的 `go()` 原来只点 settle，若当晚随机弹了事件则 phase=event、结算不执行 → delta 变 0。已改为「结算前若有事件弹窗，先清 pendingEvent 并回 day 相位」。
- 其余 smoke（trade / terraform / facility-drag / map-markers / gems / events / bgm）稳定 PASS。

## 13. 宝石 / 商人 / 发牌收紧 / 事件插画（第 11 条需求，已实现）

### 宝石（奢侈品）
- 资源 `gem`：名称「宝石」、色 `#a855f7`、图标 `assets/r_gem.png`（256×256）；`resCategories` 加了 `luxury`（仅数据，UI 未消费）。
- **不可买卖**：市场对没有价格的资源整行隐藏；不参与订单、成就、垄断。
- 每日结算时每座采集设施独立掷一次点，掉落率：

| 设施 | 单独 | 联合体 2×2 | 联合体 3×3 |
|---|---|---|---|
| 采石场 quarry | 1% | 3% | 4% |
| 煤矿 coalMine | 4% | 6% | 8% |
| 铁矿 ironMine | 7% | 10% | 15% |

- 实现 `src/core/gems.ts`（`gemDropPct` / `rollGem` / `gainGem` / `payMerchantStipend` / `stipendPerGem`）；`endDayProduction(state, config, rng = Math.random)` 逐设施掷点，命中写日志「💎 区域·设施 挖到 1 颗宝石（奢侈品）」。
- 配置放 `balance.gems`，**刻意不新增 CONFIG 顶层键**：`config-snapshot.test.ts` 逐项比对顶层键，新增会挂。

### 商人事件 merchantVisit（growth / expansion 各一条）
| 选项 | 门槛 | 效果 |
|---|---|---|
| 用食物换矿石 | 食物 3 | 70% 石头 +3 / 30% 煤 +3（食物 -3） |
| 用矿石换食物 | 石头 2 | 石头 -2、食物 +3、声望 +1 |
| 献上宝石换长期资助 | 宝石 1 | 每颗宝石此后每回合 +5 金币（永久、可累加） |
| 买下他的贸易站契约 | 金币 12 | 30% 得 1 张「贸易站」卡 / 70% 只得 2 食物 +1 煤（**两种情况都扣 12 金币**） |

- 资助落账：`state.merchantStipend` 每晚结算时 `payMerchantStipend` 固定进账并写日志；老存档由 `save/migrate.ts` 补 0。

### 贸易站手牌收紧
- `cards.tradeFreeDays = 4`：前 4 回合固定牌表照发（第 3 回合 stone 组含 trade）。
- `cards.tradeDrawPct = 4`：第 4 回合之后只有 4%/回合 的「稀有补发」（手牌未满时）才可能给一张 trade 卡，日志「路过的商队塞给你一张「贸易站」契约（小概率补发）」。

### 事件插画
- `GameEventDef.art`，18 个事件各配 `assets/ev_<id>.jpg`（1024×341、JPG q88、84–135KB）。
- 弹窗结构改为 `.evt-art`（顶部 3:1 横幅）+ `.evt-body`（kind/标题/描述/选项）。**文档流上下排列，文字不可能被图压住**（GUI 实测插图底边到首个文字行间距 +16px）。

### 音乐
- TRACKS 4 → 10：新增 伤感/快乐/希望/失落/挣扎/落魄 六首 60 秒 Opus 128kbps（各 ~967KB），原 4 首保留；设置面板自动列出 10 轨。

### 验证
- `npx tsc --noEmit` 0 错误；`npm test` 10 文件 / 92 例全过；`npm run build` 通过（dist 含 10 个 webm + 17 张事件图 + 宝石图标）。
- smoke 全 PASS：gems / event / events / trade / terraform / facility-drag / map-markers / bgm / round5。

### 贸易站三档口径（第 11 条修订，纯增强）
| 档位 | 每回合净收益 | 消耗 |
|---|---|---|
| 基础 | +3 金币 | 0 维护、无输入槽 |
| 2×2 联合体 | +10 金币 + 2 食物 | 无 |
| 3×3 托拉斯 | +20 金币 + 1 铁矿 + 4 食物 | 无 |

- 代码侧：`unionTiers` 去掉 `inputs`、把资源写进 `outputs`；`computeOutputs` 直接返回 tier.outputs，所以地块面板「产出」行、结算、`lastOutput` 三处自动一致。
- 库存为 0 也照产（`trade-pricing.test.ts` 与 `smoke-trade.cjs` 各有一例）。经济上这比旧口径强很多——3×3 相当于每回合白送 1 铁矿 + 4 食物 + 20 金币，托拉斯成本（合并金币）需要在第 40 天前收不回就偏弱了，后续如果觉得失衡，最快的调整点是托拉斯的合并价格而不是产出。

### 待确认的取舍

- 商人事件只在 growth / expansion 池（约第 41 天起才有机会），前期只能靠第 3 回合那张固定 trade 卡。
- 买契约已按第 12 条改成**成交才扣 12 金币**（谈崩 = 空效果，不扣不给）。
- 4%/回合 的发牌概率是估值，未获确认。
- 宝石除「换资助 / 招访客」外仍不可买卖、不进订单。

## 14. 宝石访客 / 器物栏 / 新器物（第 12 条需求，已实现）

### 宝石访客（概率随宝石数上升）
- 触发：`settleNight` 在随机事件判定之后调用 `prepareGemVisitor`。**身上有 ≥1 颗宝石才可能来**，概率 = `8% + 12% × 宝石数`，封顶 **72%**（`events.gemVisitors.basePct/perGemPct/capPct`）。1 颗 20%、2 颗 32%、5 颗 68%。
- 掷的顺序：先掷「今晚来不来」，再掷「来的是谁」，两次独立（`rollGemVisitor` 消耗两个 rng 值）；若今晚已有随机事件在弹，访客不叠加（但概率照样掷掉）。
- 权重（`events.gemVisitors.weights`，累计分界）：

| 访客 | 权重 | 交换内容 |
|---|---|---|
| 商人 🎩 `gemMerchant` | 50% | 谈贸易站契约（30% 成交付 12 金币得 1 张「贸易站」，谈崩不扣钱）/ 食物 3 换矿石 3 / 献 1 颗宝石换每回合 +5 金币资助 / 送客（声望 -1） |
| 大地主 🏰 `gemLandlord` | 20% | **50 金币** / 3 袋化肥（粮食建筑 +5 产出）/ 送客（声望 +1） |
| 高官 🎖 `gemOfficial` | 15% | **40 金币** / **5 张官盐引**（贸易站 +2 金币）/ 照章纳税（声望 +2） |
| 国王 👑 `gemKing` | 10% | 王室特许状（全部建筑产出 +1）/ 折现 300 金币 / 婉谢（声望 +3） |
| 盗贼 🕵️ `gemThief` | 5% | 丢 1 颗宝石 / 花 20 金币雇守夜人 / 硬扛（声望 -2） |

- 现金选项定在 40–50（原 100 太强，把器物选项压成摆设）。

- 事件定义在 `config/events.ts` 的 `events.visitors`（**独立数组，不进随机事件池**，因此事件总数仍 18、fixture 不受影响）。
- 访客插画（第 14 条改为「到访瞬间」版）：`assets/ev_arrive_{merchant,landlord,official,king,thief}.jpg`（1024×341、49–63KB），统一视角——从院内木门/院墙向外看，访客在夜雾里提灯、下轿、持棍、牵马、翻墙。旧的 `ev_gem*.jpg` 保留但不再引用，可随时回滚（`config.events.visitors` 的 `art` 字段改回即可）。
- 通用兜底：`assets/ev_arrive.jpg`（雨夜有人扣门）。事件声明了 `art` 但素材缺失时，`renderEventCard` 回落到这张；**没声明 `art` 的事件（如地力疲劳提示）仍然只显示文字**，不会被塞一张不相关的图。

### 器物栏（重新加入，不占手牌）
- `state.artifacts: string[]` —— 已获得、未装备的器物/书籍 id（可重复表示多份）。
- 每回合器物抽取（`cards.attachmentChancePct`）不再进手牌，而是直接 `push` 进器物栏并写日志。
- 装备 `equipAttachment(state, config, tileId, attId)` 从器物栏取；卸下 `unequipAttachment` 与拆建筑 `removeFacility` 都**退回器物栏**，手牌长度不变。
- UI：右侧新增 `#artifactPanel`（手牌下方），chip 可拖到建筑器物槽，也可选中建筑后点 chip 的「装」；chip 显示效果摘要与「已装 N」。
- 老存档迁移：`save/migrate.ts` 把手里 `type: "attachment"` 的卡搬进 `artifacts`，`Object.keys(s).length` 50 → 51。
- 目标为空的器物（`target: []`）= 任意建筑可装（化肥以外的通用器物走这条）。

### 新器物
| id | 名称 | 效果 | 目标 |
|---|---|---|---|
| `fertilizer` | 化肥 | grain +5 / food +5 | farm、kitchen |
| `saltLicense` | 官盐引 | coin +2（只对贸易站，联合体也吃） | trade |
| `royalCharter` | 王室特许状 | allOutputs +1 | 任意 |

- 贸易站为装官盐引新增 `equipSlots: 1`（原先没有器物槽，`canEquipAttachment` 会直接拒装）。贸易站面板因此多一行「器物槽（最多 1）」，输入槽仍为 0。
- `computeOutputs` 的联合体短路分支现在也叠 `attachmentEffects`（否则 2×2 / 3×3 的贸易站贴盐引静默无效）。
- `attachmentEffects` 增加限制：**flat 只对该设施本来就产的资源生效**（否则 farm 会被化肥凭空加出 food）。这条同时修掉了旧器物「跨建筑共享产出」的隐患。
- 器物总数 34 → 37（器物 34 + 书籍 3）。

### 验证
- `npx tsc --noEmit` 0 错误；`npm test` 11 文件 / **112 例**全过；`npm run build` 通过（dist 含 5 张访客插画）。
- smoke 全 PASS（14 个）：visitors / trade / round5 / events / event / gems / terraform / facility-drag / map-markers / bgm / layout / menu / splash / drag。

## 15. 缺陷审查与修复（第 13 条：全量 bug 排查）

按「代码审查 + 探针实测」两条腿查，实测确认后修复：

### 已修（有实测证据）

1. **联合体按每座结算，产出被放大 4 倍 / 9 倍**（最严重）
   - 实测：4 座 2×2 联合体一回合 `coinDelta = 40`、`food +8`；9 座 3×3 `coinDelta = 180`、`food +36`。而面板写的是「10+2 / 20+4」。
   - 原因：`endDayProduction` 对每座 union 成员各跑一遍 tier 分支。
   - 修法：新增 `monopoly.unionBlockOf()` 找到成员所在方阵，**只由左上角锚点格结算一次**，其余成员 `lastOutput = "由联合体（X）统一结算"` 并跳过产出。
   - 回归：`trade-pricing.test.ts` 新增 4 座 / 9 座整块断言（10+2、20+4）。

2. **联合体成员能被单独拖动搬家**，搬走一格方阵就缺角（整块结算失效，且无法恢复）
   - 修法：`moveFacility` 拒绝并写日志；`canMoveFacilityTo` 同步返回 false（拖拽时直接红框）。

3. **「献上 1 颗宝石」实际把全部宝石都交出去**
   - 文案写 1 颗、`require: gem 1`，但 `stipendPerGem` 分支 `addRes(state,"gem",-gems)` 全扣。玩家有 5 颗会被一次清零。
   - 修法：只扣 1 颗（+5/回合），预览文案改成「献上 1 颗宝石 → 此后每回合 +5 金币（可叠加）」。

4. **破产时停用建筑的排序用了「定义维护费」而非「实际维护费」**，带减维护器物的建筑被优先停掉
   - 修法：排序改 `effectiveUpkeep()`。

5. **联合体面板文案「每回合额外产出」会被读成「每座额外」**
   - 修法：改「**整块**每回合产出 X（由方阵左上格统一结算…）」。

6. **商人资助（merchantStipend）在界面上完全没有常驻显示**，玩家只能从日志里找
   - 修法：财务面板新增「商人资助 +N 金币/回合」行（仅 >0 时渲染）。

7. **smoke-map-markers 的锁定区域判据假设「标签在画布中心」**
   - 地图边缘 `centerOn` 会被 clamp，标签实际偏出中心 60px+，采样框必然落空 → 随机地图下偶发 FAIL。
   - 修法：用相机坐标 `(world - camX) * zoom` 换算真实标签锚点，并挑第一个落在视口内的锁定区域；锁图标采样框放宽到 10×10、阈值 ≥12。
   - 顺带修 `smoke-visitors` 的 union 文案匹配（改为匹配「整块每回合产出」）。

### 查过但确认没问题
- 事件门槛 `cans`→`coin` 映射、负金币 clamp 到 0、事件后 `advanceDay` 流转（`continueDay` 把 summary → event）
- `save/migrate` 的 artifacts 迁移（`Array.isArray` 兜底，老存档不会崩）
- `getTile` 对非法/空 id 安全返回 null
- 订单周期哈希、加急单逾期罚金 clamp
- 市场买卖价差（买 5 / 卖 3，不存在无成本套利）

### 仍然不合逻辑的数值（未改，等口径）
- 3×3 托拉斯：整块 20 金币 + 4 食物 ≈ 32 金币等价（食物卖价 3），9 座单干 27 → 只净增 5 等价，却要先付 **120** 合并费 → **24 回合回本**，且不可拆除。抬价抬过头了。
- 化肥 3 袋 = 3 座粮食建筑各 +5 粮 / +5 食；农田基础才 2 粮 → 3.5 倍。对比同事件的 50 金币，器物选项压倒性更强。
- 献 1 颗宝石 = +5 金币/回合永久 → 10 回合回本 50 金币；宝石同时还能招访客，双重收益。
- 声望的实际影响力只有订单奖励 ±4 金币；「掉 2 声望」等价于几金币，导致盗贼事件永远选硬扛。
- 贸易站建造零成本（只要一张卡）、+3 金币/回合、0 维护、0 输入 —— 是全局最强单体设施，其他设施都要投料。




## 16. 默认全屏与显示模式设置（第 14 条需求，已实现）

- 主进程窗口构造改为 `fullscreen: true`，打包版与 `electron:dev` 都默认整屏启动（实测 2560×1440 占满，任务栏被覆盖）。
- 设置面板最前面新增「屏幕」分组，两个分段按钮「全屏模式 / 窗口模式」，走 `preload.cjs -> ipcMain('epl:display') -> BrowserWindow.setFullScreen()`；落盘字段 `epl.settings.display`（`"fullscreen" | "windowed"`，默认全屏，老存档缺该字段时按全屏处理）。
- 浏览器（`npm run dev`）没有主进程：切换退化为 Fullscreen API，启动时不会强行弹全屏，只有点按钮（带用户手势）才生效。这是浏览器的限制，不是缺陷。
- 验证：`scripts/smoke-display.cjs`（开发版 UI 与落盘）、`scripts/check-packaged-fullscreen.mjs`（打包 exe 走 CDP 实测全屏 → 切窗口 1264×801 → 切回全屏），均 PASS。

## 17. ESC 退出 / 主菜单退出 / 中英双语（第 15 条需求，已实现）

- 主菜单新增「退出游戏」（第 7 个按钮，`smoke-round5` 的按钮数断言已同步 6→7）。
- `Esc`：有设置/存档槽/科技/天赋/成就浮层时先关掉那一层；事件与结算弹窗不抢键（必须先做选择）；其余情况弹出确认框（`#quitOverlay`），再按 `Esc` 取消。
- 确认退出走 `preload.eplHost.quit() → ipcMain('epl:quit') → app.quit()`；退出前页面会 `saveGame()` 一次。浏览器里没有主进程，退化为 `window.close()`，失败时提示手动关标签页。
- 语言：`src/i18n/` → `dict.ts`（中文原文→英文，**936 条**，分「界面层」与「内容层」两段）+ `index.ts`（`L()` 精确取词、`localizeConfig()` 翻 `name/short/title/label/desc/mark/eraNames`（`regionNames` 强制翻）、`placeName()` 处理「基名·序号」后缀、`turnText/turnHtml/dayText`）+ `phrases.ts`（`T()/TDeep()` 动态文案翻译：整句正则 → 碎片替换 → 单字兜底）。
- 设置里「语言」分组在「屏幕」下方，`epl.settings.lang`（`zh|en`，默认 zh）；切换即时重渲染，`<html data-lang="en">` 会启用英文排版微调（资源名/市场价格/缩放按钮字号）。
- **全译已覆盖**（英文模式下玩家可见文本零中文）：事件标题/正文/选项/效果预览、科技与设施的长描述与升级阶段名、器物与书籍名、天赋节点与加成、成就名与描述、订单交付名、80 个地图区域名与 canvas 区域标签、动态日志与结算文案、市场与代价行（`gold` 与 `, ` 分隔符）、`库存/持有/张/座` 等 title 提示、调试串。
- 关键设计：日志 `addLog` 入库保持原中文，渲染层 `TDeep` 翻译（存档语言中立、可随时切换）；`localizeConfig` 在 `lang!=="zh"` 之外原样返回原对象，中文输出与改前逐字一致。
- 验证：`smoke-exit-lang.cjs`（菜单按钮/ESC 弹窗/语言落盘/设置与 HUD 变英文）、`smoke-i18n-sweep.cjs`（逐屏扫文本节点与 title/placeholder：菜单→英文主界面→地块详情→科技/天赋/成就浮层→事件弹窗→结算弹窗→夜后，残留行数断言为 0，产物 `.i18n-residue.txt` 与 `.screenshots/i18n-*-en.png`）、`check-packaged-i18n.mjs`（打包 exe：英文模式主界面残留 0）、`check-packaged-exit-lang.mjs`（打包 exe：默认全屏 2560×1440、切英文、ESC 弹窗、点退出后 ≈0.5s 内进程消失）。
