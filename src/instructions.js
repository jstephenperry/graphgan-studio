import { compilePattern, formatPattern } from "./pattern.js";

const progressByDesign = new Map();
const directions = { ltr: "Left to right", rtl: "Right to left" };

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(name) {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  const use = document.createElementNS(namespace, "use");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", `./assets/icons.svg#${name}`);
  svg.append(use);
  return svg;
}

function action(label, symbol, className = "btn") {
  const button = element("button", className);
  button.type = "button";
  button.append(icon(symbol), label);
  return button;
}

async function copyText(text, dialog) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Try the selection-based copy command if clipboard permission is unavailable.
    }
  }
  const previousFocus = document.activeElement;
  const field = element("textarea", "instructions-copy-field");
  field.readOnly = true;
  field.value = text;
  dialog.append(field);
  field.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus();
  }
}

export function showInstructions(design, dialog) {
  const rows = compilePattern(design.grid, design.firstDirection);
  const title = design.title.trim() || "Untitled pattern";
  const colors = new Map(design.colors.map((color) => [color.id, color]));
  const signature = JSON.stringify(rows);
  let progress = progressByDesign.get(design.id);
  if (!progress || progress.signature !== signature) {
    progress = { signature, completed: new Set() };
    progressByDesign.set(design.id, progress);
  }

  const heading = element("header", "instructions-heading");
  const titleBlock = element("div");
  titleBlock.append(
    element("h2", "", title),
    element("p", "instructions-meta", `${design.grid[0].length} stitches across · ${rows.length} rows`),
  );
  const close = action("", "x", "icon-btn instructions-close");
  close.autofocus = true;
  close.setAttribute("aria-label", "Close instructions");
  close.addEventListener("click", () => dialog.close());
  heading.append(titleBlock, close);

  const guide = element(
    "p",
    "instructions-guide",
    `Start at the bottom, working ${directions[rows[0].direction].toLowerCase()} for Row 1. Each count is in US single crochet stitches. Turn between rows.`,
  );

  const toolbar = element("div", "instructions-toolbar");
  const copy = action("Copy pattern", "copy", "btn primary");
  const print = action("Print", "printer");
  const copyStatus = element("p", "instructions-copy-status");
  copyStatus.setAttribute("role", "status");
  copy.addEventListener("click", async () => {
    const copied = await copyText(formatPattern(rows, design.colors, title), dialog);
    copyStatus.textContent = copied
      ? "Pattern copied."
      : "Clipboard unavailable. You can print the pattern.";
  });
  print.addEventListener("click", () => window.print());
  toolbar.append(copy, print, copyStatus);

  const progressLabel = element("p", "instructions-progress");
  progressLabel.setAttribute("role", "status");
  function updateProgress() {
    progressLabel.textContent = `${progress.completed.size} of ${rows.length} rows complete`;
  }
  updateProgress();

  const rowList = element("ol", "instructions-rows");
  rowList.setAttribute("aria-label", "Stitch instructions");
  for (const row of rows) {
    const item = element("li", "instructions-row");
    const checkbox = element("input", "instructions-check");
    checkbox.type = "checkbox";
    checkbox.checked = progress.completed.has(row.number);
    checkbox.setAttribute("aria-label", `Mark row ${row.number} complete`);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) progress.completed.add(row.number);
      else progress.completed.delete(row.number);
      updateProgress();
    });

    const label = element("div", "instructions-row-label");
    const direction = element("span", "instructions-direction");
    direction.append(
      icon(row.direction === "ltr" ? "arrow-right" : "arrow-left"),
      directions[row.direction],
    );
    label.append(element("strong", "", `Row ${row.number}`), direction);

    const runs = element("ul", "instructions-runs");
    for (const { id, count } of row.runs) {
      const color = colors.get(id);
      const run = element("li", "instructions-run");
      const dot = element("span", "instructions-dot");
      dot.style.backgroundColor = color.hex;
      dot.setAttribute("aria-hidden", "true");
      run.append(dot, element("span", "", `${count} ${color.name}`));
      runs.append(run);
    }
    item.append(checkbox, label, runs);
    rowList.append(item);
  }

  dialog.className = "instructions";
  dialog.setAttribute("aria-label", `Pattern instructions for ${title}`);
  dialog.replaceChildren(
    heading,
    guide,
    toolbar,
    progressLabel,
    rowList,
    element("p", "instructions-finish", "Fasten off after the last row."),
  );
  dialog.showModal();
}
