import assert from "node:assert/strict";
import { test } from "node:test";
import { createStore } from "../src/storage.js";

class MemoryStorage {
  data = new Map();

  get length() {
    return this.data.size;
  }

  key(index) {
    return [...this.data.keys()][index] ?? null;
  }

  getItem(key) {
    return this.data.get(key) ?? null;
  }

  setItem(key, value) {
    this.data.set(key, String(value));
  }

  removeItem(key) {
    this.data.delete(key);
  }
}

function design(id, updatedAt) {
  return {
    id,
    title: "Test pattern",
    grid: [
      ["blue", "white"],
      ["white", "blue"],
    ],
    colors: [
      { id: "blue", hex: "#123ABC", name: "Blue" },
      { id: "white", hex: "#ffffff", name: "White" },
    ],
    firstDirection: "ltr",
    updatedAt,
  };
}

test("saves, reloads, updates, and removes designs without touching other keys", () => {
  const storage = new MemoryStorage();
  storage.setItem("other-app", JSON.stringify(design("unrelated", 100)));
  const original = createStore(storage);
  const first = design("first", 1);
  const second = design("second", 2);
  original.save(first);
  original.save(second);

  const reloaded = createStore(storage);
  assert.deepEqual(reloaded.list(), [second, first]);
  assert.deepEqual(reloaded.get("first"), first);
  const updated = { ...first, title: "Renamed", updatedAt: 3 };
  reloaded.save(updated);
  assert.deepEqual(reloaded.list(), [updated, second]);
  reloaded.remove("first");
  assert.equal(reloaded.get("first"), null);
  assert.deepEqual(reloaded.list(), [second]);
  assert.ok(storage.getItem("other-app"));
});

test("persists selection and clears it when the selected design is removed", () => {
  const storage = new MemoryStorage();
  const store = createStore(storage);
  assert.equal(store.active(), null);
  store.save(design("one", 1));
  store.save(design("two", 2));
  store.setActive("one");
  const reloaded = createStore(storage);
  reloaded.remove("two");
  assert.equal(reloaded.active(), "one");
  reloaded.remove("one");
  assert.equal(reloaded.active(), null);
  store.setActive("custom");
  store.setActive(null);
  assert.equal(store.active(), null);
});

test("skips malformed JSON and records with invalid data", () => {
  const storage = new MemoryStorage();
  const store = createStore(storage);
  const valid = design("valid", 1);
  store.save(valid);
  storage.setItem("graphgan-studio:design:json", "{broken");
  storage.setItem("graphgan-studio:design:mismatch", JSON.stringify(valid));
  const cases = {
    ragged: { grid: [["blue"], ["blue", "white"]] },
    unknown: { grid: [["missing"]] },
    noColors: { colors: [] },
    duplicate: { colors: [valid.colors[0], valid.colors[0]] },
    direction: { firstDirection: "down" },
    timestamp: { updatedAt: "1" },
    noRows: { grid: [] },
    tooTall: { grid: Array.from({ length: 151 }, () => ["blue"]) },
    tooWide: { grid: [Array(151).fill("blue")] },
    tooManyColors: {
      colors: Array.from({ length: 33 }, (_, i) => ({
        id: `color-${i}`,
        hex: "#123abc",
        name: `Color ${i}`,
      })),
      grid: [["color-0"]],
    },
  };
  for (const [id, changes] of Object.entries(cases)) {
    const invalid = { ...valid, ...changes, id };
    storage.setItem(`graphgan-studio:design:${id}`, JSON.stringify(invalid));
    assert.equal(store.get(id), null, id);
    assert.throws(() => store.save(invalid), TypeError);
  }
  assert.deepEqual(store.list(), [valid]);
});

test("accepts the minimum and maximum design sizes", () => {
  const store = createStore(new MemoryStorage());
  const min = {
    ...design("min", 1),
    colors: [{ id: "blue", hex: "#123abc", name: "Blue" }],
    grid: [["blue"]],
  };
  const max = {
    ...design("max", 2),
    colors: Array.from({ length: 32 }, (_, i) => ({
      id: `color-${i}`,
      hex: "#123abc",
      name: `Color ${i}`,
    })),
    grid: Array.from({ length: 150 }, () => Array(150).fill("color-0")),
  };
  store.save(min);
  store.save(max);
  assert.deepEqual(store.list(), [max, min]);
});

test("surfaces failed writes and removals", () => {
  const storage = new MemoryStorage();
  const store = createStore(storage);
  const failure = new Error("Storage unavailable");
  storage.setItem = storage.removeItem = () => {
    throw failure;
  };
  assert.throws(
    () => store.save(design("one", 1)),
    (error) => error === failure,
  );
  assert.throws(
    () => store.setActive("one"),
    (error) => error === failure,
  );
  assert.throws(
    () => store.setActive(null),
    (error) => error === failure,
  );
  assert.throws(
    () => store.remove("one"),
    (error) => error === failure,
  );
});
