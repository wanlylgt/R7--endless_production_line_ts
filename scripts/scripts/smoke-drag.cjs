// 阶段 8 补测：拖拽建造成本低端到端（dev 模式，借助 window.__epl 精确定位地块）。
// 用法：$env:EPL_DEV_URL="http://127.0.0.1:5180/"; npx electron scripts/smoke-drag.cjs
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const URL = process.env.EPL_DEV_URL || "";
app.disableHardwareAcceleration();
if (!URL) { console.error("[drag] 缺少 EPL_DEV_URL"); app.exit(2); }

const wait = ms => new Promise(r => setTimeout(r, ms));

app.whenReady().then(async () => {
  const outDir = path.join(__dirname, "..", ".screenshots");
  fs.mkdirSync(outDir, { recursive: true });
  const win = new BrowserWindow({
    width: 1280, height: 840, show: false,
    webPreferences: { offscreen: true, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  const errors = [];
  win.webContents.on("console-message", (_e, level, message) => { if (level >= 2) errors.push(message); });
  await win.loadURL(URL);
  await wait(1600);

  const result = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl;
    if (!app) return { error: "no-hook" };
    const s = app.state, cfg = app.config;
    const before = Object.keys(s.facilities).length;
    // 手牌里找一张能建在“已解锁区域地形”上的设施卡
    const card = s.hand.find(c => {
      const d = cfg.facilities[c.key];
      return d && d.tileTypes && d.tileTypes.length;
    });
    if (!card) return { error: "no-buildable-card" };
    const def = cfg.facilities[card.key];
    const region = s.map.regions.find(r => def.tileTypes.indexOf(r.type) >= 0 && s.unlockedRegions.indexOf(r.id) >= 0);
    if (!region) return { error: "no-unlocked-region", card: card.key, types: def.tileTypes };
    const idx = s.map.cellRegion.findIndex(r => s.map.regions[r] && s.map.regions[r].id === region.id);
    const cell = { x: idx % s.map.width, y: Math.floor(idx / s.map.width) };
    const canvas = document.querySelector('#mapCanvas');
    const rect = canvas.getBoundingClientRect();
    const z = app.map.zoom, camX = app.map.camX, camY = app.map.camY, cellSize = s.map.cellSize;
    const cx = rect.left + (cell.x * cellSize - camX) * z + cellSize * z / 2;
    const cy = rect.top + (cell.y * cellSize - camY) * z + cellSize * z / 2;
    const cardEl = document.querySelector('[data-drag-card="' + card.id + '"]');
    if (!cardEl) return { error: "no-card-el" };
    const dt = new DataTransfer();
    cardEl.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
    canvas.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, clientX: cx, clientY: cy, dataTransfer: dt }));
    canvas.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, clientX: cx, clientY: cy, dataTransfer: dt }));
    return { before, after: Object.keys(s.facilities).length, card: card.key, region: region.id, cell, cx: Math.round(cx), cy: Math.round(cy), hint: document.querySelector('.map-hint').textContent };
  })()`);

  await wait(400);
  const img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "drag-build.png"), img.toPNG());

  const ok = !result.error && result.after > result.before && errors.length === 0;
  console.log("[drag] " + JSON.stringify(result));
  console.log("[drag] screenshot=.screenshots/drag-build.png");
  console.log(ok ? "[drag] PASS" : "[drag] FAIL errors=" + errors.join(" | "));
  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});
