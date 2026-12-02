// 第 10 条 · 金钱纠纷事件回归：4 个新事件能正常弹窗、门槛判定与效果结算正确。
// 用法：$env:EPL_DEV_URL="http://127.0.0.1:5180/"; npx electron scripts/smoke-events.cjs
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const URL = process.env.EPL_DEV_URL || "";
app.disableHardwareAcceleration();
if (!URL) { console.error("[evt] 缺少 EPL_DEV_URL"); app.exit(2); }
const wait = ms => new Promise(r => setTimeout(r, ms));
process.on("uncaughtException", e => { console.error("[evt] UNCAUGHT " + (e && e.stack || e)); app.exit(3); });
setTimeout(() => { console.error("[evt] TIMEOUT"); app.exit(4); }, 90000).unref();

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

  // 逐个注入新事件，读弹窗文案
  const texts = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    const ids = ['tradeFire','tradeBigOrder','tradeDebt','tradeSilver'];
    const out = [];
    s.coins = 20; s.resources.food = 6;
    ids.forEach(id => {
      s.phase = 'event';
      s.pendingEvent = { id, day: s.day };
      app.render();
      const el = document.querySelector('.modal.event');
      const t = el ? el.textContent.replace(/\\s+/g, ' ').trim() : '';
      out.push({ id, text: t.slice(0, 150), opts: (el ? el.querySelectorAll('.evt-opt') : []).length });
    });
    return out;
  })()`);
  await wait(300);
  const img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "events-money.png"), img.toPNG());

  // 结算「账房失火」第一项：花 4 金币 → 声望 +1
  const apply = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    s.phase = 'event';
    s.pendingEvent = { id: 'tradeFire', day: s.day };
    app.render();
    const before = { coins: s.coins, rep: s.reputation };
    const btns = document.querySelectorAll('.evt-opt');
    if (!btns.length) return { err: 'no-option' };
    btns[0].click();
    return { before, after: { coins: s.coins, rep: s.reputation }, pending: s.pendingEvent, log: (s.logs[s.logs.length-1] || {}).text };
  })()`);

  // 缺钱时门槛选项应禁用（账房失火 第 1 项 require coins 4）
  const gate = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    s.coins = 1;
    s.phase = 'event';
    s.pendingEvent = { id: 'tradeFire', day: s.day };
    app.render();
    const btns = document.querySelectorAll('.evt-opt');
    return { total: btns.length, disabled: Array.from(btns).map(b => !!b.disabled) };
  })()`);

  const idsOk = ["账房失火", "港口大单", "欠账的地主", "银根松动"];
  const renderOk = texts.length === 4 && texts.every((t, i) => t.opts === 2 && t.text.indexOf(idsOk[i]) >= 0);
  const applyOk = !apply.err && apply.after.coins === apply.before.coins - 4 && apply.after.rep === apply.before.rep + 1 && apply.pending === null;
  const gateOk = !gate.err && gate.total === 2 && gate.disabled[0] === true && gate.disabled[1] === false;

  const ok = renderOk && applyOk && gateOk;
  console.log("[evt] render ok=" + renderOk + " " + JSON.stringify(texts.map(t => ({ id: t.id, opts: t.opts, head: t.text.slice(0, 20) }))));
  console.log("[evt] apply ok=" + applyOk + " " + JSON.stringify(apply));
  console.log("[evt] gate ok=" + gateOk + " " + JSON.stringify(gate));
  console.log(ok ? "[evt] PASS" : "[evt] FAIL");

  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});

