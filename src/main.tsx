/// <reference types="vite/client" />
import { SyncPanel } from "./sync.tsx";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  CalendarDays,
  CalendarCheck,
  Target,
  ListChecks,
  Timer as Clock,
  Moon,
  Grid3X3,
  Settings,
  Plus,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Check,
  Play,
  Pause,
  RotateCcw,
  Star,
  Sun,
  Menu,
  X,
  Flame,
  Trash2,
  Pencil,
  GlassWater,
  Footprints,
  BookOpen,
  Leaf,
  ArrowRight,
  Download,
  Upload,
  Sunset,
  MoreHorizontal,
} from "lucide-react";
import {
  dateKey,
  parseDay,
  shift,
  days,
  week,
  uid,
  empty,
  sample,
  active,
  streak,
  progress,
  goalProgress,
  score,
  newTimer,
  remaining,
  restore,
  type Task,
  type Data,
  type Goal,
  type Habit,
  type Review,
} from "./model.ts";
import "./style.css";

const nav = [
  ["Overview", LayoutDashboard],
  ["Daily planner", CalendarCheck],
  ["Calendar", CalendarDays],
  ["Goals", Target],
  ["Habits", ListChecks],
  ["Focus timer", Clock],
  ["Night routine", Moon],
  ["Year in pixels", Grid3X3],
  ["Settings", Settings],
] as const;
const cats = ["Personal", "Work", "Health", "Trading", "Learning"];
const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const format = (
  k: string,
  opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) => parseDay(k).toLocaleDateString("en-US", opts);
const full = (k: string) =>
  format(k, { weekday: "long", day: "numeric", month: "long" });
const monthStart = (k: string) => k.slice(0, 8) + "01";
function month(k: string, n: number) {
  const d = parseDay(monthStart(k));
  d.setMonth(d.getMonth() + n);
  return dateKey(d);
}
const storage = "daymark.v1";
function load() {
  const raw = localStorage.getItem(storage);
  return raw ? restore(raw) : sample(dateKey());
}
type Modal =
  | "Task"
  | "Goal"
  | "Habit"
  | "Reset"
  | "Restore"
  | "Delete"
  | "Duration"
  | "Sample";
const blankReview = (): Review => ({
  win: "",
  miss: "",
  learn: "",
  mood: "",
  rest: false,
});
const pad = (n: number) => String(n).padStart(2, "0");
const getTime = (s: string) => (s ? Number(s.split(":")[0]) % 12 || 12 : 0);
const timeText = (s: string) =>
  s
    ? getTime(s) + s.slice(2) + (Number(s.slice(0, 2)) < 12 ? " AM" : " PM")
    : "Anytime";
const meter = (pct: number) => (
  <div className="meter">
    <i style={{ width: pct + "%" }} />
  </div>
);
function App({ initial }: { initial: Data }) {
  const [d, set] = useState(initial),
    [now, tick] = useState(Date.now);
  const today = dateKey(new Date(now)),
    [date, pick] = useState(today),
    [page, show] = useState(0);
  const [drawer, menu] = useState(false),
    [modal, open] = useState<Modal | null>(null),
    [id, edit] = useState(""),
    [target, when] = useState(today),
    [link, attach] = useState("");
  const [filter, select] = useState("All"),
    [toast, notify] = useState(""),
    [error, warn] = useState(""),
    [backup, prepare] = useState<Data>(),
    [storageError, fail] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    previous = useRef(today);
  const [deleting, removeType] = useState<Modal>("Task");
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (
        e.key === storage &&
        e.newValue &&
        localStorage.getItem(storage) === e.newValue
      ) {
        try {
          set(restore(e.newValue));
        } catch {
          fail(true);
        }
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const timer = d.timer,
    left = remaining(timer, now);
  const update = (patch: Partial<Data>) => set((old) => ({ ...old, ...patch }));
  const go = (i: number, k = today) => {
    show(i);
    pick(k);
    menu(false);
    select("All");
    window.scrollTo(0, 0);
  };
  const popup = (m: Modal, key = "", k = date, goal = "") => {
    edit(key);
    when(k);
    attach(goal);
    warn("");
    open(m);
  };
  useEffect(() => {
    const i = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  useEffect(() => {
    if (previous.current === date) pick(today);
    previous.current = today;
  }, [today]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    try {
      localStorage.setItem(storage, JSON.stringify(d));
      fail(false);
    } catch {
      fail(true);
    }
  }, [d]);
  useEffect(() => {
    if (toast) {
      const i = setTimeout(() => notify(""), 3500);
      return () => clearTimeout(i);
    }
  }, [toast]);
  useEffect(() => {
    if (timer.until && left === 0) {
      const title =
        d.tasks.find((t) => t.id === timer.task)?.title || "Open focus";
      update({
        sessions: [
          {
            date: dateKey(new Date(timer.until)),
            minutes: timer.minutes,
            title,
          },
          ...d.sessions,
        ],
        timer: newTimer(timer.minutes, timer.task),
      });
      notify("Focus complete · " + timer.minutes + " minutes saved");
    }
  }, [left, timer]);
  const tasks = (k: string) =>
    d.tasks
      .filter((t) => t.date === k)
      .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
  const daily = tasks(date),
    p = progress(daily),
    habits = d.habits.filter((h) => active(h, date)),
    review = d.reviews[date] || blankReview();
  const task = d.tasks.find((t) => t.id === id),
    goal = d.goals.find((g) => g.id === id),
    habit = d.habits.find((h) => h.id === id);
  const topCount = (k: string, except = "") =>
    tasks(k).filter((t) => t.top && t.id !== except).length;
  const patchTask = (t: Task, patch: Partial<Task>) => {
    if ((patch.top ?? t.top) && topCount(patch.date || t.date, t.id) >= 3)
      return notify("Three priorities already selected for that day");
    update({
      tasks: d.tasks.map((a) => (a.id === t.id ? { ...a, ...patch } : a)),
    });
  };
  const checkHabit = (h: Habit, k: string) =>
    update({
      habits: d.habits.map((a) =>
        a.id === h.id
          ? {
              ...h,
              checks: h.checks.includes(k)
                ? h.checks.filter((v) => v !== k)
                : [...h.checks, k],
            }
          : a,
      ),
    });
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget),
      val = (key: string) => String(data.get(key) || "").trim(),
      title = val("title");
    if (["Task", "Goal", "Habit"].includes(modal || "") && !title)
      return warn("Please enter a name.");
    if (modal === "Task") {
      const t = {
        title,
        id: id || uid(),
        top: !!val("top"),
        done: task?.done || false,
        date: val("date"),
        time: val("time"),
        category: val("category"),
        goal: val("goal"),
      };
      if (t.top && topCount(t.date, id) >= 3)
        return warn("Only three priorities per day. Unstar a task first.");
      update({ tasks: [...d.tasks.filter((a) => a.id !== id), t] });
      select("All");
      notify("Task saved for " + format(t.date));
    }
    if (modal === "Goal") {
      const steps = val("steps")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((title) => ({
          title,
          done: goal?.steps.some((s) => s.title === title && s.done) || false,
        }));
      update({
        goals: [
          ...d.goals.filter((g) => g.id !== id),
          { id: id || uid(), title, due: val("due"), steps },
        ],
      });
    }
    if (modal === "Habit")
      update({
        habits: habit
          ? d.habits.map((h) => (h.id === id ? { ...h, title } : h))
          : [...d.habits, { id: uid(), title, from: target, checks: [] }],
      });
    if (modal === "Duration")
      update({ timer: newTimer(+val("minutes"), timer.task) });
    if (modal === "Delete") {
      if (deleting === "Task")
        update({
          tasks: d.tasks.filter((a) => a.id !== id),
          timer: timer.task === id ? newTimer(timer.minutes) : timer,
        });
      if (deleting === "Goal")
        update({
          goals: d.goals.filter((g) => g.id !== id),
          tasks: d.tasks.map((t) => (t.goal === id ? { ...t, goal: "" } : t)),
        });
      if (deleting === "Habit")
        update({ habits: d.habits.filter((h) => h.id !== id) });
    }
    if (modal === "Reset" || modal === "Sample" || modal === "Restore") {
      set(
        modal === "Restore"
          ? backup!
          : modal === "Sample"
            ? sample(today)
            : { ...empty(), name: d.name },
      );
      go(0);
    }
    open(null);
  }
  function download() {
    const raw = JSON.stringify(d),
      name = "daymark-" + today + ".json";
    if ((window as any).Daymark) {
      (window as any).Daymark.save(raw);
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const add = (k = date, g = "") => (
    <button className="primary" onClick={() => popup("Task", "", k, g)}>
      <Plus /> Add task
    </button>
  );
  function arrows(fn: (n: number) => void) {
    return (
      <div className="arrows">
        <button aria-label="Previous" onClick={() => fn(-1)}>
          <ChevronLeft />
        </button>
        <button aria-label="Next" onClick={() => fn(1)}>
          <ChevronRight />
        </button>
      </div>
    );
  }
  const more = (i: number) => (
    <button aria-label={"Open " + nav[i][0]} onClick={() => go(i, date)}>
      <ArrowUpRight />
    </button>
  );
  function row(t: Task) {
    return (
      <div key={t.id} className={"task " + (t.done ? "finished" : "")}>
        <button
          aria-label={"Complete " + t.title}
          aria-pressed={t.done}
          className="check"
          onClick={() => patchTask(t, { done: !t.done })}
        >
          {t.done && <Check />}
        </button>
        <button className="title" onClick={() => popup("Task", t.id)}>
          {t.title}
        </button>
        <span className={"tag c" + cats.indexOf(t.category)}>{t.category}</span>
        <small>{timeText(t.time)}</small>
        <button
          title="Top 3 priority"
          aria-label={"Priority " + t.title}
          aria-pressed={t.top}
          className={t.top ? "gold" : "dim"}
          onClick={() => patchTask(t, { top: !t.top })}
        >
          <Star />
        </button>
      </div>
    );
  }
  function planner() {
    const items = daily.filter(
      (t) =>
        filter === "All" ||
        (filter === "Top 3" ? t.top : filter === "Done" ? t.done : !t.done),
    );
    return (
      <section className="plan">
        <div className="line">
          <h2>{page === 0 ? "Daily planner" : full(date)}</h2>
          <div className="flex">
            {date !== today && (
              <button className="link" onClick={() => pick(today)}>
                Today
              </button>
            )}
            {arrows((n) => pick(shift(date, n * 7)))}
          </div>
        </div>
        <div className="week">
          {week(date).map((k, i) => (
            <button
              key={k}
              className={k === date ? "chosen" : k === today ? "today" : ""}
              onClick={() => pick(k)}
            >
              {labels[i]}
              <b>{+k.slice(-2)}</b>
              {tasks(k).some((t) => !t.done) && <i />}
            </button>
          ))}
        </div>
        <div className="line filters">
          <div className="flex">
            {["All", "Top 3", "To do", "Done"].map((s) => (
              <button
                key={s}
                className={filter === s ? "current" : ""}
                onClick={() => select(s)}
              >
                {s}
              </button>
            ))}
          </div>
          <small>
            {p.done}/{p.total} done
          </small>
        </div>
        {items.map(row)}
        {!items.length && (
          <p>
            {daily.length
              ? "No tasks in this view."
              : "A clear day. Add a task to get started."}
          </p>
        )}
        <button className="link bottom" onClick={() => popup("Task")}>
          <Plus /> Add task
        </button>
      </section>
    );
  }
  function habitCard() {
    return (
      <section className="habits">
        <div className="line">
          <h2>Habits</h2>
          {page === 0 ? more(4) : arrows((n) => pick(shift(date, 7 * n)))}
        </div>
        <div className="habit days">
          <small>
            {format(week(date)[0])} – {format(week(date)[6])}
          </small>
          {labels.map((s, i) => (
            <small key={s} className={date === week(date)[i] ? "accent" : ""}>
              {s[0]}
            </small>
          ))}
        </div>
        {d.habits
          .filter((h) => week(date).some((k) => active(h, k)))
          .map((h, i) => {
            const Icon = [GlassWater, Footprints, BookOpen, Leaf][i % 4];
            return (
              <div className="habit" key={h.id}>
                <button className="title" onClick={() => popup("Habit", h.id)}>
                  <Icon />
                  {h.title}
                  {page === 4 && (
                    <small>
                      <Flame />
                      {streak(h, today)}
                    </small>
                  )}
                </button>
                {week(date).map((k) => (
                  <button
                    key={k}
                    disabled={k > today || !active(h, k)}
                    title={h.title + " · " + full(k)}
                    aria-label={h.title + " " + k}
                    aria-pressed={h.checks.includes(k)}
                    onClick={() => checkHabit(h, k)}
                  >
                    {h.checks.includes(k) ? <Check /> : null}
                  </button>
                ))}
              </div>
            );
          })}
        {!d.habits.length && <p>Start with one small daily habit.</p>}
        <button
          className="link bottom"
          onClick={() => popup("Habit", "", page === 0 ? today : date)}
        >
          <Plus /> Add habit
        </button>
      </section>
    );
  }
  function focus() {
    const toggle = () => {
      const time = Date.now();
      tick(time);
      update({
        timer: timer.until
          ? { ...timer, left: remaining(timer, time), until: 0 }
          : { ...timer, until: time + left * 1000 },
      });
    };
    return (
      <section className="focus">
        <div className="line">
          <h2>Focus timer</h2>
          {page === 0 ? (
            more(5)
          ) : (
            <button disabled={!!timer.until} onClick={() => popup("Duration")}>
              <Pencil /> Duration
            </button>
          )}
        </div>
        <div className="timer">
          <div className="dial">
            <svg viewBox="0 0 110 110">
              <circle cx="55" cy="55" r="51" />
              <circle
                cx="55"
                cy="55"
                r="51"
                pathLength="100"
                strokeDasharray={(100 * left) / (timer.minutes * 60) + " 100"}
              />
            </svg>
            <button
              disabled={!!timer.until}
              title="Change duration"
              onClick={() => popup("Duration")}
            >
              {pad(Math.floor(left / 60))}:{pad(left % 60)}
            </button>
          </div>
          <div className="controls">
            <small>{timer.until ? "Focusing on" : "Focus on"}</small>
            <select
              aria-label="Focus task"
              disabled={!!timer.until || left !== timer.minutes * 60}
              value={timer.task}
              onChange={(e) =>
                update({ timer: { ...timer, task: e.target.value } })
              }
            >
              <option value="">Open focus</option>
              {d.tasks
                .filter(
                  (t) => t.id === timer.task || (t.date === today && !t.done),
                )
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
            </select>
            <div className="flex">
              <button className="start" onClick={toggle}>
                {timer.until ? <Pause /> : <Play />}
                {timer.until
                  ? "Pause"
                  : left < timer.minutes * 60
                    ? "Resume"
                    : "Start"}
              </button>
              <button
                className="reset"
                title="Reset timer"
                aria-label="Reset timer"
                onClick={() =>
                  update({ timer: newTimer(timer.minutes, timer.task) })
                }
              >
                <RotateCcw />
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }
  function goals() {
    return (
      <section>
        <div className="line">
          <h2>Goal progress</h2>
          {page === 0 ? (
            more(3)
          ) : (
            <button className="link" onClick={() => popup("Goal")}>
              <Plus /> Add goal
            </button>
          )}
        </div>
        {(page === 0 ? d.goals.slice(0, 3) : d.goals).map((g, i) => {
          const gp = goalProgress(d, g);
          return (
            <div className={"goal color" + (i % 3)} key={g.id}>
              <button className="line" onClick={() => popup("Goal", g.id)}>
                <strong>{g.title}</strong>
                <b>{gp.pct}%</b>
              </button>
              {meter(gp.pct)}
              {page === 3 && (
                <>
                  <p>
                    {gp.done} of {gp.total} steps and tasks · Due {full(g.due)},{" "}
                    {g.due.slice(0, 4)}
                  </p>
                  {g.steps.map((s, j) => (
                    <label className="step" key={j}>
                      <input
                        type="checkbox"
                        checked={s.done}
                        onChange={() =>
                          update({
                            goals: d.goals.map((a) =>
                              a !== g
                                ? a
                                : {
                                    ...g,
                                    steps: g.steps.map((x) =>
                                      x === s ? { ...s, done: !s.done } : x,
                                    ),
                                  },
                            ),
                          })
                        }
                      />
                      {s.title}
                    </label>
                  ))}
                  {d.tasks
                    .filter((t) => t.goal === g.id)
                    .map((t) => (
                      <div key={t.id}>
                        <small>{format(t.date)}</small>
                        {row(t)}
                      </div>
                    ))}
                  <div className="flex">
                    {add(today, g.id)}
                    <button onClick={() => popup("Goal", g.id)}>
                      <Pencil /> Edit goal
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })}
        {!d.goals.length && (
          <button className="link bottom" onClick={() => popup("Goal")}>
            <Plus /> Create your first goal
          </button>
        )}
      </section>
    );
  }
  function calendar() {
    const start = monthStart(date);
    return (
      <section>
        <div className="line">
          <h2>{format(date, { month: "long", year: "numeric" })}</h2>
          {arrows((n) => pick(month(date, n)))}
        </div>
        <div className="calendar">
          {labels.map((l) => (
            <small key={l}>{l}</small>
          ))}
          {days(week(start)[0], 42).map((k) => (
            <button
              key={k}
              className={
                (k === date ? "chosen " : k === today ? "today " : "") +
                (monthStart(k) !== start ? "dim" : "")
              }
              onClick={() => pick(k)}
            >
              {+k.slice(-2)}
              <span>
                {tasks(k).length > 0 && <i />}
                {d.goals.some((g) => g.due === k) && <i className="deadline" />}
              </span>
            </button>
          ))}
        </div>
        <small>Green · scheduled tasks　 Orange · goal deadlines</small>
        {d.goals
          .filter((g) => g.due === date)
          .map((g) => (
            <button key={g.id} className="link bottom" onClick={() => go(3)}>
              Due today · {g.title}
            </button>
          ))}
      </section>
    );
  }
  function night() {
    const change = (patch: Partial<Review>) =>
      update({ reviews: { ...d.reviews, [date]: { ...review, ...patch } } });
    const next = shift(date, 1);
    return (
      <section>
        <div className="line">
          <h2>{full(date)}</h2>
          {arrows((n) => pick(shift(date, n)))}
        </div>
        <p>
          {p.done} of {p.total} tasks complete ·{" "}
          {habits.filter((h) => h.checks.includes(date)).length} of{" "}
          {habits.length} habits checked
        </p>
        <label className="step">
          <input
            type="checkbox"
            checked={review.rest}
            onChange={(e) => change({ rest: e.target.checked })}
          />
          Planned rest day
        </label>
        <label>
          Mood and energy
          <select
            value={review.mood}
            onChange={(e) => change({ mood: e.target.value })}
          >
            {["", "Exhausted", "Low", "Okay", "Good", "Energized"].map((v) => (
              <option key={v} value={v}>
                {v || "Choose a mood"}
              </option>
            ))}
          </select>
        </label>
        {(["win", "miss", "learn"] as const).map((s, i) => (
          <label key={s}>
            {
              [
                "What went well?",
                "What did you miss and why?",
                "What did you learn?",
              ][i]
            }
            <textarea
              value={review[s]}
              onChange={(e) => change({ [s]: e.target.value })}
            />
          </label>
        ))}
        <small>Changes save automatically on this device.</small>
        <h3>Unfinished tasks</h3>
        {daily
          .filter((t) => !t.done)
          .map((t) => (
            <div key={t.id} className="line carry">
              <button onClick={() => popup("Task", t.id)}>{t.title}</button>
              <button
                className="link"
                onClick={() => patchTask(t, { date: next })}
              >
                Move to {format(next)} <ArrowRight />
              </button>
            </div>
          ))}
        <h3>Top 3 for {format(next)}</h3>
        {tasks(next)
          .filter((t) => t.top)
          .map(row)}
        <div className="flex">
          {add(next)}
          <button onClick={() => go(1, next)}>
            Plan next day <ArrowRight />
          </button>
        </div>
      </section>
    );
  }
  function pixels() {
    const year = date.slice(0, 4);
    return (
      <section>
        <div className="line">
          <h2>{year}</h2>
          {arrows((n) => pick(Number(year) + n + "-01-01"))}
        </div>
        <p>
          Each day combines tasks and habits. Select a square to open that day.
        </p>
        <div className="pixels">
          {Array.from({ length: 12 }, (_, i) => {
            const k = year + "-" + pad(i + 1) + "-01";
            return (
              <div key={k}>
                <small>{format(k, { month: "short" })}</small>
                {days(k, 31)
                  .filter((a) => monthStart(a) === k)
                  .map((a) => (
                    <button
                      key={a}
                      title={full(a)}
                      aria-label={a}
                      className={"pixel s" + score(d, a, today)}
                      onClick={() => go(1, a)}
                    />
                  ))}
              </div>
            );
          })}
        </div>
        <div className="legend">
          {["Unrecorded", "Missed", "Partial", "80% or more", "Rest"].map(
            (l, i) => (
              <small key={i}>
                <i className={"pixel s" + i} />
                {l}
              </small>
            ),
          )}
        </div>
      </section>
    );
  }
  function settings() {
    return (
      <section>
        <h2>Your planner</h2>
        <label>
          First name
          <input
            maxLength={35}
            value={d.name}
            onChange={(e) => update({ name: e.target.value })}
          />
        </label>
        <h3>Data & backup</h3>
        <p>
          Paired devices share planner changes. Export a backup before clearing
          your browser, removing Daymark or changing devices. Importing replaces
          the entire plan on all synced devices.
        </p>
        <div className="flex wrap">
          <button className="primary" onClick={download}>
            <Download /> Export backup
          </button>
          <label className="file">
            <Upload /> Import backup
            <input
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f)
                  try {
                    prepare(restore(await f.text()));
                    popup("Restore");
                  } catch {
                    notify("Unable to read this Daymark backup");
                  }
              }}
            />
          </label>
        </div>
        <h3>Start over</h3>
        <div className="flex wrap">
          <button className="danger" onClick={() => popup("Reset")}>
            Clear planner
          </button>
          <button onClick={() => popup("Sample")}>Load sample plan</button>
        </div>
      </section>
    );
  }
  const mins = d.sessions
    .filter((s) => s.date === today)
    .reduce((a, s) => a + s.minutes, 0);
  const summary = progress(tasks(today));
  const hour = new Date(now).getHours();
  function hero() {
    return (
      <div className="hero">
        <div className="eyebrow">
          <Sun />
          {full(today)}
        </div>
        <h1>
          Good {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}
          {d.name.trim() ? ", " + d.name.trim() : ""}!
        </h1>
        <div className="stats">
          <span>
            <CalendarCheck />
            {summary.done}/{summary.total} tasks
          </span>
          <span>
            <ListChecks />
            {
              d.habits.filter(
                (h) => active(h, today) && h.checks.includes(today),
              ).length
            }
            /{d.habits.filter((h) => active(h, today)).length} habits
          </span>
          <span>
            <Clock />
            {mins}m focus
          </span>
        </div>
      </div>
    );
  }
  return (
    <>
      <header>
        <button
          className="mobile"
          aria-label="Navigation"
          onClick={() => menu(true)}
        >
          <Menu />
        </button>
        <strong>{nav[page][0]}</strong>
        <div className="flex">
          {d.sample && (
            <button className="sample" onClick={() => popup("Reset")}>
              Sample plan
            </button>
          )}
          {page < 3 && add(date)}
        </div>
      </header>
      {drawer && <div className="shade" onClick={() => menu(false)} />}
      <aside className={drawer ? "visible" : ""}>
        <div className="brand">
          <img src="/mark.svg" width="37" />
          Daymark
          <button
            className="mobile"
            aria-label="Close menu"
            onClick={() => menu(false)}
          >
            <X />
          </button>
        </div>
        <nav>
          {nav.map(([title, Icon], i) => (
            <React.Fragment key={title}>
              {(i === 0 || i === 5) && (
                <small>{i === 0 ? "Workspace" : "Rituals & insights"}</small>
              )}
              <button
                className={page === i ? "active" : ""}
                onClick={() => go(i)}
              >
                <Icon />
                {title}
                {i === 5 && timer.until > 0 && <i />}
              </button>
            </React.Fragment>
          ))}
        </nav>
        <button className="profile" onClick={() => go(8)}>
          <b>{d.name.trim()[0]?.toUpperCase() || "D"}</b>
          <span>
            {d.name || "Daymark"}
            <small>Personal workspace</small>
          </span>
          <MoreHorizontal />
        </button>
      </aside>
      <main>
        <SyncPanel
          data={d}
          apply={set}
          visible={page === 8}
          editing={!!modal}
          settings={() => go(8)}
        />
        {storageError && (
          <p role="alert">
            Storage unavailable. Export a backup now to keep your changes.
          </p>
        )}
        {page === 0 ? (
          <>
            {hero()}
            <div className="dashboard">
              <div>
                {planner()}
                {goals()}
              </div>
              <div>
                {focus()}
                {habitCard()}
                <button className="night" onClick={() => go(6)}>
                  <Moon /> Night routine <ArrowRight />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="single">
            {page === 1 && (
              <>
                {planner()}
                <button className="night" onClick={() => go(6, date)}>
                  <Sunset /> Review {format(date)}
                  <ArrowRight />
                </button>
              </>
            )}
            {page === 2 && (
              <>
                {calendar()}
                {planner()}
              </>
            )}
            {page === 3 && goals()}
            {page === 4 && (
              <>
                {habitCard()}
                <p>
                  Flames show consecutive days through today or yesterday. Tap a
                  habit name to edit it.
                </p>
              </>
            )}
            {page === 5 && (
              <>
                {focus()}
                <section>
                  <h2>Focus history</h2>
                  <p>{mins} minutes today</p>
                  {d.sessions.map((s, i) => (
                    <div key={i} className="line carry">
                      <span>{s.title}</span>
                      <small>
                        {format(s.date)} · {s.minutes} min
                      </small>
                    </div>
                  ))}
                </section>
              </>
            )}
            {page === 6 && night()}
            {page === 7 && pixels()}
            {page === 8 && settings()}
          </div>
        )}
      </main>
      <dialog ref={dialog} onCancel={() => open(null)}>
        {modal && (
          <form key={modal} onSubmit={submit}>
            <div className="line">
              <h2>
                {["Task", "Goal", "Habit"].includes(modal)
                  ? (id ? "Edit " : "New ") + modal.toLowerCase()
                  : modal === "Duration"
                    ? "Focus duration"
                    : modal === "Delete"
                      ? "Delete " + deleting.toLowerCase() + "?"
                      : modal === "Restore"
                        ? "Restore backup?"
                        : modal === "Sample"
                          ? "Load example data?"
                          : "Start fresh?"}
              </h2>
              <button
                aria-label="Close"
                type="button"
                onClick={() => open(null)}
              >
                <X />
              </button>
            </div>
            {["Task", "Goal", "Habit"].includes(modal) && (
              <label>
                {modal} name
                <input
                  name="title"
                  maxLength={120}
                  required
                  autoFocus
                  defaultValue={task?.title || habit?.title || goal?.title}
                />
              </label>
            )}
            {modal === "Task" && (
              <>
                <div className="pair">
                  <label>
                    Date
                    <input
                      required
                      name="date"
                      type="date"
                      defaultValue={task?.date || target}
                    />
                  </label>
                  <label>
                    Time
                    <input name="time" type="time" defaultValue={task?.time} />
                  </label>
                </div>
                <label>
                  Area
                  <select name="category" defaultValue={task?.category}>
                    {cats.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Linked goal
                  <select name="goal" defaultValue={task?.goal || link}>
                    <option value="">None</option>
                    {d.goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="step">
                  <input
                    type="checkbox"
                    name="top"
                    defaultChecked={
                      task?.top ?? (page === 6 && topCount(target) < 3)
                    }
                  />
                  Top 3 priority
                </label>
              </>
            )}
            {modal === "Goal" && (
              <>
                <label>
                  Deadline
                  <input
                    name="due"
                    type="date"
                    required
                    defaultValue={goal?.due || shift(today, 30)}
                  />
                </label>
                <label>
                  Milestones, one per line
                  <textarea
                    name="steps"
                    rows={5}
                    defaultValue={goal?.steps.map((s) => s.title).join("\n")}
                  />
                </label>
                <p>Each milestone and linked task counts equally.</p>
              </>
            )}
            {modal === "Habit" && (
              <p>Daily from {full(habit?.from || target)}</p>
            )}
            {modal === "Duration" && (
              <label>
                Minutes (1–180)
                <input
                  type="number"
                  name="minutes"
                  min="1"
                  max="180"
                  required
                  defaultValue={timer.minutes}
                />
              </label>
            )}
            {modal === "Delete" && (
              <p>
                This removes the {deleting.toLowerCase()} and its history.
                Linked tasks will be kept.
              </p>
            )}
            {["Sample", "Reset", "Restore"].includes(modal) && (
              <p>
                This replaces planner data on all synced devices, including your
                edits. Export a backup in Settings first if you want to keep it.
              </p>
            )}
            {error && <p className="danger">{error}</p>}
            <footer>
              {id && modal !== "Delete" && (
                <button
                  type="button"
                  className="danger"
                  aria-label="Delete"
                  onClick={() => {
                    removeType(modal);
                    open("Delete");
                  }}
                >
                  <Trash2 />
                </button>
              )}
              <button type="button" onClick={() => open(null)}>
                Cancel
              </button>
              <button className="primary">
                {modal === "Delete"
                  ? "Delete"
                  : modal === "Reset"
                    ? "Clear all"
                    : modal === "Restore"
                      ? "Restore"
                      : modal === "Sample"
                        ? "Replace"
                        : "Save"}
              </button>
            </footer>
          </form>
        )}
      </dialog>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
try {
  root.render(<App initial={load()} />);
} catch {
  root.render(
    <p>
      Daymark could not read local storage. Your existing data has been left
      untouched.
    </p>,
  );
}
if (
  location.hostname !== "appassets.androidplatform.net" &&
  "serviceWorker" in navigator &&
  import.meta.env.PROD
)
  navigator.serviceWorker.register("/sw.js");
