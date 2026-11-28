// 全译巡检：英文模式下扫描整个界面的中文残留（文本节点 + title/placeholder 属性），并截图。
const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

process.on("uncaughtException", (e) => { console.error("[i18n] UNCAUGHT", e); app.exit(2); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DEV = process.env.EPL_DEV_URL || "http://127.0.0.1:5180/";

const SWEEP = `(() => {
  const CJK = /[\\u4e00-\\u9fff]/;
  const hits = [];
  const push = (where, s) => {
    const t = (s || "").replace(/\\s+/g, " ").trim();
    if (t && CJK.test(t)) hits.push(where + " :: " + t.slice(0, 90));
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
  let n;
  while ((n = walker.nextNode())) {
    const p = n.parentElement;
    if (!p) continue;
    const tag = p.tagName.toLowerCase();
    if (tag === "script" || tag === "style") continue;
    const cs = getComputedStyle(p);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    push("text<" + tag + "." + (p.className || "").toString().slice(0, 24) + ">", n.nodeValue);
  }
  document.querySelectorAll("*").forEach(el => {
    for (const a of ["title", "placeholder", "aria-label"]) {
      const v = el.getAttribute(a);
      if (v) push("@" + a + "<" + el.tagName.toLowerCase() + ">", v);
    }
  });
  return hits;
})()`;

app.whenReady().then(async () => {
  const outDir = path.join(__dirname, "..", ".screenshots");
  fs.mkdirSync(outDir, { recursive: true });
  const win = new BrowserWindow({
    width: 1600, height: 1000, show: false,
    webPreferences: { offscreen: true, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  await win.loadURL(DEV);
  await wait(900);
  await win.webContents.executeJavaScript("localStorage.clear(); true");
  await win.loadURL(DEV);
  await wait(1300);

  const report = {};
  const shot = async (name) => {
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(outDir, name), img.toPNG());
  };

  // 主菜单
  report.menu = await win.webContents.executeJavaScript(SWEEP);
  await shot("i18n-menu-zh.png");

  // 开新游戏（默认中文）
  await win.webContents.executeJavaScript(`(() => { const b = document.querySelector('[data-act="new-game"]'); if (b) b.click(); return true; })()`);
  await wait(1200);

  // 切英文：直接落盘设置再 reload（等价于设置面板点 English，但不受浮层状态影响）
  await win.webContents.executeJavaScript(`(() => {
    const raw = JSON.parse(localStorage.getItem('epl.settings') || '{}');
    raw.lang = 'en';
    localStorage.setItem('epl.settings', JSON.stringify(raw));
    return raw.lang;
  })()`);
  await win.loadURL(DEV);
  await wait(1200);
  // 主菜单 → 继续游戏
  await win.webContents.executeJavaScript(`(() => {
    const b = document.querySelector('[data-act="menu-continue"]');
    if (b && !b.disabled) { b.click(); return 'continue'; }
    const n = document.querySelector('[data-act="new-game"]');
    if (n) { n.click(); return 'new'; }
    return 'none';
  })()`);
  await wait(900);
  report.langState = await win.webContents.executeJavaScript(`(() => ({ lang: (JSON.parse(localStorage.getItem('epl.settings')||'{}').lang), html: document.documentElement.dataset.lang }))()`);

  report.main = await win.webContents.executeJavaScript(SWEEP);
  await shot("i18n-main-en.png");

  // 点一个地块看详情（绕过 canvas，直接用 app 内部方法选格）
  report.tile = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl;
    if (!app || !app.state) return { skipped: "no app" };
    const st = app.state;
    let id = Object.keys(st.facilities || {})[0];
    if (!id && st.map && st.map.spawn) id = "c" + st.map.spawn.x + "_" + st.map.spawn.y;
    if (!id) {
      const t = st.map && st.map.tiles;
      if (t && typeof t === "object") id = Object.keys(t)[0];
      else if (Array.isArray(t) && t[0]) id = t[0].id;
    }
    if (!id) return { skipped: "no tile id" };
    app.onSelect(id);
    app.render();
    return { id };
  })()`);
  await wait(400);
  report.tileDetail = await win.webContents.executeJavaScript(SWEEP);
  await shot("i18n-tile-en.png");

  // 事件弹窗：塞一个事件进去渲染，看正文 / 选项 / 效果预览
  report.event = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl;
    if (!app) return { skipped: true };
    const cfg = app.config;
    const pools = cfg && cfg.events && cfg.events.pool ? Object.values(cfg.events.pool) : [];
    const evs = [].concat(...pools);
    if (!evs.length) return { skipped: "no events pool" };
    app.state.pendingEvent = { id: evs[0].id, day: app.state.day };
    app.state.phase = "event";
    app.render();
    return { id: evs[0].id, title: evs[0].title, n: evs.length };
  })()`);
  await wait(400);
  report.eventModal = await win.webContents.executeJavaScript(SWEEP);
  await shot("i18n-event-en.png");
  await win.webContents.executeJavaScript(`(() => { const app = window.__epl; if (app && app.state) { app.state.pendingEvent = null; app.state.phase = 'day'; app.render(); } return true; })()`);
  await wait(300);

  // 浮层
  const overlays = [
    ["tech", '[data-act="tech-open"]'],
    ["talent", '[data-act="talent-open"]'],
    ["ach", '[data-act="ach-open"]']
  ];
  for (const [name, sel] of overlays) {
    await win.webContents.executeJavaScript(`(() => { const b = document.querySelector('${sel}'); if (b) b.click(); return !!b; })()`);
    await wait(500);
    report["overlay_" + name] = await win.webContents.executeJavaScript(SWEEP);
    await shot("i18n-" + name + "-en.png");
    await win.webContents.executeJavaScript(`(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; })()`);
    await wait(400);
  }

  // 结算弹窗：点「结束本日 · 结算」，检查动态日志 / 罚金 / 维护费文案
  await win.webContents.executeJavaScript(`(() => {
    const b = document.querySelector('[data-act="end-day"]') || [...document.querySelectorAll('button')].find(x => /End Day|结算/.test(x.textContent));
    if (b) b.click();
    return !!b;
  })()`);
  await wait(900);
  report.summary = await win.webContents.executeJavaScript(SWEEP);
  await shot("i18n-summary-en.png");
  await win.webContents.executeJavaScript(`(() => { const b = document.querySelector('[data-act="continue"]'); if (b) b.click(); return true; })()`);
  await wait(700);
  report.afterNight = await win.webContents.executeJavaScript(SWEEP);
  await shot("i18n-after-night-en.png");

  // 真实操作：连点几格尝试建造 + 卖掉一些库存 + 再结一天，逼出动态日志 / 错误提示
  const played = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl;
    if (!app || !app.state) return { skipped: true };
    const st = app.state;
    const card = st.hand && st.hand[0];
    const ids = Object.keys(st.map.tiles || {});
    let built = null;
    if (card) {
      for (const id of ids) {
        if (app.buildAt(id, card.id)) { built = id; break; }
      }
    }
    const keys = Object.keys(st.resources || {});
    let sold = 0;
    for (const k of keys) {
      if ((st.resources[k] || 0) > 0 && app.sellRes && app.sellRes(k, 1)) sold++;
    }
    app.render();
    return { built, sold, logs: st.logs.map(l => l.text).slice(-14) };
  })()`);
  report.played = played;
  await wait(500);
  report.playedSweep = await win.webContents.executeJavaScript(SWEEP);
  await shot("i18n-played-en.png");

  // 事件弹窗：直接把待处理事件塞进去看看选项文案
  const eventProbe = await win.webContents.executeJavaScript(`(() => {
    const app = window.__epl;
    if (!app || !app.state) return { skipped: true };
    return { hasState: true, phase: app.state.phase };
  })()`);
  report.eventProbe = eventProbe;

  const all = [];
  for (const k of Object.keys(report)) {
    if (k === "menu") continue; // 中文菜单阶段的采样，不计入英文残留
    if (Array.isArray(report[k])) all.push(...report[k]);
  }
  console.log("[i18n] played:", JSON.stringify(report.played && { built: report.played.built, sold: report.played.sold }));
  if (report.played && report.played.logs) {
    console.log("[i18n] log samples:");
    for (const l of report.played.logs) console.log("   LOG " + l);
  }
  console.log("[i18n] langState:", JSON.stringify(report.langState));
  console.log("[i18n] total residue lines:", all.length);
  const uniq = [...new Set(all)];
  console.log("[i18n] unique residue lines:", uniq.length);
  for (const line of uniq.slice(0, 120)) console.log("  " + line);
  fs.writeFileSync(path.join(outDir, "..", ".i18n-residue.txt"), uniq.join("\n"), "utf8");
  app.exit(0);
});
