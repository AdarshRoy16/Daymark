import test from "node:test";
import assert from "node:assert/strict";
import { sample } from "../src/model.ts";
import { shared, merge, Conflict } from "../src/merge.ts";
const base = shared(sample("2026-12-20"));
const pair = () => [structuredClone(base), structuredClone(base)];
test("combines concurrent offline changes to different fields and days", () => {
  const [l, r] = pair();
  l.tasks[0].done = false;
  r.tasks[0].time = "17:00";
  l.habits[0].checks.push("2026-12-21");
  r.habits[0].checks.push("2026-12-22");
  const d = merge(base, l, r);
  assert.equal(d.tasks[0].done, false);
  assert.equal(d.tasks[0].time, "17:00");
  assert.deepEqual(d.habits[0].checks.slice(-2), ["2026-12-21", "2026-12-22"]);
});
test("does not resurrect a deleted task or silently drop a conflicting edit", () => {
  const [l, r] = pair();
  l.tasks.shift();
  r.name = "Test";
  assert.equal(merge(base, l, r).tasks.length, 4);
  r.tasks[0].title = "Edited elsewhere";
  assert.throws(() => merge(base, l, r), Conflict);
});
test("pauses on conflicting edits or competing top priorities", () => {
  const [l, r] = pair();
  l.name = "A";
  r.name = "B";
  assert.throws(() => merge(base, l, r), Conflict);
  l.name = r.name = "A";
  l.tasks[0].top = r.tasks[0].top = false;
  l.tasks[3].top = r.tasks[4].top = true;
  assert.throws(() => merge(base, l, r), Conflict);
});
