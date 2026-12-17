const designPrefix = "graphgan-studio:design:";
const activeKey = "graphgan-studio:active";

function isId(value) {
  return typeof value === "string" && value.length > 0;
}

function isDesign(design) {
  if (
    !design ||
    !isId(design.id) ||
    typeof design.title !== "string" ||
    !Number.isFinite(design.updatedAt) ||
    (design.firstDirection !== "ltr" && design.firstDirection !== "rtl")
  )
    return false;

  const { colors, grid } = design;
  if (!Array.isArray(colors) || colors.length < 1 || colors.length > 32) return false;
  const colorIds = new Set();
  for (const color of colors) {
    if (
      !color ||
      !isId(color.id) ||
      colorIds.has(color.id) ||
      typeof color.hex !== "string" ||
      !/^#[0-9a-f]{6}$/i.test(color.hex) ||
      typeof color.name !== "string"
    )
      return false;
    colorIds.add(color.id);
  }

  if (!Array.isArray(grid) || grid.length < 1 || grid.length > 150) return false;
  const width = grid[0]?.length;
  if (!Number.isInteger(width) || width < 1 || width > 150) return false;
  for (const row of grid) {
    if (!Array.isArray(row) || row.length !== width) return false;
    for (const id of row) {
      if (!colorIds.has(id)) return false;
    }
  }
  return true;
}

export function createStore(storage) {
  function get(id) {
    if (!isId(id)) return null;
    const raw = storage.getItem(designPrefix + id);
    if (raw === null) return null;
    let design;
    try {
      design = JSON.parse(raw);
    } catch {
      return null;
    }
    return isDesign(design) && design.id === id ? design : null;
  }

  function active() {
    const id = storage.getItem(activeKey);
    return isId(id) ? id : null;
  }

  return {
    list() {
      const designs = [];
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (!key?.startsWith(designPrefix)) continue;
        const design = get(key.slice(designPrefix.length));
        if (design) designs.push(design);
      }
      return designs.sort((a, b) => b.updatedAt - a.updatedAt);
    },
    get,
    save(design) {
      if (!isDesign(design)) throw new TypeError("Invalid design");
      storage.setItem(designPrefix + design.id, JSON.stringify(design));
    },
    remove(id) {
      if (!isId(id)) return;
      storage.removeItem(designPrefix + id);
      if (active() === id) storage.removeItem(activeKey);
    },
    active,
    setActive(id) {
      if (id === null) {
        storage.removeItem(activeKey);
        return;
      }
      if (!isId(id)) throw new TypeError("Invalid design ID");
      storage.setItem(activeKey, id);
    },
  };
}
