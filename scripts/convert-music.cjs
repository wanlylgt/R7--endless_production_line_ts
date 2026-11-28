// 把 assets/music/*.wav 转成 .webm(Opus)，大幅减小体积；Chromium/Electron 原生可播。
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const MUSIC_DIR = path.join(__dirname, "..", "assets", "music");

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: false, contextIsolation: false, nodeIntegration: true } });
  await win.loadURL("data:text/html,<html><body></body></html>");
  const files = fs.readdirSync(MUSIC_DIR).filter(f => f.endsWith(".wav"));
  for (const f of files) {
    const wavPath = path.join(MUSIC_DIR, f);
    const outPath = wavPath.replace(/\.wav$/, ".webm");
    const b64 = fs.readFileSync(wavPath).toString("base64");
    const res = await win.webContents.executeJavaScript(`(async () => {
      try {
        const bin = atob(${JSON.stringify(b64)});
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        const ac = new OfflineAudioContext(2, 44100 * 60, 44100);
        const buf = await ac.decodeAudioData(arr.buffer);
        const ac2 = new AudioContext({ sampleRate: 44100 });
        await ac2.resume();
        const dest = ac2.createMediaStreamDestination();
        const src = ac2.createBufferSource();
        src.buffer = buf; src.connect(dest);
        const chunks = [];
        const mr = new MediaRecorder(dest.stream, { mimeType: "audio/webm;codecs=opus", audioBitsPerSecond: 128000 });
        mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        const done = new Promise(r => { mr.onstop = r; });
        mr.start(500);
        src.start();
        src.onended = () => setTimeout(() => mr.stop(), 300);
        await done;
        const blob = new Blob(chunks, { type: "audio/webm" });
        const ab = await blob.arrayBuffer();
        let s = ""; const u8 = new Uint8Array(ab);
        for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
        return { ok: true, b64: btoa(s) };
      } catch (e) { return { ok: false, err: String(e) }; }
    })()`, true);
    if (res && res.ok) {
      fs.writeFileSync(outPath, Buffer.from(res.b64, "base64"));
      console.log(`[conv] ${f} -> ${path.basename(outPath)} ${fs.statSync(outPath).size} bytes`);
      fs.unlinkSync(wavPath);
    } else {
      console.log(`[conv] FAIL ${f}: ${res && res.err}`);
    }
  }
  app.quit();
});
