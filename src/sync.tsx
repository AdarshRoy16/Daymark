import { useEffect, useRef, useState } from "react";
import { Cloud, CloudOff, Download, Upload, RefreshCw } from "lucide-react";
import { restore, type Data } from "./model.ts";
import { merge, Conflict, same, shared } from "./merge.ts";

const pairingKey = "daymark.pair.v1",
  anchorKey = "daymark.sync.v1";
type Anchor = { channel: string; revision: number; data: Data };
type ResponseData = { channel: string; revision: number; data?: Data | null };
type Bridge = { send: (id: number, config: string, payload: string) => void };
const native = (window as any).DaymarkSync as Bridge | undefined;
const desktop = !native && location.hostname === "127.0.0.1";
let requestId = 0;
const pending = new Map<number, (status: number, raw: string) => void>();
(window as any).daymarkReply = (id: number, status: number, raw: string) =>
  pending.get(id)?.(status, raw);
class NetworkError extends Error {
  constructor(public status: number) {
    super();
  }
}
async function request(payload: unknown, endpoint = "sync") {
  const body = JSON.stringify(payload);
  if (native)
    return new Promise<any>((resolve, reject) => {
      const id = ++requestId;
      const timeout = setTimeout(() => {
        pending.delete(id);
        reject(new NetworkError(0));
      }, 25000);
      pending.set(id, (status, raw) => {
        clearTimeout(timeout);
        pending.delete(id);
        if (status !== 200) return reject(new NetworkError(status));
        try {
          resolve(JSON.parse(raw));
        } catch (e) {
          reject(e);
        }
      });
      native.send(id, localStorage.getItem(pairingKey) || "", body);
    });
  const response = await fetch("/api/" + endpoint, {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "X-Daymark": "1" },
    body,
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new NetworkError(response.status);
  return response.json();
}
function readAnchor(): Anchor | undefined {
  const raw = localStorage.getItem(anchorKey);
  if (!raw) return;
  const anchor = JSON.parse(raw);
  return { ...anchor, data: restore(JSON.stringify(anchor.data)) };
}
const count = (d: Data) =>
  d.tasks.length +
  " tasks, " +
  d.habits.length +
  " habits, " +
  d.goals.length +
  " goals, " +
  Object.keys(d.reviews).length +
  " reviews";
export function SyncPanel({
  data,
  apply,
  visible,
  editing,
  settings,
}: {
  data: Data;
  apply: (d: Data) => void;
  visible: boolean;
  editing: boolean;
  settings: () => void;
}) {
  const [paired, setPaired] = useState(
    () => desktop || !!(native && localStorage.getItem(pairingKey)),
  );
  const [message, status] = useState("Connecting…"),
    [hint, note] = useState("");
  const [clash, conflict] = useState<Anchor>(),
    [busy, working] = useState(false);
  const current = useRef(data),
    locked = useRef(false),
    blocked = useRef(editing);
  current.current = data;
  blocked.current = editing;
  const [last, stamp] = useState("");
  function save(anchor: Anchor, next: Data) {
    const nextLocal = { ...next, timer: current.current.timer };
    // Persist the local copy first. A crash must never advance the base ahead of it.
    if (!same(current.current, nextLocal)) {
      localStorage.setItem("daymark.v1", JSON.stringify(nextLocal));
      apply(nextLocal);
    }
    localStorage.setItem(anchorKey, JSON.stringify(anchor));
    conflict(undefined);
    status("Synced");
    stamp(new Date().toLocaleTimeString());
  }
  async function run(choice?: "local" | "remote") {
    if (
      !paired ||
      locked.current ||
      blocked.current ||
      (!choice && clash) ||
      document.hidden
    )
      return;
    if (localStorage.getItem("daymark.v1") !== JSON.stringify(current.current))
      return;
    locked.current = true;
    working(true);
    const initial = current.current;
    try {
      const local = shared(initial),
        base = readAnchor();
      const answer: ResponseData = await request({
        known: base?.revision,
        channel: base?.channel,
      });
      if (
        initial !== current.current ||
        blocked.current ||
        localStorage.getItem("daymark.v1") !== JSON.stringify(initial)
      )
        return;
      if (!answer.channel || !Number.isInteger(answer.revision)) throw Error();
      const remote = answer.data
        ? restore(JSON.stringify(answer.data))
        : answer.revision === base?.revision
          ? base.data
          : undefined;
      const anchor = {
        channel: answer.channel,
        revision: answer.revision,
        data: remote || local,
      };
      let next = local;
      if (remote && !same(local, remote)) {
        if (
          choice &&
          clash?.revision === answer.revision &&
          clash.channel === answer.channel
        ) {
          next = choice === "remote" ? remote : local;
        } else {
          try {
            if (!base || choice) throw new Conflict();
            next = merge(base.data, local, remote);
          } catch (e) {
            if (!(e instanceof Conflict)) throw e;
            conflict(anchor);
            status("Review changes");
            return;
          }
        }
      }
      if (!same(next, remote)) {
        if (
          document.activeElement?.matches("input,textarea") &&
          !choice &&
          !same(local, next)
        )
          return;
        const result: ResponseData = await request({
          revision: answer.revision,
          channel: answer.channel,
          data: next,
        });
        if (result.revision !== answer.revision + 1) throw Error();
        anchor.revision = result.revision;
        anchor.data = next;
        if (current.current !== initial || blocked.current) {
          // Reconcile the new local edits with this write on the next poll.
          if (same(next, local))
            localStorage.setItem(anchorKey, JSON.stringify(anchor));
          status("Changes queued");
          return;
        }
      }
      if (
        !same(local, next) &&
        document.activeElement?.matches("input,textarea") &&
        !choice
      )
        return;
      save(anchor, next);
    } catch (e) {
      const code = e instanceof NetworkError ? e.status : 0;
      status(
        code === 401
          ? "Pairing revoked"
          : code === 409
            ? "Retrying sync"
            : code === 413
              ? "Plan too large"
              : e instanceof DOMException && e.name === "QuotaExceededError"
                ? "Storage full"
                : "Offline · edits queued",
      );
      if (code === 409 && choice) conflict(undefined);
    } finally {
      locked.current = false;
      working(false);
    }
  }
  const poll = useRef(run);
  poll.current = run;
  useEffect(() => {
    if (!paired) return;
    const refresh = () => void poll.current();
    const interval = setInterval(refresh, 8000);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [paired]);
  useEffect(() => {
    if (!paired) return;
    const id = setTimeout(() => void poll.current(), 750);
    return () => clearTimeout(id);
  }, [data, paired, editing]);
  async function pairFile() {
    try {
      const info = await request({}, "pair");
      if (!info.ip) return note("Connect your Mac to Wi-Fi, then try again.");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(info)], { type: "application/json" }),
      );
      a.download = "Daymark-pair.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      note(
        "Transfer this private file to Android. Delete both copies after pairing.",
      );
    } catch {
      note("Start Daymark.command on this Mac first.");
    }
  }
  async function connect(file: File) {
    try {
      const pair = JSON.parse(await file.text());
      if (
        pair.daymarkPair !== 1 ||
        !/^[_a-zA-Z0-9-]{43}$/.test(pair.token) ||
        !/^[-a-zA-Z0-9]+\.local$/.test(pair.host) ||
        !/^\d+(\.\d+){3}$/.test(pair.ip) ||
        !/^\w{64}$/.test(pair.pin) ||
        !pair.channel
      )
        throw Error();
      const base = readAnchor();
      if (base && base.channel !== pair.channel) {
        if (
          !confirm(
            "Pair with a different Mac? You will choose which plan to keep.",
          )
        )
          return;
        localStorage.removeItem(anchorKey);
      }
      localStorage.setItem(pairingKey, JSON.stringify(pair));
      conflict(undefined);
      setPaired(true);
      status("Connecting…");
      note("Pairing file saved. Keep Daymark open on both devices.");
    } catch {
      note("Choose a valid Daymark-pair.json from your Mac.");
    }
  }
  if (!visible)
    return clash ? (
      <button className="syncAlert" onClick={settings}>
        Sync paused · Review changes in Settings
      </button>
    ) : null;
  return (
    <div className="sync">
      <h3>Wi-Fi sync</h3>
      <div className="line">
        <strong>
          {paired && message === "Synced" ? <Cloud /> : <CloudOff />}{" "}
          {paired ? message : "Not paired"}
        </strong>
        {paired && !clash && (
          <button disabled={busy} onClick={() => run()}>
            <RefreshCw /> Sync now
          </button>
        )}
      </div>
      {last && <small>Last synced at {last}</small>}
      {clash && (
        <div className="compare">
          <p>
            Choose which entire plan to keep on both devices. Export a backup
            first if you need both. If this phone is new, use the Mac plan.
          </p>
          <p>
            This device · {count(data)}
            {data.sample ? " (sample plan)" : ""}
          </p>
          <p>
            Mac sync service · {count(clash.data)}
            {clash.data.sample ? " (sample plan)" : ""}
          </p>
          <div className="flex wrap">
            <button
              disabled={busy}
              className="primary"
              onClick={() => {
                if (
                  confirm(
                    "Replace this device’s planner with the synced Mac copy?",
                  )
                )
                  run("remote");
              }}
            >
              Use Mac copy
            </button>
            <button
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    "Replace the synced plan on all devices with this device’s copy?",
                  )
                )
                  run("local");
              }}
            >
              Keep this device
            </button>
          </div>
        </div>
      )}
      <p>
        Keep the Mac launcher running on the same private Wi-Fi. Edits sync
        while Daymark is open and resume after reconnecting. The active timer
        stays local.
      </p>
      {desktop ? (
        <>
          <p>
            Pair Android once. Anyone with this file on the network can access
            and change your plan. Transfer it privately.
          </p>
          <div className="flex wrap">
            <button
              className="primary"
              disabled={!last || !!clash}
              onClick={pairFile}
            >
              <Download /> Save pairing file
            </button>
            <button
              onClick={async () => {
                if (
                  confirm(
                    "Disconnect every paired phone and invalidate all pairing files?",
                  )
                )
                  try {
                    await request({}, "revoke");
                    note(
                      "Phones disconnected. Generate a fresh file to reconnect.",
                    );
                  } catch {
                    note("Could not reach the Mac launcher.");
                  }
              }}
            >
              Revoke phones
            </button>
          </div>
        </>
      ) : native ? (
        <div className="flex wrap">
          <label className="file">
            <Upload /> Pair with Mac
            <input
              type="file"
              disabled={busy}
              accept=".json,application/json"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) connect(f);
              }}
            />
          </label>
          {paired && (
            <button
              disabled={busy}
              onClick={() => {
                localStorage.removeItem(pairingKey);
                setPaired(false);
                conflict(undefined);
                stamp("");
                note("Disconnected. Your data is still on this phone.");
              }}
            >
              Disconnect
            </button>
          )}
        </div>
      ) : (
        <p>Use the Mac launcher or the Android app to enable pairing.</p>
      )}
      {hint && <p role="status">{hint}</p>}
    </div>
  );
}
