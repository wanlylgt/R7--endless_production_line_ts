// 打包版验证：英文模式下主界面零中文残留（文本节点 + title/placeholder/aria-label）。
import { spawn, execSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";

const EXE = "C:/Users/25161/Desktop/workbuddy/R7/release/EndlessProductionLine-0.0.1.exe";
const PORT = 9336;
const IMAGE = "EndlessProductionLine-0.0.1.exe";
const out = [];
const say = (s) => { console.log(s); out.push(s); };

if (!fs.existsSync(EXE)) { say("[pkgi18n] FAIL exe 不存在"); process.exit(1); }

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
if (!page) { say("[pkgi18n] FAIL 调试端口没起来"); process.exit(1); }

const cdp = await connect(page.webSocketDebuggerUrl);
await cdp.send("Runtime.enable");
for (let i = 0; i < 40; i++) {
  if ((await ev(cdp, "document.readyState")) === "complete") break;
  await sleep(400);
}
await sleep(2500);

// 清设置 → 起一局（中文），再写 lang=en 后重载，点「继续游戏」
await ev(cdp, "localStorage.clear(); true");
await cdp.send("Page.reload", { ignoreCache: true });
await sleep(3000);
for (let i = 0; i < 20; i++) {
  if ((await ev(cdp, "document.readyState")) === "complete") break;
  await sleep(400);
}
await sleep(1500);

await ev(cdp, `(() => { const b = document.querySelector('[data-act="new-game"]'); if (b) b.click(); return true; })()`);
await sleep(1200);

await ev(cdp, `(() => {
  const s = JSON.parse(localStorage.getItem('epl.settings') || '{}');
  s.lang = 'en';
  localStorage.setItem('epl.settings', JSON.stringify(s));
  return true;
})()`);
await cdp.send("Page.reload", { ignoreCache: true });
await sleep(3000);
for (let i = 0; i < 20; i++) {
  if ((await ev(cdp, "document.readyState")) === "complete") break;
  await sleep(400);
}
await sleep(1500);

const cont = await ev(cdp, `(() => {
  const b = document.querySelector('[data-act="menu-continue"]');
  if (b) b.click();
  return { act: !!b, lang: document.documentElement.dataset.lang, screen: document.body.className };
})()`);
say("[pkgi18n] continue -> " + JSON.stringify(cont));
await sleep(1200);

// 扫一遍可见文本节点 + 属性
const sweepExpr = `(() => {
  const CJK = /[\\u4e00-\\u9fff]/;
  const lines = [];
  const vis = (el) => {
    let n = el;
    while (n && n.nodeType === 1) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden' || n.hidden) return false;
      n = n.parentElement;
    }
    return true;
  };
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
  let node;
  while ((node = tw.nextNode())) {
    const t = (node.nodeValue || '').replace(/\\s+/g, ' ').trim();
    if (!t || !CJK.test(t)) continue;
    if (!vis(node.parentElement)) continue;
    lines.push('TEXT [' + (node.parentElement && node.parentElement.className) + '] ' + t.slice(0, 90));
  }
  for (const el of document.querySelectorAll('[title],[placeholder],[aria-label]')) {
    for (const a of ['title', 'placeholder', 'aria-label']) {
      const v = el.getAttribute(a);
      if (v && CJK.test(v) && vis(el)) lines.push('ATTR ' + a + ' [' + el.className + '] ' + v.slice(0, 90));
    }
  }
  return JSON.stringify({ lang: document.documentElement.dataset.lang, lines });
})()`;

const res = JSON.parse(await ev(cdp, sweepExpr));
say("[pkgi18n] lang=" + res.lang + " residue=" + res.lines.length);
res.lines.slice(0, 30).forEach((l) => say("   " + l));

const shot = await cdp.send("Page.captureScreenshot", { format: "png" });
if (shot.result && shot.result.data) {
  fs.writeFileSync("C:/Users/25161/Desktop/workbuddy/R7/.screenshots/i18n-packaged-en.png", Buffer.from(shot.result.data, "base64"));
}

const ok = res.lang === "en" && res.lines.length === 0;
say(ok ? "[pkgi18n] PASS" : "[pkgi18n] FAIL");

try { cdp.close(); } catch {}
try { execSync(`taskkill /IM ${IMAGE} /T /F`, { stdio: "ignore" }); } catch {}
fs.writeFileSync("C:/Users/25161/Desktop/workbuddy/R7/.pkg-i18n.log", out.join("\n"), "utf8");
process.exit(ok ? 0 : 1);
