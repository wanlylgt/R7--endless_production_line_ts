// 第 12 条回归：器物栏（不占手牌）+ 宝石访客卡（含插画）+ 3×3 新产出。
// 用法：$env:EPL_DEV_URL="http://127.0.0.1:5180/"; npx electron scripts/smoke-visitors.cjs
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const URL = process.env.EPL_DEV_URL || "";
app.disableHardwareAcceleration();
if (!URL) { console.error("[vis] 缺少 EPL_DEV_URL"); app.exit(2); }
const wait = ms => new Promise(r => setTimeout(r, ms));
process.on("uncaughtException", e => { console.error("[vis] UNCAUGHT " + (e && e.stack || e)); app.exit(3); });
setTimeout(() => { console.error("[vis] TIMEOUT"); app.exit(4); }, 90000).unref();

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

  // 1) 器物栏：3 件器物进栏，chip 可见；装到选中的农田后从栏里扣掉、建筑槽多一件
  await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    s.artifacts = ['fertilizer', 'saltLicense', 'royalCharter'];
    const id = 'c3_3';
    s.map.cellModifiers[3 * s.map.width + 3] = {};
    s.facilities[id] = { key: 'farm', card: { id: 't_farm_' + id, key: 'farm', day: 1 }, slots: [],
      level: 1, equipped: [], equippedCards: [], lastOutput: null, disabledOnDay: null, fatigue: 0, fatigueRes: null, union: 0 };
    s.selectedCellId = id;
    s.phase = 'day';
    app.render();
  })()`);
  await wait(500);
  const inv1 = await win.webContents.executeJavaScript(`(() => {
    const p = document.querySelector('#artifactPanel');
    const chips = Array.from(p.querySelectorAll('.art-chip'));
    return {
      title: (p.querySelector('h3') || {}).textContent || '',
      chips: chips.length,
      names: chips.map(c => (c.querySelector('.art-name') || {}).textContent || ''),
      handLen: window.__epl.state.hand.length
    };
  })()`);
  await wait(200);

  const scope = await win.webContents.executeJavaScript(`(() => {
    const btn = document.querySelector('#artifactPanel .art-chip [data-act="artifact-equip"]');
    if (btn) btn.click();
    const app = window.__epl, s = app.state;
    const id = s.selectedCellId;
    const f = s.facilities[id];
    return {
      invLeft: s.artifacts.length,
      equipped: f ? (f.equipped || []).length : -1,
      handLen: s.hand.length,
      lastLog: (s.logs[s.logs.length - 1] || {}).text
    };
  })()`);
  await wait(400);
  fs.writeFileSync(path.join(outDir, "artifact-panel.png"), (await win.webContents.capturePage()).toPNG());

  // 2) 宝石访客卡：国王使节，带 3:1 插画，正文不被遮挡
  await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    s.phase = 'event';
    s.pendingEvent = { id: 'gemKing', day: s.day };
    app.render();
  })()`);
  await wait(800);
  const card = await win.webContents.executeJavaScript(`(() => {
    const modal = document.querySelector('.modal.event');
    if (!modal) return { err: 'no-modal' };
    const art = modal.querySelector('.evt-art img');
    const artBox = modal.querySelector('.evt-art');
    const kind = modal.querySelector('.evt-kind');
    const rArt = artBox ? artBox.getBoundingClientRect() : null;
    const rKind = kind ? kind.getBoundingClientRect() : null;
    return {
      title: (modal.querySelector('h2') || {}).textContent || '',
      artSrc: art ? art.getAttribute('src') : null,
      artLoaded: art ? (art.complete && art.naturalWidth > 0) : false,
      gap: rArt && rKind ? Math.round(rKind.top - rArt.bottom) : null,
      opts: modal.querySelectorAll('.evt-opt').length
    };
  })()`);
  await wait(300);
  fs.writeFileSync(path.join(outDir, "event-gem-king.png"), (await win.webContents.capturePage()).toPNG());

  // 3) 3×3 新产出：+20 金币 +4 食物（无铁矿）
  const union = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl, s = app.state;
    s.phase = 'day';
    s.pendingEvent = null;
    document.querySelector('#modalRoot').innerHTML = '';
    let pick = null;
    const sp = s.map.spawn;
    for (let dy = -4; dy <= 4 && !pick; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const x = Math.round(sp.x) + dx, y = Math.round(sp.y) + dy;
        if (x < 0 || y < 0 || x >= s.map.width || y >= s.map.height) continue;
        const idx = y * s.map.width + x;
        const rid = s.map.cellRegion[idx];
        const reg = s.map.regions.find(r => r.id === rid);
        const cell = 'c' + x + '_' + y;
        if (reg && reg.type !== 'ocean' && !s.facilities[cell]) { pick = [cell, x, y]; break; }
      }
    }
    if (!pick) {
      const x = Math.max(0, Math.round(sp.x)), y = Math.max(0, Math.round(sp.y));
      pick = ['c' + x + '_' + y, x, y];
    }
    const id = pick[0];
    s.map.cellModifiers[pick[1] * s.map.width + pick[2]] = {};
    if (s.facilities[id]) delete s.facilities[id];
    s.facilities[id] = { key: 'trade', card: { id: 't_trade_' + id, key: 'trade', day: 1 }, slots: [],
      level: 1, equipped: [], equippedCards: [], lastOutput: null, disabledOnDay: null, fatigue: 0, fatigueRes: null, union: 2 };
    s.selectedCellId = id;
    app.render();
    const detail = document.querySelector('#tileDetail');
    const txt = detail ? detail.textContent.replace(/\\s+/g, ' ') : '';
    return {
      pick: id,
      hasUnion: /托拉斯 3×3/.test(txt),
      extra: (txt.match(/整块每回合产出([^（]{0,40})/) || [])[1] || '',
      noIron: txt.indexOf('铁矿') < 0,
      detail: txt.slice(0, 80)
    };
  })()`);

  const invOk = inv1.chips === 3 && inv1.names.indexOf("化肥") >= 0 && inv1.title.indexOf("器物栏") >= 0 && inv1.handLen === 4;
  const scopeOk = scope.invLeft === 2 && scope.equipped === 1 && scope.handLen === 4;
  const cardOk = !card.err && card.artLoaded && card.gap !== null && card.gap >= 0 && card.opts === 3;
  const unionOk = union.hasUnion && union.noIron && /20 金币/.test(union.extra) && /4 食物/.test(union.extra);

  const ok = invOk && scopeOk && cardOk && unionOk;
  console.log("[vis] artifacts ok=" + invOk + " " + JSON.stringify(inv1));
  console.log("[vis] equip ok=" + scopeOk + " " + JSON.stringify(scope));
  console.log("[vis] visitor-card ok=" + cardOk + " " + JSON.stringify(card));
  console.log("[vis] union ok=" + unionOk + " " + JSON.stringify(union));
  console.log(ok ? "[vis] PASS" : "[vis] FAIL");

  win.destroy();
  setTimeout(() => app.exit(ok ? 0 : 1), 200);
});
