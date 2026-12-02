// 回归：地图缩小到比视口还小时，应居中显示（而不是钉在左上角）。
// 用法：$env:EPL_DEV_URL="http://127.0.0.1:5180/"; npx electron scripts/smoke-map-center.cjs
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const URL = process.env.EPL_DEV_URL || "";
app.disableHardwareAcceleration();
if (!URL) { console.error("[center] 缺少 EPL_DEV_URL"); app.exit(2); }
const wait = ms => new Promise(r => setTimeout(r, ms));
process.on("uncaughtException", e => { console.error("[center] UNCAUGHT " + (e && e.stack || e)); app.exit(3); });
setTimeout(() => { console.error("[center] TIMEOUT"); app.exit(4); }, 60000).unref();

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
  await wait(500);

  // 一路缩小（点“−”），直到地图整体小于视口。
  for (let i = 0; i < 12; i++) {
    await win.webContents.executeJavaScript(`document.querySelector('.zoom-bar [data-act="zoom-out"]').click()`);
    await wait(120);
  }

  // 读相机（dev 下 MapView 私有字段运行时仍可读）+ canvas 尺寸，算理论居中值。
  const m = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl; if (!app || !app.map) return { err: 'no-map' };
    const mv = app.map, s = app.state;
    const rect = document.querySelector('#mapCanvas').getBoundingClientRect();
    const cell = s.map.cellSize;
    const worldW = s.map.width * cell, worldH = s.map.height * cell;
    const vw = rect.width, vh = rect.height;
    const zoom = mv.zoom, camX = mv.camX, camY = mv.camY;
    const expectX = -(vw / zoom - worldW) / 2;
    const expectY = -(vh / zoom - worldH) / 2;
    return {
      zoom, camX, camY, expectX, expectY,
      worldW, worldH, viewW: vw, viewH: vh,
      worldFitsW: worldW <= vw / zoom, worldFitsH: worldH <= vh / zoom,
      marginL: camX === undefined ? null : -camX * zoom,
      marginR: null
    };
  })()`);
  if (m.err) { console.log("[center] FAIL " + m.err); win.destroy(); return setTimeout(() => app.exit(1), 150); }

  // 再算实际左右留白（用同一套屏幕映射公式还原）。
  const margins = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, mv = app.map, s = app.state;
    const rect = document.querySelector('#mapCanvas').getBoundingClientRect();
    const cell = s.map.cellSize, zoom = mv.zoom;
    const left = -mv.camX * zoom;
    const right = rect.width - (s.map.width * cell - mv.camX) * zoom;
    const top = -mv.camY * zoom;
    const bottom = rect.height - (s.map.height * cell - mv.camY) * zoom;
    return { left, right, top, bottom };
  })()`);

  const img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "map-centered.png"), img.toPNG());

  const okX = Math.abs(m.camX - m.expectX) < 1 || (m.worldFitsW && Math.abs(margins.left - margins.right) < 2);
  const okY = Math.abs(m.camY - m.expectY) < 1 || (m.worldFitsH && Math.abs(margins.top - margins.bottom) < 2);
  const ok = m.worldFitsW && m.worldFitsH && okX && okY;

  console.log("[center] state=" + JSON.stringify(m));
  console.log("[center] margins=" + JSON.stringify(margins));
  console.log(ok ? "[center] PASS" : "[center] FAIL");

  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});
