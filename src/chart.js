import { drawLine, fillArea } from "./drawing.js";

const $ = (id) => document.getElementById(id);
const canvas = $("chart");
const stage = $("stage");
const paper = $("paper");
const marker = $("focus-cell");
let current, drawColor, tool, stroke, keyboardCell, renderedDirection;
let zoom = 100;
let cell = 1;
let callbacks;

export function renderCells(target, design, size, lines, cssSize = size) {
  const { grid, colors } = design;
  const w = grid[0].length,
    h = grid.length;
  const table = new Map(colors.map(({ id, hex }) => [id, hex]));
  const width = Math.max(1, Math.round(w * size)),
    height = Math.max(1, Math.round(h * size));
  if (target.width !== width || target.height !== height) {
    target.width = width;
    target.height = height;
  }
  const ctx = target.getContext("2d");
  const column = (x) => Math.round((x * width) / w);
  const row = (y) => Math.round((y * height) / h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      ctx.fillStyle = table.get(grid[y][x]);
      ctx.fillRect(column(x), row(y), column(x + 1) - column(x), row(y + 1) - row(y));
    }
  }
  const pxPerColumn = width / w;
  const pxPerRow = height / h;
  if (!lines || cssSize < 4 || Math.min(pxPerColumn, pxPerRow) < 4) return;
  ctx.fillStyle = "#000";
  const cssThickness = cssSize < 8 ? 1 : 1.5;
  const xThickness = Math.max(1, (cssThickness * pxPerColumn) / cssSize);
  const yThickness = Math.max(1, (cssThickness * pxPerRow) / cssSize);
  for (let x = 1; x < w; x++) {
    ctx.fillRect(Math.round(column(x) - xThickness / 2), 0, xThickness, height);
  }
  for (let y = 1; y < h; y++) {
    ctx.fillRect(0, Math.round(row(y) - yThickness / 2), width, yThickness);
  }
}

function paint() {
  const ratio = Math.min(
    devicePixelRatio || 1,
    3,
    8192 / Math.max(canvas.clientWidth, canvas.clientHeight),
  );
  const lines = $("lines").checked;
  canvas.dataset.gridLines = lines ? "on" : "off";
  renderCells(canvas, current, cell * ratio, lines, cell);
}

export function showChart(design, activeColor, selectedTool) {
  const directionChanged =
    current?.id === design.id && renderedDirection && renderedDirection !== design.firstDirection;
  current = design;
  renderedDirection = design.firstDirection;
  drawColor = activeColor;
  tool = selectedTool;
  canvas.style.cursor = tool === "hand" ? "grab" : "crosshair";
  const width = current.grid[0].length,
    height = current.grid.length;
  const padding = getComputedStyle(paper);
  const horizontalPadding = parseFloat(padding.paddingLeft) + parseFloat(padding.paddingRight);
  const verticalPadding = parseFloat(padding.paddingTop) + parseFloat(padding.paddingBottom);
  const base = Math.min(
    (stage.clientWidth - horizontalPadding) / width,
    (stage.clientHeight - verticalPadding) / height,
    64,
  );
  cell = Math.max(1, Math.floor(((base * zoom) / 100) * 4) / 4);
  canvas.style.width = width * cell + "px";
  canvas.style.height = height * cell + "px";
  paint();
  const ticks = $("ticks");
  ticks.replaceChildren();
  function label(number, left, top) {
    const span = document.createElement("span");
    span.textContent = number;
    span.style.left = left + "px";
    span.style.top = top + "px";
    ticks.append(span);
  }
  const step = cell >= 6 ? 5 : cell >= 3 ? 10 : 25;
  const left = canvas.offsetLeft,
    top = canvas.offsetTop;
  const rowStart = $("row-start");
  if (rowStart) {
    const rtl = current.firstDirection === "rtl";
    rowStart.dataset.direction = rtl ? "rtl" : "ltr";
    const labelWidth = rowStart.offsetWidth;
    const labelLeft = Math.max(
      4,
      Math.min(rtl ? left + width * cell - labelWidth : left, paper.clientWidth - labelWidth - 4),
    );
    const labelTop = top + height * cell + 4;
    rowStart.style.left = (rtl ? labelLeft + labelWidth : labelLeft) + "px";
    rowStart.style.top = labelTop + "px";
    rowStart.style.transform = rtl ? "translateX(-100%)" : "";
    if (directionChanged && zoom !== 100) {
      stage.scrollLeft = rtl ? labelLeft + labelWidth + 8 - stage.clientWidth : labelLeft - 8;
      stage.scrollTop = labelTop + rowStart.offsetHeight + 8 - stage.clientHeight;
    }
  }
  for (let x = 1; x <= width; x++) {
    if (x === 1 || x % step === 0) label(x, left + (x - 0.5) * cell, top - 16);
  }
  for (let y = 1; y <= height; y++) {
    if (y === 1 || y % step === 0) label(y, left - 17, top + (height - y + 0.5) * cell);
  }
  $("zoom").value = zoom + "%";
  $("minus").disabled = zoom <= 50;
  $("plus").disabled = zoom >= 500;
  mark(null);
}

export function setZoom(value = 100) {
  const previous = cell;
  const cx = (stage.scrollLeft + stage.clientWidth / 2 - canvas.offsetLeft) / previous;
  const cy = (stage.scrollTop + stage.clientHeight / 2 - canvas.offsetTop) / previous;
  zoom = value;
  showChart(current, drawColor, tool);
  stage.scrollLeft = value === 100 ? 0 : canvas.offsetLeft + cx * cell - stage.clientWidth / 2;
  stage.scrollTop = value === 100 ? 0 : canvas.offsetTop + cy * cell - stage.clientHeight / 2;
}

function point(event) {
  const box = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - box.left) / cell);
  const y = Math.floor((event.clientY - box.top) / cell);
  return current.grid[y]?.[x] ? { x, y } : null;
}

function mark(pos) {
  marker.style.display = pos && tool !== "hand" ? "block" : "none";
  if (!pos) return;
  marker.style.left = canvas.offsetLeft + pos.x * cell + "px";
  marker.style.top = canvas.offsetTop + pos.y * cell + "px";
  marker.style.width = marker.style.height = cell + "px";
}

function start(pos, event) {
  if (!pos) return;
  if (tool === "pick") return callbacks.pick(current.grid[pos.y][pos.x]);
  if (tool === "hand") {
    if (event)
      stroke = { pan: true, x: event.clientX + stage.scrollLeft, y: event.clientY + stage.scrollTop };
    return;
  }
  stroke = { before: structuredClone(current), last: pos, changed: false };
  move(pos);
}

function move(pos) {
  if (!stroke || stroke.pan || !pos) return;
  const id = tool === "eraser" ? current.colors[0].id : drawColor;
  const changed =
    tool === "fill"
      ? fillArea(current.grid, pos.x, pos.y, id)
      : drawLine(current.grid, stroke.last.x, stroke.last.y, pos.x, pos.y, id);
  stroke.last = pos;
  if (changed) {
    stroke.changed = true;
    paint();
  }
  if (tool === "fill") finish();
}

function finish() {
  const completed = stroke;
  stroke = null;
  if (completed?.changed) callbacks.commit(completed.before);
}

export function initChart(handlers) {
  callbacks = handlers;
  $("minus").onclick = () => setZoom(zoom - 25);
  $("plus").onclick = () => setZoom(zoom + 25);
  $("fit").onclick = () => setZoom();
  $("lines").onchange = paint;
  new ResizeObserver(() => showChart(current, drawColor, tool)).observe(stage);
  canvas.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    keyboardCell = point(event);
    start(keyboardCell, event);
  };
  canvas.onpointermove = (event) => {
    if (!event.isPrimary) return;
    if (stroke?.pan) {
      stage.scrollTo(stroke.x - event.clientX, stroke.y - event.clientY);
      return;
    }
    const pos = point(event);
    mark(pos);
    move(pos);
  };
  canvas.onpointerleave = canvas.onblur = () => mark(null);
  canvas.onlostpointercapture = finish;
  window.addEventListener("pagehide", finish);
  canvas.onkeydown = (event) => {
    const offsets = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      " ": [0, 0],
    };
    const offset = offsets[event.key];
    if (!offset) return;
    event.preventDefault();
    const { x, y } = keyboardCell ?? { x: 0, y: current.grid.length - 1 };
    keyboardCell = {
      x: Math.max(0, Math.min(current.grid[0].length - 1, x + offset[0])),
      y: Math.max(0, Math.min(current.grid.length - 1, y + offset[1])),
    };
    if (event.key === " ") {
      start(keyboardCell);
      finish();
    }
    mark(keyboardCell);
    marker.scrollIntoView({ block: "nearest", inline: "nearest" });
  };
}
