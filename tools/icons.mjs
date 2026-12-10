// Render icons/16,32,48,128.png and icons/logo.svg with headless Chrome (transparent background).
// CHROME=<path> overrides the browser location.
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const out = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "icons");
mkdirSync(out, { recursive: true });
// The mark: an F whose middle arm runs through the stem, so the letter carries its own plus.
// Square cuts, off-white on a graphite tile. 16 and 32 use a pixel-snapped cut of the same shape.
const TILE = `<defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#262626"/><stop offset="1" stop-color="#0b0b0b"/></linearGradient></defs>`;
const GLYPH = {
  big: "M50 30h48v20H70v12h20v20H70v18H50V82H30V62h20z",          // 48, 128 (and logo.svg)
  small: "M48 32h48v16H64v16h24v16H64v24H48V80H32V64h16z",          // 16, 32: edges on the 8-unit grid
};
export const svg = (s, cut = s <= 32 ? "small" : "big") => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 128 128">${TILE}
<rect x="${s <= 16 ? 0 : 4}" y="${s <= 16 ? 0 : 4}" width="${s <= 16 ? 128 : 120}" height="${s <= 16 ? 128 : 120}" rx="${s <= 16 ? 28 : 30}" fill="url(#t)"/>
<rect x="${s <= 16 ? .5 : 4.5}" y="${s <= 16 ? .5 : 4.5}" width="${s <= 16 ? 127 : 119}" height="${s <= 16 ? 127 : 119}" rx="${s <= 16 ? 27.5 : 29.5}" fill="none" stroke="#fff" stroke-opacity=".12"/>
<path d="${GLYPH[cut]}" fill="#f3f1ec"/></svg>`;
writeFileSync(join(out, "logo.svg"), svg(128));
if (process.argv.includes("--svg-only")) process.exit(0);
const CHROME = process.env.CHROME || (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "google-chrome");
const port = 9700 + Math.floor(Math.random() * 200);
const p = spawn(CHROME, ["--headless=new", "--no-sandbox", `--remote-debugging-port=${port}`, `--user-data-dir=${join(tmpdir(), "fx-icons-" + port)}`, "about:blank"], { stdio: "ignore" });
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
