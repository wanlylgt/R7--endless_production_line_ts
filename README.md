# Endless Production Line (R7) — Vite + TypeScript build

A turn-based, card-driven production-chain management game. You draw facility cards, place them on a hex-free tile map, produce and trade resources, survive events, unlock tech and talents, and settle your economy at the end of every turn.

This is the modularised build of the original single-file prototype. All source lives under `src/` and the project can be packaged into a standalone Windows portable executable.

Chinese version: [README.md](./README.md)

## Quick start

```powershell
npm install
npm run dev            # browser dev server (http://127.0.0.1:5173)
npm test               # Vitest logic regression
npm run build          # tsc --noEmit + vite build → dist/
npm run electron:dev   # Electron window in dev mode
npm run electron:start # launch Electron on top of a fresh build
npm run dist           # build + package Windows portable exe → release/
```

Requirements: Node.js 18+ on Windows (the packaging step uses `electron-builder`).

## Packaging (Windows portable exe)

```powershell
npm run dist       # → release/EndlessProductionLine-<version>.exe (single file, ~120 MB)
npm run dist:nsis  # optional: NSIS installer in release/
```

- The artifact is a **single-file portable build**. Double-click and play; it self-extracts into `%TEMP%`, the first launch takes 3–5 seconds (covered by the splash screen), and everything is cleaned up on exit. Nothing is written to the registry.
- **Starts fullscreen by default** (`fullscreen: true` in `electron/main.cjs`). The **Display** group at the top of the settings panel switches between *Fullscreen* and *Windowed*; the choice is persisted in `epl.settings.display` and reused on next launch. In a browser (`npm run dev`) there is no Electron main process, so the toggle degrades to the Fullscreen API and only works after a user click.
- **Quitting**: the last item on the main menu is *Quit Game*; in-game, press `Esc` (a confirm dialog appears first; if a settings/save/tech overlay is open, `Esc` closes that layer instead). The flow is `preload → ipcMain('epl:quit') → app.quit()`, and the game saves once before quitting.
- **Languages**: the *Language* group in settings switches between **简体中文** and **English**, persisted as `epl.settings.lang`. The dictionary lives in `src/i18n/dict.ts` (936 entries, Chinese source → English). Name/description fields in the config (resources, terrain, facilities, tech, orders, achievements, eras, events, talents, region names) are cloned and translated before rendering by `localizeConfig()`; dynamic log lines and previews go through `T()` / `TDeep()` in `src/i18n/phrases.ts`. Game rules and numbers are untouched. In English mode no Chinese text remains in the player-facing UI.
- `release/win-unpacked/` is the same build, uncompressed (handy for debugging — you can copy the whole folder).
- To bump the version, edit `version` in `package.json`; `artifactName` picks it up automatically.
- **The exe is not code-signed**: on first launch Windows SmartScreen shows "Windows protected your PC" — click *More info → Run anyway*. Warn anyone you send it to, or it will look like malware.

## Project layout

| Path | Responsibility |
| --- | --- |
| `src/config/` | All numbers and static definitions (resources, terrain, facilities, card pools, tech, orders, monopoly, talents, achievements, events, balance) |
| `src/core/` | Pure logic: state, map, production, economy, orders, contracts, events, cards, tech, talents, achievements, settlement, turns |
| `src/render/` | Canvas map rendering and asset URL pipeline (reads state only, never writes rules) |
| `src/ui/` | Top bar, panels, overlays, shell templates, app controller (DOM events and orchestration) |
| `src/audio/` | Web Audio background music (10 tracks: folk / industrial / orchestral / ambient + 6 lyrical) and procedural sound effects |
| `src/save/` | Save read/write, v5→v6 migration, settings persistence (legacy keys are read-only) |
| `src/i18n/` | 936-entry ZH↔EN dictionary and lookups / dynamic translation (`dict.ts`; `L()`, `localizeConfig()`, `placeName()` in `index.ts`; `T()`, `TDeep()` in `phrases.ts`) |
| `src/tests/` | Config snapshots, save migration, 3A/3B/3C logic and i18n dynamic-text regression |
| `electron/` | Electron main process, preload, splash screen (`splash.html` + `assets/splash.mp4`) |
| `scripts/` | Dev launcher and offscreen Electron smoke scripts (layout, menu, drag, events, BGM, splash, packaged checks) |

## Conventions

- `docs/` holds documentation only; it is not part of the build.
- Numbers live **only** in `src/config/`; `core` never touches the DOM; `render` never changes game rules.
- Saves: new key `endlessProductionLine.save.v6`; legacy `endlessProductionLine.save.v5` is read once for migration. Talents / achievements / settings are stored under `epl.talents` / `epl.achievements` / `epl.settings`.

## Feature history

| Round | Content |
|---|---|
| 5 | Menu screens no longer render the map; duplicate-card badges (`n`); sound effects + 4 BGM tracks; map and building art pass |
| 6 | Map re-centres after zooming out |
| 7 | Trade Post stats rationalised |
| 8 | Left-drag a built facility to move it; drop it on `#handPanel` to return the card to hand |
| 9 | Terrain terraforming moved into the tech tree (`terraBasic` / `terraDeep`) with 8 recipes, single-tile coverage |
| 10 | Trade Post rework: +3 gold / 0 upkeep / no input; Cooperative 2×2 (+10 gold + 2 Grain); Trust 3×3 (+20 gold + 4 Grain, no iron ore; merge cost from 120 gold); all pure buffs with no inputs; each Trade Post adds +4% event chance (capped +20%); 4 money-dispute events |
| 11 | Luxury **gems** with tiered drop rates (stone 1/3/4%, coal 4/6/8%, iron 7/10/15%); merchant event (food ↔ ore trades, gifting gems for +5 gold/turn each, Trade Post contract costing 12 gold only on a closed deal); tighter Trade Post dealing (fixed cards for the first 4 turns, 4%/turn afterwards); 18 events each with a 3:1 banner illustration; 6 new lyrical BGM tracks |
| 12 | Gem visitors (only possible when you hold gems; 8% + 12% per gem, capped at 72%: merchant 50% / landlord 20% / official 15% / king 10% / thief 5%, each with a 3:1 illustration); the artifact slot returns (does not consume hand space; unequipping or demolishing returns the artifact there); new artifacts: fertiliser / salt licence / royal charter |
| 13 | Bug review: cooperatives settle once per block (they used to stack per tile — 4× at 2×2, 9× at 3×3); cooperative members can no longer be moved individually; gem offering now consumes exactly 1 gem; bankruptcy shutdown ordering sorts by actual upkeep; finance panel shows merchant funding; smoke-test map assertions use camera-space conversion |

Migration details, known differences and trade-offs: [`docs/MIGRATION-REPORT.md`](./docs/MIGRATION-REPORT.md), [`docs/KNOWN-ISSUES.md`](./docs/KNOWN-ISSUES.md).

## License

Code and assets in this repository are released under the MIT License — see [LICENSE](./LICENSE).
Illustrations and music were produced for this project; if you reuse them elsewhere, keep the attribution.


# 无尽产线 R7 · Vite + TypeScript 工程

单文件《无尽产线》R7 的工程化迁移版本。旧版保留在 `legacy/index.html`（只读基线），新版为 `src/` 下的模块化工程，可打包为 Windows 便携 exe。

## 运行

```powershell
npm install
npm run dev          # 浏览器开发（默认 127.0.0.1:5173）
npm test             # Vitest 纯逻辑回归（120 例）
npm run build        # tsc --noEmit + vite build → dist/
npm run electron:dev # 开发模式下起 Electron 窗口
npm run electron:start # 构建后本地启动 Electron
npm run dist         # 构建并打包 Windows 便携 exe → release/
```

## 打包（Windows 便携 exe）

```powershell
npm run dist        # → release/EndlessProductionLine-<version>.exe（单文件，约 120 MB）
npm run dist:nsis   # → release/ 里的 NSIS 安装包（可选）
```

- 产物是**单文件绿色版**，双击即用，运行时自解压到 `%TEMP%`，首次启动约 3–5 秒（启动画面会覆盖）；关掉即自动清理，不写注册表。
- **默认全屏启动**（`electron/main.cjs` 里 `fullscreen: true`）；设置面板顶部「屏幕」分组可在「全屏模式 / 窗口模式」之间切换，选择存在 `epl.settings` 的 `display` 字段里，下次启动沿用。浏览器（`npm run dev`）里没有 Electron 主进程，切全屏退化为 Fullscreen API，需要点一下按钮才生效。
- **退出**：主菜单最后一项「退出游戏」，或游戏内按 `Esc`（先弹确认框；有设置/存档/科技等浮层时 Esc 先回退一层）。走 `preload → ipcMain('epl:quit') → app.quit()`，退出前会存一次档。
- **界面语言**：设置里「语言」分组可切「简体中文 / English」，存在 `epl.settings` 的 `lang` 字段。词表在 `src/i18n/dict.ts`（936 条，中文原文 → 英文），配置里的**名称/描述类字段**（资源/地形/设施/科技/订单/成就/时代/事件/天赋/区域名）由 `localizeConfig()` 在渲染前克隆翻译，动态日志与预览走 `src/i18n/phrases.ts` 的 `T()/TDeep()`；规则与数值完全不受影响。英文模式下玩家可见文本零中文残留。
- `release/win-unpacked/` 是未压缩的同内容目录版（调试用，可整目录拷走）。
- 改版本号只改 `package.json` 的 `version`，`artifactName` 会自动带进去。
- **exe 未做代码签名**：首次运行 Windows SmartScreen 会弹「Windows 已保护你的电脑」，点「更多信息 → 仍要运行」即可；给别人的话提前说一声，否则会被当成木马。

## 目录

| 路径 | 职责 |
| --- | --- |
| `src/config/` | 全部数值与静态定义（资源/地形/设施/卡池/科技/订单/垄断/天赋/成就/事件/平衡） |
| `src/core/` | 纯逻辑：状态、地图、生产、经济、订单、协议、事件、卡牌、科技、天赋、成就、结算、回合 |
| `src/render/` | Canvas 地图渲染与资源 URL 管线（只读 state，不写规则） |
| `src/ui/` | 顶栏、面板、覆盖层、Shell 模板、App 控制器（DOM 事件与编排） |
| `src/audio/` | Web Audio 背景音乐（10 首：民谣/工业/管弦/氛围 + 6 首抒情）与程序化音效 |
| `src/save/` | 存档读写、v5→v6 迁移与设置持久化（旧键只读） |
| `src/i18n/` | 中英词表 936 条与取词/动态翻译（`dict.ts` / `index.ts` 的 `L()`·`localizeConfig()`·`placeName()` / `phrases.ts` 的 `T()`·`TDeep()`） |
| `src/tests/` | 配置快照、存档迁移、3A/3B/3C 纯逻辑与 i18n 动态文案回归 |
| `electron/` | Electron 主进程与 preload、启动画面（splash.html + assets/splash.mp4） |
| `scripts/` | 开发启动器、Electron 离屏冒烟脚本（布局/菜单/拖拽/事件/背景音乐/启动画面） |

## 约定

- 旧单文件 `legacy/index.html` 只作为对照基线，不再修改。
- 数值只允许放在 `src/config/`；`core` 层不接触 DOM；`render` 层不改游戏规则。
- 存档：新键 `endlessProductionLine.save.v6`，旧键 `endlessProductionLine.save.v5` 仅用于一次性迁移读取；天赋/成就/设置分别存 `epl.talents` / `epl.achievements` / `epl.settings`。

## 玩法演进（第 5–13 轮需求）

| 轮次 | 内容 |
|---|---|
| 5 | 菜单类界面不显示地图；手牌重复角标 n；音效系统 + 4 首 BGM；地图/建筑美术升级 |
| 6 | 地图缩小后居中 |
| 7 | 贸易站属性合理化 |
| 8 | 已建建筑左键拖动搬家、拖到 `#handPanel` 取回手牌 |
| 9 | 地形改造进科技树（`terraBasic` / `terraDeep`）8 种配方，单格覆盖 |
| 10 | 贸易站重做：固定 +3 金币 / 0 维护 / 无输入；联合体 2×2（+10 金币 + 2 食物）、3×3 托拉斯（+20 金币 + 4 食物，无铁矿；合并费 120 金币起），均为纯增强、不耗料；每座贸易站事件概率 +4%（封顶 +20%）；4 个金钱纠纷事件 |
| 11 | 奢侈品「宝石」分档掉率（采石 1/3/4%、煤 4/6/8%、铁 7/10/15%）；商人事件（食物↔矿石、献宝石每颗每回合 +5 金币资助、谈贸易站契约成交才付 12 金币）；贸易站发牌收紧（前 4 回合固定牌，之后 4%/回合稀有补发）；18 个事件各配 3:1 横幅插画；新增 6 首抒情 BGM |
| 12 | 宝石访客系统（有宝石才可能来，概率 8% + 每颗 12%、封顶 72%：商人 50% / 地主 20% / 高官 15% / 国王 10% / 盗贼 5%，各带 3:1 插画）；器物栏重新加入（不占手牌、卸下与拆建筑都回器物栏）；新器物化肥 / 官盐引 / 王室特许状 |
| 13 | 缺陷审查：联合体改「整块只结算一次」（原为每座各产一份，2×2 放大 4 倍、3×3 放大 9 倍）；联合体成员禁止单独搬家；献宝石改为只扣 1 颗；破产停用排序改按实际维护费；财务面板显示商人资助；smoke 地图判据改用相机坐标换算 |
