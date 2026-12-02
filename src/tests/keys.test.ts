// 键位绑定：默认值、归一化、冲突抢占、显示名。
// 这一层是纯函数，不碰 DOM —— 按键分发在 ui/app.ts。
import { describe, it, expect } from "vitest";
import {
  KEY_ACTIONS, defaultKeyMap, normalizeKeyMap, matchAction, assignKey, clearKey,
  isBindableCode, keyLabel, actionKeyLabel, type KeyMap
} from "../ui/keys";

describe("键位：默认表", () => {
  it("常用键位是 WASD + F + 空格", () => {
    const m = defaultKeyMap();
    expect(m.panUp).toEqual(["KeyW"]);
    expect(m.panLeft).toEqual(["KeyA"]);
    expect(m.panDown).toEqual(["KeyS"]);
    expect(m.panRight).toEqual(["KeyD"]);
    expect(m.zoomFit).toEqual(["KeyF"]);
    expect(m.settle).toEqual(["Space"]);
    expect(m.build).toEqual(["KeyB"]);
  });

  it("每个动作都有默认键，且没有重复占用", () => {
    const m = defaultKeyMap();
    const all: string[] = [];
    for (const a of KEY_ACTIONS) {
      expect(m[a.id].length, a.id).toBeGreaterThan(0);
      all.push(...m[a.id]);
    }
    expect(new Set(all).size).toBe(all.length);
  });

  it("matchAction 能按物理键找回动作", () => {
    const m = defaultKeyMap();
    expect(matchAction(m, "KeyW")).toBe("panUp");
    expect(matchAction(m, "KeyF")).toBe("zoomFit");
    expect(matchAction(m, "KeyQ")).toBeNull();
  });
});

describe("键位：读档容错", () => {
  it("缺字段 / 非数组 / 全是保留键 → 回落默认", () => {
    const m = normalizeKeyMap({ panUp: "KeyW", zoomFit: null, settle: ["Escape"] });
    expect(m.panUp).toEqual(["KeyW"]); // 不是数组 → 保留默认
    expect(m.zoomFit).toEqual(["KeyF"]); // 不是数组 → 保留默认
    expect(m.settle).toEqual(["Space"]); // 全是不可绑键 → 保留默认
  });

  it("显式空数组保留为「未绑定」（被别的动作抢走了）", () => {
    const m = normalizeKeyMap({ settle: [] });
    expect(m.settle).toEqual([]);
    expect(matchAction(m, "Space")).toBeNull();
  });

  it("合法自定义值会被采用并去重", () => {
    const m = normalizeKeyMap({ build: ["KeyG", "KeyG"] });
    expect(m.build).toEqual(["KeyG"]);
  });

  it("完全没存过 → 全套默认", () => {
    expect(normalizeKeyMap(undefined)).toEqual(defaultKeyMap());
    expect(normalizeKeyMap(null)).toEqual(defaultKeyMap());
  });

  it("抢键后读档仍然保持「一键一用」", () => {
    const saved = assignKey(defaultKeyMap(), "build", "Space");
    const m = normalizeKeyMap(saved);
    expect(m.build).toEqual(["Space"]);
    expect(m.settle).toEqual([]);
    expect(matchAction(m, "Space")).toBe("build");
  });
});

describe("键位：改键", () => {
  it("把空格改给建造后，结束本日不再占用空格", () => {
    const m = assignKey(defaultKeyMap(), "build", "Space");
    expect(m.build).toEqual(["Space"]);
    expect(m.settle).toEqual([]);
    expect(matchAction(m, "Space")).toBe("build");
  });

  it("清空一个动作后它不再响应任何键", () => {
    const m: KeyMap = clearKey(defaultKeyMap(), "tech");
    expect(m.tech).toEqual([]);
    expect(matchAction(m, "KeyT")).toBeNull();
  });

  it("Esc / Tab / 方向键 / 修饰键不可绑定", () => {
    for (const code of ["Escape", "Tab", "ArrowUp", "ShiftLeft", "ControlRight", "AltLeft", "F11"]) {
      expect(isBindableCode(code), code).toBe(false);
    }
    for (const code of ["KeyW", "Space", "Digit1", "F5", "Comma"]) {
      expect(isBindableCode(code), code).toBe(true);
    }
  });
});

describe("键位：显示名", () => {
  it("字母数字直出，空格转中文", () => {
    expect(keyLabel("KeyW")).toBe("W");
    expect(keyLabel("Digit1")).toBe("1");
    expect(keyLabel("Space")).toBe("空格");
  });

  it("多键动作拼成一行，空绑定显示未绑定", () => {
    const m = defaultKeyMap();
    expect(actionKeyLabel(m, "zoomIn")).toBe("= / 小键盘 +");
    expect(actionKeyLabel(clearKey(m, "labels"), "labels")).toBe("未绑定");
  });
});
