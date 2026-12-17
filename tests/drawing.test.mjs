import assert from "node:assert/strict";
import { test } from "node:test";
import { createHistory, drawLine, fillArea, resizeGrid } from "../src/drawing.js";

test("fills only cells connected by edges", () => {
  const grid = [
    ["a", "a", "b"],
    ["a", "b", "a"],
    ["b", "a", "a"],
  ];
  assert.equal(fillArea(grid, 1, 0, "c"), true);
  assert.deepEqual(grid, [
    ["c", "c", "b"],
    ["c", "b", "a"],
    ["b", "a", "a"],
  ]);
  assert.equal(fillArea(grid, 1, 0, "c"), false);
  assert.equal(fillArea(grid, -1, 0, "a"), false);
});

test("fills a maximum-size chart without stack overflow", () => {
  const grid = Array.from({ length: 150 }, () => Array(150).fill("a"));
  assert.equal(fillArea(grid, 0, 0, "b"), true);
  assert.ok(grid.every((row) => row.every((cell) => cell === "b")));
});

test("draws inclusive lines on steep and shallow slopes", () => {
  const grid = Array.from({ length: 5 }, () => Array(5).fill("."));
  assert.equal(drawLine(grid, 0, 0, 4, 2, "x"), true);
  assert.deepEqual(
    grid.map((row) => row.join("")),
    ["x....", ".xx..", "...xx", ".....", "....."],
  );
  assert.equal(drawLine(grid, 0, 0, 4, 2, "x"), false);
  assert.equal(drawLine(grid, 2, 4, 0, 0, "y"), true);
  assert.deepEqual(
    grid.map((row) => row.join("")),
    ["y....", "yxx..", ".y.xx", ".y...", "..y.."],
  );
  assert.equal(drawLine(grid, 4, 4, 4, 4, "z"), true);
  assert.equal(grid[4][4], "z");
  assert.equal(drawLine(grid, -1, 4, 4, 4, "z"), false);
});

test("resizes without reusing rows and keeps the bottom-left cells fixed", () => {
  const grid = [
    ["a", "b"],
    ["c", "d"],
  ];
  assert.deepEqual(resizeGrid(grid, 1, 1, "."), [["c"]]);
  const expanded = resizeGrid(grid, 3, 3, ".");
  assert.deepEqual(expanded, [
    [".", ".", "."],
    ["a", "b", "."],
    ["c", "d", "."],
  ]);
  expanded[2][0] = "x";
  assert.deepEqual(grid, [
    ["a", "b"],
    ["c", "d"],
  ]);
});

test("undo and redo use detached snapshots and clear redo on a new edit", () => {
  const history = createHistory();
  const design = { title: "First", grid: [["a"]], colors: [{ name: "A" }] };
  assert.equal(history.undo(design), design);
  assert.equal(history.redo(design), design);
  history.push(design);
  design.title = "Edited";
  design.grid[0][0] = "b";
  design.colors[0].name = "B";

  const previous = history.undo(design);
  assert.deepEqual(previous, {
    title: "First",
    grid: [["a"]],
    colors: [{ name: "A" }],
  });
  assert.equal(history.canUndo, false);
  assert.equal(history.canRedo, true);
  const restored = history.redo(previous);
  assert.deepEqual(restored, design);
  assert.notEqual(restored.grid, design.grid);
  const current = history.undo(restored);
  history.push(current);
  assert.equal(history.canRedo, false);
});

test("history retains only the newest snapshots up to the configured limit", () => {
  const history = createHistory(2);
  const designs = [1, 2, 3, 4].map((revision) => ({ revision }));
  for (const design of designs.slice(0, 3)) history.push(design);
  const newest = history.undo(designs[3]);
  assert.deepEqual(newest, designs[2]);
  assert.deepEqual(history.undo(newest), designs[1]);
  assert.equal(history.canUndo, false);
});
