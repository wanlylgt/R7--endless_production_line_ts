// 已建建筑拖动搬家 / 拖到手牌区取回：真指针事件端到端。
// 用法：$env:EPL_DEV_URL="http://127.0.0.1:5180/"; npx electron scripts/smoke-facility-drag.cjs
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const URL = process.env.EPL_DEV_URL || "";
app.disableHardwareAcceleration();
if (!URL) { console.error("[drag] 缺少 EPL_DEV_URL"); app.exit(2); }
const wait = ms => new Promise(r => setTimeout(r, ms));
process.on("uncaughtException", e => { console.error("[drag] UNCAUGHT " + (e && e.stack || e)); app.exit(3); });
setTimeout(() => { console.error("[drag] TIMEOUT"); app.exit(4); }, 70000).unref();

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

  // 准备：解锁全图、注入贸易站卡、在平原/农田上直接建一座
  const prep = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state, mv = app.map;
    s.unlockedRegions = s.map.regions.filter(r => r.type !== 'ocean').map(r => r.id);
    s.hand.push({ id: 'dc1', key: 'trade', day: s.day });
    app.buildAt = app.buildAt.bind(app);
    const cell = s.map.cellSize, z = mv.zoom;
    const canvas = document.querySelector('#mapCanvas');
    const rect = canvas.getBoundingClientRect();
    const W = s.map.width;
    // 在视口内找两个相邻可建地形格（平原/农田）
    const spots = [];
    for (let idx = 0; idx < s.map.cellRegion.length; idx++) {
      const reg = s.map.regions[s.map.cellRegion[idx]];
      if (!reg || (reg.type !== 'empty' && reg.type !== 'farmland')) continue;
      const x = idx % W, y = Math.floor(idx / W);
      const id = 'c' + x + '_' + y;
      if (s.facilities[id]) continue;
      const cx = rect.left + (x * cell - mv.camX) * z + cell * z / 2;
      const cy = rect.top + (y * cell - mv.camY) * z + cell * z / 2;
      if (cx < rect.left + 40 || cx > rect.right - 40 || cy < rect.top + 40 || cy > rect.bottom - 40) continue;
      spots.push({ id, x, y, cx, cy });
      if (spots.length >= 2) break;
    }
    if (spots.length < 2) return { err: 'only-one-spot' };
    const built = app.buildAt(spots[0].id, 'dc1');
    const sel = s.facilities[spots[0].id] ? spots[0].id : null;
    return {
      built, srcId: sel, dstId: spots[1].id,
      src: spots[0], dst: spots[1],
      rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
      canvasPos: { left: rect.left, top: rect.top },
      hand: s.hand.map(c => c.key)
    };
  })()`);
  await wait(300);

  const p = prep;
  if (p.err) { console.log("[drag] prep FAIL " + p.err); app.exit(1); }
  const ptr = (type, x, y) => `document.querySelector('#mapCanvas').dispatchEvent(new PointerEvent('${type}',{bubbles:true,cancelable:true,clientX:${x},clientY:${y},pointerId:7,pointerType:'mouse',isPrimary:true,button:0,buttons:${type === "pointerup" ? 0 : 1}}))`;

  const moveBefore = await win.webContents.executeJavaScript(`(() => {
    const s = window.__epl.state;
    return { src: ${JSON.stringify(p.srcId)}, dst: ${JSON.stringify(p.dstId)}, keys: Object.keys(s.facilities), hand: s.hand.length };
  })()`);

  const steps = 6;
  await win.webContents.executeJavaScript(ptr("pointerdown", p.src.cx, p.src.cy));
  for (let i = 1; i <= steps; i++) {
    const x = p.src.cx + (p.dst.cx - p.src.cx) * i / steps;
    const y = p.src.cy + (p.dst.cy - p.src.cy) * i / steps;
    await win.webContents.executeJavaScript(ptr("pointermove", x, y));
  }
  await win.webContents.executeJavaScript(ptr("pointerup", p.dst.cx, p.dst.cy));
  await wait(400);

  const afterMove = await win.webContents.executeJavaScript(`(() => {
    const s = window.__epl.state;
    return {
      hasSrc: !!s.facilities[${JSON.stringify(p.srcId)}],
      hasDst: !!s.facilities[${JSON.stringify(p.dstId)}],
      level: s.facilities[${JSON.stringify(p.dstId)}] ? s.facilities[${JSON.stringify(p.dstId)}].level : null,
      slots: s.facilities[${JSON.stringify(p.dstId)}] ? s.facilities[${JSON.stringify(p.dstId)}].slots.map(x => x.resource) : null,
      selected: s.selectedCellId,
      lastLog: (s.logs[s.logs.length - 1] || {}).text,
      toast: (() => { const t = document.querySelector('.toast'); return t ? t.textContent : null; })()
    };
  })()`);
  const shot1 = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "facility-drag-moved.png"), shot1.toPNG());

  // 2) 拖到手牌区取回
  const handRect = await win.webContents.executeJavaScript(`(() => {
    const el = document.querySelector('#handPanel');
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height, cx: r.left + r.width / 2, cy: r.top + 40 };
  })()`);

  await win.webContents.executeJavaScript(ptr("pointerdown", p.dst.cx, p.dst.cy));
  for (let i = 1; i <= 8; i++) {
    const x = p.dst.cx + (handRect.cx - p.dst.cx) * i / 8;
    const y = p.dst.cy + (handRect.cy - p.dst.cy) * i / 8;
    await win.webContents.executeJavaScript(ptr("pointermove", x, y));
  }
  await win.webContents.executeJavaScript(ptr("pointerup", handRect.cx, handRect.cy));
  await wait(400);

  const afterReturn = await win.webContents.executeJavaScript(`(() => {
    const s = window.__epl.state;
    return {
      hasDst: !!s.facilities[${JSON.stringify(p.dstId)}],
      handLen: s.hand.length,
      handKeys: s.hand.map(c => c.key),
      lastLog: (s.logs[s.logs.length - 1] || {}).text
    };
  })()`);
  const shot2 = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "facility-drag-returned.png"), shot2.toPNG());

  const moveOk = !p.err && afterMove.hasDst && !afterMove.hasSrc && afterMove.level >= 1 && /移到/.test(afterMove.lastLog || "");
  const returnOk = !afterReturn.hasDst && afterReturn.handLen === moveBefore.hand + 1 && /取下/.test(afterReturn.lastLog || "");
  const handHasTrade = afterReturn.handKeys.indexOf("trade") >= 0;

  console.log("[drag] prep=" + JSON.stringify({ built: p.built, srcId: p.srcId, dstId: p.dstId, spots: p.spots }));
  console.log("[drag] moveBefore=" + JSON.stringify(moveBefore));
  console.log("[drag] afterMove=" + JSON.stringify(afterMove) + " ok=" + moveOk);
  console.log("[drag] handRect=" + JSON.stringify(handRect));
  console.log("[drag] afterReturn=" + JSON.stringify(afterReturn) + " handHasTrade=" + handHasTrade + " ok=" + returnOk);
  console.log((moveOk && returnOk && handHasTrade) ? "[drag] PASS" : "[drag] FAIL");
  app.exit(moveOk && returnOk && handHasTrade ? 0 : 1);
});
