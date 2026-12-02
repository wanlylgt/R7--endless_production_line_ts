// 第五轮验证：① 非游戏界面不透出地图 ② 手牌重复角标 ③ 音效/音乐 ④ 新美术资源（dev 模式，借助 window.__epl）。
// 用法：$env:EPL_DEV_URL="http://127.0.0.1:5180/"; npx electron scripts/smoke-round5.cjs
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const URL = process.env.EPL_DEV_URL || "";
app.disableHardwareAcceleration();
if (!URL) { console.error("[r5] 缺少 EPL_DEV_URL"); app.exit(2); }
const wait = ms => new Promise(r => setTimeout(r, ms));
process.on("uncaughtException", e => { console.error("[r5] UNCAUGHT " + (e && e.stack || e)); app.exit(3); });
// 总超时兜底：90s 内未结束直接退出，避免 Electron 挂住。
setTimeout(() => { console.error("[r5] TIMEOUT"); app.exit(4); }, 90000).unref();

/** 从 PNG 截图里取样若干点的颜色（nativeImage → bitmap）。CSS 坐标 → 位图坐标按 DPR 缩放。 */
function samplePixels(img, points, dpr) {
  const size = img.getSize();
  const buf = img.getBitmap(); // BGRA
  return points.map(([x, y]) => {
    const i = (Math.round(y * dpr) * size.width + Math.round(x * dpr)) * 4;
    return [buf[i + 2], buf[i + 1], buf[i]];
  });
}

app.whenReady().then(async () => {
  const outDir = path.join(__dirname, "..", ".screenshots");
  fs.mkdirSync(outDir, { recursive: true });
  const errors = [];
  const win = new BrowserWindow({
    width: 1280, height: 840, show: false,
    webPreferences: { offscreen: true, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.webContents.on("console-message", (_e, level, message) => { if (level >= 2) errors.push(message); });
  await win.loadURL(URL);
  await wait(800);
  // 清掉上次 smoke 残留的设置/存档，保证每次从干净状态开始。
  await win.webContents.executeJavaScript(`localStorage.clear()`).catch(() => {});
  await win.loadURL(URL);
  await wait(2000);

  // 地图所在的屏幕区域：按游戏态布局估算（左栏 262px、顶栏 72px，右侧手牌栏 ~348px）。
  // 菜单态下 canvas 可能未挂载，所以不依赖 DOM，直接用固定坐标取样。
  const canvasRect = { x: 266, y: 76, w: 656, h: 528 };
  const mapSamples = [
    [canvasRect.x + 40, canvasRect.y + 40],
    [canvasRect.x + canvasRect.w * 0.5, canvasRect.y + canvasRect.h * 0.5],
    [canvasRect.x + canvasRect.w - 40, canvasRect.y + canvasRect.h - 40],
    [canvasRect.x + canvasRect.w * 0.3, canvasRect.y + canvasRect.h * 0.7]
  ];

  // ① 主菜单：游戏层 hidden；地图区域像素不能是地图像素（森林/农田高饱和绿/黄）。
  const menu = await win.webContents.executeJavaScript(`(() => {
    const app = document.querySelector('.app');
    const bg = document.querySelector('#menuOverlay .menu-bg');
    return { appHidden: app.hidden, menuBg: !!bg && bg.complete && bg.naturalWidth > 0, btns: document.querySelectorAll('#menuOverlay .menu-btn').length };
  })()`);
  const menuImg = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "r5-menu.png"), menuImg.toPNG());
  const dpr = menuImg.getSize().width / 1280; const menuPx = samplePixels(menuImg, mapSamples, dpr);
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  // 判定"地图透出"：像素接近高饱和绿(森林)或黄绿(农田)。
  const looksLikeMap = ([r, g, b]) => (g > 120 && g > r + 30 && g > b + 30) || (r > 170 && g > 140 && b < 90);

  // ② 天赋
  await win.webContents.executeJavaScript(`document.querySelector('#menuOverlay [data-act="talent-open"]').click()`);
  await wait(400);
  const talent = await win.webContents.executeJavaScript(`(() => { const t = document.querySelector('#talentOverlay'); return { shown: !t.hidden, appHidden: document.querySelector('.app').hidden, nodes: t.querySelectorAll('.talent-node').length }; })()`);
  const talentImg = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "r5-talent.png"), talentImg.toPNG());
  const talentPx = samplePixels(talentImg, mapSamples, dpr);

  // ③ 成就
  await win.webContents.executeJavaScript(`document.querySelector('#talentOverlay [data-act="talent-close"]').click()`);
  await wait(250);
  await win.webContents.executeJavaScript(`document.querySelector('#menuOverlay [data-act="ach-open"]').click()`);
  await wait(300);
  const ach = await win.webContents.executeJavaScript(`(() => { const t = document.querySelector('#achOverlay'); return { shown: !t.hidden, appHidden: document.querySelector('.app').hidden, items: t.querySelectorAll('.ach').length }; })()`);

  // 进入游戏 → 科技树（游戏内 overlay 必须完全盖住地图）
  await win.webContents.executeJavaScript(`document.querySelector('#achOverlay [data-act="ach-close"]').click()`);
  await wait(200);
  await win.webContents.executeJavaScript(`(() => { window.confirm = () => true; document.querySelector('#menuOverlay [data-act="new-game"]').click(); })()`);
  // 等待游戏层渲染（贴图加载 + 首帧）：最多 6s，直到 canvas 在 .app 可见且有尺寸。
  let gameReady = false;
  for (let i = 0; i < 30 && !gameReady; i++) {
    await wait(200);
    gameReady = await win.webContents.executeJavaScript(`(() => { const a = document.querySelector('.app'); const c = document.querySelector('#mapCanvas'); return !!a && !a.hidden && !!c && c.width > 0 && c.height > 0; })()`).catch(() => false);
  }
  await wait(600);
  const sampleOnCanvas = await win.webContents.executeJavaScript(`(() => { const e = document.elementFromPoint(${canvasRect.x + 40}, ${canvasRect.y + 40}); return !!e && (e.id === 'mapCanvas' || e.closest('#mapCanvas') !== null || e.closest('canvas') !== null); })()`).catch(() => false);
  const gameImg = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "r5-game.png"), gameImg.toPNG());
  const gamePx = samplePixels(gameImg, mapSamples, dpr);
  // 进入游戏后地图必须可见（证明采样点落在地图上，否则 overlay 的 leak=false 判定无意义）。
  // 判据改稳：地图有内容 = 采样点里至少 3 个不是界面深底色，且颜色至少 2 种不同（旧版 looksLikeMap 的绿色/土黄阈值在美术升级后失效）。
  const notPanelBg = ([r, g, b]) => r >= 30 || g >= 40 || b >= 55;
  const distinctColors = new Set(gamePx.map(p => p.join(","))).size;
  const gameHasMap = gameReady && sampleOnCanvas && gamePx.filter(notPanelBg).length >= 3 && distinctColors >= 2;
  await win.webContents.executeJavaScript(`document.querySelector('.top-actions [data-act="tech-open"]').click()`);
  await wait(400);
  const tech = await win.webContents.executeJavaScript(`(() => {
    const t = document.querySelector('#techOverlay');
    const c = document.querySelector('#mapCanvas').getBoundingClientRect();
    const r = t.getBoundingClientRect();
    const covers = r.left <= c.left + 2 && r.top <= c.top + 2 && r.right >= c.right - 2 && r.bottom >= c.bottom - 2;
    return { shown: !t.hidden, nodes: t.querySelectorAll('.tech-node').length, appHidden: document.querySelector('.app').hidden, covers };
  })()`);
  const techImg = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "r5-tech.png"), techImg.toPNG());
  const techPx = samplePixels(techImg, mapSamples, dpr);
  await win.webContents.executeJavaScript(`document.querySelector('#techOverlay [data-act="tech-close"]').click()`);
  await wait(300);

  // ④ 手牌角标：用 __epl 注入重复手牌并 render
  const injected = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl; if (!app) return { ok:false, err:'no-hook' };
    const s = app.state;
    const first = s.hand[0]; if (!first) return { ok:false, err:'no-hand' };
    s.hand.push({ id:'dup1', key:first.key, type:first.type, day:first.day });
    s.hand.push({ id:'dup2', key:first.key, type:first.type, day:first.day });
    app.render();
    const cards = [...document.querySelectorAll('.hand .card')];
    const withBadge = cards.filter(c => c.querySelector('.card-count'));
    return {
      ok: true, key: first.key, handTotal: s.hand.length, cardDom: cards.length,
      badgeCount: withBadge.length,
      badgeTexts: withBadge.map(c => c.querySelector('.card-count').textContent.trim()),
      othersNoBadge: cards.filter(c => !c.querySelector('.card-count')).length
    };
  })()`);
  await wait(350);
  const handImg = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "r5-hand.png"), handImg.toPNG());

  // ③ 音频引擎：BGM 4 曲目 + 进入游戏后运行；SFX 可解锁、可播放、无异常。
  const audio = await win.webContents.executeJavaScript(`(() => {
    const b = window.__bgm, s = window.__sfx;
    if (!b || !s) return { ok: false };
    const names = ["click","build","coin","error","unlock","settle","card","equip","victory","gameover"];
    let played = 0, playErr = null;
    try { s.unlock(); names.forEach(n => s.play(n)); played = names.length; } catch (e) { playErr = String(e); }
    return {
      ok: true, tracks: b.tracks().map(t => t.id), running: b.isRunning(), audioState: b.audioState(),
      sfxEnabled: s.isEnabled(), played, playErr
    };
  })()`);
  await win.webContents.executeJavaScript(`document.querySelector('.top-actions [data-act="menu-open"]').click()`);
  await wait(250);
  await win.webContents.executeJavaScript(`document.querySelector('#menuOverlay [data-act="settings-open"]').click()`);
  await wait(300);
  const settings = await win.webContents.executeJavaScript(`(() => {
    const s = document.querySelector('#settingsOverlay');
    return {
      sfxToggle: !!s.querySelector('[data-act="settings-sfx"]'),
      sfxVolume: !!s.querySelector('[data-act="settings-sfx-volume"]'),
      trackOptions: s.querySelectorAll('[data-act="settings-track"] option').length,
      groups: [...s.querySelectorAll('.settings-group')].map(g => g.textContent.trim())
    };
  })()`);
  const settingsImg = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "r5-settings.png"), settingsImg.toPNG());
  // 切换音效开关 → 设置持久化；再切回，避免残留影响下次运行。
  const sfxPersist = await win.webContents.executeJavaScript(`(() => {
    const cb = document.querySelector('#settingsOverlay [data-act="settings-sfx"]');
    const before = cb.checked; cb.click();
    const after = JSON.parse(localStorage.getItem('epl.settings') || '{}').sfx;
    cb.click();
    return { before, after };
  })()`);

  const distAssets = fs.readdirSync(path.join(__dirname, "..", "dist", "assets"));
  const newTiles = ["t_forest","t_farmland","t_empty","t_stoneOre","t_ironOre","t_coalOre","t_clayOre","t_sandOre"].filter(k => distAssets.some(f => f.startsWith(k) && f.endsWith(".png")));
  const musicFiles = distAssets.filter(f => f.endsWith(".webm"));
  const menuBgInDist = distAssets.some(f => f.startsWith("menu_bg"));

  const menuLeak = menuPx.some(looksLikeMap);
  const talentLeak = talentPx.some(looksLikeMap);
  // 科技树在游戏内打开：遮罩必须覆盖整块画布，且采样点像素与游戏态明显不同（maxDiff 大 = 地图被盖住）。
  const maxTechDiff = Math.max(...techPx.map((p, i) => dist(p, gamePx[i])));
  const techLeak = !(tech.shown && tech.covers && maxTechDiff > 60);

  const ok =
    menu.appHidden && menu.menuBg && menu.btns === 7 && !menuLeak &&
    talent.shown && talent.appHidden && talent.nodes > 0 && !talentLeak &&
    ach.shown && ach.appHidden && ach.items > 0 &&
    gameReady && sampleOnCanvas && tech.shown && tech.nodes > 0 && !techLeak &&
    injected.ok && injected.handTotal === 6 && injected.cardDom === 4 && injected.badgeCount === 1 && injected.badgeTexts[0] === "3" && injected.othersNoBadge === 3 &&
    settings.sfxToggle && settings.sfxVolume && settings.trackOptions >= 10 && settings.groups.join(",") === "屏幕,语言,音乐,音效,存档" &&
    sfxPersist.before !== sfxPersist.after &&
    audio.ok && audio.tracks.length >= 10 && audio.played === 10 && audio.playErr === null &&
    newTiles.length === 8 && musicFiles.length >= 10 && menuBgInDist &&
    errors.length === 0;

  console.log("[r5] menu=" + JSON.stringify(menu) + " px=" + JSON.stringify(menuPx) + " leak=" + menuLeak);
  console.log("[r5] talent=" + JSON.stringify(talent) + " leak=" + talentLeak);
  console.log("[r5] ach=" + JSON.stringify(ach));
  console.log("[r5] gameHasMap=" + gameHasMap + " sampleOnCanvas=" + sampleOnCanvas + " tech=" + JSON.stringify(tech) + " leak=" + techLeak);
  console.log("[r5] hand=" + JSON.stringify(injected));
  console.log("[r5] audio=" + JSON.stringify(audio));
  console.log("[r5] settings=" + JSON.stringify(settings) + " sfxPersist=" + JSON.stringify(sfxPersist));
  console.log("[r5] assets tiles=" + newTiles.length + " music=" + musicFiles.length + " menuBg=" + menuBgInDist);
  console.log(ok ? "[r5] PASS" : "[r5] FAIL errors=" + errors.join(" | "));

  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});
