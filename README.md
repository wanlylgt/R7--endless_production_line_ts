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
