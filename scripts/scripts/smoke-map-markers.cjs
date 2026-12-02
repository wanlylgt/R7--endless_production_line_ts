// 验证地图标记：未踏勘区域名带锁 + 地块属性 +/− 角标。
// 用法：$env:EPL_DEV_URL="http://127.0.0.1:5180/"; npx electron scripts/smoke-map-markers.cjs
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const URL = process.env.EPL_DEV_URL || "";
app.disableHardwareAcceleration();
if (!URL) { console.error("[mk] 缺少 EPL_DEV_URL"); app.exit(2); }
const wait = ms => new Promise(r => setTimeout(r, ms));
process.on("uncaughtException", e => { console.error("[mk] UNCAUGHT " + (e && e.stack || e)); app.exit(3); });
setTimeout(() => { console.error("[mk] TIMEOUT"); app.exit(4); }, 70000).unref();

/** 在截图的给定区域里统计满足条件的像素数。CSS 坐标 → 位图坐标按 dpr 缩放。 */
function countPixels(img, rect, pred, dpr) {
  const size = img.getSize();
  const buf = img.getBitmap(); // BGRA
  let n = 0;
  const x0 = Math.max(0, Math.round(rect.x * dpr));
  const x1 = Math.min(size.width - 1, Math.round((rect.x + rect.w) * dpr));
  const y0 = Math.max(0, Math.round(rect.y * dpr));
  const y1 = Math.min(size.height - 1, Math.round((rect.y + rect.h) * dpr));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = (y * size.width + x) * 4;
      if (pred([buf[i + 2], buf[i + 1], buf[i], buf[i + 3]])) n++;
    }
  }
  return n;
}

const isLockGray = ([r, g, b, a]) => a > 200 && r >= 195 && r <= 233 && g >= 205 && g <= 239 && b >= 215 && b <= 243;
const isGreen = ([r, g, b, a]) => a > 150 && g > 120 && r < 100 && b < 120;
const isRed = ([r, g, b, a]) => a > 150 && r > 165 && g < 90 && b < 90;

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
    ready = await win.webContents.executeJavaScript(`(() => { const a=document.querySelector('.app'); const c=document.querySelector('#mapCanvas'); return !!a && !a.hidden && !!c && c.width>0; })()`).catch(() => false);
  }
  await wait(700);

  // 把相机对准一个未解锁区域，再用「相机坐标」换算标签锚点的屏幕位置。
  // 不能假设标签落在画布中心：地图边缘会被 clamp，中心点不等于区域位置。
  const geo = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, mv = app.map, s = app.state;
    const rect = document.querySelector('#mapCanvas').getBoundingClientRect();
    const cell = s.map.cellSize, zoom = mv.zoom;
    const locked = s.map.regions.filter(r => r.type !== 'ocean' && s.unlockedRegions.indexOf(r.id) < 0);
    let target = null, anchor = null, boxW = 0;
    const mctx = document.createElement('canvas').getContext('2d');
    mctx.font = '600 12px "Microsoft YaHei", sans-serif';
    for (let i = 0; i < locked.length; i++) {
      const r = locked[i];
      mv.centerOn(r.cx * cell + cell / 2, r.cy * cell + cell / 2);
      const wx = r.cx * cell + cell / 2, wy = r.cy * cell + cell / 2;
      const sx = rect.left + (wx - mv.camX) * zoom;
      const sy = rect.top + (wy - mv.camY) * zoom;
      if (sx > rect.left + 40 && sx < rect.left + rect.width - 40 && sy > rect.top + 30 && sy < rect.top + rect.height - 30) {
        target = r;
        anchor = { x: sx, y: sy };
        boxW = mctx.measureText(r.name).width + 12 + 13;
        break;
      }
    }
    return {
      zoom, cell,
      canvas: { left: rect.left, top: rect.top, w: rect.width, h: rect.height },
      lockedCount: locked.length,
      unlockedCount: s.unlockedRegions.length,
      anchor, boxW,
      target: target ? { id: target.id, name: target.name } : null
    };
  })()`);
  await wait(500);
  const canvasRect = geo.canvas;
  const targetPt = geo.anchor || { x: canvasRect.left + canvasRect.w / 2, y: canvasRect.top + canvasRect.h / 2 };

  const img1 = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "map-markers-locked.png"), img1.toPNG());
  const dpr = img1.getSize().width / 1280;

  // 采「标签框内的锁图标」区域（标签左端 3..13px），宽 10 高 9，阈值按采样点数取。
  const lockBox = { x: targetPt.x - (geo.boxW || 40) / 2 + 3, y: targetPt.y - 5, w: 10, h: 10 };
  const lockHits = {
    id: geo.target ? geo.target.id : null,
    name: geo.target ? geo.target.name : null,
    gray: countPixels(img1, lockBox, isLockGray, dpr)
  };

  // 解锁全部区域 → 属性角标应出现
  const unlockedAll = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    s.unlockedRegions = s.map.regions.filter(r => r.type !== 'ocean').map(r => r.id);
    app.map.invalidate();
    return s.unlockedRegions.length;
  })()`);
  await wait(600);

  const img2 = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "map-markers-unlocked.png"), img2.toPNG());

  // 找一个"已解锁且有净属性"的格子，算角标中心，统计绿/红像素
  const badge = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, mv = app.map, s = app.state;
    const rect = document.querySelector('#mapCanvas').getBoundingClientRect();
    const cell = s.map.cellSize, zoom = mv.zoom, size = cell * zoom;
    const W = s.map.width;
    let found = null;
    for (let y = 0; y < s.map.height && !found; y++) {
      for (let x = 0; x < W; x++) {
        const mods = s.map.cellModifiers[y * W + x];
        if (!mods) continue;
        let net = 0;
        for (const k of Object.keys(mods)) { const f = mods[k].flat; if (f) for (const r of Object.keys(f)) net += f[r]; }
        if (net === 0) continue;
        const sx = x * cell * zoom - mv.camX * zoom + rect.left;
        const sy = y * cell * zoom - mv.camY * zoom + rect.top;
        if (sx < rect.left + 40 || sx > rect.left + rect.width - 40) continue;
        if (sy < rect.top + 40 || sy > rect.top + rect.height - 40) continue;
        const r = Math.max(3.5, Math.min(9, size * 0.19));
        found = { x, y, net, cx: sx + r + 2, cy: sy + r + 2, size, r };
        break;
      }
    }
    return found;
  })()`);

  const badgeHits = badge
    ? {
        net: badge.net,
        green: countPixels(img2, { x: badge.cx - badge.r - 2, y: badge.cy - badge.r - 2, w: badge.r * 2 + 4, h: badge.r * 2 + 4 }, isGreen, dpr),
        red: countPixels(img2, { x: badge.cx - badge.r - 2, y: badge.cy - badge.r - 2, w: badge.r * 2 + 4, h: badge.r * 2 + 4 }, isRed, dpr)
      }
    : { err: "no-cell-with-modifier" };

  // 解锁后同一窄带应变暗（锁消失、此处变成底色）
  const lockAfter = {
    gray: countPixels(img2, lockBox, isLockGray, dpr)
  };

  const lockOk = !!geo.target && lockHits.gray >= 12;
  const lockGoneOk = lockAfter.gray <= 2;
  const badgeOk = !!badge && (badgeHits.green >= 8 || badgeHits.red >= 8) &&
    (badge.net > 0 ? badgeHits.green >= 8 : badgeHits.red >= 8);
  const ok = geo.lockedCount > 0 && lockOk && lockGoneOk && badgeOk;

  console.log("[mk] geo=" + JSON.stringify({ zoom: geo.zoom, cell: geo.cell, locked: geo.lockedCount, unlocked: geo.unlockedCount, target: geo.target }) + " dpr=" + dpr);
  console.log("[mk] lock=" + JSON.stringify(lockHits));
  console.log("[mk] lockAfterUnlock=" + JSON.stringify(lockAfter));
  console.log("[mk] badge=" + JSON.stringify(badgeHits) + " cell=" + JSON.stringify(badge && { x: badge.x, y: badge.y, net: badge.net, size: badge.size }));
  console.log(ok ? "[mk] PASS" : "[mk] FAIL");

  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});
