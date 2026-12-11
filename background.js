/* Flex+ background. Two small jobs for the content script:
   - "session": is this the first Flex page since the browser started? (so update checks run once per session)
   - "helper" / "install": talk to the optional updater helper on this PC (native messaging host
     com.flexplus.updater, set up once by the downloaded setup file). It downloads the latest Flex+ from GitHub
     and copies it over the extension folder; then the extension reloads itself.
   Loop safety: one install at a time, only to a version newer than the running one, and the content script
   tries each version at most once every 6 hours. */
const HOST = "com.flexplus.updater";
let busy = false;
const newer = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; } return false; };
const native = (msg) => new Promise((res) => {
  try { chrome.runtime.sendNativeMessage(HOST, msg, (r) => res(chrome.runtime.lastError ? { ok: false, missing: true, error: chrome.runtime.lastError.message } : r || { ok: false })); }
  catch (e) { res({ ok: false, missing: true, error: String(e && e.message || e) }); }
});

async function install(target) {
  if (busy) return { ok: false, error: "busy" };
  const mine = chrome.runtime.getManifest().version;
  if (!newer(target, mine)) return { ok: false, error: "not newer" };
  busy = true;
  const r = await native({ cmd: "update" });
  if (!r || !r.ok) { busy = false; return { ok: false, missing: !!(r && r.missing), error: (r && r.error) || "failed" }; }
  if (!newer(r.version, mine)) { busy = false; return { ok: false, error: `GitHub still has ${r.version}` }; }
  await chrome.storage.local.set({ fxJustUpdated: { from: mine, to: r.version, at: Date.now() } });
  setTimeout(() => chrome.runtime.reload(), 400); // reads the new files from the folder
  return { ok: true, version: r.version };
}

// The setup file for the helper: a .cmd that runs the PowerShell installer shipped in updater/, with this extension's id.
async function setupFile() {
  const [inst, host] = await Promise.all(["updater/install.ps1", "updater/host.ps1"].map((f) => fetch(chrome.runtime.getURL(f)).then((r) => r.text())));
  const crlf = (s) => s.replace(/\r?\n/g, "\r\n");
  return crlf([
    "@echo off",
    "rem Flex+ automatic updates: one-time setup. Installs a small helper for this Windows user only.",
    `set "FX_ID=${chrome.runtime.id}"`,
    `powershell -NoProfile -ExecutionPolicy Bypass -Command "$s = [IO.File]::ReadAllText('%~f0'); $i = $s.LastIndexOf('#FX' + 'HOST#'); $j = $s.LastIndexOf('#FX' + 'INSTALL#'); $env:FX_HOST = $s.Substring($i + 8, $j - $i - 8); iex $s.Substring($j + 11)"`,
    "echo.",
    "pause",
    "exit /b",
    "#FXHOST#" + host,
    "#FXINSTALL#" + inst,
  ].join("\n"));
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !msg || typeof msg.fx !== "string") return;
  if (msg.fx === "session") {
    chrome.storage.session.get({ fxSeen: 0 }).then((r) => { if (!r.fxSeen) chrome.storage.session.set({ fxSeen: Date.now() }); reply({ first: !r.fxSeen }); }, () => reply({ first: false }));
    return true;
  }
  if (msg.fx === "helper") { native({ cmd: "ping" }).then((r) => reply({ ok: !!(r && r.ok), v: r && r.v })); return true; }
  if (msg.fx === "install") { install(String(msg.version || "")).then(reply); return true; }
  if (msg.fx === "setup") { setupFile().then((text) => reply({ text, id: chrome.runtime.id }), (e) => reply({ error: String(e) })); return true; }
});
