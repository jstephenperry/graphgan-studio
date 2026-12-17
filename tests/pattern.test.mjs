import assert from "node:assert/strict";
import { test } from "node:test";
import { compilePattern, formatPattern } from "../src/pattern.js";

const grid = Object.freeze([
  Object.freeze(["rose", "rose", "white", "gold"]),
  Object.freeze(["white", "rose", "rose", "gold"]),
  Object.freeze(["white", "white", "gold", "white"]),
]);

test("works up from the bottom with alternating directions and grouped runs", () => {
  assert.deepEqual(compilePattern(grid), [
    {
      number: 1,
      direction: "ltr",
      runs: [
        { id: "white", count: 2 },
        { id: "gold", count: 1 },
        { id: "white", count: 1 },
      ],
    },
    {
      number: 2,
      direction: "rtl",
      runs: [
        { id: "gold", count: 1 },
        { id: "rose", count: 2 },
        { id: "white", count: 1 },
      ],
    },
    {
      number: 3,
      direction: "ltr",
      runs: [
        { id: "rose", count: 2 },
        { id: "white", count: 1 },
        { id: "gold", count: 1 },
      ],
    },
  ]);
});

test("can work the first row right to left", () => {
  assert.deepEqual(compilePattern(grid, "rtl"), [
    {
      number: 1,
      direction: "rtl",
      runs: [
        { id: "white", count: 1 },
        { id: "gold", count: 1 },
        { id: "white", count: 2 },
      ],
    },
    {
      number: 2,
      direction: "ltr",
      runs: [
        { id: "white", count: 1 },
        { id: "rose", count: 2 },
        { id: "gold", count: 1 },
      ],
    },
    {
      number: 3,
      direction: "rtl",
      runs: [
        { id: "gold", count: 1 },
        { id: "white", count: 1 },
        { id: "rose", count: 2 },
      ],
    },
  ]);
});

test("formats a plain-language US crochet pattern in stitching order", () => {
  const colors = [
    { id: "white", name: "Cream", hex: "#fff9ec" },
    { id: "rose", name: "Rose", hex: "#d02f5f" },
    { id: "gold", name: "Gold", hex: "#deb154" },
  ];
  assert.equal(
    formatPattern(compilePattern(grid, "rtl"), colors, "  Rose chart "),
    [
      "Rose chart",
      "4 stitches across × 3 rows",
      "Start at the bottom and work Row 1 right to left.",
      "Each count is in US single crochet stitches. Turn after each row except the last.",
      "",
      "Row 1 (right to left) — 1 Cream, 1 Gold, 2 Cream",
      "Row 2 (left to right) — 1 Cream, 2 Rose, 1 Gold",
      "Row 3 (right to left) — 1 Gold, 1 Cream, 2 Rose",
      "",
      "Fasten off after the last row.",
    ].join("\n"),
  );
});
