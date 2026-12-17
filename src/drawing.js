function inGrid(grid, x, y) {
  return x >= 0 && y >= 0 && y < grid.length && x < grid[y].length;
}

/** Replace the connected region at a cell, using edge adjacency. */
export function fillArea(grid, x, y, id) {
  if (!Number.isInteger(x) || !Number.isInteger(y) || !inGrid(grid, x, y)) return false;
  const previous = grid[y][x];
  if (previous === id) return false;

  const pending = [];
  function visit(column, row) {
    if (inGrid(grid, column, row) && grid[row][column] === previous) {
      grid[row][column] = id;
      pending.push([column, row]);
    }
  }
  visit(x, y);
  while (pending.length) {
    const [column, row] = pending.pop();
    visit(column - 1, row);
    visit(column + 1, row);
    visit(column, row - 1);
    visit(column, row + 1);
  }
  return true;
}

/** Paint an inclusive line of cells between two grid positions. */
export function drawLine(grid, x0, y0, x1, y1, id) {
  if (![x0, y0, x1, y1].every(Number.isInteger)) return false;
  if (!inGrid(grid, x0, y0) || !inGrid(grid, x1, y1)) return false;

  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const xStep = x0 < x1 ? 1 : -1;
  const yStep = y0 < y1 ? 1 : -1;
  let x = x0;
  let y = y0;
  let error = dx + dy;
  let changed = false;

  for (;;) {
    if (grid[y][x] !== id) {
      grid[y][x] = id;
      changed = true;
    }
    if (x === x1 && y === y1) return changed;

    const doubledError = 2 * error;
    if (doubledError >= dy) {
      error += dy;
      x += xStep;
    }
    if (doubledError <= dx) {
      error += dx;
      y += yStep;
    }
  }
}

export function resizeGrid(grid, width, height, backgroundId) {
  return Array.from({ length: height }, (_, y) => {
    const row = grid[grid.length - height + y];
    return Array.from({ length: width }, (_, x) => row?.[x] ?? backgroundId);
  });
}

/** Store independent design snapshots before each edit. */
export function createHistory(limit = 50) {
  const past = [];
  const future = [];

  return {
    push(design) {
      if (limit > 0) {
        past.push(structuredClone(design));
        if (past.length > limit) past.shift();
      }
      future.length = 0;
    },
    undo(design) {
      if (!past.length) return design;
      future.push(structuredClone(design));
      return past.pop();
    },
    redo(design) {
      if (!future.length) return design;
      past.push(structuredClone(design));
      return future.pop();
    },
    get canUndo() {
      return past.length > 0;
    },
    get canRedo() {
      return future.length > 0;
    },
  };
}
