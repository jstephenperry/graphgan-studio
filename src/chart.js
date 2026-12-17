import { drawLine, fillArea } from "./drawing.js";

const $ = (id) => document.getElementById(id);
const canvas = $("chart");
const stage = $("stage");
const paper = $("paper");
const marker = $("focus-cell");
let current, drawColor, tool, stroke, keyboardCell;
let zoom = 100;
let cell = 1;
let callbacks;

export function renderCells(target, design, size, lines) {
  const { grid, colors } = design;
  const w = grid[0].length,
    h = grid.length;
  const table = new Map(colors.map(({ id, hex }) => [id, hex]));
  const width = Math.round(w * size),
    height = Math.round(h * size);
  if (target.width !== width || target.height !== height) {
    target.width = width;
    target.height = height;
  }
  const ctx = target.getContext("2d");
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      ctx.fillStyle = table.get(grid[y][x]);
      ctx.fillRect(Math.round(x * size), Math.round(y * size), Math.ceil(size), Math.ceil(size));
    }
  }
  if (!lines) return;
  ctx.fillStyle = "rgba(40,26,67,.16)";
  const thickness = Math.max(1, Math.round(devicePixelRatio * 0.7));
  for (let x = 1; x < w; x++) ctx.fillRect(Math.round(x * size), 0, thickness, height);
  for (let y = 1; y < h; y++) ctx.fillRect(0, Math.round(y * size), width, thickness);
}

function paint() {
  const ratio = Math.min(
    devicePixelRatio || 1,
    3,
    8192 / Math.max(canvas.clientWidth, canvas.clientHeight),
  );
  renderCells(canvas, current, cell * ratio, $("lines").checked && cell >= 4);
}

export function showChart(design, activeColor, selectedTool) {
  current = design;
  drawColor = activeColor;
  tool = selectedTool;
  canvas.style.cursor = tool === "hand" ? "grab" : "crosshair";
  const width = current.grid[0].length,
    height = current.grid.length;
  const padding = parseFloat(getComputedStyle(paper).paddingLeft);
  const base = Math.min(
    (stage.clientWidth - padding * 2) / width,
    (stage.clientHeight - padding * 2) / height,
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
