// 验证打包版：默认全屏 + 设置里切窗口模式真的生效（走 preload -> 主进程 IPC）。
import { spawn, execSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";

const EXE = "C:/Users/25161/Desktop/workbuddy/R7/release/EndlessProductionLine.exe";
const PORT = 9333;
const out = [];
const say = (s) => { console.log(s); out.push(s); };

if (!fs.existsSync(EXE)) { say("[pkg] FAIL exe 不存在"); process.exit(1); }

const child = spawn(EXE, [`--remote-debugging-port=${PORT}`], { detached: true, stdio: "ignore" });
child.unref();

async function listTargets() {
  try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); return await r.json(); } catch { return []; }
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let id = 0; const pend = new Map();
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    };
    ws.onerror = (e) => reject(new Error("ws error"));
    ws.onopen = () => resolve({
      send: (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); }),
      close: () => { try { ws.close(); } catch {} }
    });
  });
}

async function ev(cdp, expression) {
  const r = await cdp.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.result && r.result.exceptionDetails) return { err: r.result.exceptionDetails.text };
  return r.result && r.result.result ? r.result.result.value : undefined;
}

const probe = `(() => {
  const app = document.querySelector('.app');
  const r = app ? app.getBoundingClientRect() : null;
  const cs = app ? getComputedStyle(app) : null;
  const st = JSON.parse(localStorage.getItem('epl.settings') || '{}');
  return JSON.stringify({
    iw: innerWidth, ih: innerHeight, sw: screen.width, sh: screen.height,
    availH: screen.availHeight, hasHost: !!(window.eplHost && window.eplHost.setDisplayMode),
    display: st.display || null,
    resolution: st.resolution || null,
    appW: (app && app.style.width) || null,
    appH: (app && app.style.height) || null,
    appZoom: cs ? Number(cs.zoom) || 1 : null,
    appRectW: r ? Math.round(r.width) : null,
    appRectH: r ? Math.round(r.height) : null,
    title: document.title, ready: !!document.querySelector('[data-act="settings-open"]')
  });
})()`;

let page = null;
for (let i = 0; i < 60; i++) {
  const t = await listTargets();
  const p = t.find((x) => x.type === "page" && x.webSocketDebuggerUrl);
  if (p) { page = p; break; }
  await sleep(1000);
}
if (!page) {
  say("[pkg] FAIL 等不到调试端口（exe 可能没起来）");
  try { execSync("taskkill /IM EndlessProductionLine.exe /T /F", { stdio: "ignore" }); } catch {}
  process.exit(1);
}
say("[pkg] 调试端口就绪，已启动 " + ((Date.now() % 1e6) / 1000) );

const cdp = await connect(page.webSocketDebuggerUrl);
await cdp.send("Runtime.enable");
for (let i = 0; i < 40; i++) {
  const st = await ev(cdp, "document.readyState");
  if (st === "complete") break;
  await sleep(500);
}
await sleep(2500);

// 上次运行可能留下英文界面或非默认窗口尺寸，先清本地设置再重载，断言才不依赖历史状态。
await ev(cdp, "localStorage.clear(); true");
await cdp.send("Page.reload", { ignoreCache: true });
await sleep(2600);
for (let i = 0; i < 20; i++) {
  if ((await ev(cdp, "document.readyState")) === "complete") break;
  await sleep(400);
}
await sleep(1200);
const before = JSON.parse(await ev(cdp, probe));
const isFull = before.iw >= before.sw && before.ih >= before.sh - 2;
say("[pkg] 启动状态 " + JSON.stringify(before));
say("[pkg] 默认全屏 = " + isFull + "（iw/ih " + before.iw + "x" + before.ih + " vs screen " + before.sw + "x" + before.sh + "）");

// 打开设置面板并点「窗口模式」
await ev(cdp, `(() => { const b = document.querySelector('[data-act="settings-open"]'); if (b) b.click(); return true; })()`);
await sleep(600);
await ev(cdp, `(() => { const b = document.querySelector('[data-act="settings-tab"][data-tab="display"]'); if (b) b.click(); return true; })()`);
await sleep(300);
const panel = JSON.parse(await ev(cdp, `JSON.stringify({
  groups: [...document.querySelectorAll('.settings-group')].map(g => g.textContent.trim()),
  btns: [...document.querySelectorAll('[data-act="settings-display"]')].map(b => ({ m: b.dataset.mode, on: b.classList.contains('active') })),
  resolutions: [...document.querySelectorAll('[data-act="settings-resolution"] option')].map(o => o.value),
  resolutionDisabled: document.querySelector('[data-act="settings-resolution"]')?.disabled
})`));
say("[pkg] 设置面板 " + JSON.stringify(panel));
const clicked = await ev(cdp, `(() => { const b = document.querySelector('[data-act="settings-display"][data-mode="windowed"]'); if (!b) return 'no-btn'; b.click(); return 'ok'; })()`);
await sleep(2200);
const mid = JSON.parse(await ev(cdp, probe));
const isWin = mid.iw < mid.sw - 50 && mid.ih < mid.sh - 50;
say("[pkg] 点窗口模式 " + clicked + " -> " + JSON.stringify(mid) + " 变窗口 = " + isWin);

// 先把渲染分辨率归到「跟随窗口」，保证重复执行时也能测到一次真实切换。
await ev(cdp, `(() => {
  const s = document.querySelector('[data-act="settings-resolution"]');
  if (s) { s.value = 'auto'; s.dispatchEvent(new Event('change', { bubbles: true })); }
  return true;
})()`);
await sleep(800);

// 选 1600×900：只缩放画面，窗口尺寸一个像素都不该动。
const resolutionPicked = await ev(cdp, `(() => {
  const s = document.querySelector('[data-act="settings-resolution"]');
  if (!s) return 'no-select';
  s.value = '1600x900';
  s.dispatchEvent(new Event('change', { bubbles: true }));
  return s.value;
})()`);
await sleep(1400);
const scaled = JSON.parse(await ev(cdp, probe));
const wantScale = Math.min(mid.iw / 1600, mid.ih / 900);
const resolutionApplied = scaled.iw === mid.iw && scaled.ih === mid.ih && scaled.resolution === '1600x900' &&
  scaled.appW === '1600px' && Math.abs(scaled.appZoom - wantScale) < 0.01 &&
  Math.abs(scaled.appRectW - 1600 * scaled.appZoom) < 3;
say("[pkg] 渲染分辨率 " + resolutionPicked + " -> " + JSON.stringify(scaled) + " 只改画面不改窗口 = " + resolutionApplied);
const shot = await cdp.send("Page.captureScreenshot", { format: "png" });
if (shot.result && shot.result.data) {
  fs.writeFileSync("C:/Users/25161/Desktop/workbuddy/R7/docs/art/settings-resolution.png", Buffer.from(shot.result.data, "base64"));
}

// 归回跟随窗口：画面恢复按窗口原生像素布局。
await ev(cdp, `(() => {
  const s = document.querySelector('[data-act="settings-resolution"]');
  if (s) { s.value = 'auto'; s.dispatchEvent(new Event('change', { bubbles: true })); }
  return true;
})()`);
await sleep(1000);
const restored = JSON.parse(await ev(cdp, probe));
const autoRestored = restored.appW === null && Math.abs(restored.appRectW - restored.iw) < 3;
say("[pkg] 恢复跟随窗口 -> " + JSON.stringify(restored) + " 复位 = " + autoRestored);

// 再切回全屏
await ev(cdp, `(() => { const b = document.querySelector('[data-act="settings-display"][data-mode="fullscreen"]'); if (b) b.click(); return true; })()`);
await sleep(2200);
const back = JSON.parse(await ev(cdp, probe));
const backFull = back.iw >= back.sw && back.ih >= back.sh - 2;
say("[pkg] 切回全屏 -> " + JSON.stringify(back) + " 全屏 = " + backFull);

// 设置·详情页：真实打包版里能切过去，六项信息、图标与 12+ 徽标都在。
await ev(cdp, `(() => { const b = document.querySelector('[data-act="settings-tab"][data-tab="about"]'); if (b) b.click(); return true; })()`);
await sleep(600);
const about = JSON.parse(await ev(cdp, `JSON.stringify({
  tab: (document.querySelector('.settings-tab.active') || {}).textContent?.trim() || null,
  labels: [...document.querySelectorAll('.settings-row.detail .settings-label')].map(e => e.textContent.trim()),
  icons: document.querySelectorAll('.settings-row.detail .det-ico').length,
  badge: (document.querySelector('.age-badge') || {}).textContent?.trim() || null,
  publisher: [...document.querySelectorAll('.settings-row.detail')].some(x => x.textContent.includes('WanlyLGT')),
  version: (document.querySelector('.settings-row.detail .settings-value') || {}).textContent?.trim() || null
})`));
say("[pkg] 详情页 " + JSON.stringify(about));
const aboutShot = await cdp.send("Page.captureScreenshot", { format: "png" });
if (aboutShot.result && aboutShot.result.data) {
  fs.writeFileSync("C:/Users/25161/Desktop/workbuddy/R7/docs/art/settings-about.png", Buffer.from(aboutShot.result.data, "base64"));
}
const aboutOk = about.tab === "详情" && about.labels.length === 6 && about.icons === 6 &&
  about.badge === "12+" && about.publisher === true && /v1\.0/.test(about.version || "");
const ok = isFull && before.hasHost && before.appW === null && panel.btns.length === 2 &&
  panel.resolutions.includes('1600x900') && panel.resolutionDisabled === false &&
  clicked === "ok" && isWin && mid.display === "windowed" &&
  resolutionPicked === '1600x900' && resolutionApplied && autoRestored &&
  backFull && back.display === "fullscreen" && back.appW === null && aboutOk;
say(ok ? "[pkg] PASS" : "[pkg] FAIL");

cdp.close();
try { execSync("taskkill /IM EndlessProductionLine.exe /T /F", { stdio: "ignore" }); } catch {}
try { execSync("taskkill /IM 无尽产线.exe /T /F", { stdio: "ignore" }); } catch {}
await sleep(800);
try { execSync("taskkill /IM EndlessProductionLine.exe /T /F", { stdio: "ignore" }); } catch {}
fs.writeFileSync("C:/Users/25161/Desktop/workbuddy/R7/.pkg-display.log", out.join("\n"), "utf8");
process.exit(ok ? 0 : 1);
