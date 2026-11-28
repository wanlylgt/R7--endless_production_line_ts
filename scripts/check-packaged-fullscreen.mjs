// 验证打包版：默认全屏 + 设置里切窗口模式真的生效（走 preload -> 主进程 IPC）。
import { spawn, execSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";

const EXE = "C:/Users/25161/Desktop/workbuddy/R7/release/EndlessProductionLine-0.0.1.exe";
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

const probe = `JSON.stringify({
  iw: innerWidth, ih: innerHeight, sw: screen.width, sh: screen.height,
  availH: screen.availHeight, hasHost: !!(window.eplHost && window.eplHost.setDisplayMode),
  display: (JSON.parse(localStorage.getItem('epl.settings') || '{}').display) || null,
  title: document.title, ready: !!document.querySelector('[data-act="settings-open"]')
})`;

let page = null;
for (let i = 0; i < 60; i++) {
  const t = await listTargets();
  const p = t.find((x) => x.type === "page" && x.webSocketDebuggerUrl);
  if (p) { page = p; break; }
  await sleep(1000);
}
if (!page) {
  say("[pkg] FAIL 等不到调试端口（exe 可能没起来）");
  try { execSync("taskkill /IM EndlessProductionLine-0.0.1.exe /T /F", { stdio: "ignore" }); } catch {}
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

const before = JSON.parse(await ev(cdp, probe));
const isFull = before.iw >= before.sw && before.ih >= before.sh - 2;
say("[pkg] 启动状态 " + JSON.stringify(before));
say("[pkg] 默认全屏 = " + isFull + "（iw/ih " + before.iw + "x" + before.ih + " vs screen " + before.sw + "x" + before.sh + "）");

// 打开设置面板并点「窗口模式」
await ev(cdp, `(() => { const b = document.querySelector('[data-act="settings-open"]'); if (b) b.click(); return true; })()`);
await sleep(600);
const panel = JSON.parse(await ev(cdp, `JSON.stringify({
  groups: [...document.querySelectorAll('.settings-group')].map(g => g.textContent.trim()),
  btns: [...document.querySelectorAll('[data-act="settings-display"]')].map(b => ({ m: b.dataset.mode, on: b.classList.contains('active') }))
})`));
say("[pkg] 设置面板 " + JSON.stringify(panel));
const clicked = await ev(cdp, `(() => { const b = document.querySelector('[data-act="settings-display"][data-mode="windowed"]'); if (!b) return 'no-btn'; b.click(); return 'ok'; })()`);
await sleep(2200);
const mid = JSON.parse(await ev(cdp, probe));
const isWin = mid.iw < mid.sw - 50 && mid.ih < mid.sh - 50;
say("[pkg] 点窗口模式 " + clicked + " -> " + JSON.stringify(mid) + " 变窗口 = " + isWin);

// 再切回全屏
await ev(cdp, `(() => { const b = document.querySelector('[data-act="settings-display"][data-mode="fullscreen"]'); if (b) b.click(); return true; })()`);
await sleep(2200);
const back = JSON.parse(await ev(cdp, probe));
const backFull = back.iw >= back.sw && back.ih >= back.sh - 2;
say("[pkg] 切回全屏 -> " + JSON.stringify(back) + " 全屏 = " + backFull);

const ok = isFull && before.hasHost && panel.btns.length === 2 && clicked === "ok" && isWin && mid.display === "windowed" && backFull && back.display === "fullscreen";
say(ok ? "[pkg] PASS" : "[pkg] FAIL");

cdp.close();
try { execSync("taskkill /IM EndlessProductionLine-0.0.1.exe /T /F", { stdio: "ignore" }); } catch {}
try { execSync("taskkill /IM 无尽产线.exe /T /F", { stdio: "ignore" }); } catch {}
await sleep(800);
try { execSync("taskkill /IM EndlessProductionLine-0.0.1.exe /T /F", { stdio: "ignore" }); } catch {}
fs.writeFileSync("C:/Users/25161/Desktop/workbuddy/R7/.pkg-display.log", out.join("\n"), "utf8");
process.exit(ok ? 0 : 1);
