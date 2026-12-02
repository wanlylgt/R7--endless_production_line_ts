// 地形改造端到端：解锁科技 → 地块面板 → 改造浮层 → 落成新地形。
// 用法：$env:EPL_DEV_URL="http://127.0.0.1:5180/"; npx electron scripts/smoke-terraform.cjs
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const URL = process.env.EPL_DEV_URL || "";
app.disableHardwareAcceleration();
if (!URL) { console.error("[tf] 缺少 EPL_DEV_URL"); app.exit(2); }
const wait = ms => new Promise(r => setTimeout(r, ms));
process.on("uncaughtException", e => { console.error("[tf] UNCAUGHT " + (e && e.stack || e)); app.exit(3); });
setTimeout(() => { console.error("[tf] TIMEOUT"); app.exit(4); }, 60000).unref();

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

  // 时间线：确认科技树里能看到整地工程节点
  const techUi = await win.webContents.executeJavaScript(`(() => {
    document.querySelector('[data-act="tech-open"]').click();
    const tab = document.querySelector('[data-act="tech-tab"][data-tab="industry"]');
    if (tab) tab.click();
    const t = document.querySelector('#techOverlay');
    const html = t ? t.innerHTML : '';
    return {
      hasNode: html.indexOf('整地工程') >= 0 && html.indexOf('深层地质勘探') >= 0,
      overlayOpen: !!(t && !t.hidden),
      sample: html.indexOf('整地工程')
    };
  })()`);
  await wait(300);
  await win.webContents.executeJavaScript(`(() => { const c = document.querySelector('[data-act="tech-close"]'); if (c) c.click(); })()`);
  await wait(300);

  // 准备：解锁科技 + 资源，选中一块空地
  const prep = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    s.unlockedTechs = Array.from(new Set((s.unlockedTechs || []).concat(['unlockFurnace','terraBasic']))).concat([]);
    s.unlockedRegions = s.map.regions.filter(r => r.type !== 'ocean').map(r => r.id);
    s.coins = 200;
    s.resources.wood = 20;
    s.resources.stone = 20;
    const W = s.map.width;
    for (let idx = 0; idx < s.map.cellRegion.length; idx++) {
      const reg = s.map.regions[s.map.cellRegion[idx]];
      if (!reg || reg.type !== 'empty') continue;
      const x = idx % W, y = Math.floor(idx / W);
      const id = 'c' + x + '_' + y;
      if (s.facilities[id]) continue;
      s.selectedCellId = id;
      app.render();
      break;
    }
    return { cell: s.selectedCellId, hasOpenBtn: !!document.querySelector('[data-act="terraform-open"]'), detail: (document.querySelector('#tileDetail') || {}).innerText || '' };
  })()`);
  await wait(300);
  const shot1 = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "terraform-panel.png"), shot1.toPNG());

  // 打开改造浮层
  const opened = await win.webContents.executeJavaScript(`(() => {
    const btn = document.querySelector('[data-act="terraform-open"]');
    if (!btn) return { err: 'no-open-btn' };
    btn.click();
    const rows = Array.from(document.querySelectorAll('[data-act="terraform-apply"]'));
    return {
      rows: rows.map(r => ({ type: r.dataset.type, disabled: r.hasAttribute('disabled'), text: (r.innerText || '').replace(/\\n/g, ' | ') })),
      hasCancel: !!document.querySelector('[data-act="terraform-cancel"]')
    };
  })()`);
  await wait(300);
  const shot2 = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "terraform-menu.png"), shot2.toPNG());

  // 执行：改造成森林（6 木材 + 5 金币）
  const applied = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    const before = { coins: s.coins, wood: s.resources.wood, type: s.selectedCellId ? null : null, cell: s.selectedCellId };
    const t0 = app.state.map && s.selectedCellId ? s.selectedCellId : null;
    const idxOf = id => { const m = /c(\\d+)_(\\d+)/.exec(id); return Number(m[2]) * s.map.width + Number(m[1]); };
    const idx = idxOf(s.selectedCellId);
    const regIdx = s.map.cellRegion[idx];
    const reg = s.map.regions[regIdx];
    const typeBefore = (s.map.tileOverride && s.map.tileOverride[idx]) || (reg ? reg.type : '?');
    const modsBefore = Object.keys(s.map.cellModifiers[idx] || {}).length;
    const btn = Array.from(document.querySelectorAll('[data-act="terraform-apply"]')).find(r => r.dataset.type === 'forest');
    if (!btn) return { err: 'no-forest-row' };
    btn.click();
    const typeAfter = (s.map.tileOverride && s.map.tileOverride[idx]) || (reg ? reg.type : '?');
    return {
      cell: s.selectedCellId, typeBefore, typeAfter,
      coinsBefore: before.coins, coinsAfter: s.coins,
      woodBefore: before.wood, woodAfter: s.resources.wood,
      modsBefore, modsAfter: Object.keys(s.map.cellModifiers[idx] || {}).length,
      menuClosed: !document.querySelector('[data-act="terraform-apply"]'),
      lastLog: (s.logs[s.logs.length - 1] || {}).text,
      detailText: (document.querySelector('#tileDetail') || {}).innerText || ''
    };
  })()`);
  await wait(400);
  const shot3 = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, "terraform-done.png"), shot3.toPNG());

  const uiOk = techUi.hasNode;
  const openOk = !opened.err && opened.rows.length === 8 && opened.hasCancel;
  const applyOk = !applied.err && applied.typeBefore === "empty" && applied.typeAfter === "forest"
    && applied.coinsAfter === applied.coinsBefore - 5
    && applied.woodAfter === applied.woodBefore - 6
    && applied.modsAfter === 0 && applied.menuClosed
    && /改造成森林/.test(applied.lastLog || "");

  console.log("[tf] techUi=" + JSON.stringify(techUi));
  console.log("[tf] prep=" + JSON.stringify(prep));
  console.log("[tf] opened=" + JSON.stringify(opened) + " ok=" + openOk);
  console.log("[tf] applied=" + JSON.stringify(applied) + " ok=" + applyOk);
  console.log((uiOk && openOk && applyOk) ? "[tf] PASS" : "[tf] FAIL");
  app.exit(uiOk && openOk && applyOk ? 0 : 1);
});
