// 音效系统：Web Audio 程序化合成，无需音频文件。按事件类型播放短促合成音。
// 与 BGM 共用同一个 AudioContext 的目标输出，音量独立（settings.sfx）。

type SfxName =
  | "click"       // 普通按钮点击
  | "build"       // 建造完成：锤击 + 木材
  | "coin"        // 金币入账：清脆双音
  | "error"       // 操作失败：低沉短促
  | "unlock"      // 解锁科技/区域/成就：上行琶音
  | "settle"      // 日结算：钟声
  | "card"        // 抽牌/选牌：纸张摩擦
  | "equip"       // 装备器物：金属咔哒
  | "victory"     // 胜利：和弦上扬
  | "gameover";   // 破产：下行音

let ac: AudioContext | null = null;
let master: GainNode | null = null;
let vol = 0.6;
let enabled = true;

function ensure(): boolean {
  if (ac) return true;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return false;
  ac = new Ctx();
  master = ac.createGain();
  master.gain.value = vol;
  master.connect(ac.destination);
  return true;
}

function osc(type: OscillatorType, f0: number, f1: number, t0: number, dur: number, g: number, attack = 0.005): void {
  if (!ac || !master) return;
  const o = ac.createOscillator();
  const gn = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
  gn.gain.setValueAtTime(0.0001, t0);
  gn.gain.linearRampToValueAtTime(g, t0 + attack);
  gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(gn);
  gn.connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/** 噪声脉冲（打击/摩擦）。 */
function noise(t0: number, dur: number, g: number, hp = 800, lp = 8000): void {
  if (!ac || !master) return;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f1 = ac.createBiquadFilter(); f1.type = "highpass"; f1.frequency.value = hp;
  const f2 = ac.createBiquadFilter(); f2.type = "lowpass"; f2.frequency.value = lp;
  const gn = ac.createGain();
  gn.gain.setValueAtTime(g, t0);
  gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f1); f1.connect(f2); f2.connect(gn); gn.connect(master);
  src.start(t0);
}

const RECIPES: Record<SfxName, (t: number) => void> = {
  click: t => { osc("triangle", 880, 660, t, 0.06, 0.18); },
  build: t => {
    noise(t, 0.08, 0.35, 300, 2500);
    osc("sine", 180, 90, t, 0.12, 0.35);
    noise(t + 0.11, 0.06, 0.22, 600, 4000);
  },
  coin: t => {
    osc("sine", 1320, 1320, t, 0.08, 0.22);
    osc("sine", 1760, 1760, t + 0.07, 0.14, 0.2);
  },
  error: t => { osc("square", 220, 140, t, 0.16, 0.12, 0.002); },
  unlock: t => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => osc("triangle", f, f, t + i * 0.07, 0.28, 0.16, 0.01));
  },
  settle: t => {
    osc("sine", 523.25, 523.25, t, 0.9, 0.2, 0.005);
    osc("sine", 1046.5, 1046.5, t, 0.6, 0.1, 0.005);
    osc("sine", 392, 392, t + 0.25, 0.8, 0.14, 0.005);
  },
  card: t => { noise(t, 0.07, 0.25, 1500, 7000); },
  equip: t => {
    noise(t, 0.03, 0.3, 2000, 9000);
    osc("square", 1200, 900, t + 0.02, 0.05, 0.12);
  },
  victory: t => {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => osc("triangle", f, f, t + i * 0.12, 0.6, 0.16, 0.01));
  },
  gameover: t => {
    [392, 329.63, 261.63, 196].forEach((f, i) => osc("sawtooth", f, f * 0.98, t + i * 0.22, 0.5, 0.1, 0.01));
  }
};

export const SFX = {
  setEnabled(on: boolean): void {
    enabled = on;
  },
  setVolume(v: number): void {
    vol = Math.max(0, Math.min(1, v));
    if (master && ac) master.gain.setTargetAtTime(vol, ac.currentTime, 0.03);
  },
  isEnabled(): boolean {
    return enabled;
  },
  getVolume(): number {
    return vol;
  },
  play(name: SfxName): void {
    if (!enabled) return;
    if (!ensure()) return;
    if (ac && ac.state === "suspended") void ac.resume();
    const t = ac ? ac.currentTime + 0.01 : 0;
    try { RECIPES[name](t); } catch { /* 音频失败不阻断游戏 */ }
  },
  /** 用户首次手势后调用，解锁 AudioContext。 */
  unlock(): void {
    if (ensure() && ac && ac.state === "suspended") void ac.resume();
  }
};
