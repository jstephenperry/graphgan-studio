import assert from "node:assert/strict";
import { test } from "node:test";

function surface() {
  const rects = [];
  const context = {
    fillRect(...bounds) {
      rects.push([this.fillStyle, ...bounds]);
    },
  };
  return { rects, getContext: () => context };
}

const chart = {
  ...surface(),
  style: {},
  dataset: {},
  offsetLeft: 32,
  offsetTop: 32,
  get clientWidth() {
    return parseFloat(this.style.width);
  },
  get clientHeight() {
    return parseFloat(this.style.height);
  },
};
const stage = { clientWidth: 160, clientHeight: 160, scrollLeft: 0, scrollTop: 0 };
const paper = { clientWidth: 160 };
const rowStart = { style: {}, dataset: {}, offsetWidth: 26, offsetHeight: 22 };
const elements = {
  chart,
  stage,
  paper,
  "row-start": rowStart,
  "focus-cell": { style: {} },
  lines: { checked: true },
  ticks: { replaceChildren() {}, append() {} },
  zoom: {},
  minus: {},
  plus: {},
};
globalThis.document = {
  getElementById: (id) => elements[id],
  createElement: () => ({ style: {} }),
};
globalThis.getComputedStyle = () => ({
  paddingLeft: "32px", paddingRight: "32px", paddingTop: "32px", paddingBottom: "32px",
});
globalThis.devicePixelRatio = 1;

const { renderCells, setZoom, showChart } = await import("../src/chart.js");
const design = {
  id: "design",
  firstDirection: "ltr",
  colors: [{ id: "red", hex: "#ff0000" }, { id: "blue", hex: "#0000ff" }],
  grid: [["red", "blue"], ["blue", "red"]],
};

test("uses effective backing scale and paints the grid in black", () => {
  const target = surface();
  renderCells(target, design, 20, true, 16);
  assert.deepEqual(target.rects.slice(-2), [
    ["#000", 19, 0, 1.875, 40],
    ["#000", 0, 19, 40, 1.875],
  ]);
});

test("paints clean artwork without interior lines when off or at tiny cell sizes", () => {
  for (const [size, lines] of [[1, false], [3, true]]) {
    const target = surface();
    renderCells(target, design, size, lines);
    assert.equal(target.rects.length, 4);
    assert.deepEqual(target.rects.map(([color]) => color), [
      "#ff0000", "#0000ff", "#0000ff", "#ff0000",
    ]);
  }
});

test("places the start marker under its corner and reveals direction changes while zoomed", () => {
  showChart(design, "red", "brush");
  assert.equal(rowStart.style.left, "32px");
  assert.equal(rowStart.style.top, "132px");
  assert.equal(chart.dataset.gridLines, "on");
  setZoom(200);
  paper.clientWidth = 256;
  stage.scrollLeft = stage.scrollTop = 0;
  const changed = { ...design, firstDirection: "rtl" };
  showChart(changed, "red", "brush");
  assert.equal(rowStart.dataset.direction, "rtl");
  assert.equal(rowStart.style.transform, "translateX(-100%)");
  assert.equal(rowStart.style.left, "224px");
  assert.equal(rowStart.style.top, "228px");
  assert.equal(stage.scrollLeft, 72);
  assert.equal(stage.scrollTop, 98);
  stage.scrollLeft = stage.scrollTop = 0;
  showChart(changed, "blue", "brush");
  assert.equal(stage.scrollTop, 0);
  assert.equal(stage.scrollLeft, 0);
});
