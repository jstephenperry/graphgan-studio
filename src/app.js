import { newDesign, sampleDesign } from "./sample.js";
import { createStore } from "./storage.js";
import { createHistory, resizeGrid } from "./drawing.js";
import { showInstructions } from "./instructions.js";
import { initChart, renderCells, setZoom, showChart } from "./chart.js";

const $ = (id) => document.getElementById(id);
const icon = (name) =>
  `<svg class="icon" aria-hidden="true"><use href="./assets/icons.svg#${name}"></use></svg>`;
document.querySelectorAll("[data-icon]").forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
document.querySelectorAll(".toolbar button").forEach((button) => (button.title = button.ariaLabel));

let store, design, history, selected, tool, noticeTimer;
const unsaved = new Map();
const revisions = new Map();
try {
  store = createStore(localStorage);
  design = store.get(store.active()) ?? store.list()[0];
} catch {
  store = null;
}

function save() {
  let saved = false;
  try {
    if (store) {
      // A second tab may have edited or deleted this design since we opened it.
      const previous = revisions.get(design.id);
      if (previous && JSON.stringify(store.get(design.id)) !== previous) {
        unsaved.delete(design.id);
        design.id = crypto.randomUUID();
        design.title = design.title.slice(0, 57) + " (copy)";
        history = createHistory();
        $("notice").textContent = "Another tab changed this design. Your edits are in a separate copy.";
        clearTimeout(noticeTimer);
        noticeTimer = setTimeout(() => ($("notice").textContent = ""), 6500);
      }
      store.save(design);
      revisions.set(design.id, JSON.stringify(design));
      store.setActive(design.id);
      saved = true;
    }
  } catch {
    /* Keep this tab's copy available when storage is full or blocked. */
  }
  if (saved) unsaved.delete(design.id);
  else unsaved.set(design.id, design);
  $("saved").classList.toggle("error", !saved);
  $("saved").innerHTML = saved
    ? icon("check") + "Saved locally"
    : icon("triangle-alert") + "Unsaved · storage unavailable";
}

function openDesign(next) {
  design = next;
  if (!unsaved.has(design.id)) revisions.delete(design.id);
  selected = design.colors.at(-1).id;
  tool = "pencil";
  history = createHistory();
  save();
  refresh();
  setZoom();
}

function commit(before) {
  history.push(before);
  design.updatedAt = Date.now();
  save();
  refresh();
}

function change(edit) {
  const before = structuredClone(design);
  edit();
  commit(before);
}

function restore(action) {
  const next = history[action](design);
  if (next === design) return;
  design = next;
  design.updatedAt = Date.now();
  save();
  refresh();
}

function refresh() {
  const w = design.grid[0].length,
    h = design.grid.length;
  if (!design.colors.some((color) => color.id === selected)) selected = design.colors.at(-1).id;
  $("title").textContent = design.title;
  $("width").value = w;
  $("height").value = h;
  $("resize").hidden = true;
  $("size").textContent = w + " × " + h;
  $("total").textContent = (w * h).toLocaleString() + (w * h === 1 ? " stitch" : " stitches");
  $("undo").disabled = !history.canUndo;
  $("redo").disabled = !history.canRedo;
  $("add").disabled = design.colors.length >= 32;
  for (const button of $("direction").children) {
    button.ariaPressed = String(button.dataset.direction === design.firstDirection);
  }
  const startSide = design.firstDirection === "ltr" ? "left" : "right";
  const readingHint = `Start bottom ${startSide}.${h > 1 ? " Turn between rows." : ""}`;
  if ($("direction-hint").textContent !== readingHint) {
    $("direction-hint").textContent = readingHint;
  }
  renderPalette();
  useTool(tool);
}

function useTool(value) {
  tool = value;
  for (const button of $("tools").children) button.ariaPressed = String(button.dataset.tool === tool);
  showChart(design, selected, tool);
}
function pick(id) {
  selected = id;
  renderPalette();
  useTool(tool === "fill" ? "fill" : "pencil");
}

function renderPalette() {
  const counts = new Map();
  for (const row of design.grid) for (const id of row) counts.set(id, (counts.get(id) ?? 0) + 1);
  const list = $("colors");
  list.replaceChildren();
  for (const color of design.colors) {
    const active = color.id === selected;
    const item = document.createElement("div");
    item.className = "yarn" + (active ? " selected" : "");
    item.innerHTML = `<button class="pick" aria-pressed="${active}">
      <span class="swatch">${active ? icon("check") : ""}</span>
      <span class="name"></span><small>${(counts.get(color.id) ?? 0).toLocaleString()} st</small></button>
      <button class="icon-btn">${icon("ellipsis")}</button>`;
    const swatch = item.querySelector(".swatch");
    swatch.style.background = color.hex;
    const [r, g, b] = color.hex
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16));
    swatch.style.color = r * 0.299 + g * 0.587 + b * 0.114 > 160 ? "#302d58" : "white";
    item.querySelector(".name").textContent = color.name;
    item.firstChild.onclick = () => pick(color.id);
    const edit = item.lastChild;
    edit.title = edit.ariaLabel = "Edit " + color.name;
    edit.onclick = () => editColor(color);
    list.append(item);
  }
  const active = list.querySelector(".selected");
  if (active.offsetTop < list.scrollTop) list.scrollTop = active.offsetTop;
  if (active.offsetTop + active.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = active.offsetTop + active.offsetHeight - list.clientHeight;
  }
}

const dialog = $("modal");
function modal(title, contents, submit, onSubmit) {
  dialog.innerHTML = `<div class="section-title"><h2 id="dialog-title"></h2>
    <button class="icon-btn" aria-label="Close">${icon("x")}</button></div>
    <form><div class="form-body">${contents}</div>${
      submit
        ? `<div class="actions">
      <button type="button" class="btn" id="cancel">Cancel</button>
      <button class="btn primary">${submit}</button></div>`
        : ""
    }</form>`;
  $("dialog-title").textContent = title;
  dialog.setAttribute("aria-labelledby", "dialog-title");
  dialog.querySelector(".icon-btn").onclick = () => dialog.close();
  if (submit) $("cancel").onclick = () => dialog.close();
  dialog.querySelector("form").onsubmit = (event) => {
    event.preventDefault();
    if (onSubmit?.() !== false) dialog.close();
  };
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  dialog.querySelector("input")?.focus();
}
function confirmAction(title, text, label, callback) {
  modal(title, "<p id='warning'></p>", label, callback);
  $("warning").textContent = text;
}

const nameField =
  '<label>Design name<input id="name" maxlength="64" required pattern=".*\\S.*" autocomplete="off"></label>';
$("rename").onclick = () => {
  modal("Rename design", nameField, "Save name", () => {
    const title = $("name").value.trim();
    if (title !== design.title) change(() => (design.title = title));
  });
  $("name").value = design.title;
  $("name").select();
};

$("new").onclick = () => {
  modal(
    "New design",
    nameField +
      `<div class="pair">
    <label>Stitches across<input id="newWidth" type="number" min="1" max="150" value="40" required></label>
    <span>×</span><label>Rows<input id="newHeight" type="number" min="1" max="150" value="30" required></label>
    </div><label>Row 1 direction<select id="first"><option value="ltr">Left to right</option>
    <option value="rtl">Right to left</option></select></label>
    <p>Each square is one single crochet stitch. Row 1 starts at the bottom.</p>`,
    "Create design",
    () =>
      openDesign(
        newDesign($("name").value.trim(), +$("newWidth").value, +$("newHeight").value, $("first").value),
      ),
  );
  $("name").value = "Untitled design";
  $("name").select();
};

function editColor(color) {
  modal(
    color ? "Edit yarn" : "Add yarn color",
    `
    <label>Yarn name<input id="yarnName" required maxlength="26" pattern=".*\\S.*" placeholder="e.g. Moss"></label>
    <label>Color<input id="yarnColor" type="color"></label>
    <label>Hex color<input id="hex" pattern="#[0-9a-fA-F]{6}" maxlength="7" required></label>
    ${color === design.colors[0] ? "<p>This is the background yarn. The eraser paints with this color.</p>" : ""}`,
    color ? "Save color" : "Add color",
    () => {
      const name = $("yarnName").value.trim();
      if (design.colors.some((c) => c !== color && c.name.toLowerCase() === name.toLowerCase())) {
        $("yarnName").setCustomValidity("Give each yarn a different name.");
        $("yarnName").reportValidity();
        return false;
      }
      change(() => {
        const yarn = color ?? { id: crypto.randomUUID() };
        yarn.name = name;
        yarn.hex = $("hex").value;
        if (!color) design.colors.push(yarn);
        selected = yarn.id;
        if (tool !== "fill") tool = "pencil";
      });
    },
  );
  $("yarnName").value = color?.name ?? "";
  $("yarnName").oninput = () => $("yarnName").setCustomValidity("");
  $("yarnColor").value = $("hex").value = color?.hex ?? "#75b798";
  $("yarnColor").oninput = () => ($("hex").value = $("yarnColor").value);
  $("hex").oninput = () => {
    if ($("hex").validity.valid) $("yarnColor").value = $("hex").value;
  };
  if (color && color !== design.colors[0]) {
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "danger";
    remove.textContent = "Remove";
    remove.onclick = () =>
      confirmAction(
        "Remove yarn?",
        "All " + color.name + " stitches will become " + design.colors[0].name + ".",
        "Remove",
        () =>
          change(() => {
            design.colors = design.colors.filter((c) => c !== color);
            for (const row of design.grid)
              row.forEach((id, i) => {
                if (id === color.id) row[i] = design.colors[0].id;
              });
          }),
      );
    dialog.querySelector(".actions").prepend(remove);
  }
}

$("designs").onclick = () => {
  modal(
    "My designs",
    "<p>Saved in this browser on this device. Clearing site data removes saved designs.</p>",
  );
  const designs = new Map(unsaved);
  try {
    for (const item of store?.list() ?? []) {
      if (!designs.has(item.id)) designs.set(item.id, item);
    }
  } catch {
    /* Show designs opened this session. */
  }
  for (const item of [...designs.values()].sort((a, b) => b.updatedAt - a.updatedAt)) {
    const entry = document.createElement("div");
    entry.className = "design-entry" + (item.id === design.id ? " current" : "");
    entry.innerHTML = `<button type="button"><canvas></canvas><span><strong></strong>
      <small>${item.grid[0].length} × ${item.grid.length}${item.id === design.id ? " · Current" : ""}</small></span></button>
      <button class="icon-btn" type="button">${icon("trash-2")}</button>`;
    entry.querySelector("strong").textContent = item.title;
    renderCells(entry.querySelector("canvas"), item, 1, false);
    entry.firstChild.onclick = () => {
      if (JSON.stringify(item) !== JSON.stringify(design)) {
        const latest = unsaved.get(item.id) ?? store?.get(item.id);
        if (latest) openDesign(latest);
        else return $("designs").click();
      }
      dialog.close();
    };
    entry.lastChild.ariaLabel = "Delete " + item.title;
    entry.lastChild.onclick = () =>
      confirmAction(
        "Delete design?",
        "Delete “" + item.title + "” from this browser? This cannot be undone.",
        "Delete",
        () => {
          try {
            store?.remove(item.id);
          } catch {
            modal("Unable to delete", "<p>Browser storage is unavailable.</p>");
            return false;
          }
          unsaved.delete(item.id);
          revisions.delete(item.id);
          designs.delete(item.id);
          if (item.id === design.id)
            openDesign(designs.values().next().value ?? newDesign("Untitled design", 40, 30));
        },
      );
    dialog.querySelector(".form-body").append(entry);
  }
};

$("help").onclick = () =>
  modal(
    "Using Graphgan Studio",
    `
  <p><strong>Draw a chart</strong><br>Choose a yarn and drag the pencil across the grid. Each square is one US single crochet stitch. The eraser restores the first yarn in the palette.</p>
  <p><strong>Drawing tools</strong><br>Use the bucket to fill a connected area or the eyedropper to pick a yarn. Zoom in for detail, then use the hand to move around the chart.</p>
  <p><strong>Read your pattern</strong><br>Row 1 direction moves the Start arrow and sets the order of the compiled stitches. Your drawing stays in place. Work from the Start arrow and turn between rows. “3 Cream” means three single crochet stitches in Cream.</p>
  <p><strong>Keep your work</strong><br>Edits save in this browser. Copy or print your instructions before clearing site data. Row checkmarks last until you edit the chart or reload the page.</p>
  <p><strong>Shortcuts</strong><br>P pencil · E eraser · F fill · I pick color · H pan. Use arrow keys and Space on the grid to paint with the keyboard.</p>`,
  );

$("dimensions").oninput = () => {
  $("resize").hidden =
    +$("width").value === design.grid[0].length && +$("height").value === design.grid.length;
};
$("dimensions").onsubmit = (event) => {
  event.preventDefault();
  const w = +$("width").value,
    h = +$("height").value;
  if ($("resize").hidden) return;
  const apply = () => {
    change(() => (design.grid = resizeGrid(design.grid, w, h, design.colors[0].id)));
    setZoom();
  };
  if (w < design.grid[0].length || h < design.grid.length) {
    confirmAction(
      "Resize chart?",
      "The chart stays anchored at the bottom left. Squares outside the new size will be cropped.",
      "Resize",
      apply,
    );
  } else apply();
};

$("clear").onclick = () =>
  confirmAction(
    "Clear chart?",
    "Fill the chart with " + design.colors[0].name + "? You can undo this change.",
    "Clear chart",
    () => change(() => design.grid.forEach((row) => row.fill(design.colors[0].id))),
  );
$("undo").onclick = () => restore("undo");
$("redo").onclick = () => restore("redo");
$("add").onclick = () => editColor();
$("compile").onclick = () => showInstructions(design, $("pattern"));
for (const button of $("tools").children) button.onclick = () => useTool(button.dataset.tool);
for (const button of $("direction").children)
  button.onclick = () => {
    const direction = button.dataset.direction;
    if (design.firstDirection !== direction) change(() => (design.firstDirection = direction));
  };
document.addEventListener("keydown", (event) => {
  if (document.querySelector("dialog[open]") || event.target.matches("input,select,textarea")) return;
  const key = event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey) {
    if (key === "z" || key === "y") {
      event.preventDefault();
      restore(key === "y" || event.shiftKey ? "redo" : "undo");
    }
    return;
  }
  const shortcut = { p: "pencil", e: "eraser", f: "fill", i: "pick", h: "hand" }[key];
  if (shortcut && !event.altKey) useTool(shortcut);
});

initChart({ pick, commit });
openDesign(design ?? sampleDesign());
