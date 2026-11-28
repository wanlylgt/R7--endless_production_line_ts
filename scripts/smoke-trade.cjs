// 贸易站（第 10 条）回归：固定 +3 金币 / 0 维护；2×2 耗 2 食物产 10；3×3 耗 1 铁矿+4 食物产 20；备货不足不开张。
// 用法：$env:EPL_DEV_URL="http://127.0.0.1:5180/"; npx electron scripts/smoke-trade.cjs
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const URL = process.env.EPL_DEV_URL || "";
app.disableHardwareAcceleration();
if (!URL) { console.error("[trade] 缺少 EPL_DEV_URL"); app.exit(2); }
const wait = ms => new Promise(r => setTimeout(r, ms));
process.on("uncaughtException", e => { console.error("[trade] UNCAUGHT " + (e && e.stack || e)); app.exit(3); });
setTimeout(() => { console.error("[trade] TIMEOUT"); app.exit(4); }, 90000).unref();

app.whenReady().then(async () => {
  const outDir = path.join(__dirname, "..", ".screenshots");
  fs.mkdirSync(outDir, { recursive: true });
  const win = new BrowserWindow({
    width: 1280, height: 840, show: false,
    webPreferences: { offscreen: true, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  await win.loadURL(URL);
  await wait(800);
  win.webContents.on("console-message", (_e, level, msg) => {
    if (level >= 2 || /error|Error/i.test(msg)) console.log("[renderer] " + msg);
  });
  await win.webContents.executeJavaScript(`localStorage.clear()`).catch(() => {});
  await win.loadURL(URL);
  await wait(1800);
  await win.webContents.executeJavaScript(`(() => { window.confirm = () => true; document.querySelector('#menuOverlay [data-act="new-game"]').click(); })()`);
  let ready = false;  for (let i = 0; i < 25 && !ready; i++) {
    await wait(200);
    ready = await win.webContents.executeJavaScript(`(() => { const a=document.querySelector('.app'); return !!a && !a.hidden; })()`).catch(() => false);
  }
  await wait(600);

  // 注入贸易站卡；内存里解锁全部区域。
  const prep = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    s.hand.push({ id: 'tc1', key: 'trade', day: s.day });
    s.unlockedRegions = s.map.regions.filter(r => r.type !== 'ocean').map(r => r.id);
    app.map.invalidate();
    app.render();
    return { hand: s.hand.map(c => c.key), regions: s.unlockedRegions.length };
  })()`);
  await wait(400);

  // 森林上拖拽建造 → 应被拒绝
  const reject = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state, mv = app.map;
    const cell = s.map.cellSize, z = mv.zoom;
    const canvas = document.querySelector('#mapCanvas');
    const rect = canvas.getBoundingClientRect();
    const W = s.map.width;
    const findCell = (type) => {
      for (let idx = 0; idx < s.map.cellRegion.length; idx++) {
        const reg = s.map.regions[s.map.cellRegion[idx]];
        if (reg && reg.type === type) {
          const x = idx % W, y = Math.floor(idx / W);
          const cx = rect.left + (x * cell - mv.camX) * z + cell * z / 2;
          const cy = rect.top + (y * cell - mv.camY) * z + cell * z / 2;
          if (cx < rect.left + 10 || cx > rect.right - 10 || cy < rect.top + 10 || cy > rect.bottom - 10) continue;
          return { x, y, cx, cy };
        }
      }
      return null;
    };
    const forest = findCell('forest');
    if (!forest) return { err: 'no-forest-in-view' };
    const before = Object.keys(s.facilities).length;
    const cardEl = document.querySelector('[data-drag-card="tc1"]');
    if (!cardEl) return { err: 'no-card-el' };
    const dt = new DataTransfer();
    cardEl.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
    canvas.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, clientX: forest.cx, clientY: forest.cy, dataTransfer: dt }));
    canvas.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, clientX: forest.cx, clientY: forest.cy, dataTransfer: dt }));
    return { before, after: Object.keys(s.facilities).length, lastLog: (s.logs[s.logs.length - 1] || {}).text };
  })()`);
  await wait(300);

  // 空地上拖拽建造 → 应成功
  const built = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state, mv = app.map;
    const cell = s.map.cellSize, z = mv.zoom;
    const canvas = document.querySelector('#mapCanvas');
    const rect = canvas.getBoundingClientRect();
    const W = s.map.width;
    let spot = null;
    for (let idx = 0; idx < s.map.cellRegion.length; idx++) {
      const reg = s.map.regions[s.map.cellRegion[idx]];
      if (!reg || reg.type !== 'empty') continue;
      const x = idx % W, y = Math.floor(idx / W);
      const cx = rect.left + (x * cell - mv.camX) * z + cell * z / 2;
      const cy = rect.top + (y * cell - mv.camY) * z + cell * z / 2;
      if (cx < rect.left + 10 || cx > rect.right - 10 || cy < rect.top + 10 || cy > rect.bottom - 10) continue;
      spot = { x, y, cx, cy, id: (y * W + x) };
      break;
    }
    if (!spot) return { err: 'no-empty-in-view' };
    const before = Object.keys(s.facilities).length;
    const cardEl = document.querySelector('[data-drag-card="tc1"]');
    if (!cardEl) return { err: 'no-card-el' };
    const dt = new DataTransfer();
    cardEl.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
    canvas.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, clientX: spot.cx, clientY: spot.cy, dataTransfer: dt }));
    canvas.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, clientX: spot.cx, clientY: spot.cy, dataTransfer: dt }));
    const ids = Object.keys(s.facilities);
    return { before, after: ids.length, cellId: ids[0] || null, lastLog: (s.logs[s.logs.length - 1] || {}).text };
  })()`);
  await wait(300);

  // 面板：维护 0 / 产出 +3 金币 / 无输入槽
  const panel = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    const id = Object.keys(s.facilities).find(k => s.facilities[k].key === 'trade');
    if (!id) return { err: 'no-trade-facility' };
    s.selectedCellId = id;
    app.render();
    const el = document.querySelector('.tile');
    const txt = el ? el.textContent.replace(/\\s+/g, ' ').trim() : '';
    return {
      upkeep: (txt.match(/维护 (\\d+)/) || [])[1],
      out: (txt.match(/产出：(.{0,20})/) || [])[1],
      slotCount: s.facilities[id].slots.length,
      hasUnionTiers: !!(app.config.facilities.trade.unionTiers)
    };
  })()`);
  await wait(400);
  fs.writeFileSync(path.join(outDir, "trade-panel.png"), (await win.webContents.capturePage()).toPNG());

  // 基础结算：+3 金币，不吃料、不扣维护
  const settle = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    const id = Object.keys(s.facilities).find(k => s.facilities[k].key === 'trade');
    const beforeCoins = s.coins;
    const go = () => { const st = window.__epl.state; if (st.phase === 'event' || st.pendingEvent) { st.pendingEvent = null; st.phase = 'day'; window.__epl.render(); } const sb = document.querySelector('[data-act="settle"]'); if (sb && !sb.disabled) sb.click(); for (let i = 0; i < 2; i++) { const cb = document.querySelector('[data-act="continue"]'); if (cb && !cb.disabled) cb.click(); } }; go();
    return {
      delta: s.coins - beforeCoins,
      producedCoin: s.lastSummary ? ((s.lastSummary && s.lastSummary.produced) || {}).coin : null,
      consumed: s.lastSummary ? s.lastSummary.consumed : null,
      upkeepPaid: s.lastSummary ? s.lastSummary.upkeepPaid : null,
      lastOutput: s.facilities[id].lastOutput
    };
  })()`);
  await wait(500);
  fs.writeFileSync(path.join(outDir, "trade-settle.png"), (await win.webContents.capturePage()).toPNG());

  // 2×2 联合体：纯增强，额外产 10 金币 + 2 食物（不扣料）
  const union2x2 = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    const id = Object.keys(s.facilities).find(k => s.facilities[k].key === 'trade');
    const f = s.facilities[id];
    f.union = 1;
    s.resources.food = 5;
    const beforeCoins = s.coins;
    app.render();
    const go = () => { const st = window.__epl.state; if (st.phase === 'event' || st.pendingEvent) { st.pendingEvent = null; st.phase = 'day'; window.__epl.render(); } const sb = document.querySelector('[data-act="settle"]'); if (sb && !sb.disabled) sb.click(); for (let i = 0; i < 2; i++) { const cb = document.querySelector('[data-act="continue"]'); if (cb && !cb.disabled) cb.click(); } }; go();
    return { delta: s.coins - beforeCoins, producedCoin: ((s.lastSummary && s.lastSummary.produced) || {}).coin, foodAfter: s.resources.food, lastOutput: f.lastOutput };
  })()`);
  await wait(500);

  // 3×3 托拉斯：纯增强，额外产 20 金币 + 1 铁矿 + 4 食物（不扣料）
  const union3x3 = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    const id = Object.keys(s.facilities).find(k => s.facilities[k].key === 'trade');
    const f = s.facilities[id];
    f.union = 2;
    s.resources.food = 6;
    s.resources.ironOre = 1;
    const beforeCoins = s.coins;
    s.selectedCellId = id;
    app.render();
    const go = () => { const st = window.__epl.state; if (st.phase === 'event' || st.pendingEvent) { st.pendingEvent = null; st.phase = 'day'; window.__epl.render(); } const sb = document.querySelector('[data-act="settle"]'); if (sb && !sb.disabled) sb.click(); for (let i = 0; i < 2; i++) { const cb = document.querySelector('[data-act="continue"]'); if (cb && !cb.disabled) cb.click(); } }; go();
    s.selectedCellId = id;
    app.render();
    const el = document.querySelector('.tile');
    const txt = el ? el.textContent.replace(/\\s+/g, ' ').trim() : '';
    return { delta: s.coins - beforeCoins, producedCoin: ((s.lastSummary && s.lastSummary.produced) || {}).coin, foodAfter: s.resources.food, ironAfter: s.resources.ironOre, lastOutput: f.lastOutput, panel: (txt.match(/专属配方：(.{0,40})/) || [])[1] };
  })()`);
  await wait(500);
  fs.writeFileSync(path.join(outDir, "trade-union.png"), (await win.webContents.capturePage()).toPNG());

  // 纯增强：库存清零也照样产 10 金币 + 2 食物
  const short = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    const id = Object.keys(s.facilities).find(k => s.facilities[k].key === 'trade');
    const f = s.facilities[id];
    f.union = 1;
    s.resources.food = 0;
    const beforeCoins = s.coins;
    const go = () => { const st = window.__epl.state; if (st.phase === 'event' || st.pendingEvent) { st.pendingEvent = null; st.phase = 'day'; window.__epl.render(); } const sb = document.querySelector('[data-act="settle"]'); if (sb && !sb.disabled) sb.click(); for (let i = 0; i < 2; i++) { const cb = document.querySelector('[data-act="continue"]'); if (cb && !cb.disabled) cb.click(); } }; go();
    return { delta: s.coins - beforeCoins, producedCoin: ((s.lastSummary && s.lastSummary.produced) || {}).coin || 0, foodAfter: s.resources.food, lastOutput: f.lastOutput };
  })()`);

  const rejectOk = !reject.err && reject.after === reject.before && /不能建在/.test(reject.lastLog || "");
  const buildOk = !built.err && built.after === built.before + 1;
  const panelOk = !panel.err && panel.upkeep === "0" && /\+3 金币/.test(panel.out || "") && panel.slotCount === 0;
  const settleOk = !settle.err && settle.delta === 3 && /\+3 金币/.test(settle.lastOutput || "");
  const u2Ok = !union2x2.err && union2x2.delta === 10 && union2x2.foodAfter === 7 && /\+10 金币/.test(union2x2.lastOutput || "");
  const u3Ok = !union3x3.err && union3x3.delta === 20 && union3x3.foodAfter === 10 && union3x3.ironAfter === 1 && /\+20 金币/.test(union3x3.lastOutput || "");
  const shortOk = !short.err && short.delta === 10 && short.foodAfter === 2 && /\+10 金币/.test(short.lastOutput || "");

  const ok = rejectOk && buildOk && panelOk && settleOk && u2Ok && u3Ok && shortOk;

  console.log("[trade] prep=" + JSON.stringify(prep));
  console.log("[trade] rejectForest ok=" + rejectOk + " " + JSON.stringify(reject));
  console.log("[trade] buildEmpty ok=" + buildOk + " " + JSON.stringify(built));
  console.log("[trade] panel ok=" + panelOk + " " + JSON.stringify(panel));
  console.log("[trade] settle ok=" + settleOk + " " + JSON.stringify(settle));
  console.log("[trade] union2x2 ok=" + u2Ok + " " + JSON.stringify(union2x2));
  console.log("[trade] union3x3 ok=" + u3Ok + " " + JSON.stringify(union3x3));
  console.log("[trade] shortage ok=" + shortOk + " " + JSON.stringify(short));
  console.log(ok ? "[trade] PASS" : "[trade] FAIL");

  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});



