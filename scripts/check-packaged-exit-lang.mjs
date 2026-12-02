// 打包版验证：默认全屏 + 设置切英文 + ESC 弹退出确认 + 「退出」真的结束进程。
import { spawn, execSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";

const EXE = "C:/Users/25161/Desktop/workbuddy/R7/release/EndlessProductionLine.exe";
const PORT = 9334;
const IMAGE = "EndlessProductionLine.exe";
const out = [];
const say = (s) => { console.log(s); out.push(s); };

if (!fs.existsSync(EXE)) { say("[pkg] FAIL exe 不存在"); process.exit(1); }

const child = spawn(EXE, [`--remote-debugging-port=${PORT}`], { detached: true, stdio: "ignore" });
child.unref();

const stillRunning = () => {
  try {
    const s = execSync(`tasklist /FI "IMAGENAME eq ${IMAGE}" /NH`, { encoding: "utf8" });
    return s.indexOf(IMAGE) >= 0;
  } catch { return false; }
};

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
    ws.onerror = () => reject(new Error("ws error"));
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

let page = null;
for (let i = 0; i < 60; i++) {
  const t = await listTargets();
  const p = t.find((x) => x.type === "page" && x.webSocketDebuggerUrl);
  if (p) { page = p; break; }
  await sleep(1000);
}
if (!page) { say("[pkg] FAIL 调试端口没起来"); process.exit(1); }

const cdp = await connect(page.webSocketDebuggerUrl);
await cdp.send("Runtime.enable");
for (let i = 0; i < 40; i++) {
  if ((await ev(cdp, "document.readyState")) === "complete") break;
  await sleep(400);
}
await sleep(2500);

// 先清掉上次测试留下的设置，重载后按「首次启动」口径验证默认全屏
await ev(cdp, "localStorage.removeItem('epl.settings'); true");
await cdp.send("Page.reload", { ignoreCache: true });
await sleep(3000);
for (let i = 0; i < 20; i++) {
  if ((await ev(cdp, "document.readyState")) === "complete") break;
  await sleep(400);
}
await sleep(1500);

// 1) 默认全屏
const start = JSON.parse(await ev(cdp, `JSON.stringify({ iw: innerWidth, ih: innerHeight, sw: screen.width, sh: screen.height, hasHost: !!window.eplHost, hasQuit: !!(window.eplHost && window.eplHost.quit), lang: document.documentElement.dataset.lang || 'zh' })`));
const isFull = start.iw >= start.sw && start.ih >= start.sh - 2;
say("[pkg] 启动 " + JSON.stringify(start) + " 全屏=" + isFull);

// 2) 设置里切英文
await ev(cdp, `(() => { const b = document.querySelector('[data-act="settings-open"]'); if (b) b.click(); return true; })()`);
await sleep(500);
// 设置改成分页后，「游戏」页的语言按钮需要先切到对应标签。
await ev(cdp, `(() => { const t = document.querySelector('[data-act="settings-tab"][data-tab="game"]'); if (t) t.click(); return true; })()`);
await sleep(300);
const langBtns = JSON.parse(await ev(cdp, `JSON.stringify({ groups: [...document.querySelectorAll('.settings-group')].map(g => g.textContent.trim()), langs: [...document.querySelectorAll('[data-act="settings-lang"]')].map(b => b.dataset.lang) })`));
await ev(cdp, `(() => { const b = document.querySelector('[data-act="settings-lang"][data-lang="en"]'); if (b) b.click(); return true; })()`);
await sleep(600);
const en = JSON.parse(await ev(cdp, `JSON.stringify({ groups: [...document.querySelectorAll('.settings-group')].map(g => g.textContent.trim()), attr: document.documentElement.dataset.lang })`));
say("[pkg] 语言 " + JSON.stringify(langBtns) + " -> " + JSON.stringify(en));

// 3) 回到中文，ESC 弹退出确认
await ev(cdp, `(() => { const b = document.querySelector('[data-act="settings-lang"][data-lang="zh"]'); if (b) b.click(); const c = document.querySelector('[data-act="settings-close"]'); if (c) c.click(); return true; })()`);
await sleep(600);
const esc = JSON.parse(await ev(cdp, `(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  const q = document.querySelector('#quitOverlay');
  return JSON.stringify({ shown: !!(q && !q.hidden), text: q ? q.textContent.replace(/\\s+/g, ' ').trim().slice(0, 60) : null });
})()`));
say("[pkg] ESC -> " + JSON.stringify(esc));

// 4) 点「退出」→ 进程应真的结束
await ev(cdp, `(() => { const b = document.querySelector('[data-act="quit-confirm"]'); if (b) b.click(); return true; })()`);
let exitedAt = -1;
for (let i = 0; i < 20; i++) {
  await sleep(500);
  if (!stillRunning()) { exitedAt = i * 0.5; break; }
}
say("[pkg] 退出后进程存活=" + stillRunning() + (exitedAt >= 0 ? "，约 " + exitedAt + "s 内结束" : ""));

const ok = isFull && start.hasHost && start.hasQuit && langBtns.langs.join(",") === "zh,en" &&
  en.attr === "en" && en.groups.includes("Language") && esc.shown && exitedAt >= 0;
say(ok ? "[pkg] PASS" : "[pkg] FAIL");

try { cdp.close(); } catch {}
try { execSync(`taskkill /IM ${IMAGE} /T /F`, { stdio: "ignore" }); } catch {}
fs.writeFileSync("C:/Users/25161/Desktop/workbuddy/R7/.pkg-exit.log", out.join("\n"), "utf8");
process.exit(ok ? 0 : 1);
