// 阶段 4：Canvas 地图（视口裁剪 / 缩放 / 平移 / 点选），不再为每个地块生成 DOM 节点。
// 渲染层只读 state，不改规则；地块交互通过回调交给上层。
import type { GameState } from "../core/state";
import type { Config } from "../core/config";
import { getTile, cellId } from "../core/tile";
import { facilityDef } from "../core/defs";
import { assetUrl } from "./assets";
import { placeName } from "../i18n";

export interface VisibleRange {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** 纯函数：给定相机与视口，算出需要绘制的格子范围（含边界，已裁剪到地图内）。 */
export function visibleRange(
  camX: number,
  camY: number,
  zoom: number,
  viewW: number,
  viewH: number,
  cell: number,
  cols: number,
  rows: number
): VisibleRange {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const x0 = clamp(Math.floor(camX / cell), 0, cols - 1);
  const y0 = clamp(Math.floor(camY / cell), 0, rows - 1);
  const x1 = clamp(Math.ceil((camX + viewW / zoom) / cell) - 1, 0, cols - 1);
  const y1 = clamp(Math.ceil((camY + viewH / zoom) / cell) - 1, 0, rows - 1);
  return { x0, x1, y0, y1 };
}

export interface MapStats {
  visibleCells: number;
  totalCells: number;
  zoom: number;
}

/**
 * 汇总地块所有属性修正，得到净增减（>0 增益，<0 减益，0 无属性）。
 * 用于在地块上画 +/− 角标；不改任何规则。
 */
export function modifierNet(mods: Record<string, { flat?: Record<string, number> }> | undefined): number {
  if (!mods) return 0;
  let net = 0;
  for (const key of Object.keys(mods)) {
    const flat = mods[key] ? mods[key].flat : undefined;
    if (!flat) continue;
    for (const res of Object.keys(flat)) {
      const v = flat[res];
      if (typeof v === "number") net += v;
    }
  }
  return net;
}

export interface MapCallbacks {
  onSelect: (cellId: string | null) => void;
  /** 拖动已建设施到某格时，静默判断是否可放置（决定绿/红高亮）。 */
  canPlaceFacility?: (fromId: string, toId: string) => boolean;
  /** 松手落点：toId 为 null 表示拖到了手牌区（取回手牌）。 */
  onFacilityDrop?: (fromId: string, toId: string | null) => void;
  /** 拖动过程中的落区提示：map / hand / none，valid 表示当前能否放下。 */
  onFacilityDragHover?: (zone: "map" | "hand" | "none", valid: boolean) => void;
  /** 指针坐标是否落在手牌收纳区（由 App 判断 DOM 命中的是手牌面板）。 */
  isOverHandZone?: (clientX: number, clientY: number) => boolean;
}

export class MapView {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private config: Config;
  private state: GameState | null = null;
  private camX = 0;
  private camY = 0;
  private zoom = 0.7;
  private viewW = 0;
  private viewH = 0;
  private selected: string | null = null;
  private hover: string | null = null;
  private labels = true;
  private raf = 0;
  private dragging = false;
  private moved = false;
  private lastX = 0;
  private lastY = 0;
  /** 正在被拖动的已建设施（格子 id）；null = 没在拖设施。 */
  private dragFacilityId: string | null = null;
  /** 拖动时指针下方的目标格。 */
  private dropCell: string | null = null;
  private dropValid = false;
  private overHand = false;
  private images: Record<string, HTMLImageElement> = {};
  private initialized = false;
  private callbacks: MapCallbacks;
  private ro: ResizeObserver | null = null;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, config: Config, callbacks: MapCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D 不可用");
    this.ctx = ctx;
    this.config = config;
    this.callbacks = callbacks;
    this.preloadImages();
    this.bind();
    if (typeof ResizeObserver !== "undefined") {
      this.ro = new ResizeObserver(() => { this.resize(); });
      this.ro.observe(canvas);
    }
    this.resize();
  }

  /** 切换语言时替换渲染用配置（地名等已译），下一次 draw 生效。 */
  setConfig(config: Config): void {
    this.config = config;
  }

  private preloadImages(): void {
    const keys = ["t_forest", "t_stoneOre", "t_ironOre", "t_coalOre", "t_farmland", "t_clayOre", "t_sandOre", "t_empty"];
    // 建筑贴图 f_<facilityKey>：按配置动态载入，新增设施无需改这里
    const facKeys = Object.keys((this.config.facilities || {}) as Record<string, unknown>);
    facKeys.forEach(k => keys.push("f_" + k));
    keys.forEach(k => {
      const url = assetUrl(k);
      if (!url) return;
      const img = new Image();
      img.src = url;
      this.images[k] = img;
    });
  }

  setState(state: GameState): void {
    const wasInit = this.initialized;
    this.state = state;
    this.selected = state.selectedCellId;
    this.labels = state.showRegionLabels;
    if (!wasInit) {
      this.zoom = Math.max(0.15, Math.min(2.5, state.mapZoom || this.config.map.defaultZoom));
      this.centerOn(state.map.spawn.x * state.map.cellSize + state.map.cellSize / 2,
        state.map.spawn.y * state.map.cellSize + state.map.cellSize / 2);
      this.initialized = true;
    }
    this.zoom = Math.max(0.15, Math.min(2.5, state.mapZoom || this.zoom));
    this.invalidate();
  }

  setLabels(show: boolean): void {
    this.labels = show;
    this.invalidate();
  }

  getZoom(): number {
    return this.zoom;
  }

  getLabels(): boolean {
    return this.labels;
  }

  stats(): MapStats {
    if (!this.state) return { visibleCells: 0, totalCells: 0, zoom: this.zoom };
    const total = this.state.map.width * this.state.map.height;
    const cell = this.state.map.cellSize;
    const r = visibleRange(this.camX, this.camY, this.zoom, this.viewW, this.viewH, cell, this.state.map.width, this.state.map.height);
    return { visibleCells: (r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1), totalCells: total, zoom: this.zoom };
  }

  zoomTo(z: number): void {
    if (!this.state) return;
    this.zoom = Math.max(0.15, Math.min(2.5, z));
    if (this.state) this.state.mapZoom = this.zoom;
    this.clampCamera();
    this.invalidate();
  }

  zoomBy(factor: number, screenX?: number, screenY?: number): void {
    if (!this.state) return;
    const sx = screenX === undefined ? this.viewW / 2 : screenX;
    const sy = screenY === undefined ? this.viewH / 2 : screenY;
    const worldX = this.camX + sx / this.zoom;
    const worldY = this.camY + sy / this.zoom;
    const next = Math.max(0.15, Math.min(2.5, this.zoom * factor));
    this.zoom = next;
    this.camX = worldX - sx / next;
    this.camY = worldY - sy / next;
    if (this.state) this.state.mapZoom = next;
    this.clampCamera();
    this.invalidate();
  }

  zoomFit(): void {
    if (!this.state) return;
    const cell = this.state.map.cellSize;
    const worldW = this.state.map.width * cell;
    const worldH = this.state.map.height * cell;
    this.zoom = Math.max(0.15, Math.min(2.5, Math.min(this.viewW / worldW, this.viewH / worldH) * 0.98));
    this.camX = (worldW - this.viewW / this.zoom) / 2;
    this.camY = (worldH - this.viewH / this.zoom) / 2;
    if (this.state) this.state.mapZoom = this.zoom;
    this.clampCamera();
    this.invalidate();
  }

  centerOn(x: number, y: number): void {
    this.camX = x - this.viewW / this.zoom / 2;
    this.camY = y - this.viewH / this.zoom / 2;
    this.clampCamera();
    this.invalidate();
  }

  /** 键盘平移：按屏幕像素移动相机（正值 = 视野向右/向下）。 */
  panBy(dxScreen: number, dyScreen: number): void {
    if (!this.state) return;
    if (!dxScreen && !dyScreen) return;
    this.camX += dxScreen / this.zoom;
    this.camY += dyScreen / this.zoom;
    this.clampCamera();
    this.invalidate();
  }

  /** 供拖拽落点使用：屏幕坐标 → 格子 id（超出地图返回 null）。 */
  cellAt(clientX: number, clientY: number): string | null {
    return this.pick(clientX, clientY);
  }

  centerOnCell(id: string): void {    if (!this.state) return;
    const t = getTile(this.state, id);
    if (!t) return;
    const cell = this.state.map.cellSize;
    this.centerOn(t.x * cell + cell / 2, t.y * cell + cell / 2);
  }

  invalidate(): void {
    if (this.disposed || this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.draw();
    });
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.viewW = Math.max(1, Math.round(rect.width));
    this.viewH = Math.max(1, Math.round(rect.height));
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!this.initialized && this.state) {
      this.centerOn(this.state.map.spawn.x * this.state.map.cellSize, this.state.map.spawn.y * this.state.map.cellSize);
      this.initialized = true;
    }
    this.clampCamera();
    this.invalidate();
  }

  private clampCamera(): void {
    if (!this.state) return;
    const cell = this.state.map.cellSize;
    const worldW = this.state.map.width * cell;
    const worldH = this.state.map.height * cell;
    // 缩放到地图比视口还小时，把地图居中（此时允许相机为负值，否则会被钉在左上角）。
    const viewWorldW = this.viewW / this.zoom;
    const viewWorldH = this.viewH / this.zoom;
    if (worldW <= viewWorldW) {
      this.camX = -(viewWorldW - worldW) / 2;
    } else {
      const maxX = worldW - viewWorldW;
      this.camX = Math.max(0, Math.min(maxX, this.camX));
    }
    if (worldH <= viewWorldH) {
      this.camY = -(viewWorldH - worldH) / 2;
    } else {
      const maxY = worldH - viewWorldH;
      this.camY = Math.max(0, Math.min(maxY, this.camY));
    }
  }

  private draw(): void {
    const state = this.state;
    if (!state) return;
    const ctx = this.ctx;
    const cell = state.map.cellSize;
    const zoom = this.zoom;
    ctx.setTransform(window.devicePixelRatio || 1, 0, 0, window.devicePixelRatio || 1, 0, 0);
    ctx.clearRect(0, 0, this.viewW, this.viewH);
    ctx.fillStyle = "#0b1220";
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const range = visibleRange(this.camX, this.camY, zoom, this.viewW, this.viewH, cell, state.map.width, state.map.height);
    const screenX = (wx: number) => (wx - this.camX) * zoom;
    const screenY = (wy: number) => (wy - this.camY) * zoom;
    const size = cell * zoom;

    // 地块
    for (let y = range.y0; y <= range.y1; y++) {
      for (let x = range.x0; x <= range.x1; x++) {
        const id = cellId(x, y);
        const tile = getTile(state, id);
        if (!tile) continue;
        const sx = screenX(x * cell);
        const sy = screenY(y * cell);
        const meta = (this.config.tileTypes as unknown as Record<string, { color: string; img?: string }>)[tile.type];
        ctx.fillStyle = meta ? meta.color : "#334155";
        ctx.fillRect(sx, sy, size + 1, size + 1);
        const imgKey = meta && meta.img;
        const img = imgKey ? this.images[imgKey] : undefined;
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.globalAlpha = 0.92;
          ctx.drawImage(img, sx, sy, size + 1, size + 1);
          ctx.globalAlpha = 1;
        }
        if (!tile.unlocked) {
          ctx.fillStyle = "rgba(4,10,20,0.62)";
          ctx.fillRect(sx, sy, size + 1, size + 1);
        }
        if (tile.facility) {
          const def = facilityDef(this.config, tile.facility.key);
          const fac = tile.facility as unknown as { key: string; union?: number; level?: number; disabledOnDay?: number | null };
          const disabled = fac.disabledOnDay !== undefined && fac.disabledOnDay !== null;
          const sprite = this.images["f_" + fac.key];
          const hasSprite = !!sprite && sprite.complete && sprite.naturalWidth > 0 && size >= 14;
          if (hasSprite) {
            // 建筑贴图：底边对齐格子，向上溢出覆盖上一行（按 y 升序绘制即为正确遮挡）
            const w = size * 1.16;
            const h = w;
            const ox = sx - (w - size) / 2;
            const oy = sy + size - h;
            ctx.save();
            if (disabled) ctx.globalAlpha = 0.42;
            ctx.drawImage(sprite as HTMLImageElement, ox, oy, w, h);
            ctx.restore();
            if (disabled) {
              // 停工：整体压暗 + 右上角红色感叹号
              ctx.fillStyle = "rgba(10,14,24,0.38)";
              ctx.fillRect(sx, sy, size + 1, size + 1);
              const br = Math.max(5, size * 0.16);
              const bx = sx + size - br - 1.5;
              const by = sy + br + 1.5;
              ctx.beginPath();
              ctx.arc(bx, by, br, 0, Math.PI * 2);
              ctx.fillStyle = "#ef4444";
              ctx.fill();
              ctx.fillStyle = "#fff";
              ctx.font = "700 " + Math.round(br * 1.5) + 'px "Microsoft YaHei", sans-serif';
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText("!", bx, by + br * 0.06);
            }
          } else {
            const pad = Math.max(2, size * 0.1);
            ctx.fillStyle = def && def.color ? def.color : "#f59e0b";
            ctx.globalAlpha = disabled ? 0.45 : 0.9;
            ctx.beginPath();
            const r = Math.max(2, size * 0.12);
            ctx.roundRect(sx + pad, sy + pad, Math.max(1, size - pad * 2), Math.max(1, size - pad * 2), r);
            ctx.fill();
            ctx.globalAlpha = 1;
            if (size >= 18) {
              ctx.fillStyle = "#fff";
              ctx.font = "600 " + Math.max(8, Math.min(18, size * 0.32)) + 'px "Microsoft YaHei", sans-serif';
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              const mark = def && def.mark ? def.mark : (def ? def.name.slice(0, 1) : "?");
              ctx.fillText(mark, sx + size / 2, sy + size / 2);
            }
          }
          // 联合体：金边标识（联合体细金边 / 托拉斯粗金边）
          if (fac.union && size >= 12) {
            ctx.strokeStyle = fac.union === 2 ? "#fbbf24" : "#fde68a";
            ctx.lineWidth = fac.union === 2 ? Math.max(2, size * 0.07) : Math.max(1, size * 0.035);
            ctx.strokeRect(sx + ctx.lineWidth / 2, sy + ctx.lineWidth / 2, size - ctx.lineWidth, size - ctx.lineWidth);
          }
          // 等级角标：L2 起显示罗马数字
          const lvl = fac.level ?? 1;
          if (lvl > 1 && size >= 30) {
            const label = lvl >= 4 ? "IV" : lvl === 3 ? "III" : "II";
            const bh = Math.max(9, Math.min(15, size * 0.22));
            const bw = bh * (label.length * 0.62 + 0.5);
            ctx.fillStyle = "rgba(15,23,42,0.82)";
            ctx.beginPath();
            ctx.roundRect(sx + 1.5, sy + 1.5, bw, bh, 3);
            ctx.fill();
            ctx.fillStyle = "#fde68a";
            ctx.font = "700 " + Math.round(bh * 0.72) + 'px "Microsoft YaHei", sans-serif';
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(label, sx + 1.5 + bw / 2, sy + 1.5 + bh / 2 + 0.5);
          }
        }
        // 网格线
        if (zoom >= 0.35) {
          ctx.strokeStyle = "rgba(15,23,42,0.35)";
          ctx.lineWidth = 1;
          ctx.strokeRect(sx + 0.5, sy + 0.5, size, size);
        }
        // 地块属性标记：+ 增益 / − 减益（未踏勘地块半透明，仍可预览）
        if (size >= 12) {
          const net = modifierNet(tile.modifiers as Record<string, { flat?: Record<string, number> }>);
          if (net !== 0) {
            const r = Math.max(3.5, Math.min(9, size * 0.19));
            const bx = sx + r + 2;
            const by = sy + r + 2;
            ctx.globalAlpha = tile.unlocked ? 1 : 0.5;
            ctx.beginPath();
            ctx.arc(bx, by, r, 0, Math.PI * 2);
            ctx.fillStyle = net > 0 ? "rgba(22,163,74,0.95)" : "rgba(220,38,38,0.95)";
            ctx.fill();
            ctx.strokeStyle = "rgba(255,255,255,0.5)";
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = "#fff";
            ctx.font = "800 " + Math.max(7, Math.min(15, size * 0.32)) + 'px "Microsoft YaHei", sans-serif';
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(net > 0 ? "+" : "−", bx, by + 0.5);
            ctx.globalAlpha = 1;
          }
        }
      }
    }

    // 区域名（只画当前可视区域内的区域中心）
    if (this.labels && zoom >= 0.45) {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      state.map.regions.forEach(region => {
        if (region.type === "ocean") return;
        const wx = region.cx * cell + cell / 2;
        const wy = region.cy * cell + cell / 2;
        const sx = screenX(wx);
        const sy = screenY(wy);
        if (sx < -80 || sy < -20 || sx > this.viewW + 80 || sy > this.viewH + 20) return;
        const locked = state.unlockedRegions.indexOf(region.id) < 0;
        const text = placeName(region.name);
        ctx.font = "600 12px \"Microsoft YaHei\", sans-serif";
        const tw = ctx.measureText(text).width;
        const lockW = locked ? 13 : 0;
        const boxW = tw + 12 + lockW;
        const left = sx - boxW / 2;
        ctx.fillStyle = locked ? "rgba(8,16,30,0.9)" : "rgba(6,12,24,0.72)";
        ctx.beginPath();
        ctx.roundRect(left, sy - 10, boxW, 20, 6);
        ctx.fill();
        if (locked) {
          // 未踏勘：虚线边框 + 锁图标，把区域名"封"起来
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = "rgba(148,163,184,0.5)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(left + 0.5, sy - 9.5, boxW - 1, 19, 6);
          ctx.stroke();
          ctx.setLineDash([]);
          this.drawLock(left + 7.5, sy);
        }
        ctx.fillStyle = locked ? "#94a3b8" : "#f8fafc";
        ctx.fillText(text, left + lockW + 6 + tw / 2, sy);
      });
    }

    // 选中 / 悬停
    const ring = (id: string | null, color: string, width: number) => {
      if (!id) return;
      const t = getTile(state, id);
      if (!t) return;
      const sx = screenX(t.x * cell);
      const sy = screenY(t.y * cell);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.strokeRect(sx + 1, sy + 1, size - 2, size - 2);
    };
    if (zoom < 0.35) {
      ctx.strokeStyle = "rgba(148,163,184,0.15)";
      ctx.lineWidth = 1;
      ctx.strokeRect(0, 0, this.viewW, this.viewH);
    }
    ring(this.hover, "rgba(255,255,255,0.55)", 1.5);
    ring(this.selected, "#fbbf24", 2.5);
    // 搬家拖动：源格金色、目标格绿/红
    if (this.dragFacilityId) {
      ring(this.dragFacilityId, "#fbbf24", 3);
      if (this.dropCell) ring(this.dropCell, this.dropValid ? "rgba(74,222,128,0.95)" : "rgba(248,113,113,0.95)", 3);
    }

    // 边缘渐隐，提示可平移
    const grad = ctx.createLinearGradient(0, this.viewH - 28, 0, this.viewH);
    grad.addColorStop(0, "rgba(11,18,32,0)");
    grad.addColorStop(1, "rgba(11,18,32,0.65)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, this.viewH - 28, this.viewW, 28);
  }

  /** 在 (cx, cy) 画一个小挂锁（约 10×10），用于"未踏勘"区域名的封条。 */
  private drawLock(cx: number, cy: number): void {
    const ctx = this.ctx;
    const w = 8.5;
    const bodyH = 6;
    const bodyTop = cy - 1.2;
    ctx.save();
    // 锁梁
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, bodyTop, w * 0.26, Math.PI, 0);
    ctx.stroke();
    // 锁体
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, bodyTop, w, bodyH, 1.5);
    ctx.fill();
    // 锁孔
    ctx.fillStyle = "#0b1220";
    ctx.beginPath();
    ctx.arc(cx, bodyTop + bodyH * 0.42, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private pick(clientX: number, clientY: number): string | null {
    if (!this.state) return null;
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cell = this.state.map.cellSize;
    const wx = this.camX + sx / this.zoom;
    const wy = this.camY + sy / this.zoom;
    const x = Math.floor(wx / cell);
    const y = Math.floor(wy / cell);
    if (x < 0 || y < 0 || x >= this.state.map.width || y >= this.state.map.height) return null;
    return cellId(x, y);
  }

  private bind(): void {
    const c = this.canvas;
    c.addEventListener("pointerdown", this.onDown);
    c.addEventListener("pointermove", this.onMove);
    c.addEventListener("pointerup", this.onUp);
    c.addEventListener("pointerleave", this.onLeave);
    c.addEventListener("wheel", this.onWheel, { passive: false });
    c.addEventListener("contextmenu", this.onContext);
  }

  private onDown = (e: PointerEvent): void => {
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* 合成事件/失效指针可忽略 */ }
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.moved = false;
    // 左键按在已有设施上 → 进入「拖动搬家」模式，不平移地图
    const id = e.button === 0 ? this.pick(e.clientX, e.clientY) : null;
    const movable = !!id && !!this.state && !!this.state.facilities[id] &&
      this.state.phase === "day" && !this.state.gameOver && !this.state.buildModeCardId;
    if (id && movable) {
      this.dragFacilityId = id;
      this.dropCell = null;
      this.dropValid = false;
      this.overHand = false;
      this.dragging = false;
      this.canvas.style.cursor = "grabbing";
      return;
    }
    this.dragging = true;
    this.canvas.style.cursor = "grabbing";
  };

  private onMove = (e: PointerEvent): void => {
    if (this.dragFacilityId) {
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) this.moved = true;
      if (!this.moved) return;
      const overHand = this.callbacks.isOverHandZone ? this.callbacks.isOverHandZone(e.clientX, e.clientY) : false;
      const target = overHand ? null : this.pick(e.clientX, e.clientY);
      const valid = !overHand && !!target && target !== this.dragFacilityId &&
        !!this.callbacks.canPlaceFacility && this.callbacks.canPlaceFacility(this.dragFacilityId, target);
      const zone: "map" | "hand" | "none" = overHand ? "hand" : (target ? "map" : "none");
      if (target !== this.dropCell || valid !== this.dropValid || overHand !== this.overHand) {
        this.dropCell = target;
        this.dropValid = valid;
        this.overHand = overHand;
        this.invalidate();
      }
      if (this.callbacks.onFacilityDragHover) this.callbacks.onFacilityDragHover(zone, valid || overHand);
      this.canvas.style.cursor = overHand ? "copy" : "grabbing";
      return;
    }
    if (this.dragging) {
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      if (Math.abs(dx) + Math.abs(dy) > 2) this.moved = true;
      this.camX -= dx / this.zoom;
      this.camY -= dy / this.zoom;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.clampCamera();
      this.invalidate();
      return;
    }
    const id = this.pick(e.clientX, e.clientY);
    if (id !== this.hover) {
      this.hover = id;
      this.canvas.style.cursor = id ? "pointer" : "default";
      this.invalidate();
    }
  };

  private onUp = (e: PointerEvent): void => {
    if (this.dragFacilityId) {
      const from = this.dragFacilityId;
      const wasMoved = this.moved;
      const overHand = this.overHand;
      const target = overHand ? null : this.pick(e.clientX, e.clientY);
      const valid = wasMoved && (overHand || (!!target && target !== from &&
        !!this.callbacks.canPlaceFacility && this.callbacks.canPlaceFacility(from, target)));
      this.dragFacilityId = null;
      this.dropCell = null;
      this.dropValid = false;
      this.overHand = false;
      this.moved = false;
      this.canvas.style.cursor = "default";
      if (this.callbacks.onFacilityDragHover) this.callbacks.onFacilityDragHover("none", false);
      this.invalidate();
      if (wasMoved) {
        if (valid) this.callbacks.onFacilityDrop?.(from, target);
        return;
      }
      // 没有拖动 → 等同于单击选中
      this.selected = from;
      if (this.state) this.state.selectedCellId = from;
      this.callbacks.onSelect(from);
      return;
    }
    const wasDragging = this.dragging;
    this.dragging = false;
    this.canvas.style.cursor = "default";
    if (wasDragging && !this.moved) {
      const id = this.pick(e.clientX, e.clientY);
      this.selected = id;
      if (this.state) this.state.selectedCellId = id;
      this.callbacks.onSelect(id);
      this.invalidate();
    }
  };

  private onLeave = (): void => {
    this.hover = null;
    this.invalidate();
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    this.zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - rect.left, e.clientY - rect.top);
  };

  private onContext = (e: MouseEvent): void => {
    e.preventDefault();
  };

  dispose(): void {
    this.disposed = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.ro) this.ro.disconnect();
    const c = this.canvas;
    c.removeEventListener("pointerdown", this.onDown);
    c.removeEventListener("pointermove", this.onMove);
    c.removeEventListener("pointerup", this.onUp);
    c.removeEventListener("pointerleave", this.onLeave);
    c.removeEventListener("wheel", this.onWheel);
    c.removeEventListener("contextmenu", this.onContext);
  }
}
