import test from "node:test";
import assert from "node:assert/strict";
import {
  shift,
  week,
  restore,
  sample,
  empty,
  score,
  remaining,
  streak,
  goalProgress,
} from "../src/model.ts";
test("week spans years and leap days", () => {
  assert.equal(week("2026-12-31")[6], "2027-01-03");
  assert.equal(shift("2028-02-28", 1), "2028-02-29");
  assert.equal(shift("2026-03-08", 1), "2026-03-09");
});
test("valid backups round-trip and invalid ones fail", () => {
  const d = sample("2026-04-01");
  assert.deepEqual(restore(JSON.stringify(d)), d);
  d.tasks[0].date = "2026-02-30";
  assert.throws(() => restore(JSON.stringify(d)));
  assert.throws(() => restore("{}"));
});
test("unrecorded, rest and productive days", () => {
  const d = empty(),
    k = "2026-10-10";
  assert.equal(score(d, k, k), 0);
  d.tasks.push({ date: k, done: true });
  assert.equal(score(d, k, k), 3);
  d.reviews[k] = { rest: true };
  assert.equal(score(d, k, k), 4);
  assert.equal(score(d, k, "2026-10-09"), 0);
});
test("streak survives until next day ends", () => {
  const h = { checks: ["2026-12-30", "2026-12-31"] };
  assert.equal(streak(h, "2027-01-01"), 2);
  assert.equal(streak(h, "2027-01-02"), 0);
});
test("linked tasks update goal completion", () => {
  const d = sample("2026-03-02");
  assert.equal(goalProgress(d, d.goals[0]).pct, 50);
  d.tasks[0].done = false;
  assert.equal(goalProgress(d, d.goals[0]).pct, 33);
});
test("timer survives sleep and respects pause", () => {
  assert.equal(remaining({ until: 10000 }, 15000), 0);
  assert.equal(remaining({ until: 0, left: 60 }, 15000), 60);
});
