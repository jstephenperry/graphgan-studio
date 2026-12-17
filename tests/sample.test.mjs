import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleDesign, newDesign } from "../src/sample.js";
import { compilePattern } from "../src/pattern.js";

test("the example compiles back to its original stitches in both directions", () => {
  const { grid, colors } = sampleDesign();
  const yarns = new Set(colors.map(({ id }) => id));
  for (const start of ["ltr", "rtl"]) {
    const rows = compilePattern(grid, start);
    assert.equal(rows.length, grid.length);
    for (const { number, direction, runs } of rows) {
      const stitches = runs.flatMap(({ id, count }) => Array(count).fill(id));
      assert.ok(stitches.every((id) => yarns.has(id)));
      assert.equal(stitches.length, grid[0].length);
      if (direction === "rtl") stitches.reverse();
      assert.deepEqual(stitches, grid[grid.length - number]);
    }
  }
});

test("new charts have independent palettes and rows", () => {
  const first = newDesign("First", 3, 2);
  first.colors[0].name = "White";
  first.grid[0][0] = first.colors[1].id;
  const second = newDesign("Second", 3, 2);
  assert.notEqual(first.id, second.id);
  assert.notEqual(first.colors[0].name, second.colors[0].name);
  assert.deepEqual(first.grid[1], second.grid[0]);
});
