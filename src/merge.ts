import { empty, newTimer, restore, type Data } from "./model.ts";

// Live countdowns belong to the device. Only completed sessions travel.
export function shared(d: Data): Data {
  return { ...d, timer: newTimer() };
}
export const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
export class Conflict extends Error {}
function choose<T>(base: T, local: T, remote: T): T {
  if (same(local, remote) || same(remote, base)) return local;
  if (same(local, base)) return remote;
  throw new Conflict("Both devices changed the same field");
}
function fields<T extends object>(base: T, local: T, remote: T): T {
  const out = { ...local };
  for (const k of Object.keys({
    ...base,
    ...local,
    ...remote,
  }) as (keyof T)[]) {
    out[k] = choose(base[k], local[k], remote[k]);
  }
  return out;
}
function union<T>(...sets: T[][]) {
  return Array.from(new Set(sets.flat()));
}
function records<T extends { id: string }>(
  b: T[],
  l: T[],
  r: T[],
  combine: (b: T, l: T, r: T) => T = fields,
): T[] {
  const map = (rows: T[]) => new Map(rows.map((x) => [x.id, x]));
  const base = map(b),
    local = map(l),
    remote = map(r);
  return union(
    l.map((x) => x.id),
    r.map((x) => x.id),
  ).flatMap((id) => {
    const before = base.get(id),
      left = local.get(id),
      right = remote.get(id);
    const result =
      before && left && right
        ? combine(before, left, right)
        : choose(before, left, right);
    return result ? [result] : [];
  });
}

export function merge(base: Data, local: Data, remote: Data): Data {
  if (same(base, remote) || same(local, remote)) return local;
  if (same(base, local)) return remote;
  if (local.sample !== base.sample || remote.sample !== base.sample)
    throw new Conflict("Planner reset");
  const result = empty();
  result.name = choose(base.name, local.name, remote.name);
  result.sample = local.sample;
  result.tasks = records(base.tasks, local.tasks, remote.tasks);
  result.goals = records(base.goals, local.goals, remote.goals);
  result.habits = records(
    base.habits,
    local.habits,
    remote.habits,
    (b, l, r) => ({
      ...fields(
        { ...b, checks: [] },
        { ...l, checks: [] },
        { ...r, checks: [] },
      ),
      checks: union(l.checks, r.checks)
        .filter((day) =>
          choose(
            b.checks.includes(day),
            l.checks.includes(day),
            r.checks.includes(day),
          ),
        )
        .sort(),
    }),
  );
  for (const key of union(
    Object.keys(local.reviews),
    Object.keys(remote.reviews),
  )) {
    const b = base.reviews[key],
      l = local.reviews[key],
      r = remote.reviews[key];
    const review =
      l && r
        ? fields(
            b || { win: "", miss: "", learn: "", mood: "", rest: false },
            l,
            r,
          )
        : choose(b, l, r);
    if (review) result.reviews[key] = review;
  }
  // Sessions are prepended. Preserve identical sessions completed independently.
  const added = (rows: Data["sessions"]) => {
    const n = rows.length - base.sessions.length;
    if (n < 0 || !same(rows.slice(n), base.sessions))
      throw new Conflict("History changed");
    return rows.slice(0, n);
  };
  result.sessions = same(local.sessions, remote.sessions)
    ? local.sessions
    : [...added(local.sessions), ...added(remote.sessions), ...base.sessions];
  const counts = new Map<string, number>();
  for (const t of result.tasks) {
    if (t.top) counts.set(t.date, (counts.get(t.date) || 0) + 1);
    if (
      (counts.get(t.date) || 0) > 3 ||
      (t.goal && !result.goals.some((g) => g.id === t.goal))
    )
      throw new Conflict("Overlapping task changes");
  }
  return restore(JSON.stringify(result));
}
