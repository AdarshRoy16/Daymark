export const dateKey = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export const parseDay = (k: string) => new Date(k + "T12:00:00");
export function shift(k: string, n: number) {
  const d = parseDay(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
export const days = (start: string, n: number) =>
  Array.from({ length: n }, (_, i) => shift(start, i));
export const week = (k: string) =>
  days(shift(k, -((parseDay(k).getDay() + 6) % 7)), 7);
export const uid = () => crypto.randomUUID();
export type Task = {
  id: string;
  title: string;
  date: string;
  time: string;
  category: string;
  top: boolean;
  done: boolean;
  goal: string;
};
export type Goal = {
  id: string;
  title: string;
  due: string;
  steps: { title: string; done: boolean }[];
};
export type Habit = {
  id: string;
  title: string;
  from: string;
  checks: string[];
  end?: string;
};
export type Review = {
  win: string;
  miss: string;
  learn: string;
  mood: string;
  rest: boolean;
};
export type Timer = {
  minutes: number;
  left: number;
  until: number;
  task: string;
};
export type Data = {
  version: 1;
  name: string;
  tasks: Task[];
  goals: Goal[];
  habits: Habit[];
  reviews: Record<string, Review>;
  sessions: { date: string; minutes: number; title: string }[];
  timer: Timer;
  sample: boolean;
};
export const newTimer = (minutes = 25, task = ""): Timer => ({
  minutes,
  left: minutes * 60,
  until: 0,
  task,
});
export const remaining = (t: Timer, now: number) =>
  t.until ? Math.max(0, Math.ceil((t.until - now) / 1000)) : t.left;
export const empty = (): Data => ({
  version: 1,
  name: "Adarsh",
  tasks: [],
  goals: [],
  habits: [],
  reviews: {},
  sessions: [],
  timer: newTimer(),
  sample: false,
});
export const active = (h: Habit, k: string) =>
  h.from <= k && (!h.end || h.end > k);
export function streak(h: Habit, k: string) {
  const checks = new Set(h.checks);
  if (!checks.has(k)) k = shift(k, -1);
  let n = 0;
  while (checks.has(k)) {
    n++;
    k = shift(k, -1);
  }
  return n;
}
export const progress = (items: { done: boolean }[]) => ({
  done: items.filter((i) => i.done).length,
  total: items.length,
  pct: items.length
    ? Math.round((items.filter((i) => i.done).length * 100) / items.length)
    : 0,
});
export const goalProgress = (d: Data, g: Goal) =>
  progress([...g.steps, ...d.tasks.filter((t) => t.goal === g.id)]);
export function score(d: Data, k: string, today: string) {
  if (k > today) return 0;
  if (d.reviews[k]?.rest) return 4;
  const p = progress([
    ...d.tasks.filter((t) => t.date === k),
    ...d.habits
      .filter((h) => active(h, k))
      .map((h) => ({ done: h.checks.includes(k) })),
  ]);
  return !p.total ? 0 : p.pct >= 80 ? 3 : p.done ? 2 : k === today ? 0 : 1;
}
export function sample(today: string) {
  const d = empty();
  d.sample = true;
  d.goals = [
    "Run a 10K",
    "Build a reading habit",
    "Complete design course",
  ].map((title, i) => ({
    title,
    due: shift(today, [48, 30, 65][i]),
    id: uid(),
    steps: [
      ["Choose a route", "Run 3 km", "Run 5 km", "Run 8 km", "Race day"],
      ["Choose a book", "Finish first book", "Finish second book"],
      ["Enrol", "Module 1", "Module 2", "Final project"],
    ][i].map((title, j) => ({ title, done: j < 2 })),
  }));
  d.tasks = [
    "Morning run",
    "Review trading journal",
    "Design course assignment",
    "Read 20 pages",
    "Plan tomorrow",
  ].map((title, i) => ({
    title,
    id: uid(),
    date: today,
    time: ["07:00", "09:30", "11:00", "18:00", "21:00"][i],
    top: i < 3,
    done: i === 0,
    category: ["Health", "Trading", "Work", "Learning", "Personal"][i],
    goal: d.goals[[0, -1, 2, 1, -1][i]]?.id || "",
  }));
  d.timer.task = d.tasks[1].id;
  d.habits = ["Drink water", "Daily movement", "Read a book", "Meditate"].map(
    (title, i) => ({
      title,
      id: uid(),
      from: shift(today, -34),
      checks: days(shift(today, -34), 35).filter((_, j) =>
        j === 34 ? i < 2 : (j + 3 * i) % 7 !== 0 && j % 11 !== 0,
      ),
    }),
  );
  return d;
}
export function restore(raw: string): Data {
  const d = JSON.parse(raw);
  const str = (x: unknown) => typeof x === "string";
  const day = (x: string) =>
    str(x) && /^\d{4}-\d\d-\d\d$/.test(x) && dateKey(parseDay(x)) === x;
  const flag = (x: unknown) => typeof x === "boolean";
  const item = (i: any) => str(i.title) && flag(i.done);
  const list = (a: any, test: (x: any) => boolean) =>
    Array.isArray(a) && a.every(test);
  const timer = d.timer;
  if (
    d.version !== 1 ||
    !str(d.name) ||
    !flag(d.sample) ||
    !list(
      d.tasks,
      (t) =>
        item(t) &&
        day(t.date) &&
        str(t.id) &&
        str(t.goal) &&
        str(t.time) &&
        str(t.category) &&
        flag(t.top),
    ) ||
    !list(
      d.goals,
      (g) => str(g.id) && str(g.title) && day(g.due) && list(g.steps, item),
    ) ||
    !list(
      d.habits,
      (h) =>
        str(h.id) &&
        str(h.title) &&
        day(h.from) &&
        (!h.end || day(h.end)) &&
        list(h.checks, day),
    ) ||
    !list(
      d.sessions,
      (s) => day(s.date) && Number.isFinite(s.minutes) && str(s.title),
    ) ||
    !d.reviews ||
    typeof d.reviews !== "object" ||
    Array.isArray(d.reviews) ||
    !Object.entries<Review>(d.reviews).every(
      ([k, r]) =>
        day(k) && [r.win, r.miss, r.learn, r.mood].every(str) && flag(r.rest),
    ) ||
    !str(timer.task) ||
    !Number.isInteger(timer.minutes) ||
    timer.minutes < 1 ||
    timer.minutes > 180 ||
    !Number.isFinite(timer.left) ||
    !Number.isFinite(timer.until)
  )
    throw Error("Invalid backup");
  return d;
}
