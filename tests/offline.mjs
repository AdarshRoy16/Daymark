import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" });
const c = await b.newContext();
const p = await c.newPage();
p.on("console", (m) => console.log(m.text()));
p.on("pageerror", (e) => console.log(e));
p.on("requestfailed", (r) => console.log("failed", r.url(), r.failure()));
p.on("response", (r) =>
  console.log(r.url(), r.status(), r.fromServiceWorker()),
);
await p.goto("http://127.0.0.1:4173/");
await p.evaluate(() => navigator.serviceWorker.ready);
await p.waitForTimeout(500);
console.log(
  await p.evaluate(async () => [
    !!navigator.serviceWorker.controller,
    (await (await caches.open((await caches.keys())[0])).keys()).map(
      (r) => r.url,
    ),
  ]),
);
await c.setOffline(true);
await p.reload();
await p.waitForTimeout(1000);
console.log((await p.content()).slice(0, 700));
await b.close();
