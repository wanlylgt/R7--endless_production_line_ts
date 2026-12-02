// 键位绑定：动作表 + 默认键 + 归一化 / 冲突处理 / 显示名。
// 用 KeyboardEvent.code（物理键位），所以 A/W/S/D 在任何输入法、大小写下都一样。
// 方向键固定用于平移地图，不参与绑定（避免和自定义键打架）。
import { isEn } from "../i18n";

export type KeyAction =
  | "panUp"
  | "panLeft"
  | "panDown"
  | "panRight"
  | "zoomIn"
  | "zoomOut"
  | "zoomFit"
  | "build"
  | "upgrade"
  | "demolish"
  | "settle"
  | "tech"
  | "menu"
  | "labels";

export type KeyMap = Record<KeyAction, string[]>;

export interface KeyActionDef {
  id: KeyAction;
  /** 中文源文，渲染时过 L() 翻译。 */
  label: string;
  def: string[];
}

/** 设置面板按这个顺序列出，方向类在前，语义类在后。 */
export const KEY_ACTIONS: readonly KeyActionDef[] = [
  { id: "panUp", label: "上移地图", def: ["KeyW"] },
  { id: "panLeft", label: "左移地图", def: ["KeyA"] },
  { id: "panDown", label: "下移地图", def: ["KeyS"] },
  { id: "panRight", label: "右移地图", def: ["KeyD"] },
  { id: "zoomIn", label: "放大", def: ["Equal", "NumpadAdd"] },
  { id: "zoomOut", label: "缩小", def: ["Minus", "NumpadSubtract"] },
  { id: "zoomFit", label: "全图", def: ["KeyF"] },
  { id: "build", label: "建造", def: ["KeyB"] },
  { id: "upgrade", label: "升级", def: ["KeyU"] },
  { id: "demolish", label: "拆除", def: ["KeyX"] },
  { id: "settle", label: "结束本日", def: ["Space"] },
  { id: "tech", label: "科技树", def: ["KeyT"] },
  { id: "menu", label: "菜单", def: ["KeyM"] },
  { id: "labels", label: "区域名称", def: ["KeyL"] }
];

export const PAN_ACTIONS: readonly KeyAction[] = ["panUp", "panLeft", "panDown", "panRight"];

/** 固定占用、不可绑定：Esc 关层、Tab 走焦点、方向键平移、修饰键、F11 全屏。 */
const RESERVED: ReadonlySet<string> = new Set([
  "Escape", "Tab", "F11",
  "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight",
  "AltLeft", "AltRight", "MetaLeft", "MetaRight", "CapsLock",
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"
]);

export function isBindableCode(code: string): boolean {
  if (!code) return false;
  if (RESERVED.has(code)) return false;
  // 纯修饰键已经是 false；这里再挡住「未知」与空码。
  return code !== "Unidentified";
}

export function defaultKeyMap(): KeyMap {
  const map = {} as KeyMap;
  for (const a of KEY_ACTIONS) map[a.id] = [...a.def];
  return map;
}

/** 读档用：缺字段回落默认；显式空数组代表「被别的动作抢走了」，保持未绑定；
 *  非空但全是非法键（早期版本/手改存档）同样回落默认，避免静默失去按键。 */
export function normalizeKeyMap(raw: unknown): KeyMap {
  const base = defaultKeyMap();
  if (!raw || typeof raw !== "object") return base;
  const src = raw as Record<string, unknown>;
  for (const a of KEY_ACTIONS) {
    const v = src[a.id];
    if (!Array.isArray(v)) continue;
    if (!v.length) {
      base[a.id] = [];
      continue;
    }
    const codes = v.filter((c): c is string => typeof c === "string" && isBindableCode(c));
    if (codes.length) base[a.id] = Array.from(new Set(codes));
  }
  return base;
}

export function matchAction(map: KeyMap, code: string): KeyAction | null {
  if (!code) return null;
  for (const a of KEY_ACTIONS) {
    if (map[a.id].indexOf(code) >= 0) return a.id;
  }
  return null;
}

/** 把 code 绑到 action：先从其它动作上摘掉，保证一键一用。 */
export function assignKey(map: KeyMap, action: KeyAction, code: string): KeyMap {
  const next = {} as KeyMap;
  for (const a of KEY_ACTIONS) {
    next[a.id] = a.id === action ? [code] : map[a.id].filter(c => c !== code);
  }
  return next;
}

export function clearKey(map: KeyMap, action: KeyAction): KeyMap {
  const next = {} as KeyMap;
  for (const a of KEY_ACTIONS) next[a.id] = a.id === action ? [] : [...map[a.id]];
  return next;
}

const ZH_KEY_NAMES: Record<string, string> = {
  Space: "空格",
  Enter: "回车",
  NumpadEnter: "回车",
  Backspace: "退格",
  Minus: "-",
  Equal: "=",
  NumpadAdd: "小键盘 +",
  NumpadSubtract: "小键盘 -",
  NumpadMultiply: "小键盘 *",
  NumpadDivide: "小键盘 /",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Semicolon: ";",
  Quote: "'",
  Backquote: "`",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Delete: "Del",
  Insert: "Ins",
  Home: "Home",
  End: "End",
  PageUp: "PgUp",
  PageDown: "PgDn"
};

/** 键帽上显示的名字：字母数字直出，符号与特殊键转成人话。 */
export function keyLabel(code: string): string {
  if (!code) return "—";
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^Numpad[0-9]$/.test(code)) return (isEn() ? "Num " : "小键盘 ") + code.slice(6);
  if (/^F([1-9]|1[0-2])$/.test(code)) return code;
  const zh = ZH_KEY_NAMES[code];
  if (zh) {
    if (isEn()) {
      const en: Record<string, string> = {
        "空格": "Space", "回车": "Enter", "退格": "Backspace",
        "小键盘 +": "Num +", "小键盘 -": "Num -", "小键盘 *": "Num *", "小键盘 /": "Num /"
      };
      return en[zh] || zh;
    }
    return zh;
  }
  return code;
}

/** 一个动作的键帽文案：多键用 / 连接，空绑定显示「未绑定」。 */
export function actionKeyLabel(map: KeyMap, action: KeyAction): string {
  const codes = map[action] || [];
  if (!codes.length) return isEn() ? "Unbound" : "未绑定";
  return codes.map(keyLabel).join(" / ");
}
