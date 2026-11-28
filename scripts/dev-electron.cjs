// 开发模式：先起 vite，再以 EPL_DEV_URL 启动 Electron；任一方退出时一起收尾。
const { spawn } = require("node:child_process");
const http = require("node:http");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const URL = "http://127.0.0.1:5173/";
const isWin = process.platform === "win32";

function run(cmd, args, env) {
  return spawn(cmd, args, { cwd: ROOT, stdio: "inherit", shell: isWin, env: { ...process.env, ...env } });
}

const vite = run(isWin ? "npx.cmd" : "npx", ["vite", "--port", "5173", "--strictPort"], {});
let electron = null;

function waitForVite(tries) {
  http.get(URL, res => {
    res.resume();
    launch();
  }).on("error", () => {
    if (tries <= 0) {
      console.error("[dev] vite 未在预期时间内就绪，退出。");
      shutdown(1);
      return;
    }
    setTimeout(() => waitForVite(tries - 1), 400);
  });
}

function launch() {
  electron = run(isWin ? "npx.cmd" : "npx", ["electron", "."], { EPL_DEV_URL: URL });
  electron.on("exit", code => shutdown(code || 0));
}

function shutdown(code) {
  if (vite && !vite.killed) vite.kill();
  if (electron && !electron.killed) electron.kill();
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
waitForVite(40);
