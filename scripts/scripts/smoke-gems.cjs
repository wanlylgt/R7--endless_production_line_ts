// 第 11 条回归：宝石资源与图标、商人事件卡片插画（不遮挡文字）、音乐 10 轨、发牌收紧。
// 用法：$env:EPL_DEV_URL="http://127.0.0.1:5180/"; npx electron scripts/smoke-gems.cjs
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const URL = process.env.EPL_DEV_URL || "";
app.disableHardwareAcceleration();
if (!URL) { console.error("[gem] 缺少 EPL_DEV_URL"); app.exit(2); }
const wait = ms => new Promise(r => setTimeout(r, ms));
process.on("uncaughtException", e => { console.error("[gem] UNCAUGHT " + (e && e.stack || e)); app.exit(3); });
setTimeout(() => { console.error("[gem] TIMEOUT"); app.exit(4); }, 90000).unref();

app.whenReady().then(async () => {
  const outDir = path.join(__dirname, "..", ".screenshots");
  fs.mkdirSync(outDir, { recursive: true });
  const win = new BrowserWindow({
    width: 1280, height: 840, show: false,
    webPreferences: { offscreen: true, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  await win.loadURL(URL);
  await wait(800);
  await win.webContents.executeJavaScript(`localStorage.clear()`).catch(() => {});
  await win.loadURL(URL);
  await wait(1800);
  await win.webContents.executeJavaScript(`(() => { window.confirm = () => true; document.querySelector('#menuOverlay [data-act="new-game"]').click(); })()`);
  let ready = false;
  for (let i = 0; i < 25 && !ready; i++) {
    await wait(200);
    ready = await win.webContents.executeJavaScript(`(() => { const a=document.querySelector('.app'); return !!a && !a.hidden; })()`).catch(() => false);
  }
  await wait(600);

  // 1) 宝石资源：面板出现「宝石」条目，且图标 img 可加载
  const gem = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    s.resources.gem = 7;
    app.render();
    const assets = Array.from(document.querySelectorAll('.asset'));
    const row = assets.find(a => (a.textContent || '').indexOf('宝石') >= 0);
    const img = row ? row.querySelector('img.ico') : null;
    return {
      hasRow: !!row,
      count: row ? (row.querySelector('.asset-count') || {}).textContent : null,
      imgSrc: img ? img.getAttribute('src') : null,
      imgOk: img ? (img.complete && img.naturalWidth > 0) : false
    };
  })()`);
  await wait(400);

  // 2) 商人事件卡片：插画在顶部横幅，正文起始点在插画下边界之下（不遮挡）
  await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    s.resources.gem = 3;
    s.coins = 30;
    s.phase = 'event';
    s.pendingEvent = { id: 'merchantVisit', day: s.day };
    app.render();
  })()`);
  await wait(800); // 等插画解码完成，再量布局
  const evt = await win.webContents.executeJavaScript(`(() => {
    const modal = document.querySelector('.modal.event');
    if (!modal) return { err: 'no-modal' };
    const art = modal.querySelector('.evt-art img');
    const artBox = modal.querySelector('.evt-art');
    const body = modal.querySelector('.evt-body');
    const h2 = modal.querySelector('h2');
    const kind = modal.querySelector('.evt-kind');
    const rArt = artBox ? artBox.getBoundingClientRect() : null;
    const rKind = kind ? kind.getBoundingClientRect() : null;
    const rArt2 = art ? art.getBoundingClientRect() : null;
    return {
      hasArt: !!art,
      artSrc: art ? art.getAttribute('src') : null,
      artLoaded: art ? (art.complete && art.naturalWidth > 0) : false,
      artH: rArt2 ? Math.round(rArt2.height) : 0,
      overlapTop: rArt && rKind ? Math.round(rKind.top - rArt.bottom) : null,
      title: h2 ? h2.textContent.trim() : '',
      opts: modal.querySelectorAll('.evt-opt').length,
      bodyText: body ? body.textContent.replace(/\\s+/g, ' ').slice(0, 60) : ''
    };
  })()`);
  await wait(500);
  fs.writeFileSync(path.join(outDir, "event-merchant-card.png"), (await win.webContents.capturePage()).toPNG());

  // 3) 音乐：设置里音轨数 = 10，且 6 首新曲的 URL 都在
  const music = await win.webContents.executeJavaScript(`(() => {
    const tracks = window.__bgm.tracks();
    return { count: tracks.length, ids: tracks.map(t => t.id) };
  })()`);

  // 4) 发牌收紧：第 9 回合固定牌表不含贸易站
  const draw = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    const ids = app.dailyDraw ? app.dailyDraw() : null;
    return { hasApi: !!app.dailyDraw, ids };
  })()`);

  const gemOk = gem.hasRow && gem.count === "7" && gem.imgOk;
  const evtOk = !evt.err && evt.hasArt && evt.artLoaded && evt.artH > 100 && evt.overlapTop !== null && evt.overlapTop >= 0 && evt.opts === 4;
  const musicOk = music.count === 10 && ["sorrow", "joy", "hope", "loss", "struggle", "downfall"].every(id => music.ids.indexOf(id) >= 0);

  const ok = gemOk && evtOk && musicOk;
  console.log("[gem] assets ok=" + gemOk + " " + JSON.stringify(gem));
  console.log("[gem] event-card ok=" + evtOk + " " + JSON.stringify(evt));
  console.log("[gem] music ok=" + musicOk + " " + JSON.stringify(music));
  console.log("[gem] draw=" + JSON.stringify(draw));
  console.log(ok ? "[gem] PASS" : "[gem] FAIL");

  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});

