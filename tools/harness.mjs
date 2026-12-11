// Test rig: loads the unpacked extension into a throwaway headless Chrome profile and serves
// https://flexstudent.nu.edu.pk/* from the pages saved in C:\Flex+\html. Every other request is blocked,
// so no personal data leaves the machine during tests.
//   node tools/harness.mjs <outDir> [plan]
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, cpSync, chmodSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// FX "v116" loads a throwaway copy, because its stand-in updater rewrites the copy's manifest like a real update would.
const EXT = process.argv[3] === "v116" ? join(tmpdir(), "flexplus-ext-" + Date.now()) : REPO;
if (EXT !== REPO) cpSync(REPO, EXT, { recursive: true, filter: (f) => !/\/\.git(\/|$)/.test(f) });
// In headless test Chrome, chrome.runtime.reload() unloads an extension that Extensions.loadUnpacked added instead of
// reloading it (desktop Chrome reloads an unpacked extension from its folder), so the copy skips that one call.
if (EXT !== REPO) { const bg = join(EXT, "background.js"); writeFileSync(bg, readFileSync(bg, "utf8").replace("chrome.runtime.reload()", "console.log('reload skipped in test')")); }
const SAVED = process.env.FX_SAVED || "C:/Flex+/html";
const [, , outDir = join(tmpdir(), "flexplus-shots"), plan = "all"] = process.argv;
mkdirSync(outDir, { recursive: true });
const profile = join(tmpdir(), "flexplus-profile-" + Date.now());
const chrome = spawn(process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", [
  ...(process.env.FX_NOSANDBOX ? ["--no-sandbox"] : []),
  "--headless=new", "--remote-debugging-pipe", "--enable-unsafe-extension-debugging", `--user-data-dir=${profile}`,
  "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--disable-features=Translate", "about:blank",
], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
const toChrome = chrome.stdio[3], fromChrome = chrome.stdio[4];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let id = 0, buf = "";
const pending = new Map(), listeners = [];
fromChrome.on("data", (d) => {
  buf += d.toString("utf8");
  let i;
  while ((i = buf.indexOf("\0")) >= 0) {
    const msg = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    else listeners.forEach((f) => f(msg));
  }
});
const send = (method, params = {}, sessionId) => new Promise((res) => { const i = ++id; pending.set(i, res); toChrome.write(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }) + "\0"); });

const PAGES = {
  home: "/?dump=TEST", attendance: "/Student/StudentAttendance?semid=20263", marks: "/Student/StudentMarks?semid=20263",
  transcript: "/Student/Transcript?dump=TEST", gradereport: "/Student/GradeReport?dump=TEST", studyplan: "/Student/TentativeStudyPlan?dump=TEST",
  plo: "/Student/StudentPloRpt", challan: "/Student/Challan?dump=TEST", feedetails: "/ConsolidatedFeeReport/ConsolidatedStdFeeReport?dump=TEST",
  registration: "/Student/CourseRegistration?dump=TEST", feedback: "/Student/CourseFeedback?dump=TEST", retake: "/Student/RetakeRequest?semid=20263&EvaltypeId=5",
  withdraw: "/Student/CourseWithdraw?semid=20263", gradechange: "/Student/GradeChangeRequest?semid=20263",
};
const ROUTE = [["home", /^\/(home(\/index)?)?\/?$/i], ["attendance", /studentattendance/i], ["marks", /studentmarks/i], ["transcript", /\/transcript/i],
  ["gradereport", /gradereport/i], ["studyplan", /tentativestudyplan/i], ["plo", /studentplorpt/i], ["challan", /\/challan/i], ["feedetails", /consolidatedfeereport/i],
  ["registration", /courseregistration/i], ["feedback", /coursefeedback/i], ["retake", /retakerequest/i], ["withdraw", /coursewithdraw/i], ["gradechange", /gradechangerequest/i]];
const TYPES = { css: "text/css", js: "application/javascript", download: "application/javascript", png: "image/png", gif: "image/gif", jpg: "image/jpeg", ico: "image/x-icon", svg: "image/svg+xml", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf" };
function serve(url) {
  const u = new URL(url);
  if (/\/GetImage$/i.test(u.pathname) && process.env.FX_PHOTO && existsSync(process.env.FX_PHOTO)) return { body: readFileSync(process.env.FX_PHOTO), type: "image/jpeg" };
  const m = u.pathname.match(/\/([a-z]+_files)\/(.+)$/i);
  if (m) {
    const f = join(SAVED, m[1], decodeURIComponent(m[2]));
    if (existsSync(f)) { const ext = f.split(".").pop().toLowerCase(); return { body: readFileSync(f), type: TYPES[ext] || (/\/css$/.test(f) ? "text/css" : "application/octet-stream") }; }
    return null;
  }
  if (/\/Student\/GetClassAvg$/i.test(u.pathname) && process.env.FX_CLSAVG) return { body: Buffer.from(JSON.stringify([{ CLASS_AVG: 7.5, CLASS_MAX: 13.2, CLASS_MIN: 1.1, CLASS_STD: 2.4, TOT_WEIGHT: 6.83 }])), type: "application/json; charset=utf-8" };
  const r = ROUTE.find(([, re]) => re.test(u.pathname));
  if (r && existsSync(join(SAVED, r[0] + ".html"))) return { body: readFileSync(join(SAVED, r[0] + ".html")), type: "text/html; charset=utf-8" };
  return null;
}

const errors = [], log = [], blocked = new Set(), served = {};
let slowMs = 0, mainCtx = 0, mainFrame = ""; // FX "v115": how long Flex takes to answer a page
let session;
listeners.push(async (msg) => {
  if (msg.method === "Fetch.requestPaused" && msg.sessionId === session) {
    const { requestId, request } = msg.params;
    if (/^https:\/\/flexstudent\.nu\.edu\.pk\//.test(request.url)) {
      const r = serve(request.url);
      if (r && /^text\/html/.test(r.type)) { const k = new URL(request.url).pathname.toLowerCase(); served[k] = (served[k] || 0) + 1; if (slowMs) await sleep(slowMs); }
      if (r) return send("Fetch.fulfillRequest", { requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: r.type }], body: r.body.toString("base64") }, session);
      return send("Fetch.fulfillRequest", { requestId, responseCode: 404, responseHeaders: [], body: "" }, session);
    }
    if (process.env.FX_UPDATE && /^https:\/\/raw\.githubusercontent\.com\/.+\/manifest\.json$/.test(request.url))
      return send("Fetch.fulfillRequest", { requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "application/json" }, { name: "Access-Control-Allow-Origin", value: "*" }], body: Buffer.from(JSON.stringify({ version: process.env.FX_UPDATE })).toString("base64") }, session);
    blocked.add(new URL(request.url).host);
    return send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" }, session);
  }
  // The page's own JS world: evaluating there by id still works while a navigation is pending (the default lookup waits for it).
  if (msg.sessionId === session && msg.method === "Runtime.executionContextCreated" && msg.params.context.auxData?.isDefault && msg.params.context.auxData?.type === "default" && msg.params.context.auxData?.frameId === mainFrame) mainCtx = msg.params.context.uniqueId;
  if (msg.sessionId === session && msg.method === "Runtime.exceptionThrown") {
    const d = msg.params.exceptionDetails; const src = d.url || d.stackTrace?.callFrames?.[0]?.url || "";
    if (/chrome-extension:/.test(src) || /Flex\+/.test(d.exception?.description || "")) errors.push("EXC " + (d.exception?.description || d.text));
  }
  if (msg.sessionId === session && msg.method === "Runtime.consoleAPICalled") {
    const t = msg.params.args.map((a) => a.value ?? a.description).join(" ");
    if (/^FXT fav: data:image\/png;base64,/.test(t)) { writeFileSync(join(outDir, "n-favicon.png"), Buffer.from(t.split(",")[1], "base64")); return; }
    if (/^FXT /.test(t)) { log.push(t.slice(4)); return; }
    if (/Flex\+/.test(t)) errors.push("CONSOLE " + t);
  }
  if (msg.method === "Log.entryAdded" && msg.sessionId === session && /chrome-extension/.test(msg.params.entry.url || "")) errors.push("LOG " + msg.params.entry.text);
});

// --- boot
const loaded = await send("Extensions.loadUnpacked", { path: EXT });
if (loaded.error) { console.error("loadUnpacked failed", loaded.error); chrome.kill(); process.exit(1); }
const extId = loaded.result.id;
// Stand-in for the Windows updater helper (native messaging host com.flexplus.updater): ping, and "update" bumps the
// copy's manifest to FX_UPDATE and replies the way the real helper does. FX_HELPER=missing leaves it uninstalled.
const hostLog = join(tmpdir(), "flexplus-host-" + Date.now() + ".log");
if (EXT !== REPO && process.env.FX_HELPER !== "missing") {
  const dir = join(profile, "NativeMessagingHosts"); mkdirSync(dir, { recursive: true });
  const script = join(dir, "fake-host.mjs");
  writeFileSync(script, `#!${process.execPath}
import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
let buf = Buffer.alloc(0);
process.stdin.on("data", (d) => { buf = Buffer.concat([buf, d]); if (buf.length < 4) return; const n = buf.readUInt32LE(0); if (buf.length < 4 + n) return;
  const msg = JSON.parse(buf.slice(4, 4 + n).toString()); appendFileSync(${JSON.stringify(hostLog)}, msg.cmd + "\\n");
  let out = { ok: true, v: 1 };
  if (msg.cmd === "update") { const f = ${JSON.stringify(join(EXT, "manifest.json"))}; const m = JSON.parse(readFileSync(f, "utf8")); m.version = ${JSON.stringify(process.env.FX_UPDATE || "9.9.9")}; writeFileSync(f, JSON.stringify(m, null, 2)); out = { ok: true, version: m.version }; }
  const b = Buffer.from(JSON.stringify(out)); const len = Buffer.alloc(4); len.writeUInt32LE(b.length); process.stdout.write(Buffer.concat([len, b]), () => process.exit(0)); });
`); chmodSync(script, 0o755);
  writeFileSync(join(dir, "com.flexplus.updater.json"), JSON.stringify({ name: "com.flexplus.updater", description: "test", path: script, type: "stdio", allowed_origins: [`chrome-extension://${extId}/`] }));
}
console.log("extension id", extId);
const { result: { targetId } } = await send("Target.createTarget", { url: "about:blank" });
session = (await send("Target.attachToTarget", { targetId, flatten: true })).result.sessionId;
const S = (m, p) => send(m, p, session);
mainFrame = targetId; // a page target's id is its main frame's id
await S("Page.enable"); await S("Runtime.enable"); await S("Log.enable");
await S("Fetch.enable", { patterns: [{ urlPattern: "http*://*" }] });

const ev = async (expr) => { const r = await S("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true,  }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
const vp = (w, h, mobile = false) => (VP = { w, h, mobile }, S("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile }));
const go = async (url, wait = 2200) => { await S("Page.navigate", { url }); await sleep(wait); };
let VP = { w: 1440, h: 900, mobile: false };
const shot = async (name, full = false) => {
  if (full) {
    const m = await S("Page.getLayoutMetrics");
    const h = Math.min(7000, Math.ceil(m.result.cssContentSize.height));
    await S("Emulation.setDeviceMetricsOverride", { width: VP.w, height: h, deviceScaleFactor: 1, mobile: VP.mobile });
    await sleep(500);
  }
  const r = await S("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(outDir, name + ".png"), Buffer.from(r.result.data, "base64"));
  if (full) { await S("Emulation.setDeviceMetricsOverride", { width: VP.w, height: VP.h, deviceScaleFactor: 1, mobile: VP.mobile }); await sleep(200); }
};
const BASE = "https://flexstudent.nu.edu.pk";
// FX_ONLY=marks,home limits the desktop and mobile passes to those pages.
const ONLY = (process.env.FX_ONLY || "").split(",").filter(Boolean);
const pick = (keys) => (ONLY.length ? keys.filter((k) => ONLY.includes(k)) : keys);
const state = () => ev(`JSON.stringify({fx: document.documentElement.classList.contains('fx'), boot: document.documentElement.classList.contains('fx-boot'), theme: document.documentElement.dataset.fxTheme, dock: !!document.getElementById('fx-dock'), title: document.title, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth})`);
const setStore = async (obj) => {
  // write settings through the real popup page
  const t = (await send("Target.createTarget", { url: `chrome-extension://${extId}/popup/popup.html` })).result.targetId;
  const s = (await send("Target.attachToTarget", { targetId: t, flatten: true })).result.sessionId;
  await sleep(500);
  await send("Runtime.evaluate", { expression: `new Promise(r => chrome.storage.local.set(${JSON.stringify(obj)}, r))`, awaitPromise: true }, s);
  await send("Target.closeTarget", { targetId: t });
};

// Prime the grade summary the Home card reads (each run starts with an empty profile). FX_NOPRIME=1 skips it.
if (!process.env.FX_NOPRIME) { await vp(1440, 900); for (const k of ["transcript", "studyplan", "marks", "attendance"]) await go(BASE + PAGES[k], 1600); }
if (plan === "all" || plan === "desktop") {
  await vp(1440, 900);
  for (const k of pick(Object.keys(PAGES))) {
    const p = PAGES[k];
    await go(BASE + p);
    log.push(`${k}: ${await state()}`);
    await shot(`d-${k}`);
    await shot(`df-${k}`, true);
  }
}
// FX "fresh": forget a few graded evaluations and lectures, then show how new items light up (dock, Home, Marks, Attendance).
const editStore = async (fnSrc) => {
  const t = (await send("Target.createTarget", { url: `chrome-extension://${extId}/popup/popup.html` })).result.targetId;
  const s = (await send("Target.attachToTarget", { targetId: t, flatten: true })).result.sessionId;
  await sleep(500);
  await send("Runtime.evaluate", { expression: `new Promise(r => chrome.storage.local.get(null, (st) => chrome.storage.local.set((${fnSrc})(st), r)))`, awaitPromise: true }, s);
  await send("Target.closeTarget", { targetId: t });
};
const clip = async (name, x, y, w, h) => {
  const r = await S("Page.captureScreenshot", { format: "png", clip: { x, y, width: w, height: h, scale: 2 } });
  writeFileSync(join(outDir, name + ".png"), Buffer.from(r.result.data, "base64"));
};
if (plan === "fresh") {
  await vp(1440, 900);
  await editStore(`(st) => { const f = st.fresh || {}; const drop = (a, re, n) => { if (!a) return; const hit = a.seen.filter((k) => re.test(k)).slice(-n); a.seen = a.seen.filter((k) => !hit.includes(k)); }; drop(f.marks, /^CS1005\|Quiz/, 1); drop(f.marks, /^CS1005\|Sessional/, 1); drop(f.marks, /^MT1004\|/, 1); drop(f.att, /^CS1005\|/, 2); drop(f.att, /^MT1004\|/, 1); return { fresh: f }; }`);
  await go(BASE + PAGES.marks, 2600);
  log.push("fresh marks: " + await ev(`document.querySelectorAll('tr.fx-new').length + ' rows, dock fire ' + !!document.querySelector('#fx-dock .fx-fire')`));
  await shot("f-marks", true);
  await go(BASE + PAGES.attendance, 2600);
  log.push("fresh att: " + await ev(`document.querySelectorAll('tr.fx-new').length + ' rows'`));
  await shot("f-attendance", true);
  await go(BASE + PAGES.home, 2600);
  if (process.env.FX_DEBUG) log.push("fresh store: " + await (async () => { const t = (await send("Target.createTarget", { url: `chrome-extension://${extId}/popup/popup.html` })).result.targetId; const s2 = (await send("Target.attachToTarget", { targetId: t, flatten: true })).result.sessionId; await sleep(400); const r = await send("Runtime.evaluate", { expression: `new Promise(r => chrome.storage.local.get(null, (st) => r(JSON.stringify({ m: st.fresh.marks.fresh, a: st.fresh.att.fresh, codes: st.stats.marks.courses.map(c => c.code + ':' + c.name.slice(0, 12)) }))))`, awaitPromise: true, returnByValue: true }, s2); await send("Target.closeTarget", { targetId: t }); return r.result?.result?.value; })());
  await shot("f-home");
  const dock = JSON.parse(await ev(`JSON.stringify(document.getElementById('fx-dock').getBoundingClientRect())`));
  for (let i = 0; i < 12; i++) { await clip(`f-dock-${String(i).padStart(2, "0")}`, dock.x - 20, dock.y - 40, dock.width + 40, dock.height + 60); await sleep(90); }
  await go(BASE + PAGES.marks, 2600);
  await ev(`(() => { const b = document.querySelector('summary .fx-switch-item.fx-fire') || document.querySelector('summary .fx-switch-item'); b.click(); setTimeout(() => { document.querySelectorAll('.tab-pane.active #accordion .collapse').forEach((c) => c.classList.add('show')); document.querySelectorAll('.tab-pane.active #accordion .btn-link').forEach((x) => x.classList.remove('collapsed')); (document.querySelector('.tab-pane.active tr.fx-new') || document.querySelector('details.fx-fold')).scrollIntoView({ block: 'center' }); }, 400); return 1; })()`);
  await sleep(1100); await shot("f-marks-open");
  await ev(`(() => { const b = document.querySelector('.fx-card .fx-switch-item[data-unit=abs]'); b.click(); window.scrollTo(0, 0); return 1; })()`);
  await sleep(1500); await shot("f-marks-abs");
  await go(BASE + PAGES.attendance, 2600);
  await ev(`(() => { const b = document.querySelector('summary .fx-switch-item.fx-fire') || document.querySelector('summary .fx-switch-item'); b.click(); setTimeout(() => (document.querySelector('.tab-pane.active tr.fx-new') || document.querySelector('details.fx-fold')).scrollIntoView({ block: 'center' }), 300); return 1; })()`);
  await sleep(900); await shot("f-att-open");
}
// FX "bg": forget a few graded items, then sit on Transcript; the background check should light the dock.
if (plan === "bg") {
  await vp(1440, 900);
  await editStore(`(st) => { const f = st.fresh || {}; const drop = (a, re, n) => { if (!a) return; const hit = a.seen.filter((k) => re.test(k)).slice(-n); a.seen = a.seen.filter((k) => !hit.includes(k)); }; drop(f.marks, /^MT1004\|/, 1); drop(f.att, /^CS1005\|/, 1); return { fresh: f, bgAt: 0 }; }`);
  await go(BASE + PAGES.transcript, 7000);
  log.push("bg: " + await ev(`[...document.querySelectorAll('#fx-dock .fx-fire')].map((x) => x.dataset.key).join(',') + ' canvases ' + document.querySelectorAll('#fx-dock canvas.fx-dock-fire').length`));
  const dock = JSON.parse(await ev(`JSON.stringify(document.getElementById('fx-dock').getBoundingClientRect())`));
  for (let i = 0; i < 16; i++) { await clip(`bg-dock-${String(i).padStart(2, "0")}`, dock.x - 20, dock.y - 30, dock.width + 40, dock.height + 50); await sleep(80); }
  await go(BASE + PAGES.marks, 2600);
  log.push("marks totals: " + await ev(`[...document.querySelectorAll('.fx-course-meta')].map((x) => x.textContent).join(' | ')`));
  await shot("bg-marks", true);
}
// FX "v111": profile menu, student card, GPA page, and comparison mode with two saved accounts.
if (plan === "v111") {
  await vp(1440, 900);
  await go(BASE + PAGES.home, 2400);
  await ev(`document.querySelector('#fx-dock [data-key=profile]').click()`); await sleep(900); await shot("v-profile");
  await ev(`document.querySelector('.fx-card-peek').click()`); await sleep(1200); await shot("v-card-sheet");
  const cardBox = JSON.parse(await ev(`JSON.stringify(document.querySelector('.fx-sheet-card').getBoundingClientRect())`));
  await clip("v-card-zoom", cardBox.x, cardBox.y, cardBox.width, cardBox.height);
  // The card fills itself from Home even when Home was never opened on this device.
  await editStore(`(st) => { const k = 'fxAcct:' + st.fxMe, a = { ...st[k] }; delete a.roll; delete a.campus; delete a.degree; delete a.batch; return { [k]: a }; }`);
  await go(BASE + PAGES.attendance, 2400);
  await ev(`document.querySelector('#fx-dock [data-key=profile]').click()`); await sleep(700);
  await ev(`document.querySelector('.fx-card-peek').click()`); await sleep(2000); await shot("v-card-fetched");
  log.push("card after fetch: " + await ev(`document.querySelector('.fx-sheet .fx-id-roll').textContent + ' / ' + document.querySelector('.fx-sheet .fx-id-uni em').textContent`));
  await go(BASE + PAGES.marks, 2400);
  await ev(`document.querySelector('#fx-dock [data-key=gpa]').click()`); await sleep(1500); await shot("v-gpa", true);
  log.push("gpa: " + await ev(`[...document.querySelectorAll('.fx-gcard')].map(c => c.querySelector('.fx-course-code').textContent + ' ' + c.querySelector('.fx-gc-stat').textContent + ' ' + c.querySelector('.fx-gc-letter').textContent).join(' | ') + ' || ' + document.querySelector('.fx-gh-num').textContent`));

  // Two friends: copies of this account's numbers, nudged, saved a while ago.
  await editStore(`(st) => { const me = st.fxMe, m = st['fxMarks:' + me], a = st['fxAtt:' + me]; const out = {};
    const nudge = (f) => ({ ...m, at: Date.now() - f * 3600e3, courses: m.courses.map((c, ci) => ({ ...c, cats: c.cats.map((k) => ({ ...k, items: k.items.map((it) => it[1] == null ? it : [it[0], Math.max(0, Math.min(it[2], +(it[1] * (0.75 + ((ci * 7 + f) % 5) * 0.12)).toFixed(2))), it[2], it[3], it[4], it[5]]) })) })) });
    const svg = (c, l) => 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="' + c + '"/><text x="48" y="62" font-size="44" text-anchor="middle" fill="#fff" font-family="sans-serif">' + l + '</text></svg>');
    [['ali raza', 'Ali Raza', 3, '#3b6e8f'], ['sara khan', 'Sara Khan', 30, '']].forEach(([id, name, f, col], n) => {
      out['fxAcct:' + id] = { id, name, added: Date.now() + n, photo: col ? svg(col, name[0]) : '' };
      out['fxMarks:' + id] = nudge(f);
      out['fxAtt:' + id] = { ...a, at: Date.now() - f * 3600e3, courses: a.courses.map((c, i) => ({ ...c, pct: Math.min(100, Math.max(40, (c.pct || 80) + ((i * 13 + f) % 23) - 9)) })) };
    });
    out.fxCompare = true; return out; }`);
  await go(BASE + PAGES.marks, 2600); await sleep(800); await shot("v-compare-marks", true);
  await go(BASE + PAGES.attendance, 2600); await sleep(800); await shot("v-compare-att", true);
  await go(BASE + PAGES.home, 2000);
  await ev(`document.querySelector('#fx-dock [data-key=profile]').click()`); await sleep(900); await shot("v-profile-accounts");
  await vp(390, 844, true);
  await go(BASE + PAGES.marks + "#gpa", 2600); await shot("v-gpa-mobile", true);
  await go(BASE + PAGES.marks, 2600); await shot("v-compare-mobile", true);
  await go(BASE + PAGES.home, 2200);
  await ev(`document.querySelector('#fx-dock [data-key=profile]').click()`); await sleep(700);
  await ev(`document.querySelector('.fx-card-peek').click()`); await sleep(1000); await shot("v-card-mobile");
  await vp(1440, 900);
  await setStore({ theme: "light" });
  await go(BASE + PAGES.marks + "#gpa", 2600); await shot("v-gpa-light", true);
  await go(BASE + PAGES.marks, 2600); await shot("v-compare-light");
  await setStore({ theme: "dark" });
}
// FX "v112": update alert in Settings (FX_UPDATE=<version> mocks GitHub), profile with no accounts, add-account note, bare card.
if (plan === "v112") {
  await vp(1440, 900);
  await go(BASE + PAGES.home, 2600); await go(BASE + PAGES.home, 2600);
  await clip("u-dock", 480, 800, 480, 100);
  await ev(`document.querySelector('#fx-dock [data-key=settings]').click()`); await sleep(900); await shot("u-settings");
  await ev(`document.body.click()`); await sleep(300);
  await ev(`document.querySelector('#fx-dock [data-key=profile]').click()`); await sleep(900); await shot("u-profile");
  await ev(`[...document.querySelectorAll('.fx-bubble-profile .fx-menu-row')].find(b => /Add an account/.test(b.textContent)).click()`); await sleep(900); await shot("u-add");
  await go(BASE + PAGES.home, 2400);
  await ev(`document.querySelector('#fx-dock [data-key=profile]').click()`); await sleep(700);
  await ev(`document.querySelector('.fx-card-peek').click()`); await sleep(1200); await shot("u-card");
  await ev(`document.elementFromPoint(60, 60).click()`); await sleep(600);
  log.push("card closed by tapping outside: " + await ev(`!document.querySelector('.fx-sheet')`));
  await vp(390, 844, true);
  await go(BASE + PAGES.home, 2400);
  await ev(`document.querySelector('#fx-dock [data-key=profile]').click()`); await sleep(700);
  await ev(`document.querySelector('.fx-card-peek').click()`); await sleep(1200); await shot("u-card-mobile");
}
// FX "v113": GPA board (hero with target, course cards with grade ladders, Assumptions fold).
if (plan === "v113") {
  await vp(1440, 900);
  await go(BASE + PAGES.marks, 2600);
  await go(BASE + PAGES.marks + "#gpa", 3000); await shot("g-gpa", true);
  const hero = () => ev(`document.querySelector('.fx-gpa-hero').innerText.replace(/\\n/g, ' / ')`);
  const cards = () => ev(`[...document.querySelectorAll('.fx-gl-row')].map(c => c.querySelector('.fx-gl-code').textContent + ' ' + c.querySelector('.fx-gs-letter').textContent + (c.classList.contains('fx-gl-pinned') ? '*' : '') + ' ' + c.querySelector('.fx-gl-pct').textContent + ' ' + c.querySelector('.fx-gl-cr').textContent + 'cr «' + c.querySelector('.fx-gl-line').textContent + '»').join('\\n')`);
  log.push("hero: " + await hero()); log.push(await cards());
  // Alignment: left edges that should match, column edges of the header against the rows, and row heights.
  log.push("align: " + await ev(`JSON.stringify((() => { const L = (e) => e ? Math.round(e.getBoundingClientRect().left) : null, R = (e) => e ? Math.round(e.getBoundingClientRect().right) : null, q = (s, r = document) => r.querySelector(s);
    const row = q('.fx-gl-row'), head = q('.fx-gl-head');
    return { heroLabels: [...document.querySelectorAll('.fx-gh-label')].map(L), heroFigBottoms: [...document.querySelectorAll('.fx-gh-num, .fx-gh-num2, .fx-gh-step')].map((e) => Math.round(e.getBoundingClientRect().bottom)), heroSubTops: [...document.querySelectorAll('.fx-gh-col > .fx-gh-sub')].map((e) => Math.round(e.getBoundingClientRect().top)),
      listTitle: L(q('.fx-gpa-list .fx-card-title')), headCols: [...head.children].map((e) => [L(e), R(e)]), rowCols: [L(q('.fx-gl-name', row)), L(q('.fx-gl-bar', row)), R(q('.fx-gl-pct', row)), R(q('.fx-gl-cr', row)), [L(q('.fx-gs', row)), R(q('.fx-gs', row))], L(q('.fx-gl-more', row))],
      rowHeights: [...document.querySelectorAll('.fx-gl-main')].map((e) => Math.round(e.getBoundingClientRect().height)), steppers: [...document.querySelectorAll('.fx-gs')].map((e) => Math.round(e.getBoundingClientRect().width)).filter((v, i, a) => a.indexOf(v) === i) }; })())`));
  const setIn = (sel, v) => ev(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); i.value = ${JSON.stringify(String(v))}; i.dispatchEvent(new Event('change')); return 1; })()`);
  // Plan: one grade up on the 2nd course, one up then back to projected on the 3rd, two up on the 5th, and open Adjust on the 3rd.
  const stepG = (i, dir) => ev(`document.querySelectorAll('.fx-gl-row')[${i}].querySelectorAll('.fx-step-btn')[${dir > 0 ? 1 : 0}].click()`);
  await stepG(1, 1); await sleep(300);
  await stepG(2, 1); await sleep(300); await stepG(2, -1); await sleep(300);
  await stepG(4, 1); await sleep(300); await stepG(4, 1); await sleep(300);
  await ev(`document.querySelectorAll('.fx-gl-row')[2].querySelector('.fx-gl-more').click()`); await sleep(300);
  await setIn('input[aria-label="Target CGPA"]', 2.6); await sleep(400);
  log.push("after plans: " + await hero()); log.push(await cards());
  await shot("g-gpa-plan", true);
  await ev(`document.querySelector('.fx-gpa-fold').open = true`); await sleep(300);
  await setIn('input[aria-label="Scaling on every course"]', 3); await sleep(400);
  log.push("all +3: " + await hero());
  await vp(390, 844, true);
  await go(BASE + PAGES.attendance, 1500); await go(BASE + PAGES.marks + "#gpa", 3000);
  await shot("g-gpa-mobile", true);
  await vp(1440, 900);
  await setStore({ theme: "light" });
  await go(BASE + PAGES.attendance, 1500); await go(BASE + PAGES.marks + "#gpa", 3000);
  await shot("g-gpa-light", true);
  await ev(`document.querySelector('.fx-gpa-reset').click()`); await sleep(1600);
  log.push("after reset: " + await hero());
  await setStore({ theme: "dark" });
}
// FX "v115": section totals out of the listed total, and a saved copy while Flex is slow (no reload loops).
if (plan === "v115") {
  await vp(1440, 900);
  const getStore = async (expr) => {
    const t = (await send("Target.createTarget", { url: `chrome-extension://${extId}/popup/popup.html` })).result.targetId;
    const s = (await send("Target.attachToTarget", { targetId: t, flatten: true })).result.sessionId;
    await sleep(400);
    const r = await send("Runtime.evaluate", { expression: `new Promise(r => chrome.storage.local.get(null, (o) => r(JSON.stringify((${expr})(o)))))`, awaitPromise: true, returnByValue: true }, s);
    await send("Target.closeTarget", { targetId: t }); return r.result?.result?.value ?? JSON.stringify(r).slice(0, 300);
  };
  await go(BASE + PAGES.marks, 5000);
  log.push("sections: " + await ev(`[...document.querySelectorAll('.card')].filter(c => c.querySelector('.fx-cat-sum')).map(c => { const f = c.querySelector('.totalColweightage'); return c.querySelector('.fx-cat-sum').textContent + (f ? ' [foot ' + f.textContent + ']' : ''); }).join(' | ')`));
  log.push("grand: " + await ev(`[...document.querySelectorAll('.tab-pane')].map(p => { const g = p.querySelector('.fx-cat-total'); const sums = [...p.querySelectorAll('.card .fx-cat-sum:not(.fx-cat-total)')].map(x => x.textContent.split('/').map(Number)); return (g ? g.textContent : '-') + ' = Σ ' + sums.reduce((a, x) => a + x[0], 0).toFixed(2) + ' / ' + sums.reduce((a, x) => a + x[1], 0); }).join(' | ')`));
  await shot("n-marks-sections", true);
  await go(BASE + PAGES.home, 5000); await go(BASE + PAGES.attendance, 5000);
  log.push("copies: " + await getStore(`(o) => Object.entries(o.fxPageIdx || {}).map(([k, v]) => k.replace(/^[^|]*/, 'me') + ' ' + v.n + 'B')`));
  log.push("blobs leak names? " + await getStore(`(o) => Object.keys(o).filter(k => k.startsWith('fxPage:')).length`));
  const before = { ...served };
  // While a load is pending, DevTools can't run code in the old page, so the page runs a little script and reports by console.
  const Q = (k, js) => `console.error("FXT ${k}: " + (${js}))`;
  const at = (steps, href) => ev(`document.getElementById('fx-spec')?.remove(); window.__mark = 1;` + steps.map(([ms, js]) => `setTimeout(() => { try { ${js} } catch (e) { console.error("FXT err " + e) } }, ${ms});`).join("") + `location.href = ${JSON.stringify(href)}; 1`);
  const copyState = `JSON.stringify({ url: location.pathname, title: document.title, chip: (document.querySelector('.fx-saved-chip') || {}).innerText, fav: !!document.getElementById('fx-fav'), nav: document.getElementById('fx-nav')?.className, ss: sessionStorage.getItem('fxFromCopy'), head: document.querySelector('.fx-page-title')?.textContent, mark: window.__mark })`;
  slowMs = 9000;
  await at([[1300, Q("loader", `document.getElementById('fx-nav')?.innerText.replace(/\\n/g, ' / ') || 'none'`)],
    [1600, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'v', bubbles: true }))`], [2600, Q("copy view", copyState)], [2700, Q("fav", `document.getElementById('fx-fav').href`)]], "/Student/StudentMarks?semid=20263");
  await sleep(1450); await shot("n-loader");
  await sleep(1400); await shot("n-copy"); await shot("n-copy-full", true);
  for (let i = 0; i < 40 && !(await ev(`document.querySelector('.fx-saved-fresh') ? 1 : 0`)); i++) await sleep(250);
  log.push("after Flex answered: " + await ev(`JSON.stringify({ url: location.pathname, title: document.title, fresh: (document.querySelector('.fx-saved-fresh') || {}).innerText, nav: !!document.getElementById('fx-nav'), fav: !!document.getElementById('fx-fav'), mark: window.__mark || 0 })`));
  await shot("n-fresh");
  slowMs = 0;
  const mid = { ...served }; await sleep(6000);
  log.push("loop check (page loads in 6 s idle): " + JSON.stringify(Object.fromEntries(Object.keys(served).map((k) => [k, served[k] - (mid[k] || 0)]).filter(([, v]) => v))) + " | during: " + JSON.stringify(Object.fromEntries(Object.keys(mid).map((k) => [k, mid[k] - (before[k] || 0)]).filter(([, v]) => v))));
  // Stop: back to the page you were on, and nothing loads afterwards.
  slowMs = 7000;
  await at([[1000, `document.querySelector('#fx-nav .fx-nav-view').click()`], [1800, Q("copy 2", copyState)], [2000, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`],
    [2500, Q("after stop", copyState)], [10000, Q("8 s after stop", copyState)]], "/Student/StudentAttendance?semid=20263");
  await sleep(2000); await shot("n-copy-att");
  await sleep(9000); slowMs = 0;
  log.push("still here: " + await ev(`location.pathname + " mark " + (window.__mark || 0)`));
  // Light and mobile looks of the loader and the note.
  await setStore({ theme: "light" }); await go(BASE + PAGES.attendance, 2500);
  slowMs = 6000; await at([[1100, `document.querySelector('#fx-nav .fx-nav-view').click()`]], "/Student/StudentMarks?semid=20263"); await sleep(1000); await shot("n-loader-light");
  await sleep(1000); await shot("n-copy-light");
  await sleep(6500); slowMs = 0; await setStore({ theme: "dark" });
  await vp(390, 844, true); await go(BASE + PAGES.home, 2500);
  slowMs = 6000; await at([[1100, `document.querySelector('#fx-nav .fx-nav-view').click()`]], "/Student/StudentMarks?semid=20263"); await sleep(1000); await shot("n-loader-mobile");
  await sleep(1000); await shot("n-copy-mobile");
  await sleep(6500); slowMs = 0;
}
// FX "v116": automatic updates. FX_UPDATE=<newer version> mocks GitHub; the stand-in helper installs it.
if (plan === "v116") {
  await vp(1440, 900);
  const store = async (expr) => {
    const t = (await send("Target.createTarget", { url: `chrome-extension://${extId}/popup/popup.html` })).result.targetId;
    const ss = (await send("Target.attachToTarget", { targetId: t, flatten: true })).result.sessionId; await sleep(400);
    const r = await send("Runtime.evaluate", { expression: `new Promise(r => chrome.storage.local.get(null, (o) => r(JSON.stringify((${expr})(o)))))`, awaitPromise: true, returnByValue: true }, ss);
    await send("Target.closeTarget", { targetId: t }); const v = r.result?.result?.value; return typeof v === "string" ? v : JSON.stringify(r).slice(0, 400);
  };
  const targets = async () => JSON.stringify((await send("Target.getTargets")).result.targetInfos.filter((x) => x.url.startsWith("chrome-extension")).map((x) => x.type + " " + x.url.split("/").slice(3).join("/")));
  const hostCalls = () => (existsSync(hostLog) ? readFileSync(hostLog, "utf8").trim().split("\n").join(",") : "none");
  await go(BASE + PAGES.marks, 300); // first Flex page of the session: checks GitHub, installs, reloads once
  let seen = "";
  for (let i = 0; i < 40 && !seen; i++) { seen = await ev(`(document.querySelector('.fx-toast') || {}).innerText || ""`); if (!seen) await sleep(150); }
  log.push("install toast: " + JSON.stringify(seen)); await shot("u-installed");
  await sleep(5000);
  const n1 = { ...served };
  log.push("host calls: " + hostCalls());
  log.push("direct ping: " + await Promise.resolve(0).then(async () => { const t = (await send("Target.createTarget", { url: `chrome-extension://${extId}/popup/popup.html` })).result.targetId; const ss = (await send("Target.attachToTarget", { targetId: t, flatten: true })).result.sessionId; await sleep(400); const r = await send("Runtime.evaluate", { expression: `new Promise(r => chrome.runtime.sendNativeMessage("com.flexplus.updater", { cmd: "ping" }, (x) => r(JSON.stringify(x || chrome.runtime.lastError?.message))))`, awaitPromise: true, returnByValue: true }, ss); await send("Target.closeTarget", { targetId: t }); return r.result?.result?.value; }));
  log.push("store: " + await store(`(o) => ({ upd: o.fxUpd, tried: o.fxUpdTry, helper: o.fxHelper, just: o.fxJustUpdated })`));
  log.push("copy manifest now: " + JSON.parse(readFileSync(join(EXT, "manifest.json"), "utf8")).version);
  log.push("marks loads so far: " + JSON.stringify(n1));
  await sleep(8000);
  log.push("loads in the 8 s after (must be none): " + JSON.stringify(Object.fromEntries(Object.keys(served).map((k) => [k, served[k] - (n1[k] || 0)]).filter(([, v]) => v))));
  await go(BASE + PAGES.attendance, 3000);
  log.push("next page toast: " + await ev(`(document.querySelector('.fx-toast') || {}).innerText`) + " | host calls: " + hostCalls());
  // The page after a real reload says what changed (the rig's copy still runs the old version, so fake that part).
  await store(`(o) => 0`).then(async () => { const t = (await send("Target.createTarget", { url: `chrome-extension://${extId}/popup/popup.html` })).result.targetId; const ss = (await send("Target.attachToTarget", { targetId: t, flatten: true })).result.sessionId; await sleep(400); await send("Runtime.evaluate", { expression: `chrome.storage.local.set({ fxJustUpdated: { from: "1.15.2", to: chrome.runtime.getManifest().version, at: Date.now() } })`, awaitPromise: true }, ss); await send("Target.closeTarget", { targetId: t }); });
  await go(BASE + PAGES.transcript, 2500);
  log.push("after-update toast: " + await ev(`(document.querySelector('.fx-toast') || {}).innerText`)); await shot("u-updated");
  await ev(`document.querySelector('#fx-dock [data-key="settings"]').click(); 1`); await sleep(700);
  log.push("settings: " + await ev(`(document.querySelector('.fx-bubble-settings') || {}).innerText?.split("\\n").slice(0, 4).join(' / ')`));
  await shot("u-settings");
}
// FX "perf": how long Flex+ takes per page (its own work, and from navigation start to the page showing), 3 loads each.
if (plan === "perf") {
  await vp(1440, 900);
  for (const k of pick(["home", "marks", "attendance", "transcript", "gradereport", "studyplan", "feedetails"])) {
    const runs = [];
    for (let i = 0; i < 3; i++) { await go(BASE + PAGES[k], 1800);
      runs.push(JSON.parse(await ev(`JSON.stringify((() => { const m = (n) => (performance.getEntriesByName(n)[0] || {}).startTime; const s = m("fx-start"), r = m("fx-ready"), nav = performance.getEntriesByType("navigation")[0]; return { work: r - s, ready: r, dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd }; })())`))); }
    const med = (f) => runs.map(f).sort((a, b) => a - b)[1];
    log.push(`perf ${k}: Flex+ work ${med((r) => r.work).toFixed(1)} ms, shown at ${med((r) => r.ready).toFixed(0)} ms, DOMContentLoaded ${med((r) => r.dcl).toFixed(0)} ms, load ${med((r) => r.load).toFixed(0)} ms`);
  }
}
if (plan === "probe") {
  // FX_ONLY=<page> FX_PROBE=<js> [FX_W=390 FX_H=844]: run the expression, log its value, then take a full screenshot.
  const w = +(process.env.FX_W || 1440), hgt = +(process.env.FX_H || 900);
  await vp(w, hgt, w < 768);
  for (const k of pick(Object.keys(PAGES))) {
    await go(BASE + PAGES[k]);
    log.push(`probe ${k}: ` + JSON.stringify(await ev(process.env.FX_PROBE || "1")));
    await sleep(900); await shot(`probe-${k}-${w}`, true);
  }
}
if (plan === "all" || plan === "interact") {
  await vp(1440, 900);
  await go(BASE + PAGES.attendance);
  log.push("att row click: " + await ev(`(() => { const r = document.querySelectorAll('button.fx-course')[2]; r.click(); return 'clicked'; })()`));
  await sleep(900); log.push("att active pane: " + await ev(`document.querySelector('.tab-pane.active h5')?.textContent.trim() + ' | log open: ' + document.querySelector('details.fx-fold').open`)); await shot("i-att-row-click");
  log.push("palette: " + await ev(`(() => { document.dispatchEvent(new KeyboardEvent('keydown', {key: 'k', ctrlKey: true, bubbles: true})); return document.getElementById('fx-pal').hasAttribute('data-open'); })()`));
  await sleep(400); await shot("i-palette");
  log.push("palette filter: " + await ev(`(() => { const i = document.querySelector('#fx-pal input'); i.value = 'tran'; i.dispatchEvent(new Event('input')); return [...document.querySelectorAll('.fx-pal-item')].map(e => e.textContent).join('|'); })()`));
  await sleep(200); await shot("i-palette-filter");
  log.push("palette enter: " + await ev(`(() => { document.querySelector('#fx-pal input').dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true})); return 1; })()`));
  await sleep(2200); log.push("after enter: " + await ev("location.pathname"));
  await go(BASE + PAGES.marks);
  log.push("marks accordion: " + await ev(`(() => { const b = [...document.querySelectorAll('#accordion .card-header .btn-link.collapsed')][0]; if (!b) return 'none'; b.click(); return b.textContent.trim(); })()`));
  await sleep(700); await shot("i-marks-accordion");
  await go(BASE + PAGES.home);
  await sleep(1200); await shot("i-home-card");
  log.push("dock settings: " + await ev(`(() => { document.querySelector('#fx-dock [data-key=settings]').click(); return !!document.querySelector('.fx-bubble-settings'); })()`));
  await sleep(500); await shot("i-dock-settings");
  await ev(`document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}))`); await sleep(300);
  log.push("dock menu: " + await ev(`(() => { const b = document.querySelector('#fx-dock [data-key=marks]'); b.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true})); return [...document.querySelectorAll('.fx-menu-row')].map(e => e.textContent).join('|'); })()`));
  await sleep(500); await shot("i-dock-menu");
  log.push("dock remove: " + await ev(`(() => { [...document.querySelectorAll('.fx-menu-row')].find(e => /Remove/.test(e.textContent)).click(); return [...document.querySelectorAll('#fx-dock .fx-dock-item')].map(e => e.dataset.key).join(','); })()`));
  await sleep(500); await shot("i-dock-removed");
  await setStore({ dock: null });
  log.push("profile: " + await ev(`(() => { document.querySelector('#fx-dock [data-key=profile]').click(); return !!document.querySelector('.fx-bubble-profile'); })()`));
  await sleep(500); await shot("i-dock-profile");
  await go(BASE + PAGES.feedetails);
  log.push("fee expand: " + await ev(`(() => { const b = document.querySelector('[id^=BtnhideshowInternal]'); b.click(); return 'clicked'; })()`));
  await sleep(800); await shot("i-fee-expand");
  await go(BASE + PAGES.challan);
  log.push("howto: " + await ev(`(() => { const d = [...document.querySelectorAll('details.fx-disclosure')][0]; d.open = true; return d.textContent.length; })()`));
  await sleep(400); await shot("i-challan-howto", true);
}
if (plan === "all" || plan === "light") {
  await setStore({ theme: "light" });
  await vp(1440, 900);
  for (const k of ["home", "attendance", "transcript", "gradereport", "fees"]) { await go(BASE + PAGES[k === "fees" ? "feedetails" : k]); log.push(`light ${k}: ${await state()}`); await shot(`l-${k}`); }
  await setStore({ theme: "dark" });
}
if (plan === "all" || plan === "mobile") {
  await vp(390, 844, true);
  for (const k of pick(Object.keys(PAGES))) { await go(BASE + PAGES[k]); log.push(`mobile ${k}: ${await state()}`); await shot(`m-${k}`); await shot(`mf-${k}`, true); }
  await go(BASE + PAGES.home);
  await ev(`document.querySelector('#fx-dock [data-key=settings]').click()`); await sleep(600); await shot("m-dock-settings");
  await vp(1440, 900);
}
if (plan === "all" || plan === "toggle") {
  await vp(1440, 900);
  // Popup screenshot + switch off through the real popup UI
  const t = (await send("Target.createTarget", { url: `chrome-extension://${extId}/popup/popup.html` })).result.targetId;
  const s = (await send("Target.attachToTarget", { targetId: t, flatten: true })).result.sessionId;
  await send("Emulation.setDeviceMetricsOverride", { width: 320, height: 300, deviceScaleFactor: 2, mobile: false }, s);
  await sleep(700);
  let r = await send("Page.captureScreenshot", { format: "png" }, s); writeFileSync(join(outDir, "p-popup-on.png"), Buffer.from(r.result.data, "base64"));
  await send("Runtime.evaluate", { expression: `document.getElementById('enabled').click()` }, s); await sleep(500);
  r = await send("Page.captureScreenshot", { format: "png" }, s); writeFileSync(join(outDir, "p-popup-off.png"), Buffer.from(r.result.data, "base64"));
  await go(BASE + PAGES.home);
  log.push("OFF home: " + await state() + " header visible: " + await ev(`getComputedStyle(document.querySelector('.m-header')).display`));
  await shot("t-off-home");
  await send("Runtime.evaluate", { expression: `document.getElementById('enabled').click()` }, s); await sleep(500);
  await go(BASE + PAGES.home);
  log.push("ON again home: " + await state());
  await shot("t-on-home");
  await send("Target.closeTarget", { targetId: t });
}
writeFileSync(join(outDir, "log.txt"), log.join("\n") + "\n\nEXTENSION ERRORS:\n" + (errors.join("\n") || "none") + "\n\nBLOCKED HOSTS:\n" + [...blocked].join("\n"));
console.log(log.join("\n")); console.log("EXTENSION ERRORS:", errors.length ? errors.join("\n") : "none"); console.log("BLOCKED HOSTS:", [...blocked].join(", ") || "none");
chrome.kill();
try { rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(0);
