# 《无尽产线》R7 迁移报告（legacy 单 HTML → Vite + TypeScript + Electron）

更新时间：2026-11-28（第四轮）

## 1. 目标与结果

| 项目 | 结果 |
| --- | --- |
| 旧版基线 | `legacy/index.html` 原样保留，未改动（只读对照） |
| 新工程 | `src/` 模块化 TS 工程，Vite 6 构建 |
| 打包产物 | `release/` 下 Windows 便携 exe（Electron 45，electron-builder 26） |
| 阶段覆盖 | 阶段 0–8 全部执行（用户明确「直接把接下来所有干完」，取消逐阶段确认） |

## 2. 分层结构

```
src/
  config/   13 个配置文件：core / resources / map / facilities / decks / tech /
            market / orders / monopoly / talents / achievements / events / balance
  core/     纯逻辑（无 DOM）：state map tile defs util effects facility production
            economy settlement cards orders contracts events market tech regions
            talents achievements turn monopoly fatigue
  render/   assets.ts（import.meta.glob 建资源 URL 表）、mapCanvas.ts（视口裁剪 + 缩放/平移）
  ui/       format / panels / overlays / shell / app（DOM 渲染与事件编排）
  save/     storage / migrate（v5 → v6）/ settings（设置持久化）
  tests/    smoke / config-snapshot / save-migrate / core-3a / core-3b / core-3c
electron/   main.cjs（splash 窗口 + 主窗口切换）/ preload.cjs / splash.html / assets/splash.mp4
scripts/    dev-electron.cjs（vite+electron 联调）、smoke-electron / smoke-menu / smoke-bgm /
            smoke-event / smoke-drag / smoke-layout / smoke-splash（离屏冒烟）
```

规则边界：`core` 不 import 任何 `ui`/`render`；`render` 只读 state；数值全部来自 `config`。

## 3. 配置快照（阶段 1 验收口径）

资源 18（含金币）、地形 9、设施 18、器物/书籍 34、科技 49、天赋节点 48、成就 17、订单模板 17、事件 12、地图 49×62 大格、区域 64（63 陆 + 1 大洋）。
上述数量由 `src/tests/config-snapshot.test.ts` 锁定，改动配置会直接失败。

## 4. 阶段完成情况

| 阶段 | 内容 | 状态 |
| --- | --- | --- |
| 0 | Vite/TS 骨架、脚本、构建 | 完成 |
| 1 | 抽配置 + 快照测试 | 完成 |
| 2 | GameState、存档 v6、v5 迁移 | 完成 |
| 3A | 生产/地形/地力/维护/经济平衡 | 完成（12 例） |
| 3B | 订单/加急/协议/市场/成就/天赋/科技/区域 | 完成（9 例） |
| 3C | 疲劳/旱灾/垄断/奇观/事件 | 完成（13 例） |
| 4 | Canvas 地图渲染 + 资源管线 | 完成（人工目视 + 冒烟） |
| 5 | UI 面板 / 覆盖层 / 交互 | 完成（点击式，见差异 6.2） |
| 6 | 回合闭环（结算→事件→下一回合、存档持久化） | 完成（浏览器实测） |
| 7 | Electron 打包 | 完成（便携 exe，见第 7 节） |
| 8 | 回归收尾与文档 | 完成（本文 + KNOWN-ISSUES） |
| 9 | 界面拆分 / 地图缩放按钮 / 启动画面（第四轮） | 完成（smoke-layout / smoke-splash 验证） |

## 5. 验证证据

1. `npx tsc --noEmit`：0 错误（`strict` + `noUnusedLocals` + `noUnusedParameters`）。
2. `npm test`：6 个测试文件、55 例全绿（含 3A 12、3B 9、3C 13、存档迁移 11）。
3. `npm run build`：构建成功，产物 `dist/assets/index-*.js` 约 132 KB（gzip 43 KB），26 张图片随构建输出。
4. `npx electron scripts/smoke-electron.cjs`：离屏加载 `dist/index.html`，探针结果
   - 标题正确、顶栏「第 1 回合」、
   - 资源条目 17、手牌 4 张、可交互按钮 70 个、
   - Canvas 656×528、
   - 控制台无错误（加上 CSP 后 PASS），截图 `.screenshots/electron-smoke.png`。
5. 浏览器人工流程（预览构建）：
   - 市场买木材 → 金币扣减、库存增加；
   - 手牌选「伐木场」→ 地图选址 → 空地提示「此地形不可建造」→ 森林格建造成功；
   - 设施面板显示产出/维护/地力/器物槽/升级/拆除；
   - 结束本日 → 结算弹窗（产出 2 木材、维护 1/1、金币 −1）→ 继续到第 2 回合；
   - 第 2 回合订单出现，「木材收购 4/4」交付成功：+6 金币、库存清零、订单标记本日已交付；
   - 刷新页面：回合、金币、设施、选中格全部恢复（v6 存档）；
   - 科技树（5 分支 × 8 时代，状态/门槛正确）、天赋树（4 分支 × 3 肢 × 4 节点）、成就（1/17）、菜单均正常打开。
6. 事件门槛修复有专门单测：`coins` 键归一化为 `coin`，旧版被永久禁用的金币选项恢复可选项。
7. `scripts/smoke-event.cjs`（Electron 离屏 + dev 钩子）：构造「第 22 回合、连空 10 次」后结算，事件弹窗出现「小型火灾」2 个选项；点第一个选项后金币 59→55、木材 −2、进入第 23 回合、`phase=day`，断言 PASS，截图 `.screenshots/event-modal.png` / `event-after.png`。
8. `scripts/smoke-drag.cjs`：把手牌「伐木场」拖到已解锁森林格，设施数 0→1，提示「已建成：伐木场」，断言 PASS，截图 `.screenshots/drag-build.png`。
9. 存档槽人工流程：菜单「存入槽 1」写入 32 KB 存档与元数据（第 1 回合 / 10 金币 / 0 设施 / 时间）；买木材使金币降到 8 后「读取槽 1」，页面回到 10 金币，槽位与自动存档同步。
10. `scripts/smoke-menu.cjs`（生产 dist 离屏）：启动即显示主菜单（标题「无尽产线」）；点「成就」「天赋」直接切换（菜单自动关闭，无需再点关闭）；点「设置」进入设置面板（音乐开关/曲风下拉/音量滑杆/清空存档齐全）；切换音乐开关、曲风「工业机械」、音量 72 后 `epl.settings` 持久化为 `{music:false,volume:72,track:"industrial"}`；断言 PASS，截图 `.screenshots/menu-settings.png` / `menu-ach.png` / `menu-talent.png`。
11. `scripts/smoke-bgm.cjs`（dev 离屏）：启动主菜单时音乐未启动（`enabled=false, state=none`）；点「开始新游戏」进入游戏后 BGM 启动，`AudioContext.state=running`、`isRunning()=true`；断言 PASS，截图 `.screenshots/bgm-running.png`。
12. `scripts/smoke-layout.cjs`（生产 dist 离屏）：主菜单精简为 6 按钮且不再内嵌存档槽；存档槽为独立界面（3 槽 + 返回）；顶栏只保留「结算/科技树/保存/菜单」（天赋/成就入口从顶栏移除，改回主菜单）；地图右下角固定垂直圆形缩放按钮（−/＋/全/名，`right=22 bottom=132`）；断言 PASS，截图 `.screenshots/layout-menu.png` / `layout-slots.png` / `layout-game.png`。
13. `scripts/smoke-splash.cjs`（离屏）：启动画面 `<video>` 探针 `readyState=4, duration=5.1, videoWidth=1280, videoHeight=720, paused=false`，画面解码正常（转 H.264 后）；截图 `.screenshots/splash.png` 显示「原始劳作 + 工业烟囱」场景并叠加标题「无尽产线 / ENDLESS PRODUCTION LINE」；断言 PASS。

## 6. 与旧版的差异（需要知情）

1. **地图渲染方式**：由「每格一个 DOM 节点」改为 Canvas 视口裁剪绘制。视觉一致（地形图、区域名、设施色块与标记、联合体角标、选中/悬停描边），但不再有 DOM 层的 `data-cell-id`，旧 `verify.js` 中依赖 DOM 的断言（第 7 组）无法照搬。
2. **拖拽交互**：已实现三类拖拽——设施卡拖到地图落位、器物卡拖到已有设施或器物空槽、资源拖到设施槽位；同时保留点击式路径（点卡→点地图、点空槽→选资源）。
3. **存档槽**：已补齐 3 个手动槽（沿用旧键 `...save.v5.slot1..3`，读写均经 `migrateState`），菜单内显示回合/金币/设施数/时间，支持存入、读取、清空；读取后会写回自动存档并刷新页面。旧槽位数据不会被删除。
4. **事件弹窗**：触发（8%、连空 10 次保底、时代保底）与效果应用有 13 例单测，并已由 `smoke-event.cjs` 端到端验证一次真实弹窗与选项结算。
5. **Electron 安全模型**：`contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`，preload 只读暴露版本/平台；页面加了 CSP。
6. **旧版 `verify.js`（32 组 DOM 断言）**：未逐条改写为 TS 测试。等价的纯逻辑断言由 3A/3B/3C、配置快照、存档迁移测试承接；DOM 结构类断言按差异 1 作废。旧脚本仍保留在 `EndlessProductionLine/verify.js` 作为历史参考。
7. **主界面 / 设置 / 音乐 / 多界面结构（已恢复）**：首版曾直接进游戏并省略这些界面；已补齐——启动显示标题主菜单（继续/开始/读取存档/成就/天赋/设置，6 按钮），存档槽为独立界面（3 槽存入/读取/清空 + 返回），顶栏只保留「结束本日·结算 / 科技树 / 保存 / 菜单」，天赋/成就入口放回主菜单；设置面板含背景音乐开关、四首曲风切换、音量滑杆、清空所有存档；背景音乐为 Web Audio 程序化作曲引擎（`src/audio/bgm.ts`，四首曲目数据与 legacy 一致），设置持久化在 `epl.settings`。进入游戏（继续或开始）后才启动音乐，符合浏览器自动播放策略。地图右下角恢复垂直圆形缩放按钮（−/＋/全/名）。
8. **启动画面视频（新增）**：Electron 启动时先显示 800×450 无边框启动页 `electron/splash.html`（AI 生成视频 + 标题 + 加载动画条，`MIN_SPLASH_MS=2600` 最短停留），主窗口 `ready-to-show` 后切换，另有超时兜底防止加载失败卡死。视频为 `text_to_video` 生成的 H.265 素材，因 Chromium/Electron 不支持 HEVC，经 `mediakit-cli video transcode-video` 转为 H.264（`avc1`）后落地 `electron/assets/splash.mp4`。

## 7. 打包

- 命令：`npm run dist`（内部先 `tsc --noEmit && vite build`，再 `electron-builder --win portable`）。
- 配置：`package.json` → `build`（appId `com.workbuddy.endlessproductionline`、产品名「无尽产线」、`asar: true`、输出 `release/`、artifact `EndlessProductionLine-0.0.1.exe`）。打包使用本机已解压的 Electron 发行包（`electronDist`），避免重复下载 150 MB 安装包。
- `vite.config.ts` 设 `base: "./"`，保证 `file://` 下相对资源可加载。
- 实际产物：`release/EndlessProductionLine-0.0.1.exe`，111,242,727 字节（约 106 MB），2026-11-28 00:10 第三轮重打包（含主界面/设置/背景音乐）。
- 第四轮按用户要求「不用打包 exe，只改源码」：界面拆分、缩放按钮、启动画面均已落到源码并验证（`tsc --noEmit` 干净、55 例测试全绿、`npm run build` 成功、`smoke-layout` / `smoke-splash` PASS）。`build.files` 已含 `electron/**/*`，下次 `npm run dist` 会一并带入 `electron/splash.html` 与 `electron/assets/splash.mp4`。
- 第五轮同样只改源码（见第 9 节）。用户要求清理旧文件后，`release/`（含第三轮 exe）、`legacy/`、`EndlessProductionLine/` 已删除，**当前没有可双击的 exe**，只能 `npm run electron:start` 启动。
- 启动验证：直接运行该 exe 后进程「无尽产线」常驻、窗口标题为「无尽产线 · Endless Production Line」，说明 `app.asar` 内页面与资源加载正常。
- 已知外观：未配置应用图标，使用 Electron 默认图标；exe 未签名，首次运行可能触发 SmartScreen「未知发布者」。

## 9. 第五轮改动（2026-11-28）

用户需求：① 主菜单/天赋/成就/科技树完全不显示游戏地图；② 手牌重复用角标 n 表示（1 张不显示）；③ 加音效并用高质量音乐替换程序化曲目；④ 完善图像、更多元美术。只改源码，不打包。

### 9.1 地图隔离

- `src/ui/app.ts` 新增 `syncGameLayer()`：任一菜单类 overlay（menu/talent/ach/settings/slots）显示时给 `.app` 设 `hidden`，`render()` 开头调用。游戏内打开的科技树不走隐藏（下层仍是游戏），改为 overlay 完全不透明。
- `src/styles.css`：`.overlay` 去掉半透明 + blur；`#talent/#ach/#settings/#slots/#techOverlay` 改为多层 radial/linear-gradient 深色底 + 网格纹理 `::before`；`#menuOverlay` 改为 flex 列布局，内含全屏 `<img class="menu-bg">` + 渐暗遮罩。
- 天赋界面由 flex-wrap 改为 2×2 grid 铺满；科技树顶对齐、卡片加宽到 236px、滚动条统一为深色金边。
- `src/render/mapCanvas.ts` `clampCamera()`：地图缩小到整体小于视口时，相机改为居中偏移（允许负 cam），不再把地图钉在左上角；世界大于视口时仍走原来的 [0, max] 夹取。新增 `scripts/smoke-map-center.cjs` 回归（左右留白 86.2/86.2、上下 72.9/72.9）。
- `src/render/mapCanvas.ts` 地图标记：① 区域名标签按解锁状态分两种渲染——未踏勘用深色底 + 虚线边框 + 左侧 `drawLock()` 矢量挂锁 + 灰字，已解锁为普通圆角标签 + 亮字；② 新增 `modifierNet()` 汇总地块 `cellModifiers` 的 flat 增减，在格子左上角画 `+`（绿）/`−`（红）圆形角标，未踏勘地块半透明（alpha 0.5）预览，`size < 12px` 时不画。新增 `scripts/smoke-map-markers.cjs` 回归（锁体窄带 16 灰像素→解锁后 0；属性格角标 110 绿像素）。

### 9.2 手牌角标

- `src/ui/panels.ts` `renderHand` 按 `key+isAtt` 聚合为 groups，每组渲染第一张卡，`n>1` 时插入 `<span class="card-count">n</span>`。
- CSS：`.card{position:relative}`、`.card-count` 金色圆形角标（右上 5px，20px 高，深色字），`.card-title` 预留 28px 右内边距避免重叠。

### 9.3 音效与音乐

- 新建 `src/audio/sfx.ts`：Web Audio 程序化合成 10 种音效（click/build/coin/error/unlock/settle/card/equip/victory/gameover），独立 GainNode，`setEnabled/setVolume/play/unlock`。
- `src/audio/bgm.ts` 重写：`<audio loop>` 播放 4 个 webm（经 Vite `import` 引入），AudioContext + GainNode 1.2s 淡入淡出，`setTrack` 淡出切换，`resumeIfEnabled` 处理自动播放策略。
- `src/save/settings.ts` 新增 `sfx`(默认 true)、`sfxVolume`(默认 60)，持久化键仍 `epl.settings`。
- `src/ui/app.ts`：首次 `pointerdown/keydown` 解锁音频；非 disabled 按钮统一 click；结算/建造/弃牌/装备/解锁/科技/天赋/市场/贷款/订单/协议/事件等动作各接对应音效；`endgameSfx()` 在首次 gameOver 播 victory/gameover。
- 设置面板新增「音效」分组（开关 + 音量），与「音乐」「存档」并列。
- 音乐来源：`text_to_audio_plus` 生成 4 首 60s 纯音乐（民谣/工业/管弦/氛围）→ WAV → `scripts/convert-music.cjs`（Electron MediaRecorder）转 Opus 128kbps webm，每首约 945 KB，共 4 首放在 `assets/music/`。

### 9.4 美术

- `image_gen`（seedream）生成 8 张 256×256 地形瓦片（森林/农田/空地/石矿/铁矿/煤矿/黏土/沙矿，统一手绘卡通风），用 System.Drawing 缩图后替换 `assets/t_*.png`（旧 jpg 备份在 `assets/old/`）。
- 主菜单背景 1280×720 JPEG（187 KB，`assets/menu_bg.jpg`），工业革命大陆全景。
- CSS 视觉升级：顶栏渐变 + 金色底边；面板半透明渐变 + 圆角 12 + 阴影；`.btn` 渐变悬浮；`.menu-btn` 毛玻璃，主按钮金色；标题金色渐变文字；设置分组标题。
- 主菜单 HTML 重构：`menu-hero`（kicker/标题/英文副标）+ `menu-panel` 6 按钮 + `menu-foot`。

### 9.5 验证证据

- `npx tsc --noEmit` 干净；`npm test` 55/55；`npm run build` 成功（JS 152 kB / gzip 49 kB，CSS 20 kB）。
- 新增 `scripts/smoke-round5.cjs`（dev 模式）：主菜单/天赋/成就 `.app hidden` 且地图区域像素非地形；游戏内科技树 overlay 与游戏态同坐标像素显著不同且非地图像素；注入重复手牌后 DOM 4 张、1 个角标「3」、其余无角标；BGM 4 曲目、`audioState=running`；SFX 10 种全部 `play` 无异常；设置面板三分组、音效开关切换持久化；dist 含 8 张新地形 + 4 首 webm + menu_bg。结果 **PASS**。
- 回归：`smoke-bgm` PASS、`smoke-layout` PASS。
- 截图：`.screenshots/r5-{menu,talent,tech,hand,settings,game}.png`。

## 8. 复现验证

```powershell
cd C:\Users\25161\Desktop\workbuddy\R7
npm test
npm run build
# 以下 smoke 需先起 dev 服务器：node node_modules\vite\bin\vite.js --port 5180
$env:EPL_DEV_URL="http://127.0.0.1:5180/"
npx electron scripts\smoke-round5.cjs   # 第五轮：地图隔离/角标/音频/资源
npx electron scripts\smoke-bgm.cjs      # BGM 进入游戏后运行
npx electron scripts\smoke-layout.cjs   # 第四轮：界面拆分/缩放按钮
npx electron scripts\smoke-splash.cjs   # 启动画面（生产 dist）
npm run dist                            # 需要分发时再打包
```
