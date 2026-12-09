// Render icons/16,32,48,128.png from one SVG with headless Chrome (transparent background).
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const out = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "icons");
mkdirSync(out, { recursive: true });
const svg = (s) => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 128 128">
<rect x="4" y="4" width="120" height="120" rx="30" fill="#2f62ea"/>
<rect x="4.5" y="4.5" width="119" height="119" rx="29.5" fill="none" stroke="#ffffff" stroke-opacity=".14"/>
<path d="M38 34h40M38 34v62M38 64h30" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M92 70v26M79 83h26" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round"/></svg>`;
const port = 9700 + Math.floor(Math.random() * 200);
const p = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${join(tmpdir(), "fx-icons-" + port)}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let j; for (let i = 0; i < 60; i++) { try { j = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(j.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
for (const s of [16, 32, 48, 128]) {
  await send("Emulation.setDeviceMetricsOverride", { width: s, height: s, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: "data:text/html," + encodeURIComponent(`<html><body style="margin:0;background:transparent">${svg(s)}</body></html>`) });
  await sleep(400);
  const r = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: s, height: s, scale: 1 } });
  writeFileSync(join(out, s + ".png"), Buffer.from(r.result.data, "base64"));
}
ws.close(); p.kill(); console.log("icons ok"); process.exit(0);
