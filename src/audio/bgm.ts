// 背景音乐：十首 AI 生成的完整编曲（Opus/WebM，约 128kbps），循环播放；切歌是「硬停 1 秒再开播」，不做淡入淡出。
// 音频文件在 assets/music/*.webm，经 Vite 资产管线随包分发。

import folkUrl from "../../assets/music/folk.webm";
import industrialUrl from "../../assets/music/industrial.webm";
import orchestralUrl from "../../assets/music/orchestral.webm";
import ambientUrl from "../../assets/music/ambient.webm";
import sorrowUrl from "../../assets/music/sorrow.webm";
import joyUrl from "../../assets/music/joy.webm";
import hopeUrl from "../../assets/music/hope.webm";
import lossUrl from "../../assets/music/loss.webm";
import struggleUrl from "../../assets/music/struggle.webm";
import downfallUrl from "../../assets/music/downfall.webm";

export interface TrackMeta {
  id: string;
  name: string;
  desc: string;
}

const TRACKS: Record<string, TrackMeta & { url: string }> = {
  folk:        { id: "folk",        name: "开拓民谣", desc: "木吉他与弦乐 · 明快温暖", url: folkUrl },
  industrial:  { id: "industrial",  name: "工业机械", desc: "机械律动 · 低音脉冲 · 铜管", url: industrialUrl },
  orchestral:  { id: "orchestral",  name: "古典管弦", desc: "弦乐群奏 · 竖琴 · 法国号", url: orchestralUrl },
  ambient:     { id: "ambient",     name: "电子氛围", desc: "合成器长音 · 稀疏钢琴 · 钟声", url: ambientUrl },
  sorrow:      { id: "sorrow",      name: "伤感抒情", desc: "钢琴独奏 · 低音弦乐 · 雨夜", url: sorrowUrl },
  joy:         { id: "joy",         name: "快乐抒情", desc: "明亮钢琴 · 拨弦吉他 · 田园清晨", url: joyUrl },
  hope:        { id: "hope",        name: "希望抒情", desc: "弦乐上升 · 日出般开阔", url: hopeUrl },
  loss:        { id: "loss",        name: "失落抒情", desc: "稀疏钢琴 · 空旷长音 · 留白", url: lossUrl },
  struggle:    { id: "struggle",    name: "挣扎抒情", desc: "低音弦乐与鼓点角力 · 疲惫收尾", url: struggleUrl },
  downfall:    { id: "downfall",    name: "落魄抒情", desc: "手风琴 · 口琴 · 雨夜街头", url: downfallUrl }
};

const SWITCH_GAP_MS = 1000;

let audio: HTMLAudioElement | null = null;
let gain: GainNode | null = null;
let ac: AudioContext | null = null;
let enabled = false;
let playing = false;
let vol = 0.5;
let trackId = "folk";
let switchTimer: ReturnType<typeof setTimeout> | null = null;

function ensureAudio(): boolean {
  if (audio) return true;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      ac = new Ctx();
      gain = ac.createGain();
      gain.gain.value = vol;
      gain.connect(ac.destination);
    }
  } catch {
    ac = null;
  }
  audio = new Audio();
  audio.loop = true;
  audio.preload = "auto";
  if (ac && gain) {
    try {
      const node = ac.createMediaElementSource(audio);
      node.connect(gain);
    } catch {
      /* 跨域或重复绑定失败时退化为直接播放 */
    }
  }
  return true;
}

function applyVolume(v: number): void {
  if (gain && ac) gain.gain.setTargetAtTime(v, ac.currentTime, 0.05);
  else if (audio) audio.volume = Math.max(0, Math.min(1, v));
}

function fadeTo(target: number): void {
  // 不再做淡入淡出：音量直接到位，切歌靠「停 1 秒再响」而不是叠化。
  if (gain && ac) {
    gain.gain.cancelScheduledValues(ac.currentTime);
    gain.gain.value = target;
  } else if (audio) {
    audio.volume = Math.max(0, Math.min(1, target));
  }
}

function loadTrack(id: string): boolean {
  if (!ensureAudio()) return false;
  const t = TRACKS[id];
  if (!t || !audio) return false;
  audio.src = t.url;
  audio.load();
  return true;
}

function start(): void {
  if (!enabled || playing) return;
  if (!ensureAudio()) return;
  if (ac && ac.state === "suspended") void ac.resume();
  if (!audio) return;
  if (!audio.src) loadTrack(trackId);
  fadeTo(vol);
  const p = audio.play();
  if (p && typeof p.catch === "function") {
    p.catch(() => { /* 自动播放策略拦截：等待下一次用户手势再试 */ });
  }
  playing = true;
}

function stop(): void {
  if (switchTimer) {
    // 停在切歌间隙里：先把待播曲目装好，避免下次开播放回上一首。
    clearTimeout(switchTimer);
    switchTimer = null;
    loadTrack(trackId);
  }
  if (!audio || !playing) return;
  playing = false;
  audio.pause();
}

export const BGM = {
  setEnabled(on: boolean): void {
    enabled = on;
    if (on) start();
    else stop();
  },
  setVolume(v: number): void {
    vol = Math.max(0, Math.min(1, v));
    if (playing) applyVolume(vol);
  },
  setTrack(id: string): void {
    if (!TRACKS[id] || id === trackId) return;
    trackId = id;
    if (playing) {
      // 直接停 -> 静 1 秒 -> 换曲开播（用户要求不要淡入淡出）
      playing = false;
      if (switchTimer) clearTimeout(switchTimer);
      if (audio) audio.pause();
      switchTimer = setTimeout(() => {
        switchTimer = null;
        if (!audio) return;
        // 间隙里若被 resumeIfEnabled 抢先续播上一首，这里先停掉再换源，避免「旧曲在响、状态却是新曲」。
        audio.pause();
        playing = false;
        loadTrack(trackId);
        if (enabled) start();
      }, SWITCH_GAP_MS);
    } else {
      loadTrack(trackId);
    }
  },
  tracks(): TrackMeta[] {
    return Object.keys(TRACKS).map(id => ({ id, name: TRACKS[id].name, desc: TRACKS[id].desc }));
  },
  isEnabled(): boolean {
    return enabled;
  },
  isRunning(): boolean {
    return playing;
  },
  audioState(): string {
    return ac ? ac.state : "none";
  },
  getVolume(): number {
    return vol;
  },
  /** 用户手势后调用：若已启用但因自动播放策略未能启动，此时补启动。 */
  resumeIfEnabled(): void {
    if (enabled && !playing) start();
    else if (ac && ac.state === "suspended") void ac.resume();
  }
};
