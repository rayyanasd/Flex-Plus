// node tools/probe.mjs <pageKey> "<js expr>"  — evaluates in the page (main world) after the extension ran.
import { spawn } from "node:child_process";
import { readFileSync, existsSync, rmSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
const EXT = resolve(dirname(fileURLToPath(import.meta.url)), ".."), SAVED = "C:/Flex+/html";
const [, , key, expr, w = "1440", path = "/Student/Challan"] = process.argv;
const profile = join(tmpdir(), "fxprobe-" + Date.now());
const c = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-pipe", "--enable-unsafe-extension-debugging", `--user-data-dir=${profile}`, "--no-first-run", "about:blank"], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
let id = 0, buf = ""; const pend = new Map(), L = [];
c.stdio[4].on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\0")) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } else L.forEach((f) => f(m)); } });
const send = (method, params = {}, sessionId) => new Promise((r) => { const i = ++id; pend.set(i, r); c.stdio[3].write(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }) + "\0"); });
await send("Extensions.loadUnpacked", { path: EXT });
const t = (await send("Target.createTarget", { url: "about:blank" })).result.targetId;
const s = (await send("Target.attachToTarget", { targetId: t, flatten: true })).result.sessionId;
L.push((m) => { if (m.method === "Fetch.requestPaused") { const u = new URL(m.params.request.url); let f = null, type = "text/html";
  const fm = u.pathname.match(/\/([a-z]+_files)\/(.+)$/i);
  if (u.host === "flexstudent.nu.edu.pk") { if (fm) { f = join(SAVED, fm[1], decodeURIComponent(fm[2])); type = /\.css$|\/css$/.test(f) ? "text/css" : "application/javascript"; } else f = join(SAVED, key + ".html"); }
  if (f && existsSync(f)) send("Fetch.fulfillRequest", { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: type }], body: readFileSync(f).toString("base64") }, s);
  else send("Fetch.failRequest", { requestId: m.params.requestId, errorReason: "BlockedByClient" }, s); } });
await send("Fetch.enable", { patterns: [{ urlPattern: "http*://*" }] }, s);
await send("Emulation.setDeviceMetricsOverride", { width: +w, height: 900, deviceScaleFactor: 1, mobile: +w < 600 }, s);
await send("Page.navigate", { url: "https://flexstudent.nu.edu.pk" + path }, s);
await new Promise((r) => setTimeout(r, 2200));
const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }, s);
console.log(JSON.stringify(r.result.result?.value ?? r.result.exceptionDetails?.exception?.description, null, 1));
c.kill(); try { rmSync(profile, { recursive: true, force: true }); } catch {} process.exit(0);
