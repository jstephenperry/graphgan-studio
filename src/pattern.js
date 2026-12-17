/** Compile a top-to-bottom chart into rows worked from the bottom edge. */
export function compilePattern(grid, firstDirection = "ltr") {
  const rows = [];
  let direction = firstDirection;

  for (let rowIndex = grid.length - 1; rowIndex >= 0; rowIndex -= 1) {
    const chartRow = grid[rowIndex];
    const runs = [];
    for (let stitch = 0; stitch < chartRow.length; stitch += 1) {
      const column = direction === "ltr" ? stitch : chartRow.length - 1 - stitch;
      const id = chartRow[column];
      const previousRun = runs.at(-1);
      if (previousRun?.id === id) {
        previousRun.count += 1;
      } else {
        runs.push({ id, count: 1 });
      }
    }
    rows.push({ number: rows.length + 1, direction, runs });
    direction = direction === "ltr" ? "rtl" : "ltr";
  }

  return rows;
}

const directionNames = { ltr: "left to right", rtl: "right to left" };

/** Format compiled rows for copying, saving, or printing. */
export function formatPattern(rows, colors, title) {
  const names = new Map(colors.map(({ id, name }) => [id, name]));
  const stitchCount = rows[0]?.runs.reduce((total, run) => total + run.count, 0) ?? 0;
  const lines = [
    title?.trim() || "Untitled pattern",
    `${stitchCount} stitches across × ${rows.length} rows`,
  ];
  if (rows.length === 0) return lines.join("\n");

  lines.push(
    `Start at the bottom and work Row 1 ${directionNames[rows[0].direction]}.`,
    "Each count is in US single crochet stitches. Turn after each row except the last.",
    "",
  );

  for (const { number, direction, runs } of rows) {
    const stitches = runs.map(({ id, count }) => `${count} ${names.get(id) ?? id}`);
    lines.push(`Row ${number} (${directionNames[direction]}) — ${stitches.join(", ")}`);
  }

  lines.push("", "Fasten off after the last row.");
  return lines.join("\n");
}
