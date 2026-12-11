/* Flex+ app: builds the APE shell around the portal and adds per-page summaries.
   Rules this file keeps:
   - Never removes or rewrites portal elements that have behavior (forms, tabs, buttons, modals). It hides, moves, or decorates.
   - Reads every value from the page structure, so it works for every student.
   - Portal text is only ever inserted with textContent, never as HTML.
   - Talks only to the Flex portal itself (Marks and Attendance, to spot new items) and stores data only on this device.
   - If anything throws, it removes itself and the original portal shows. */
(() => {
  "use strict";
  if (window.__flexPlus) return;
  window.__flexPlus = true;

  const root = document.documentElement;
  const NS = "http://www.w3.org/2000/svg";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  const num = (s) => { const m = String(s).replace(/,/g, "").match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN; };
  const fmt = (n, d = 0) => (isFinite(n) ? n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "–");
  const isPortalShell = () => !!($("#m_ver_menu, .m-aside-menu") && $(".m-content"));

  /* ---------------------------------------------------------------- Icons (constant strings only) */
  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/>',
    attendance: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="m9 15 2 2 4-4"/>',
    marks: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    plo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    transcript: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    challan: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    fees: '<rect x="3" y="5.5" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>',
    feedback: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    retake: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    withdraw: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
    gradechange: '<path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>',
    studyplan: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
    gradereport: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    registration: '<path d="M3 6h11M3 12h11M3 18h7M18 15v6M15 18h6"/>',
    password: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    other: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l2 2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    updown: '<path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    power: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.8 0"/>',
    download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    left: '<path d="m15 6-6 6 6 6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    minus: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    up: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    line: '<path d="M3 12h4l3-6 4 12 3-6h4"/>',
    gpa: '<rect x="4.5" y="2.5" width="15" height="19" rx="2.5"/><path d="M8 6.5h8v3H8z"/><path d="M8.5 13.5h.01M12 13.5h.01M15.5 13.5h.01M8.5 17h.01M12 17h.01M15.5 17h.01"/>',
    compare: '<circle cx="8" cy="8" r="3.2"/><circle cx="16.5" cy="9.5" r="2.6"/><path d="M2.5 20a5.5 5.5 0 0 1 11 0M13 19.5a4.3 4.3 0 0 1 8.5-.5"/>',
  };
  const icon = (name, cls) => {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor");
    s.setAttribute("stroke-width", "1.75"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round");
    s.setAttribute("aria-hidden", "true"); if (cls) s.setAttribute("class", cls);
    s.innerHTML = ICONS[name] || ICONS.other; // constant markup, never portal data
    return s;
  };

  /* Safe element builder: text goes through textContent, handlers through addEventListener. */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
      else if (k === "style" && typeof v === "object") { for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith("--")) el.style.setProperty(sk, String(sv)); else el.style[sk] = sv; } }
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  }
  const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };

  /* ---------------------------------------------------------------- Routes */
  const PAGES = [
    // key, path test, label, group
    ["home", /^\/(home(\/index)?)?\/?$/i, "Home", "Overview"],
    ["attendance", /^\/student\/studentattendance/i, "Attendance", "Academics"],
    ["marks", /^\/student\/studentmarks/i, "Marks", "Academics"],
    ["transcript", /^\/student\/transcript/i, "Transcript", "Academics"],
    ["gradereport", /^\/student\/gradereport/i, "Grade report", "Academics"],
    ["studyplan", /^\/student\/tentativestudyplan/i, "Study plan", "Academics"],
    ["plo", /^\/student\/studentplorpt/i, "PLO report", "Academics"],
    ["challan", /^\/student\/challan/i, "Fee challan", "Fees"],
    ["fees", /^\/consolidatedfeereport/i, "Fee details", "Fees"],
    ["registration", /^\/student\/courseregistration/i, "Course registration", "Requests"],
    ["feedback", /^\/student\/coursefeedback/i, "Course feedback", "Requests"],
    ["retake", /^\/student\/retakerequest/i, "Retake exam", "Requests"],
    ["withdraw", /^\/student\/coursewithdraw/i, "Course withdraw", "Requests"],
    ["gradechange", /^\/student\/gradechangerequest/i, "Grade change", "Requests"],
    ["password", /^\/student\/changepassword/i, "Change password", "Account"],
  ];
  const GROUPS = ["Overview", "Academics", "Fees", "Requests", "More"];
  const routeOf = (path) => PAGES.find((p) => p[1].test(path));
  const pathOf = (href) => { try { return new URL(href, location.href).pathname; } catch { return ""; } };

  /* ---------------------------------------------------------------- Settings */
  // collapsed: sidebar groups folded away (rarely used pages). The group of the open page always shows.
  let settings = { enabled: true, theme: "dark", dock: null, bgCheck: true };
  const mql = matchMedia("(prefers-color-scheme: light)");
  const applyTheme = () => { root.dataset.fxTheme = settings.theme === "system" ? (mql.matches ? "light" : "dark") : settings.theme; };
  const save = (patch) => { Object.assign(settings, patch); try { chrome.storage.local.set(patch); } catch {} };

  function bail(err) {
    if (err) console.warn("[Flex+] switched off for this page:", err);
    $$(".fx-fold").forEach((d) => d.replaceWith(...$$(":scope > .fx-disclosure-body > :not([data-fx-own])", d)));
    $$("[data-fx-own]").forEach((n) => n.remove());
    $$(".fx-hidden").forEach((n) => n.classList.remove("fx-hidden"));
    $$("[data-fx-orig]").forEach((n) => { n.textContent = n.dataset.fxOrig; delete n.dataset.fxOrig; n.classList.remove("fx-filled"); });
    root.classList.remove("fx-gpa-on");
    $$("[data-fx-span]").forEach((n) => { n.colSpan = +n.dataset.fxSpan; delete n.dataset.fxSpan; });
    root.classList.remove("fx", "fx-boot");
  }

  try {
    const go = (s) => {
      DB = s || {};
      // Changes made in a tab whose Flex+ had been updated underneath it were parked in the page; keep them now.
      try { const pend = JSON.parse(localStorage.getItem("fxPending") || "null"); localStorage.removeItem("fxPending");
        if (pend && typeof pend === "object") { const keep = Object.fromEntries(Object.entries(pend).filter(([k]) => PARK.includes(k))); Object.assign(DB, keep); chrome.storage.local.set(keep); } } catch {}
      settings = Object.assign(settings, Object.fromEntries(Object.keys(settings).map((k) => [k, k in DB ? DB[k] : settings[k]])));
      if (!settings.enabled || !isPortalShell()) { bail(); return; }
      root.classList.add("fx"); applyTheme();
      // A page Chrome prerenders (hover on a dock icon) builds when it is shown, so nothing is marked seen early.
      const run = () => { performance.mark("fx-start"); try { start(); } catch (e) { bail(e); } root.classList.remove("fx-boot"); performance.mark("fx-ready"); };
      if (document.prerendering) document.addEventListener("prerenderingchange", run, { once: true }); else run();
    };
    // Saved copies of pages (fxPage:*) stay on disk; only their small index is read on each load.
    const sl = chrome.storage.local, skip = (o) => { for (const k of Object.keys(o || {})) if (k.startsWith("fxPage:")) delete o[k]; return o; };
    if (sl.getKeys) sl.getKeys().then((ks) => sl.get(ks.filter((k) => !k.startsWith("fxPage:")), go), () => sl.get(null, (o) => go(skip(o))));
    else sl.get(null, (o) => go(skip(o)));
    chrome.storage.onChanged.addListener((ch) => {
      for (const [k, v] of Object.entries(ch)) { if (k.startsWith("fxPage:")) continue; if ("newValue" in v) DB[k] = v.newValue; else delete DB[k]; }
      if (ch.enabled) { location.reload(); return; }
      if (ch.theme) { settings.theme = ch.theme.newValue; applyTheme(); syncPaletteLabels(); }
      if (ch.bgCheck) settings.bgCheck = ch.bgCheck.newValue;
      if (ch.dock && JSON.stringify(ch.dock.newValue) !== JSON.stringify(settings.dock)) { settings.dock = ch.dock.newValue; buildDock(dockUser); }
    });
    mql.addEventListener("change", () => settings.theme === "system" && applyTheme());
  } catch (e) { bail(e); }

  /* ---------------------------------------------------------------- Shell */
  let nav = [];      // {key,label,group,href,icon}
  let page = null;   // current route key
  let content = null;

  function readNav() {
    const seen = new Set();
    const items = [];
    for (const a of $$("#m_ver_menu a[href], .m-aside-menu a.m-menu__link[href]")) {
      const href = a.href;
      if (!href || href.endsWith("#") || seen.has(href)) continue;
      seen.add(href);
      const r = routeOf(pathOf(href));
      const original = txt($(".m-menu__link-text", a)) || txt(a);
      if (!original && !r) continue;
      items.push(r ? { key: r[0], label: r[2], group: r[3], href, icon: r[0] } : { key: "x" + items.length, label: original, group: "More", href, icon: "other" });
    }
    const order = PAGES.map((p) => p[0]);
    return items.sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || (order.indexOf(a.key) + 1 || 99) - (order.indexOf(b.key) + 1 || 99));
  }

  function readUser() {
    const name = txt($(".m-topbar__username")) || txt($(".m-card-user__name"));
    const img = $(".m-topbar__userpic img, .m-card-user__pic img");
    const links = $$(".m-topbar a[href], .m-dropdown__wrapper a[href]");
    const find = (re) => links.find((a) => re.test(a.href) || re.test(txt(a)));
    return { name, photo: img ? img.src : "", password: find(/changepassword/i), logout: find(/logout/i) };
  }

  function start() {
    content = $(".m-content");
    const route = routeOf(location.pathname);
    page = route ? route[0] : null;
    nav = readNav();
    const user = readUser();
    me = acctId(user.name);
    dockUser = user;
    rememberMe(user);
    if (Array.isArray(settings.dock) && !settings.dock.includes("gpa") && !DB.fxGpaDock) { const d = settings.dock.slice(), at = d.indexOf("attendance"); d.splice(at >= 0 ? at + 1 : d.length - 1, 0, "gpa"); save({ dock: d, fxGpaDock: 1 }); }
    buildDock(user);
    loadFresh(() => paintDockFire());
    setTimeout(bgCheck, 2500);
    buildPalette(user);
    document.title = (route ? route[2] : txt($(".m-header-head h5")) || "Flex") + " · Flex+";

    const run = ENHANCE[page];
    if (run) run();
    moveFilters();
    decorate();
    watch();
    if (location.hash === "#gpa") openGpa(false);
    prerenderLinks();
    watchNav();
    later(() => { sayUpdated(); checkUpdate(); });
    setTimeout(() => addingCheck(user), 400);
  }

  /* ---------------------------------------------------------------- Dock (port of React Bits <Dock />: magnifying icons, labels, open-page dot, hop, context menu) */
  const DOCK_TOOLS = { gpa: ["GPA", "gpa"], search: ["Search", "search"], profile: ["Profile", "user"], settings: ["Settings", "settings"] };
  const DOCK_DEFAULT = ["home", "marks", "attendance", "gpa", "search", "profile", "settings"];
  const DK = { base: 50, peak: 70, distance: 200, thickness: 68, gap: 10, round: 0.5, mass: 0.1, stiffness: 150, damping: 12, edge: 12 };
  const MENU_R = 10, TAIL = 9, TAIL_HALF = 9, MENU_GAP = 8, MARGIN = 8;
  let dockUser = null;

  function dockKeys() {
    const have = new Set(nav.map((n) => n.key).concat(Object.keys(DOCK_TOOLS)));
    if (!nav.some((n) => n.key === "marks")) have.delete("gpa");
    const list = (Array.isArray(settings.dock) ? settings.dock : DOCK_DEFAULT).filter((k, i, a) => have.has(k) && a.indexOf(k) === i);
    if (!list.includes("settings")) list.push("settings"); // the way back to every other setting stays
    return list;
  }
  function dockItem(key) {
    if (DOCK_TOOLS[key]) {
      const [label, ic] = DOCK_TOOLS[key];
      if (key === "gpa") return { key, label, icon: ic, active: gpaOpen(), run: () => (gpaOpen() ? closeGpa() : openGpa()) };
      return { key, label, icon: ic, tool: true, run: (btn) => (key === "search" ? openPalette() : key === "profile" ? openProfile(btn) : openSettings(btn)) };
    }
    const n = nav.find((x) => x.key === key);
    return n && { key, label: n.label, icon: n.icon, href: n.href, active: key === page && !gpaOpen() };
  }

  function buildDock(user) {
    dockUser = user;
    let el = $("#fx-dock");
    if (!el) { el = h("div", { id: "fx-dock", "data-fx-own": "", role: "toolbar", "aria-label": "Dock" }); document.body.append(el); }
    el.replaceChildren();
    const keys = dockKeys();
    const items = [];
    keys.forEach((k, i) => {
      const it = dockItem(k); if (!it) return;
      const prev = items[items.length - 1];
      if (prev && !prev.sep && !prev.tool && it.tool) items.push({ sep: true });
      items.push(it);
    });
    const btns = [];
    for (const it of items) {
      if (it.sep) { el.append(h("span", { class: "fx-dock-sep", "aria-hidden": "true" })); btns.push(null); continue; }
      const btn = h(it.href ? "a" : "button", { class: "fx-dock-item", "aria-label": it.label, href: it.href || null, type: it.href ? null : "button", "aria-haspopup": "menu", "data-key": it.key },
        h("span", { class: "fx-dock-tile" }, h("span", { class: "fx-dock-face" }, it.key === "profile" && dockUser && dockUser.photo
          ? h("img", { class: "fx-dock-photo", src: dockUser.photo, alt: "", draggable: "false", onerror: (e) => e.target.replaceWith(icon(it.icon)) })
          : icon(it.icon))),
        it.active ? h("span", { class: "fx-dock-dot", "aria-hidden": "true" }) : null,
        it.key === "settings" && newVersion() ? h("span", { class: "fx-dock-badge", title: "Update available" }) : null,
        h("span", { class: "fx-dock-label", "aria-hidden": "true", text: it.label }));
      if (it.active) btn.setAttribute("aria-current", "page");
      btn.addEventListener("click", (e) => {
        if (btn.dataset.skip) { delete btn.dataset.skip; e.preventDefault(); return; }
        hop(btns.indexOf(btn));
        if (it.run) { e.preventDefault(); it.run(btn); }
      });
      btn.addEventListener("contextmenu", (e) => { e.preventDefault(); dockMenu(btn, it); });
      // Long press opens the same menu on touch screens.
      let hold = 0, sx = 0, sy = 0;
      btn.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse") return;
        sx = e.clientX; sy = e.clientY;
        hold = setTimeout(() => { btn.dataset.skip = "1"; dockMenu(btn, it); }, 450);
      });
      const cancel = () => clearTimeout(hold);
      btn.addEventListener("pointerup", cancel); btn.addEventListener("pointercancel", cancel);
      btn.addEventListener("pointermove", (e) => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 8) cancel(); });
      btn.addEventListener("keydown", (e) => {
        if (e.key === "ContextMenu" || e.key === "ArrowUp" || (e.shiftKey && e.key === "F10")) { e.preventDefault(); dockMenu(btn, it, true); return; }
        const order = btns.filter(Boolean), at = order.indexOf(btn);
        const next = e.key === "ArrowLeft" ? order[(at - 1 + order.length) % order.length] : e.key === "ArrowRight" ? order[(at + 1) % order.length] : e.key === "Home" ? order[0] : e.key === "End" ? order[order.length - 1] : null;
        if (next) { e.preventDefault(); next.focus(); }
      });
      btn.addEventListener("focus", () => { if (btn.matches(":focus-visible")) focusIdx(btns.indexOf(btn)); });
      btn.addEventListener("blur", () => focusIdx(-1));
      el.append(btn); btns.push(btn);
    }
    dockMotion(el, items, btns);
    paintDockFire();
  }

  // Spring physics, ported as is: each icon's size follows a cos² swell around the pointer.
  let hop = () => {}, focusIdx = () => {}, holdDock = () => {};
  function dockMotion(root, items, btns) {
    if (root.__fxStop) root.__fxStop();
    const reduce = calm();
    const motion = new Map(), pointer = { x: 0, inside: false };
    let focused = -1, held = null, lastFocus = null, lastRest = [], raf = 0, last = 0, fit = 1, alive = true;
    const measure = () => {
      const len = items.reduce((s, it) => s + (it.sep ? 1 : DK.base), 0) + DK.gap * Math.max(0, items.length - 1) + DK.thickness - DK.base + DK.peak - DK.base;
      fit = Math.round(Math.min(1, Math.max(0.4, (document.documentElement.clientWidth - DK.edge * 2) / len)) * 1000) / 1000;
      const base = DK.base * fit, th = DK.thickness * fit;
      root.style.setProperty("--dock-base", base + "px"); root.style.setProperty("--dock-thickness", th + "px");
      root.style.setProperty("--dock-gap", DK.gap * fit + "px"); root.style.setProperty("--dock-pad", (th - base) / 2 + "px");
      root.style.setProperty("--dock-reach", (DK.peak - DK.base) * fit + "px"); root.style.setProperty("--dock-round", DK.round);
      motion.forEach((s) => { s.size = base; s.velocity = 0; s.drawn = ""; });
      wake();
    };
    const entry = (i) => { let s = motion.get(i); if (!s) motion.set(i, (s = { size: DK.base * fit, velocity: 0, lift: 0, rise: 0, launch: 0, gravity: 0, hopping: false, drawn: "" })); return s; };
    const tick = (now) => {
      raf = 0; if (!alive) return;
      const dt = Math.min(1 / 30, Math.max(0.001, (now - last) / 1000)); last = now;
      const base = DK.base * fit, peak = DK.peak * fit, gap = DK.gap * fit, dist = DK.distance * fit;
      const rect = root.getBoundingClientRect(), center = rect.left + rect.width / 2;
      const spans = items.map((it) => (it.sep ? 1 : base));
      let cur = -(spans.reduce((s, x) => s + x, 0) + gap * Math.max(0, spans.length - 1)) / 2;
      const rest = spans.map((sp) => { const m = cur + sp / 2; cur += sp + gap; return m; });
      let focus = held !== null ? held : pointer.inside ? pointer.x - center : rest[focused] !== undefined ? rest[focused] : null;
      lastFocus = focus; lastRest = rest;
      const steps = Math.max(1, Math.ceil(dt * 240)), hh = dt / steps, k = DK.stiffness / DK.mass, c = DK.damping / DK.mass;
      let moving = false;
      items.forEach((it, i) => {
        const node = btns[i]; if (!node || it.sep) return;
        const s = entry(i);
        const reach = focus === null ? 1 : Math.abs(focus - rest[i]) / dist;
        const target = base + (peak - base) * (reach < 1 ? Math.cos((reach * Math.PI) / 2) ** 2 : 0);
        if (reduce) { s.size = target; s.velocity = 0; }
        else for (let n = 0; n < steps; n++) {
          s.velocity = (s.velocity + hh * k * (target - s.size)) / (1 + hh * c + hh * hh * k);
          s.size += s.velocity * hh;
          if (!s.hopping) continue;
          s.rise -= s.gravity * hh; s.lift += s.rise * hh;
          if (s.lift > 0) continue;
          s.lift = 0; s.rise *= -0.36;
          if (s.rise < s.launch * 0.2) { s.rise = 0; s.hopping = false; node.removeAttribute("data-hop"); }
        }
        if (Math.abs(s.velocity) < 0.01 && Math.abs(target - s.size) < 0.01) { s.size = target; s.velocity = 0; } else moving = true;
        if (s.hopping) moving = true;
        const size = Math.max(1, s.size), drawn = size.toFixed(2) + " " + s.lift.toFixed(2);
        if (drawn === s.drawn) return;
        s.drawn = drawn;
        node.style.width = size + "px"; node.style.height = size + "px";
        node.firstChild.style.transform = `translate(0, ${-s.lift}px) scale(${size / base})`;
      });
      if (moving) raf = requestAnimationFrame(tick);
    };
    const wake = () => { if (raf || !alive) return; last = performance.now(); raf = requestAnimationFrame(tick); };
    hop = (i) => {
      const node = btns[i]; if (reduce || !node) return;
      const s = entry(i); if (s.hopping) return;
      const ht = s.size * 0.4, T = 0.38;
      s.gravity = (8 * ht) / (T * T); s.launch = (s.gravity * T) / 2; s.rise = s.launch; s.hopping = true;
      node.setAttribute("data-hop", ""); wake();
    };
    focusIdx = (i) => { focused = i; wake(); };
    holdDock = (i) => { held = i === null ? null : lastFocus ?? lastRest[i] ?? 0; wake(); };
    const onMove = (e) => { pointer.x = e.clientX; pointer.inside = true; wake(); };
    const onLeave = () => { pointer.inside = false; wake(); };
    root.addEventListener("pointermove", onMove); root.addEventListener("pointerdown", onMove);
    root.addEventListener("pointerleave", onLeave); root.addEventListener("pointercancel", onLeave);
    addEventListener("resize", measure);
    root.__fxStop = () => { alive = false; cancelAnimationFrame(raf); removeEventListener("resize", measure); root.removeEventListener("pointermove", onMove); root.removeEventListener("pointerdown", onMove); root.removeEventListener("pointerleave", onLeave); root.removeEventListener("pointercancel", onLeave); };
    measure();
  }

  // Bubble: the dock's menu shape (rounded box with a tail pointing at the icon), frosted glass behind it.
  const bubblePath = (w, ht, at) => {
    const r = MENU_R, p = (x, y) => `${(x + TAIL).toFixed(2)} ${(y + TAIL).toFixed(2)}`;
    const q = (u, v) => p(at - u, ht + v);
    return [`M ${p(r, 0)}`, `L ${p(w - r, 0)} A ${r} ${r} 0 0 1 ${p(w, r)}`, `L ${p(w, ht - r)} A ${r} ${r} 0 0 1 ${p(w - r, ht)}`,
      `L ${q(-TAIL_HALF, 0)} L ${q(-TAIL_HALF * 0.18, TAIL * 0.82)} Q ${q(0, TAIL)} ${q(TAIL_HALF * 0.18, TAIL * 0.82)} L ${q(TAIL_HALF, 0)}`,
      `L ${p(r, ht)} A ${r} ${r} 0 0 1 ${p(0, ht - r)}`, `L ${p(0, r)} A ${r} ${r} 0 0 1 ${p(r, 0)} Z`].join(" ");
  };
  let bubbleClose = null;
  function bubble(btn, body, cls = "") {
    if (bubbleClose) bubbleClose(true);
    const idx = Array.from($("#fx-dock").children).indexOf(btn);
    const list = h("div", { class: "fx-bubble-list " + cls, tabindex: "-1" }, body);
    const glass = h("div", { class: "fx-bubble-glass" });
    const path = svgEl("path", { class: "fx-bubble-path" });
    const shape = svgEl("svg", { class: "fx-bubble-shape", "aria-hidden": "true" }); shape.append(path);
    const outer = h("div", { class: "fx-bubble", "data-fx-own": "", "data-dock-menu": "", role: "menu" }, h("div", { class: "fx-bubble-shadow" }), glass, shape, list);
    document.body.append(outer);
    const place = () => {
      const r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top - MENU_GAP;
      const w = list.offsetWidth, ht = list.offsetHeight, vw = document.documentElement.clientWidth;
      const left = clamp(x - w / 2, MARGIN, vw - MARGIN - w), top = y - TAIL - ht, at = clamp(x - left, MENU_R + TAIL_HALF, w - MENU_R - TAIL_HALF);
      const d = bubblePath(w, ht, at);
      outer.style.left = left + "px"; outer.style.top = top + "px"; outer.style.transformOrigin = `${at}px ${ht + TAIL}px`;
      glass.style.clipPath = `path('${d}')`; path.setAttribute("d", d);
    };
    place();
    outer.style.visibility = "visible";
    if (!calm()) outer.animate([{ transform: "scale(.82)" }, { transform: "scale(1)" }], { duration: 340, easing: "cubic-bezier(0.2, 1.25, 0.4, 1)" });
    outer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "ease-out" });
    btn.setAttribute("data-open", ""); btn.setAttribute("aria-expanded", "true");
    $("#fx-dock").setAttribute("data-menu", ""); holdDock(idx);
    const away = (e) => { if (!outer.contains(e.target) && !btn.contains(e.target)) close(); };
    const key = (e) => { if (e.key === "Escape") { e.preventDefault(); close(true); } };
    const close = (instant) => {
      if (bubbleClose !== close) return;
      bubbleClose = null;
      document.removeEventListener("pointerdown", away, true); document.removeEventListener("keydown", key, true); removeEventListener("resize", onResize);
      btn.removeAttribute("data-open"); btn.setAttribute("aria-expanded", "false");
      $("#fx-dock")?.removeAttribute("data-menu"); holdDock(null);
      if (instant === true || calm()) { outer.remove(); return; }
      const a = outer.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.96)" }], { duration: 150, easing: "ease-in", fill: "forwards" });
      a.onfinish = () => outer.remove();
    };
    const onResize = () => close(true);
    bubbleClose = close;
    setTimeout(() => { document.addEventListener("pointerdown", away, true); document.addEventListener("keydown", key, true); addEventListener("resize", onResize); }, 0);
    return { close, place, list };
  }
  // Menu rows with the sliding accent highlight.
  function menuRows(rows, done) {
    const box = h("div", { class: "fx-menu-rows" });
    const hl = h("span", { class: "fx-menu-hl" });
    box.append(hl);
    const els = [];
    rows.forEach((r) => {
      if (r.sep) { box.append(h("span", { class: "fx-menu-sep" })); return; }
      const b = h("button", { type: "button", class: "fx-menu-row" + (r.danger ? " fx-menu-danger" : ""), role: "menuitem", disabled: r.disabled || null },
        r.icon ? icon(r.icon) : null, h("span", { text: r.label }));
      const show = () => { hl.style.transform = `translateY(${b.offsetTop}px)`; hl.style.height = b.offsetHeight + "px"; hl.style.opacity = "1"; box.querySelectorAll(".fx-menu-row").forEach((x) => x.toggleAttribute("data-hl", x === b)); };
      b.addEventListener("pointerenter", show); b.addEventListener("focus", show);
      b.addEventListener("click", () => { done(); r.run(); });
      els.push(b); box.append(b);
    });
    box.addEventListener("pointerleave", () => { hl.style.opacity = "0"; els.forEach((x) => x.removeAttribute("data-hl")); });
    box.addEventListener("keydown", (e) => {
      const live = els.filter((x) => !x.disabled), at = live.indexOf(document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); live[(at + (e.key === "ArrowDown" ? 1 : -1) + live.length) % live.length]?.focus(); }
    });
    return { box, first: () => els.find((x) => !x.disabled) };
  }
  function setDock(keys) { save({ dock: keys }); buildDock(dockUser); }
  function dockMenu(btn, it, keyboard) {
    const keys = dockKeys(), at = keys.indexOf(it.key);
    const move = (d) => { const k = keys.slice(); [k[at], k[at + d]] = [k[at + d], k[at]]; setDock(k); };
    const rows = [
      ...(it.href ? [{ label: "Open", icon: "arrow", run: () => (location.href = it.href) }, { sep: true }] : []),
      { label: "Move left", icon: "left", disabled: at <= 0, run: () => move(-1) },
      { label: "Move right", icon: "chevron", disabled: at >= keys.length - 1, run: () => move(1) },
      ...(it.key !== "settings" ? [{ sep: true }, { label: "Remove from Dock", icon: "minus", danger: true, run: () => setDock(keys.filter((k) => k !== it.key)) }] : []),
    ];
    let b;
    const m = menuRows(rows, () => b.close());
    b = bubble(btn, m.box);
    if (keyboard) m.first()?.focus(); else b.list.focus({ preventScroll: true });
  }
  function openSettings(btn) {
    const seg = h("div", { class: "fx-theme-seg", role: "radiogroup", "aria-label": "Theme" });
    const paintSeg = () => seg.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", String(x.dataset.v === (settings.theme || "dark"))));
    for (const [v, l] of [["dark", "Dark"], ["light", "Light"], ["system", "Auto"]])
      seg.append(h("button", { type: "button", role: "radio", "data-v": v, onclick: () => { save({ theme: v }); applyTheme(); syncPaletteLabels(); paintSeg(); } }, l));
    paintSeg();
    const all = [...nav.map((n) => [n.key, n.label, n.icon]), ...Object.entries(DOCK_TOOLS).map(([k, [l, ic]]) => [k, l, ic])];
    const pins = h("div", { class: "fx-pins" });
    const paintPins = () => {
      const keys = dockKeys();
      pins.replaceChildren(...all.map(([k, l, ic]) => {
        const on = keys.includes(k), locked = k === "settings";
        return h("button", { type: "button", class: "fx-pin", role: "switch", "aria-checked": String(on), disabled: locked || null, title: l,
          onclick: () => { const cur = dockKeys(); setDock(on ? cur.filter((x) => x !== k) : [...cur.filter((x) => !DOCK_TOOLS[x]), ...(DOCK_TOOLS[k] ? [] : [k]), ...cur.filter((x) => DOCK_TOOLS[x]), ...(DOCK_TOOLS[k] ? [k] : [])]); openSettings($('#fx-dock [data-key="settings"]')); } },
          icon(ic), h("span", { text: l }));
      }));
    };
    paintPins();
    const nv = newVersion(), upOn = settings.updates !== false, helper = DB.fxHelper;
    const reopen = () => openSettings($('#fx-dock [data-key="settings"]'));
    if (upOn && helper == null) ask({ fx: "helper" }, (r) => { if (r) dbSet({ fxHelper: !!r.ok }); });
    const row = (ic, title, sub, run) => h("button", { type: "button", class: "fx-menu-row fx-update-row", onclick: (e) => { e.stopPropagation(); run(); } }, icon(ic),
      h("span", { class: "fx-switch-text" }, h("span", { text: title }), sub ? h("small", { text: sub }) : null));
    const updRow = !upOn ? null
      : nv && installing ? row("download", `Installing ${nv}`, "Flex+ reloads itself when it's done", () => {})
      : nv && helper ? row("download", `Install ${nv}`, "Downloads and reloads Flex+ by itself", () => { autoInstall(true); reopen(); })
      : nv ? row("download", `Update to ${nv}`, "Set up automatic updates once, then it installs itself", downloadSetup)
      : helper === false ? row("download", "Set up automatic updates", "One file, run once. Then Flex+ updates itself", downloadSetup) : null;
    const body = [
      updRow,
      h("button", { type: "button", class: "fx-menu-row fx-switch-row", role: "switch", "aria-checked": String(upOn),
        onclick: (e) => { e.stopPropagation(); save({ updates: !upOn }); if (!upOn) checkUpdate(true); else buildDock(dockUser); reopen(); } },
        icon("download"), h("span", { class: "fx-switch-text" }, h("span", { text: "Automatic updates" })), h("i", { class: "fx-toggle", "aria-hidden": "true" })),
      h("span", { class: "fx-menu-sep" }),
      h("div", { class: "fx-set-row" }, h("span", { class: "fx-set-label", text: "Theme" }), seg),
      h("span", { class: "fx-menu-sep" }),
      h("div", { class: "fx-set-label fx-set-head", text: "Dock" }), pins,
      h("span", { class: "fx-menu-sep" }),
      h("button", { type: "button", class: "fx-menu-row fx-set-off", onclick: () => turnOff() }, icon("power"), h("span", { text: "Original portal" })),
    ];
    bubble(btn, body, "fx-bubble-settings");
  }
  const avatar = (u, cls) => (u.photo ? h("img", { class: cls, src: u.photo, alt: "", onerror: (e) => e.target.replaceWith(initialAvatar(u.name, cls)) }) : initialAvatar(u.name, cls));
  const initialAvatar = (name, cls = "") => h("span", { class: "fx-avatar-letter " + cls, text: (String(name || "").trim().split(/\s+/).find((p) => !/^(muhammad|mohammad|m\.?|syed)$/i.test(p)) || "S")[0].toUpperCase() });
  const kbd = () => h("span", { class: "fx-kbd", text: /Mac/.test(navigator.platform) ? "⌘K" : "Ctrl K" });

  // Semester pickers: forms that only hold auto-submitting selects move under the page title.
  function moveFilters() {
    const slot = $(".fx-banner-text", content) || $(".fx-hero-main", content);
    for (const form of $$("form", content)) {
      if (form.closest("[data-fx-own]")) continue;
      const controls = $$("select, input:not([type=hidden]), textarea, button", form);
      const selects = controls.filter((c) => c.tagName === "SELECT");
      if (selects.length && selects.length === controls.length && selects.length <= 3 && selects.every((s) => /submit|location|href/i.test(s.getAttribute("onchange") || "") || s.form === form)) {
        selects.forEach((s) => s.setAttribute("aria-label", s.id === "SemId" ? "Semester" : "Filter"));
        form.classList.add("fx-filter");
        if (slot) slot.append(form); else content.prepend(form);
      }
    }
  }
  function pageHead(title, sub, plain) {
    const head = h("header", { class: "fx-banner fx-rise" + (plain ? " fx-banner-plain" : ""), "data-fx-own": "" },
      h("div", { class: "fx-banner-text" }, h("h1", { class: "fx-page-title", text: title })),
      h("div", { class: "fx-banner-aside" }));
    content.prepend(head);
    return head;
  }
  const setSub = () => {}; // page subtitles were cut: the key number sits beside the title
  const labelOf = (key) => (PAGES.find((p) => p[0] === key) || [])[2];

  /* ---------------------------------------------------------------- Palette */
  let palItems = [], palSel = 0;
  const themeLabel = () => (root.dataset.fxTheme === "light" ? "Switch to dark theme" : "Switch to light theme");
  function syncPaletteLabels() { $$(".fx-theme-label").forEach((e) => (e.textContent = themeLabel())); }
  function toggleTheme() { save({ theme: root.dataset.fxTheme === "light" ? "dark" : "light" }); applyTheme(); syncPaletteLabels(); }
  function turnOff() { save({ enabled: false }); location.reload(); }

  function buildPalette(user) {
    const scrim = h("div", { id: "fx-pal-scrim", "data-fx-own": "", onclick: () => closePalette() });
    const input = h("input", { type: "text", placeholder: "Go to a page or run a command", "aria-label": "Search", autocomplete: "off", spellcheck: "false" });
    const list = h("div", { class: "fx-pal-list", role: "listbox" });
    const pal = h("div", { id: "fx-pal", "data-fx-own": "", role: "dialog", "aria-label": "Command palette" },
      h("div", { class: "fx-pal-in" }, icon("search"), input, h("span", { class: "fx-kbd", text: "Esc" })), list,
      h("div", { class: "fx-pal-foot" }, h("span", null, h("span", { class: "fx-kbd", text: "↑↓" }), " move"), h("span", null, h("span", { class: "fx-kbd", text: "Enter" }), " open")));
    document.body.append(scrim, pal);

    const commands = () => [
      ...nav.map((n) => ({ group: "Pages", label: n.label, icon: n.icon, run: () => (location.href = n.href), current: n.key === page })),
      ...(nav.some((n) => n.key === "marks") ? [{ group: "Pages", label: "GPA calculator", icon: "gpa", run: () => openGpa(), current: gpaOpen() }] : []),
      { group: "Commands", label: themeLabel(), icon: root.dataset.fxTheme === "light" ? "moon" : "sun", run: toggleTheme },
      { group: "Commands", label: "Use the original portal", icon: "power", run: turnOff },
      ...(user.password ? [{ group: "Account", label: "Change password", icon: "password", run: () => (location.href = user.password.href) }] : []),
      ...(user.logout ? [{ group: "Account", label: "Log out", icon: "logout", run: () => (location.href = user.logout.href) }] : []),
    ];
    const render = () => {
      const q = input.value.trim().toLowerCase();
      palItems = commands().filter((c) => !q || c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q));
      palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
      list.replaceChildren();
      if (!palItems.length) { list.append(h("div", { class: "fx-pal-empty", text: "No pages or commands match." })); return; }
      let g = "";
      palItems.forEach((c, i) => {
        if (c.group !== g) { g = c.group; list.append(h("div", { class: "fx-pal-group", text: g })); }
        const it = h("div", { class: "fx-pal-item", role: "option", "aria-selected": String(i === palSel), onclick: () => { closePalette(); c.run(); }, onmousemove: () => { if (palSel !== i) { palSel = i; mark(); } } },
          icon(c.icon), h("span", { text: c.label }), c.current ? h("span", { class: "fx-tag", style: { marginLeft: "auto" }, text: "Current" }) : null);
        list.append(it);
      });
    };
    const mark = () => $$(".fx-pal-item", list).forEach((e, i) => { e.setAttribute("aria-selected", String(i === palSel)); if (i === palSel) e.scrollIntoView({ block: "nearest" }); });
    input.addEventListener("input", () => { palSel = 0; render(); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { palSel = (palSel + 1) % Math.max(1, palItems.length); mark(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { palSel = (palSel - 1 + palItems.length) % Math.max(1, palItems.length); mark(); e.preventDefault(); }
      else if (e.key === "Enter") { const c = palItems[palSel]; if (c) { closePalette(); c.run(); } e.preventDefault(); }
      else if (e.key === "Escape") { closePalette(); e.preventDefault(); }
    });
    window.__fxOpenPalette = () => { input.value = ""; palSel = 0; render(); scrim.setAttribute("data-open", ""); pal.setAttribute("data-open", ""); input.focus(); };
    window.__fxClosePalette = () => { scrim.removeAttribute("data-open"); pal.removeAttribute("data-open"); };
    document.addEventListener("keydown", (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || "") || (e.target && e.target.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pal.hasAttribute("data-open") ? closePalette() : openPalette(); }
      else if (e.key === "/" && !typing && !pal.hasAttribute("data-open")) { e.preventDefault(); openPalette(); }
    });
  }
  const openPalette = () => window.__fxOpenPalette && window.__fxOpenPalette();
  const closePalette = () => window.__fxClosePalette && window.__fxClosePalette();

  /* ---------------------------------------------------------------- Shared readers */
  const portletByTitle = (re, c = content) => $$(".m-portlet", c).find((p) => re.test(txt($(".m-portlet__head-text", p))));
  function pairs(container) {
    return $$("p, .col-md-2, .col-md-3", container).filter((p) => $(".m--font-boldest", p) && !p.querySelector("p")).map((p) => {
      const kEl = $(".m--font-boldest", p);
      const k = txt(kEl).replace(/:\s*$/, "");
      const clone = p.cloneNode(true); clone.querySelector(".m--font-boldest").remove();
      return { k, v: txt(clone), el: p };
    });
  }
  const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  const parseDates = (s) => Array.from(String(s).matchAll(/(\d{1,2})[-\s]([A-Za-z]{3})[A-Za-z]*[-\s,]+(\d{2,4})/g)).map((m) => {
    const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return new Date(y, MONTHS[m[2].toLowerCase()] ?? 0, +m[1]);
  }).filter((d) => !isNaN(d));
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const days = (a, b) => Math.round((b - a) / 86400000);
  const shortDate = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const termNow = () => { const d = new Date(), m = d.getMonth(), y = d.getFullYear(); return (m <= 4 ? "Spring " : m <= 6 ? "Summer " : "Fall ") + y; };
  function splitCourse(title) {
    const m = String(title).match(/^([A-Z]{2,4}\d{3,4}[A-Z]?)\s*-\s*(.*?)(?:\s*\(([^)]*)\))?\s*$/);
    return m ? { code: m[1], name: m[2], section: m[3] || "" } : { code: "", name: title, section: "" };
  }
  // Own rows only: nested layout tables (the challan page has one) must not leak into lookups.
  const rowsOf = (table) => Array.from(table.tBodies).flatMap((b) => Array.from(b.rows)).filter((r) => r.cells.length && !(r.cells[0].tagName === "TH" && !table.tHead));
  const headOf = (table) => { const r = (table.tHead && table.tHead.rows[0]) || Array.from(table.rows).find((x) => x.cells[0] && x.cells[0].tagName === "TH"); return r ? Array.from(r.cells) : []; };
  const colIndex = (table, re) => headOf(table).findIndex((th) => re.test(txt(th)));
  // Click the portal's own tab; if its script did not switch panes (e.g. a rewritten href), switch them directly.
  function selectTab(tabs, panes, i) {
    if (tabs[i]) tabs[i].click();
    setTimeout(() => {
      if (!panes[i] || panes[i].classList.contains("active")) return;
      panes.forEach((p, j) => { p.classList.toggle("active", j === i); p.classList.toggle("show", j === i); });
      tabs.forEach((t, j) => { t.classList.toggle("active", j === i); t.setAttribute("aria-selected", String(j === i)); });
    }, 60);
  }
  const setTone = (el, pct) => el.classList.add(pct < 80 ? "fx-tone-low" : pct < 85 ? "fx-tone-mid" : "fx-tone-ok");
  function meter(pct, mark) {
    const m = h("div", { class: "fx-meter" }, h("i"));
    if (mark != null) m.append(h("b", { style: { left: mark + "%" } }));
    requestAnimationFrame(() => requestAnimationFrame(() => { m.firstChild.style.width = Math.max(0, Math.min(100, pct)) + "%"; }));
    return m;
  }
  const stats = (items) => h("div", { class: "fx-stats fx-rise", "data-fx-own": "" }, items.filter(Boolean).map(([label, value, note, unit]) =>
    h("div", { class: "fx-stat" }, h("div", { class: "fx-stat-label", text: label }), h("div", { class: "fx-stat-value" }, String(value), unit ? h("small", { text: unit }) : null), note ? h("div", { class: "fx-stat-note", text: note }) : null)));
  const panel = (title, meta, body) => h("section", { class: "fx-panel fx-rise", "data-fx-own": "" },
    h("div", { class: "fx-panel-head" }, h("div", { class: "fx-panel-title", text: title }), meta ? h("div", { class: "fx-panel-meta" }, meta) : null), body);
  const after = (anchor, el) => anchor.after(el);

  /* ---------------------------------------------------------------- Visual primitives */
  const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, isFinite(v) ? v : 0));
  const toneOf = (pct) => (pct < 80 ? "low" : pct < 85 ? "mid" : "ok");
  const later = (fn) => requestAnimationFrame(() => requestAnimationFrame(fn));
  const aside = (head) => $(".fx-banner-aside", head);

  // Ring gauge. pct 0..100, optional mark (e.g. the 80% line) drawn as a tick on the ring.
  function ring(pct, o = {}) {
    const size = o.size || 64, sw = o.stroke || 6, r = (size - sw) / 2, c = 2 * Math.PI * r, mid = size / 2;
    const svg = svgEl("svg", { class: "fx-ring", viewBox: `0 0 ${size} ${size}`, width: size, height: size, "aria-hidden": "true" });
    svg.append(svgEl("circle", { class: "fx-ring-track", cx: mid, cy: mid, r, "stroke-width": sw }));
    const arc = svgEl("circle", { class: "fx-ring-arc", cx: mid, cy: mid, r, "stroke-width": sw, transform: `rotate(-90 ${mid} ${mid})` });
    arc.style.strokeDasharray = `0 ${c}`;
    svg.append(arc);
    if (o.mark != null) {
      const a = (o.mark / 100) * 2 * Math.PI - Math.PI / 2, r1 = r - sw / 2 - 2, r2 = r + sw / 2 + 2;
      svg.append(svgEl("line", { class: "fx-ring-mark", x1: mid + r1 * Math.cos(a), y1: mid + r1 * Math.sin(a), x2: mid + r2 * Math.cos(a), y2: mid + r2 * Math.sin(a) }));
    }
    if (!(clamp(pct) > 0)) arc.style.opacity = "0";
    later(() => { arc.style.strokeDasharray = `${(clamp(pct) / 100) * c} ${c}`; });
    const b = o.label != null ? h("b", { text: o.label }) : null;
    if (b) countUp(b, String(o.label));
    return h("div", { class: `fx-ring-wrap fx-tone-${o.tone || "ok"}`, style: { width: size + "px", height: size + "px", "--ring-fs": (o.fs || Math.round(size / 4.2)) + "px" } }, svg,
      b ? h("div", { class: "fx-ring-label" }, b, o.sub ? h("span", { text: o.sub }) : null) : null);
  }
  // Counts the first number in a label up from zero, in step with the ring arc, so the size of the number reads as it fills.
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  function countUp(el, label, ms = 1000) {
    const m = label.match(/^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/);
    if (!m || calm()) { el.textContent = label; return; }
    const to = parseFloat(m[2].replace(/,/g, "")), dec = (m[2].split(".")[1] || "").length, comma = m[2].includes(",");
    const show = (v) => { el.textContent = m[1] + (comma ? fmt(v, dec) : v.toFixed(dec)) + m[3]; };
    show(0);
    let t0 = 0;
    const step = (t) => { t0 = t0 || t; const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 4); show(to * e); if (k < 1) requestAnimationFrame(step); else el.textContent = label; };
    later(() => requestAnimationFrame(step));
  }
  // Big number in a banner, for pages where a ring would only ever show an empty track.
  const bigStat = (value, label) => h("div", { class: "fx-bigstat" }, (() => { const b = h("b"); countUp(b, String(value)); return b; })(), h("span", { text: label }));

  // Line chart. series: [{values, cls, area, dash, dots, labels}], x labels, y domain, optional reference line and "now" marker.
  // Drawn at the real card width so text stays 11px everywhere; lines draw left to right, points pop in after.
  function lineChart(o) {
    const W = Math.max(280, Math.min(1200, o.width || 600)), H = o.height || 190, P = { l: o.padL ?? 36, r: o.padR ?? 18, t: 22, b: 26 };
    const n = o.labels.length, lo = o.lo, hi = o.hi;
    const x = (i) => P.l + (i * (W - P.l - P.r)) / Math.max(1, n - 1);
    const y = (v) => P.t + ((hi - v) * (H - P.t - P.b)) / Math.max(1e-9, hi - lo);
    const svg = svgEl("svg", { class: "fx-chart", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": o.aria || "Chart" });
    const gid = "fx-g" + Math.random().toString(36).slice(2, 8);
    const defs = svgEl("defs", {}), grad = svgEl("linearGradient", { id: gid, x1: "0", y1: "0", x2: "0", y2: "1" });
    grad.append(svgEl("stop", { offset: "0", "stop-color": "var(--accent)", "stop-opacity": ".28" }), svgEl("stop", { offset: "1", "stop-color": "var(--accent)", "stop-opacity": "0" }));
    defs.append(grad); svg.append(defs);
    for (const v of o.ticks) {
      svg.append(svgEl("line", { class: "grid", x1: P.l, x2: W - P.r, y1: y(v), y2: y(v) }));
      const t = svgEl("text", { class: "axis" + (v === o.ref ? " here" : ""), x: P.l - 8, y: y(v) + 4, "text-anchor": "end" }); t.textContent = o.fmtY ? o.fmtY(v) : String(v); svg.append(t);
    }
    if (o.ref != null) {
      svg.append(svgEl("line", { class: "ref", x1: P.l, x2: W - P.r, y1: y(o.ref), y2: y(o.ref) }));
    }
    if (o.marker != null && o.marker >= 0) {
      svg.append(svgEl("line", { class: "now", x1: x(o.marker), x2: x(o.marker), y1: P.t - 6, y2: H - P.b }));
    }
    const every = Math.max(1, Math.ceil(n / Math.floor((W - P.l - P.r) / 56)));
    o.labels.forEach((l, i) => {
      if (i % every && i !== n - 1) return;
      const t = svgEl("text", { class: "axis" + (i === o.marker ? " here" : ""), x: x(i), y: H - 6, "text-anchor": i === 0 ? "start" : i === n - 1 ? "end" : "middle" }); t.textContent = l; svg.append(t);
    });
    o.series.forEach((s, si) => {
      const pts = s.values.map((v, i) => (v == null || !isFinite(v) ? null : [x(i), y(v), v, i])).filter(Boolean);
      if (pts.length < 1) return;
      const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
      if (s.area) svg.append(svgEl("path", { class: "area", fill: `url(#${gid})`, d: `${d} L${pts[pts.length - 1][0].toFixed(1)} ${H - P.b} L${pts[0][0].toFixed(1)} ${H - P.b} Z`, style: `animation-delay:${0.5 + si * 0.2}s` }));
      const line = svgEl("path", { class: "ln " + (s.cls || "") + (s.dash ? " dash" : ""), d, style: `animation-delay:${si * 0.25}s` });
      svg.append(line);
      if (!s.dash) later(() => { try { const L = Math.ceil(line.getTotalLength()); line.style.strokeDasharray = `${L} ${L}`; line.style.setProperty("--len", L); line.classList.add("draw"); } catch {} });
      if (s.dots) pts.forEach((p, k) => {
        svg.append(svgEl("circle", { class: "pt " + (s.cls || ""), cx: p[0], cy: p[1], r: 3.5, style: `animation-delay:${0.35 + (k / Math.max(1, pts.length)) * 0.9 + si * 0.25}s` }));
      });
      if (s.labels) pts.forEach((p, k) => {
        if (!s.labels(p[2], p[3], k, pts.length)) return;
        const t = svgEl("text", { class: "val", x: p[0], y: p[1] - 10, "text-anchor": p[3] === 0 ? "start" : p[3] === n - 1 ? "end" : "middle", style: `animation-delay:${0.6 + (k / Math.max(1, pts.length)) * 0.9}s` });
        t.textContent = s.labels(p[2], p[3], k, pts.length); svg.append(t);
      });
    });
    return svg;
  }

  // Dumbbell: class average (hollow) to you (filled). Your dot travels from the class average, so the gap is the motion.
  // o.max: the axis top in the items' own unit (100 for percentages); o.val and o.diff format the numbers on the right.
  function dumbbell(items, o = {}) {
    const max = o.max || 100, val = o.val || ((v) => fmt(v, 0) + "%"), dif = o.diff || ((v) => fmt(v, 0));
    const list = h("div", { class: "fx-dumbbells" });
    const axis = h("div", { class: "fx-db fx-db-axis", "aria-hidden": "true" }, h("span"), h("span", { class: "fx-db-scale" }, (o.ticks || [0, 25, 50, 75, 100]).map((v) => h("span", { style: { left: (100 * v) / max + "%" }, text: String(v) }))), h("span"));
    list.append(axis);
    items.forEach((it, i) => {
      const you = clamp((100 * it.you) / max), cls = clamp((100 * it.cls) / max), has = it.graded && isFinite(it.you);
      const seg = h("i", { class: "fx-db-seg" }), dot = h("b", { class: "fx-db-you" }), ref = h("u", { class: "fx-db-cls" });
      const row = h("button", { class: `fx-db fx-tone-${!has ? "none" : you >= cls ? "ok" : "mid"}`, type: "button", onclick: it.onclick, title: it.title || "", style: { "--i": i } },
        h("span", { class: "fx-db-label", text: it.label }),
        h("span", { class: "fx-db-track" }, has && isFinite(it.cls) ? ref : null, has ? seg : null, has ? dot : null),
        h("span", { class: "fx-db-val" }, h("span", { text: has ? it.text || val(it.you) : "–" }), has && isFinite(it.cls) ? h("small", { class: it.you >= it.cls ? "up" : "down", text: (it.you >= it.cls ? "+" : "−") + dif(Math.abs(it.you - it.cls)) }) : null));
      if (has) {
        const c = isFinite(it.cls) ? cls : you;
        ref.style.left = c + "%"; dot.style.left = (calm() ? you : c) + "%";
        seg.style.left = Math.min(c, you) + "%"; seg.style.width = "0%"; if (you < c) seg.style.left = c + "%";
        setTimeout(() => later(() => { dot.style.left = you + "%"; seg.style.left = Math.min(c, you) + "%"; seg.style.width = Math.abs(you - c) + "%"; }), 150 + i * 70);
      }
      list.append(row);
    });
    return list;
  }

  // Donut: segments {value, color, label}; segments sweep in one after another.
  function donut(segs, o = {}) {
    const size = o.size || 150, sw = o.stroke || 16, r = (size - sw) / 2, c = 2 * Math.PI * r, mid = size / 2, total = segs.reduce((s, x) => s + x.value, 0) || 1;
    const svg = svgEl("svg", { class: "fx-donut", viewBox: `0 0 ${size} ${size}`, width: size, height: size, "aria-hidden": "true" });
    svg.append(svgEl("circle", { class: "fx-ring-track", cx: mid, cy: mid, r, "stroke-width": sw }));
    const gap = segs.length > 1 ? 2.5 : 0;
    let acc = 0;
    segs.forEach((s, i) => {
      const len = Math.max(0, (s.value / total) * c - gap);
      const arc = svgEl("circle", { class: "fx-donut-seg", cx: mid, cy: mid, r, "stroke-width": sw, transform: `rotate(${(acc / total) * 360 - 90} ${mid} ${mid})`, style: `stroke:${s.color};transition-delay:${i * 90}ms` });
      arc.style.strokeDasharray = `0 ${c}`;
      later(() => { arc.style.strokeDasharray = `${len} ${c}`; });
      const t = svgEl("title", {}); t.textContent = `${s.label}: ${s.value}`; arc.append(t);
      svg.append(arc); acc += s.value;
    });
    const b = h("b"); countUp(b, String(o.label ?? total));
    return h("div", { class: "fx-donut-wrap", style: { width: size + "px", height: size + "px" } }, svg, h("div", { class: "fx-ring-label" }, b, o.sub ? h("span", { text: o.sub }) : null));
  }

  // Segment bar: one segment per part, sized by its weight; the fill inside is the share you earned.
  function segbar(parts) {
    const total = parts.reduce((s, p) => s + p.w, 0) || 1;
    return h("span", { class: "fx-segbar" }, parts.map((p, i) => {
      const fill = h("i", { class: `fx-tone-${p.tone || "ok"}` });
      setTimeout(() => later(() => { fill.style.width = clamp(p.pct) + "%"; }), 200 + i * 120);
      return h("span", { class: "fx-segbar-part", style: { flexGrow: String(p.w / total) }, title: p.title || "" }, fill);
    }));
  }

  // Steps: a short horizontal timeline. steps {label, sub, state: done|now|todo|late}
  function steps(list, progress) {
    const doneTo = progress ?? list.reduce((k, s, i) => (s.state === "done" ? i : k), 0);
    const el = h("div", { class: "fx-steps", style: { "--n": list.length } },
      h("span", { class: "fx-steps-line" }, h("i")),
      list.map((s, i) => h("div", { class: `fx-step ${s.state}`, style: { "--i": i } }, h("span", { class: "fx-step-dot" }), h("span", { class: "fx-step-label", text: s.label }), h("span", { class: "fx-step-sub", text: s.sub || "" }))));
    later(() => { el.firstChild.firstChild.style.width = (100 * doneTo) / Math.max(1, list.length - 1) + "%"; });
    return el;
  }
  // Card with an optional title row; "glow" adds the diffuse blue material.
  const card = (title, meta, body, cls = "") => h("section", { class: `fx-card fx-rise ${cls}`, "data-fx-own": "" },
    title ? h("div", { class: "fx-card-head" }, h("div", { class: "fx-card-title", text: title }), meta ? h("div", { class: "fx-card-meta" }, meta) : null) : null, body);
  const legend = (items) => h("span", { class: "fx-legend" }, items.map(([cls, label]) => h("span", null, h("i", { class: cls }), label)));
  // Fold portal content into a collapsed section. Not marked data-fx-own: it holds live portal nodes.
  function fold(node, title, meta, open = false) {
    const body = h("div", { class: "fx-disclosure-body fx-fold-body" });
    const det = h("details", { class: "fx-disclosure fx-fold" },
      h("summary", { "data-fx-own": "" }, icon("chevron", "fx-chev"), h("span", { class: "fx-sum-title", text: title })), body);
    node.before(det); body.append(node); det.open = open;
    return det;
  }
  // The portal's course tabs move into the fold's title row as one segmented switcher.
  function foldSwitch(det, portlet, tabs, panes, labels) {
    const head = $(".m-portlet__head", portlet);
    if (!head || tabs.length < 2) return (i) => selectTab(tabs, panes, i);
    head.classList.add("fx-hidden");
    let btns = [];
    const pick = (i) => { selectTab(tabs, panes, i); btns.forEach((b, j) => { b.classList.toggle("fx-on", j === i); b.setAttribute("aria-selected", String(j === i)); }); };
    btns = labels.map((t, i) => h("button", { type: "button", class: "fx-switch-item", role: "tab", text: t, onclick: (e) => { e.preventDefault(); e.stopPropagation(); pick(i); det.open = true; } }));
    const cur = Math.max(0, panes.findIndex((p) => p.classList.contains("active")));
    btns.forEach((b, j) => { b.classList.toggle("fx-on", j === cur); b.setAttribute("aria-selected", String(j === cur)); });
    $("summary", det).append(h("div", { class: "fx-switch", role: "tablist" }, btns));
    return pick;
  }
  const openFold = (det) => { if (det) { det.open = true; det.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); } };
  // Vertical bar chart: items {label, value (0..100), tone, title, onclick}; optional reference line.
  function vbars(items, o = {}) {
    const plot = h("div", { class: "fx-vbars" + (items.length <= 4 ? " fx-vbars-wide" : ""), style: { "--n": items.length } });
    if (o.line != null) plot.append(h("div", { class: "fx-vbars-line", style: { bottom: `calc(var(--plot-h) * ${o.line / 100} + var(--label-h))` } }, h("span", { text: o.lineLabel || o.line + "%" })));
    items.forEach((it, i) => {
      const fill = h("span", { class: "fx-vbar-fill" });
      const b = h(it.onclick ? "button" : "div", { class: `fx-vbar fx-tone-${it.tone || "ok"}`, type: it.onclick ? "button" : null, title: it.title || "", onclick: it.onclick || null, style: { "--i": i } },
        h("span", { class: "fx-vbar-val", text: it.text ?? fmt(it.value, 0) }), h("span", { class: "fx-vbar-track" }, fill), h("span", { class: "fx-vbar-label", text: it.label }));
      later(() => { fill.style.height = clamp(it.value) + "%"; });
      plot.append(b);
    });
    return plot;
  }
  // Horizontal comparison bars: {label, value, ref, text, onclick}
  function hbars(items) {
    const list = h("div", { class: "fx-hbars" });
    items.forEach((it, i) => {
      const fill = h("i");
      const row = h(it.onclick ? "button" : "div", { class: `fx-hbar fx-tone-${it.tone || "ok"}`, type: it.onclick ? "button" : null, onclick: it.onclick || null, title: it.title || "", style: { "--i": i } },
        h("span", { class: "fx-hbar-label", text: it.label }),
        h("span", { class: "fx-hbar-track" }, fill, it.ref != null && isFinite(it.ref) ? h("b", { style: { left: clamp(it.ref) + "%" } }) : null),
        h("span", { class: "fx-hbar-val", text: it.text }));
      later(() => { fill.style.width = clamp(it.value) + "%"; });
      list.append(row);
    });
    return list;
  }

  // Marks: the portal's Grand Total table is often empty (it waits on a server call). Fill it from the
  // graded rows when it is, and show the total on the collapsed header. Hidden again if the portal fills it.
  function grandTotal(pane, [total, got, avg], graded) {
    const gt = $$(".card", pane).find((c) => /grand\s*total/i.test(txt($(".card-header", c))));
    if (!gt || !graded || !(total > 0)) return;
    const btn = $(".card-header .btn-link", gt), tbody = $("table tbody", gt);
    if (btn && !$(".fx-cat-sum", btn)) btn.append(h("span", { class: "fx-cat-sum fx-cat-total", "data-fx-own": "", text: `${fmt(got, 2)} / ${fmt(total, 2)}` }));
    if (!tbody || $("tr.fx-calc", tbody)) return;
    const cells = [fmt(total, 2), fmt(got, 2), fmt(avg, 2), "–", "–", "–"];
    tbody.append(h("tr", { class: "fx-calc", "data-fx-own": "", title: "Worked out by Flex+ from the graded items above" }, cells.map((c) => h("td", { class: "text-center fx-num", text: c }))));
  }

  /* ---------------------------------------------------------------- Accounts, snapshots and grades (v1.11)
     Flex keeps one signed-in session. Each account that signs in on this device leaves a snapshot of its marks and
     attendance (numbers only) under its own keys, so comparisons never need a second session:
       fxAcct:<id>  name, photo (small JPEG), roll, degree, campus     fxMarks:<id>  {sid, at, courses}     fxAtt:<id>  {sid, at, courses}
     Every page type writes only its own key, so two open tabs can't overwrite each other's numbers. */
  const M = self.FxModel;
  let DB = {};                         // whole chrome.storage.local, read once per page
  const PARK = ["fxGpa", "fxCompare"];  // what a tab left behind by an update may park in the page (no marks, no names)
  let reloading = false;
  const alive = () => { try { return !!chrome.runtime.id; } catch { return false; } }; // false once Flex+ has been reloaded under this page
  const dbSet = (patch) => {
    Object.assign(DB, patch);
    if (alive()) { try { chrome.storage.local.set(patch); } catch {} return; }
    // Flex+ was updated or reloaded while this tab stayed open, so extension storage is gone for this copy of the
    // script. Your own choices (GPA what-ifs, comparison) are parked in the page and saved by the next load, which a
    // read-only page starts at once.
    const keep = Object.fromEntries(Object.entries(patch).filter(([k]) => PARK.includes(k)));
    if (!Object.keys(keep).length) return;
    try { localStorage.setItem("fxPending", JSON.stringify(Object.assign(JSON.parse(localStorage.getItem("fxPending") || "{}"), keep))); } catch {}
    if (!reloading && SAFE.test(location.pathname)) { reloading = true; setTimeout(() => location.reload(), 600); }
  };
  const dbDel = (keys) => { keys.forEach((k) => delete DB[k]); try { chrome.storage.local.remove(keys); } catch {} };
  const acctId = (name) => String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  let me = "";                          // id of the account signed in now
  const accounts = () => Object.keys(DB).filter((k) => k.startsWith("fxAcct:")).map((k) => DB[k]).filter((a) => a && a.id)
    .sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : (a.added || 0) - (b.added || 0)));
  const others = () => accounts().filter((a) => a.id !== me && (DB["fxMarks:" + a.id] || DB["fxAtt:" + a.id]));
  const comparing = () => !!DB.fxCompare && others().length > 0;
  const ago = (t) => { const s = Math.max(0, (Date.now() - t) / 1000); return s < 90 ? "just now" : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`; };
  // Small photo for snapshots: the portal's photo URL only works while that account is signed in.
  function photoData(src, cb) {
    if (!src) return cb("");
    const img = new Image();
    img.onload = () => { try { const c = document.createElement("canvas"), S = 96, r = Math.min(img.naturalWidth, img.naturalHeight); if (!r) return cb(""); c.width = c.height = S; c.getContext("2d").drawImage(img, (img.naturalWidth - r) / 2, Math.max(0, (img.naturalHeight - r) * 0.2), r, r, 0, 0, S, S); cb(c.toDataURL("image/jpeg", 0.82)); } catch { cb(""); } };
    img.onerror = () => cb("");
    img.src = src;
  }
  function rememberMe(user, extra) {
    if (!me) return;
    const k = "fxAcct:" + me, old = DB[k] || {};
    const next = Object.assign({ id: me, added: Date.now() }, old, { name: user.name || old.name, seen: Date.now() }, extra || {});
    dbSet({ [k]: next, fxMe: me });
    if (user.photo && (!old.photo || Date.now() - (old.photoAt || 0) > 7 * 864e5)) photoData(user.photo, (d) => { if (d) dbSet({ [k]: Object.assign({}, DB[k], { photo: d, photoAt: Date.now() }) }); });
  }
  const pack = (v) => (isFinite(v) ? Math.round(v * 1000) / 1000 : null);
  const unpack = (v) => (v == null ? NaN : v);
  // Marks page (live or fetched) -> courses [{code, name, section, cid, cats: [{name, items: [[w, o, t, a, min, max]]}]}]
  function readMarks(doc) {
    const portlet = $$(".m-portlet", doc).find((p) => $(".tab-content", p)); if (!portlet) return null;
    return $$(".tab-content > .tab-pane", portlet).map((pane, i) => {
      const sc = splitCourse(txt($("h5", pane)));
      let cid = "";
      const cats = [];
      for (const cardEl of $$(".card", pane)) {
        const btn = $(".card-header .btn-link", cardEl);
        const oc = btn && btn.getAttribute("onclick"); const m = oc && oc.match(/ftn_calculateMarks\('?(\d+)/); if (m) cid = m[1];
        const rows = $$("tr.calculationrow", cardEl); if (!rows.length) continue;
        const v = (tr, c) => { const e = $("." + c, tr); return e ? num(txt(e)) : NaN; };
        cats.push({ name: catName(btn), items: rows.map((tr) => [v(tr, "weightage"), v(tr, "ObtMarks"), v(tr, "GrandTotal"), v(tr, "AverageMarks"), v(tr, "MinMarks"), v(tr, "MaxMarks")].map(pack)) });
        if (!cid) { const t = $("[class^='totalColumn_']", cardEl); const mm = t && t.className.match(/totalColumn_(\d+)/); if (mm) cid = mm[1]; }
      }
      return { code: sc.code || "c" + i, name: sc.name, section: sc.section, cid, cats };
    });
  }
  const itemsOf = (cat) => cat.items.map(([w, o, t, a, mn, mx]) => ({ w: unpack(w), o: unpack(o), t: unpack(t), a: unpack(a), mn: unpack(mn), mx: unpack(mx) }));
  const missingMode = () => ((DB.fxGpa || {}).missing === "zero" ? "zero" : "auto");
  const summarize = (raw) => (raw || []).map((c) => M.course({ code: c.code, name: c.name, section: c.section, cats: c.cats.map((k) => ({ name: k.name, items: itemsOf(k) })) }, missingMode()));
  // Attendance page (live or fetched) -> [{code, name, pct, p, a, l, n}]
  function readAtt(doc) {
    const portlet = $(".m-portlet--tabs", doc) || $$(".m-portlet", doc).find((p) => $(".tab-content", p)); if (!portlet) return null;
    return $$(".tab-content > .tab-pane", portlet).map((pane) => {
      const c = splitCourse(txt($$("h5", pane).find((e) => !e.closest(".progress"))));
      const bar = $(".progress-bar", pane); let pct = bar ? num(txt(bar)) : NaN; if (!isFinite(pct) && bar) pct = num(bar.style.width);
      const table = $("table", pane), marks = table ? rowsOf(table).map((tr) => txt(tr.lastElementChild).toUpperCase().slice(0, 1)).filter((m) => /[PAL]/.test(m)) : [];
      const cnt = (x) => marks.filter((m) => m === x).length;
      if (!isFinite(pct) && marks.length) pct = (100 * (marks.length - cnt("A"))) / marks.length;
      return { code: c.code, name: c.name, pct: pack(pct), p: cnt("P"), a: cnt("A"), l: cnt("L"), n: marks.length };
    });
  }
  // Only a newer or same semester replaces a stored snapshot.
  function saveSnap(kind, id, sid, courses) {
    if (!id || !courses) return;
    const k = (kind === "marks" ? "fxMarks:" : "fxAtt:") + id, old = DB[k];
    if (old && old.sid > sid) return;
    dbSet({ [k]: { sid, at: Date.now(), courses } });
  }

  /* GPA rows for an account: every current course with credits, scheme, class MCA and what you expect on the rest.
     Your edits (GPA page) win over the defaults. */
  function gpaRows(id = me) {
    const snap = DB["fxMarks:" + id]; if (!snap) return [];
    const st = DB.stats || {}, credits = st.credits || {}, ed = (DB.fxGpa || {}).courses || {};
    const sum = summarize(snap.courses), o = gpaOpts();
    const earlier = M.counted(((st.rows || []).filter((r) => r.term !== st.currentTerm)));
    return sum.map((c) => {
      const e = ed[c.code] || {};
      const cr = isFinite(e.cr) ? e.cr : isFinite(credits[c.code]) ? credits[c.code] : (/^[A-Z]L\d/.test(c.code) || /\blab\b/i.test(c.name) ? 1 : 3);
      const hasCls = isFinite(c.cls) && c.graded > 0;
      const scheme = e.scheme || (hasCls ? "relative" : "absolute");
      const mca = isFinite(e.mca) ? e.mca : hasCls ? c.cls : NaN;
      const full = c.weighted ? clamp(c.held, 0, 100) : 0;           // weight of what has been graded so far, of 100
      const exp = isFinite(e.exp) ? e.exp : c.you;                     // what you expect on the rest
      const pct = c.weighted && isFinite(c.earned) ? c.earned + ((isFinite(exp) ? exp : 0) * (100 - full)) / 100 : exp;
      const prev = earlier.get(c.code);
      // Scaling: points the teacher adds to (or takes off) the course total, on this course and on every course.
      const scale = (isFinite(e.scale) ? e.scale : 0) + (isFinite(o.scale) ? o.scale : 0);
      const base = c.graded > 0 || isFinite(e.exp) ? pct : NaN;
      return { ...c, cr, scheme, mca, exp, raw: base, scale, pct: isFinite(base) ? clamp(base + scale, 0, 100) : NaN, grade: M.POINTS[e.grade] != null ? e.grade : undefined, opts: o,
        include: e.include !== false && cr > 0, done: full,
        replaces: prev && e.repeat !== false ? { grade: prev.grade, cr: prev.cr, term: prev.term } : null, edited: e };
    });
  }
  // Page-wide what-ifs for the GPA tab. Empty means FAST's policy.
  const gpaOpts = () => Object.assign({}, (DB.fxGpa || {}).opts);
  function projection(id = me) {
    const rows = gpaRows(id).filter((r) => isFinite(r.pct));
    const st = DB.stats || {}, past = (DB.fxGpa || {}).past;
    const base = past && isFinite(past.cgpa) && isFinite(past.credits) ? past : (st.rows && st.rows.length ? { rows: st.rows.filter((r) => r.term !== st.currentTerm) } : st.past);
    return Object.assign(M.project(rows, base), { rows });
  }
  function egpa() { const p = projection(); return isFinite(p.sgpa) ? { gpa: p.sgpa, cgpa: p.cgpa, n: p.rows.length } : null; }
  // Legacy shape the Home card and badges read.
  function marksStats(id = me) {
    const snap = DB["fxMarks:" + id]; if (!snap) return null;
    return { sid: snap.sid, courses: summarize(snap.courses).map((c) => ({ code: c.code, name: c.name, you: c.you, cls: c.cls, graded: c.graded, missed: c.missed,
      cats: c.cats.filter((k) => k.graded).map((k) => ({ name: k.name, pct: k.weighted ? (k.held ? (100 * k.earned) / k.held : NaN) : (k.rawT ? (100 * k.rawO) / k.rawT : NaN) })) })) };
  }

  /* ---------------------------------------------------------------- Comparison: you and the accounts saved on this device */
  // A face: the saved photo, or the first letter on a tinted disc. Each person keeps one tint everywhere.
  const TINTS = ["#5b8cff", "#f59e0b", "#22c55e", "#ec4899", "#a78bfa", "#14b8a6", "#f97316", "#eab308"];
  function face(p, cls = "") {
    const tint = TINTS[(p.n || 0) % TINTS.length];
    const el = h("span", { class: "fx-face " + cls, style: { "--tint": tint }, title: p.name || "" });
    if (p.photo) el.append(h("img", { src: p.photo, alt: "", draggable: "false", onerror: (e) => e.target.replaceWith(h("b", { text: initialOf(p.name) })) }));
    else el.append(h("b", { text: initialOf(p.name) }));
    return el;
  }
  const initialOf = (name) => (String(name || "").trim().split(/\s+/).find((x) => !/^(muhammad|mohammad|m\.?|syed)$/i.test(x)) || "?")[0].toUpperCase();
  const firstName = (name) => (String(name || "").trim().split(/\s+/).find((x) => !/^(muhammad|mohammad|muhammed|mohammed|m\.?|syed|hafiz|rana|malik|mian|sheikh)$/i.test(x)) || name || "").replace(/^./, (c) => c.toUpperCase());
  // kind: "marks" | "att". You first (from the page you're on), then everyone else from their snapshots.
  function comparePeople(kind) {
    const list = accounts().filter((a) => a.id === me || DB[(kind === "marks" ? "fxMarks:" : "fxAtt:") + a.id]);
    return list.map((a, n) => {
      const snap = DB[(kind === "marks" ? "fxMarks:" : "fxAtt:") + a.id] || {};
      const photo = a.id === me ? (DB["fxAcct:" + me] || {}).photo || (dockUser && dockUser.photo) : a.photo;
      return { id: a.id, n, me: a.id === me, name: a.id === me ? "You" : firstName(a.name), full: a.name, photo, at: snap.at || 0, sid: snap.sid,
        courses: kind === "marks" ? summarize(snap.courses) : (snap.courses || []).map((c) => Object.assign({}, c, { pct: unpack(c.pct) })) };
    });
  }
  const raceLegend = (people) => h("span", { class: "fx-legend fx-race-legend" }, people.map((p) => h("span", { title: p.me ? "You, live" : `${p.full}, saved ${ago(p.at)}` }, face(p, "fx-legend-face"), p.name, p.me ? null : h("small", { text: ago(p.at) }))));
  /* One row per course; every person sits on the track at their own percentage of what *they* have had graded, so someone
     with fewer evaluations marked yet is not pushed down. Marks mode shows marks earned so far instead. */
  function race(rows, people, o = {}) {
    const max = o.max || 100;
    const list = h("div", { class: "fx-dumbbells fx-race" });
    list.append(h("div", { class: "fx-db fx-db-axis", "aria-hidden": "true" }, h("span"), h("span", { class: "fx-db-scale" }, (o.ticks || [0, 25, 50, 75, 100]).map((v) => h("span", { style: { left: (100 * v) / max + "%" }, text: String(v) }))), h("span")));
    rows.forEach((r, i) => {
      const pts = r.points.filter((x) => isFinite(x.v)).sort((a, b) => b.v - a.v);
      const mine = pts.find((x) => x.p.me), rank = mine ? pts.indexOf(mine) + 1 : 0;
      const track = h("span", { class: "fx-db-track" });
      // Every face sits on the line at its own value; hovering one brings it to the front.
      pts.slice().reverse().forEach((x, k) => {
        const left = clamp((100 * x.v) / max);
        const f = face(x.p, "fx-race-face" + (x.p.me ? " fx-race-me" : ""));
        f.style.left = (calm() ? left : 0) + "%";
        f.title = `${x.p.me ? "You" : x.p.full}: ${x.text}`;
        if (!calm()) setTimeout(() => later(() => { f.style.left = left + "%"; }), 120 + i * 60 + k * 30);
        track.append(f);
      });
      if (pts.length > 1) { const lo = clamp((100 * pts[pts.length - 1].v) / max), hi = clamp((100 * pts[0].v) / max); track.prepend(h("i", { class: "fx-race-span", style: { left: lo + "%", width: hi - lo + "%" } })); }
      list.append(h("button", { class: `fx-db fx-race-row fx-tone-${!mine ? "none" : rank === 1 ? "ok" : "mid"}`, type: "button", onclick: r.onclick, title: r.title || "", style: { "--i": i } },
        h("span", { class: "fx-db-label", text: r.label }), track,
        h("span", { class: "fx-db-val", title: mine ? mine.text : "" }, h("span", { text: mine ? mine.short || mine.text : "–" }), mine && pts.length > 1 ? h("small", { class: rank === 1 ? "up" : "down", text: `${rank}${["st", "nd", "rd"][rank - 1] || "th"}` }) : null)));
    });
    return list;
  }
  function marksRace(courses, people, abs, open, axis) {
    return race(courses.map((c) => ({
      label: c.code || c.name, onclick: () => open(c.i), title: c.name,
      points: people.map((p) => {
        const s = p.me ? c : (p.courses || []).find((x) => x.code === c.code);
        if (!s || !s.graded) return { p, v: NaN };
        return abs ? { p, v: s.weighted ? s.earned : NaN, short: fmt(s.earned, 1), text: `${fmt(s.earned, 1)} of ${Math.round(s.full * 100) / 100}` } : { p, v: s.you, short: fmt(s.you, 0) + "%", text: `${fmt(s.you, 1)}% of ${fmt(s.held, 1)} marks graded` };
      }),
    })), people, abs ? { max: axis.top, ticks: axis.ticks } : {});
  }

  /* ---------------------------------------------------------------- Adding an account for comparison */
  // Flex signs one account in at a time. Adding one: sign out, sign in with the other account, Flex+ saves its numbers,
  // then you sign back in. fxAdding remembers who started it, so the snapshot is taken once and you're told what to do next.
  function startAdding() {
    const u = dockUser || {};
    dbSet({ fxAdding: { from: me, at: Date.now() } });
    if (u.logout) location.href = u.logout.href;
  }
  function addingCheck(user) {
    const ad = DB.fxAdding; if (!ad) return;
    if (Date.now() - ad.at > 30 * 6e4) { dbDel(["fxAdding"]); return; }
    if (!me || me === ad.from) return; // still the account that started it (or signed back in)
    const done = (ok) => {
      dbDel(["fxAdding"]);
      const u = dockUser || {}, name = firstName(user.name);
      toast(ok ? `Saved ${name}'s marks and attendance for comparison.` : `Couldn't read ${name}'s marks this time. They'll save when ${name} opens Marks.`,
        u.logout ? { label: "Sign out", run: () => (location.href = u.logout.href) } : null, ok ? "Sign back in to your own account to compare." : "");
    };
    snapshotFromServer().then(done, () => done(false));
  }
  // Reads this account's Marks and Attendance pages from the portal (same session, same origin) and keeps the numbers.
  function snapshotFromServer() {
    const get = (key) => { const n = nav.find((x) => x.key === key); if (!n) return Promise.resolve(null); const u = new URL(n.href, location.href); if (u.origin !== location.origin) return Promise.resolve(null);
      return fetch(u.href, { credentials: "same-origin" }).then((r) => (r.ok && !r.redirected ? r.text() : "")).then((t) => (t ? new DOMParser().parseFromString(t, "text/html") : null)); };
    const sidOf = (doc) => { const s = doc && $("#SemId", doc); return +((s && s.value) || 0) || 0; };
    return get("marks").then((doc) => { const m = doc && readMarks(doc); if (m) saveSnap("marks", me, sidOf(doc), m); return get("attendance").then((d2) => { const a = d2 && readAtt(d2); if (a) saveSnap("att", me, sidOf(d2), a); return !!(m || a); }); });
  }
  function toast(text, action, sub) {
    $$(".fx-toast").forEach((t) => t.remove());
    const t = h("div", { class: "fx-toast", role: "status", "data-fx-own": "" }, h("div", { class: "fx-toast-text" }, h("b", { text }), sub ? h("span", { text: sub }) : null),
      action ? h("button", { type: "button", class: "fx-pill fx-pill-primary", text: action.label, onclick: () => { t.remove(); action.run(); } }) : null,
      h("button", { type: "button", class: "fx-toast-x", "aria-label": "Dismiss", onclick: () => t.remove() }, icon("minus")));
    document.body.append(t);
    if (!action) setTimeout(() => t.remove(), 6000);
  }

  /* ---------------------------------------------------------------- Profile: student card, comparison switch, accounts */
  function openProfile(btn) {
    const u = dockUser || {};
    let b;
    const close = () => b && b.close();
    const sw = (on, label, sub, onToggle, disabled) => h("button", { type: "button", class: "fx-menu-row fx-switch-row", role: "switch", "aria-checked": String(!!on), disabled: disabled || null, onclick: (e) => { e.stopPropagation(); onToggle(); } },
      icon("line"), h("span", { class: "fx-switch-text" }, h("span", { text: label }), sub ? h("small", { text: sub }) : null), h("i", { class: "fx-toggle", "aria-hidden": "true" }));
    const list = others();
    const compareRow = list.length ? sw(DB.fxCompare, "Compare accounts", `${list.length} saved on this device`, () => { dbSet({ fxCompare: !DB.fxCompare }); close(); if (page === "marks" || page === "attendance") location.reload(); else toast(DB.fxCompare ? "Comparison is on for Marks and Attendance." : "Comparison is off."); }) : null;
    const people = list.map((a) => h("div", { class: "fx-acct" }, face({ name: a.name, photo: a.photo, n: accounts().indexOf(a) }, "fx-acct-face"),
      h("span", { class: "fx-acct-text" }, h("span", { text: a.name }), h("small", { text: `Saved ${ago(Math.max((DB["fxMarks:" + a.id] || {}).at || 0, (DB["fxAtt:" + a.id] || {}).at || 0))}` })),
      h("button", { type: "button", class: "fx-acct-x", title: `Remove ${a.name}`, "aria-label": `Remove ${a.name}`, onclick: (e) => { e.stopPropagation(); dbDel(["fxAcct:" + a.id, "fxMarks:" + a.id, "fxAtt:" + a.id, "fxCard:" + a.id]); openProfile(btn); } }, icon("minus"))));
    const rows = [
      { label: "Add an account to compare", icon: "user", run: () => confirmAdd(btn) },
      { sep: true },
      ...(u.password ? [{ label: "Change password", icon: "password", run: () => (location.href = u.password.href) }] : []),
      ...(u.logout ? [{ label: "Log out", icon: "logout", danger: true, run: () => (location.href = u.logout.href) }] : []),
    ];
    const m = menuRows(rows, close);
    const mini = idCard({ size: "sm" });
    const cardBtn = h("button", { type: "button", class: "fx-card-peek", "aria-label": "Open your student card", onclick: () => { close(); openCardSheet(); } }, mini);
    b = bubble(btn, [cardBtn, h("span", { class: "fx-menu-sep" }), ...(compareRow ? [compareRow, h("div", { class: "fx-accts" }, people), h("span", { class: "fx-menu-sep" })] : []), m.box], "fx-bubble-profile");
    b.place();
  }
  function confirmAdd(btn) {
    let b;
    const body = h("div", { class: "fx-add" },
      h("b", { text: "Add an account" }),
      h("p", { text: "You'll be signed out. Sign in with the other account so Flex+ can save its marks, then sign back in." }),
      h("div", { class: "fx-add-actions" },
        h("button", { type: "button", class: "fx-pill", text: "Cancel", onclick: () => b.close() }),
        h("button", { type: "button", class: "fx-pill fx-pill-primary", text: "Sign out and add", onclick: () => { b.close(); startAdding(); } })));
    b = bubble(btn, body, "fx-bubble-add");
  }

  /* Student card: built from the real card's layout in HTML so every field can change; the photo comes from Flex.
     The CNIC strip is scraped off (procedural scratches, drawn once), and the QR is a pattern made from the roll number. */
  const CAMPUS = {
    "Islamabad": ["ISB.NU.EDU.PK", "(051) 111 128 128"], "Lahore": ["LHR.NU.EDU.PK", "(042) 111 128 128"], "Karachi": ["KHI.NU.EDU.PK", "(021) 111 128 128"],
    "Peshawar": ["PWR.NU.EDU.PK", "(091) 111 128 128"], "Chiniot-Faisalabad": ["CFD.NU.EDU.PK", "(041) 111 128 128"], "Multan": ["MUL.NU.EDU.PK", ""],
  };
  const DEPT_OF = [[/\(?CS\)?$|computer science/i, "Computer Science"], [/SE\)?$|software/i, "Software Engineering"], [/AI\)?$|artificial/i, "Artificial Intelligence"], [/DS\)?$|data science/i, "Data Science"],
    [/CY\)?$|cyber/i, "Cyber Security"], [/EE\)?$|electrical/i, "Electrical Engineering"], [/CE\)?$|computer eng/i, "Computer Engineering"], [/BBA|BA\)?$|business/i, "Management Sciences"], [/AF\)?$|accounting/i, "Accounting and Finance"], [/FT\)?$|fintech/i, "FinTech"]];
  function cardData() {
    const a = DB["fxAcct:" + me] || {}, u = dockUser || {};
    const campusRaw = String(a.campus || "").trim(), campus = Object.keys(CAMPUS).find((c) => c.toLowerCase() === campusRaw.toLowerCase()) || campusRaw || "Islamabad";
    const degree = String(a.degree || "").trim();
    const y = +(String(a.batch || "").match(/(\d{4})/) || [])[1];
    const d = {
      name: a.name || u.name || "Student", roll: a.roll || "", degree, dept: (DEPT_OF.find(([re]) => re.test(degree)) || [])[1] || "",
      campus, expiry: y ? (/spring/i.test(a.batch) ? `31/01/${y + 4}` : `31/07/${y + 4}`) : "", photo: u.photo || a.photo || "",
    };
    return d;
  }
  let scrapeUrl = "";
  // Scraped strip: the blue print scraped through to the white core, ragged edges, ink streaks left by the blade, scratches.
  function scrapeTexture() {
    if (scrapeUrl) return scrapeUrl;
      const W = 420, H = 72, c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d");
      let seed = 11; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      // Ragged outline: random-walk edges, rounder at the ends where the blade started and stopped.
      const top = [], bot = []; let a = 0, b = 0;
      for (let x = 0; x <= W; x += 3) { a = Math.max(-5, Math.min(5, a + (R() - 0.5) * 2.4)); b = Math.max(-5, Math.min(5, b + (R() - 0.5) * 2.4));
        const end = Math.min(x, W - x) < 24 ? (24 - Math.min(x, W - x)) * 0.55 : 0; top.push([x, 14 + a + end]); bot.push([x, H - 14 + b - end]); }
      const path = () => { g.beginPath(); top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); bot.slice().reverse().forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); };
      // Shadow of the torn print lip
      g.save(); path(); g.shadowColor = "rgba(0,20,60,.55)"; g.shadowBlur = 2.5; g.shadowOffsetY = 1; g.fillStyle = "#e9edf2"; g.fill(); g.restore();
      path(); g.save(); g.clip();
      const core = g.createLinearGradient(0, 0, W, H); core.addColorStop(0, "#f1f3f6"); core.addColorStop(0.45, "#dde2e9"); core.addColorStop(1, "#eef0f3");
      g.fillStyle = core; g.fillRect(0, 0, W, H);
      // Grime and fine pits
      for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${R() < 0.6 ? "95,105,125" : "255,255,255"},${R() * 0.16})`; g.fillRect(R() * W, R() * H, 0.6 + R() * 1.8, 0.6 + R()); }
      // Ink left behind in the blade's direction: denser at the edges, thin in the middle
      g.lineCap = "round";
      for (let i = 0; i < 160; i++) {
        const edge = R() < 0.62, y = edge ? (R() < 0.5 ? 12 + R() * 12 : H - 12 - R() * 12) : 18 + R() * (H - 36);
        const x = R() * W, len = 6 + R() * (edge ? 70 : 40), ang = -0.06 + R() * 0.12;
        g.strokeStyle = `rgba(${30 + R() * 20},${80 + R() * 30},${175 + R() * 30},${edge ? 0.35 + R() * 0.5 : 0.12 + R() * 0.3})`;
        g.lineWidth = edge ? 0.8 + R() * 2.4 : 0.4 + R() * 1.1;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
      }
      // Scratches cut into the plastic: dark line with a bright edge
      for (let i = 0; i < 45; i++) {
        const x = R() * W, y = 14 + R() * (H - 28), len = 25 + R() * 160, ang = -0.05 + R() * 0.1;
        g.lineWidth = 0.5 + R() * 0.6;
        g.strokeStyle = `rgba(90,100,120,${0.18 + R() * 0.3})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
        g.strokeStyle = `rgba(255,255,255,${0.4 + R() * 0.4})`; g.beginPath(); g.moveTo(x, y + 0.8); g.lineTo(x + Math.cos(ang) * len, y + 0.8 + Math.sin(ang) * len); g.stroke();
      }
      // Islands of print that held on
      for (let i = 0; i < 14; i++) {
        const x = R() * W, y = 16 + R() * (H - 32), r = 0.7 + R() * 1.8;
        g.fillStyle = `rgba(33,96,196,${0.5 + R() * 0.45})`; g.beginPath();
        for (let k = 0; k < 7; k++) { const t = (k / 7) * Math.PI * 2; g.lineTo(x + Math.cos(t) * r * (0.5 + R()) * 1.8, y + Math.sin(t) * r * (0.5 + R())); }
        g.fill();
      }
      g.restore();
      // Bright lip where the print lifted
      g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 0.8;
      g.beginPath(); top.forEach(([x, y], i) => (i ? g.lineTo(x, y + 0.6) : g.moveTo(x, y + 0.6))); g.stroke();
      return (scrapeUrl = c.toDataURL("image/png"));
  }
  // Decorative QR-like pattern seeded by the roll number (finder squares and modules; it encodes nothing).
  function qrPattern(seedText) {
    const N = 25, s = svgEl("svg", { viewBox: `0 0 ${N} ${N}`, class: "fx-qr", "aria-hidden": "true", "shape-rendering": "crispEdges" });
    let seed = 0; for (const ch of String(seedText || "flex")) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0; seed = seed || 1;
    const R = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
    const finder = (x, y) => x < 8 && y < 8 || x >= N - 8 && y < 8 || x < 8 && y >= N - 8;
    let d = "";
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!finder(x, y) && (R() < 0.5 || (x === 6 || y === 6) && (x + y) % 2 === 0)) d += `M${x} ${y}h1v1h-1z`;
    for (const [fx, fy] of [[0, 0], [N - 7, 0], [0, N - 7]]) d += `M${fx} ${fy}h7v7h-7zM${fx + 1} ${fy + 1}v5h5v-5zM${fx + 2} ${fy + 2}h3v3h-3z`;
    s.append(svgEl("path", { d, "fill-rule": "evenodd" }));
    return s;
  }
  const cardGlyph = (k) => { const s = svgEl("svg", { viewBox: "0 0 24 24", class: "fx-id-glyph", "aria-hidden": "true" });
    s.innerHTML = k === "globe" ? '<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2.5 12h19M12 2.5c3 3.2 3 15.8 0 19M12 2.5c-3 3.2-3 15.8 0 19M4.5 7h15M4.5 17h15" fill="none" stroke="currentColor" stroke-width="1.5"/>'
      : '<circle cx="12" cy="12" r="11" fill="currentColor"/><path d="M9.2 6.6l1.3 2.6c.2.4.1.9-.2 1.2l-.9.9c.7 1.5 1.9 2.7 3.4 3.4l.9-.9c.3-.3.8-.4 1.2-.2l2.6 1.3c.4.2.6.7.5 1.1-.4 1.3-1.6 2.2-3 2-4-.6-7.2-3.8-7.8-7.8-.2-1.4.7-2.6 2-3 .4-.1.8.1 1 .4z" fill="#2160c4"/>';
    return s; };
  function idCard(o = {}) {
    const d = cardData(), site = CAMPUS[d.campus] || ["", ""];
    const photo = h("span", { class: "fx-id-photo" });
    if (d.photo) photo.append(h("img", { src: d.photo, alt: "", draggable: "false", onerror: (e) => e.target.replaceWith(h("b", { text: initialOf(d.name) })) })); else photo.append(h("b", { text: initialOf(d.name) }));
    const front = h("div", { class: "fx-id-front" },
      h("div", { class: "fx-id-top" }, h("i", { class: "fx-id-seal" }),
        h("div", { class: "fx-id-uni" }, h("b", { text: "National University" }), h("span", { text: "of Computer & Emerging Sciences" }), h("em", { text: `${d.campus} Campus` })),
        h("i", { class: "fx-id-logo" })),
      h("div", { class: "fx-id-wave" }), photo,
      h("div", { class: "fx-id-name", text: d.name }),
      h("div", { class: "fx-id-roll" }, h("span", { text: d.roll }), h("span", { text: d.degree })),
      h("i", { class: "fx-id-rule" }),
      h("div", { class: "fx-id-low" }, h("span", { class: "fx-id-qr" }, qrPattern(d.roll || d.name)),
        h("div", { class: "fx-id-facts" },
          h("div", { class: "fx-id-scrape", style: { "--scrape": `url("${scrapeTexture()}")` }, title: "CNIC removed" }),
          d.expiry ? h("div", null, h("b", { text: "Expiry: " }), d.expiry) : null,
          d.dept ? h("div", null, h("b", { text: "Dept: " }), d.dept) : null)),
      h("div", { class: "fx-id-foot" }, site[0] ? h("span", null, cardGlyph("globe"), site[0]) : null, site[1] ? h("span", null, cardGlyph("phone"), site[1]) : null),
      h("i", { class: "fx-id-glare" }));
    const el = h("div", { class: `fx-idcard fx-idcard-${o.size || "lg"}` }, h("div", { class: "fx-id-edge" }), front);
    const scene = h("div", { class: "fx-id-scene" + (o.size === "sm" ? " fx-id-scene-sm" : "") }, el);
    tilt(scene, el);
    return scene;
  }
  // Pointer tilt: one transform per frame while the pointer is over the card, nothing otherwise.
  function tilt(scene, el) {
    if (calm()) return;
    let raf = 0, tx = 0, ty = 0, gx = 50, gy = 30;
    const paint = () => { raf = 0; el.style.transform = `rotateX(${ty}deg) rotateY(${tx}deg)`; el.style.setProperty("--gx", gx + "%"); el.style.setProperty("--gy", gy + "%"); };
    scene.addEventListener("pointermove", (e) => {
      const r = scene.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      tx = (x - 0.5) * 24; ty = (0.5 - y) * 18; gx = x * 100; gy = y * 100;
      scene.classList.add("fx-id-live");
      if (!raf) raf = requestAnimationFrame(paint);
    });
    scene.addEventListener("pointerleave", () => { tx = 0; ty = 0; gx = 50; gy = 30; scene.classList.remove("fx-id-live"); if (!raf) raf = requestAnimationFrame(paint); });
  }
  // Who this account is, from the Home page's University and Personal panels (never the CNIC, phone or email).
  function idFacts(root) {
    const uni = portletByTitle(/university/i, root), per = portletByTitle(/personal/i, root);
    const u = uni ? pairs(uni) : [], p = per ? pairs(per) : [];
    const get = (re) => (u.find((x) => re.test(x.k)) || {}).v || "";
    const name = (p.find((x) => /^name$/i.test(x.k)) || {}).v || "";
    return Object.fromEntries([["roll", get(/roll/i)], ["degree", get(/degree/i)], ["campus", get(/campus/i)], ["section", get(/section/i)], ["batch", get(/batch/i)], ["name", name]].filter(([, v]) => v));
  }
  // If Home hasn't been opened on this device yet, read it from the portal once so the card fills itself in.
  function fillCard() {
    const a = DB["fxAcct:" + me] || {}, n = nav.find((x) => x.key === "home");
    if ((a.roll && a.campus) || !n || new URL(n.href, location.href).origin !== location.origin) return Promise.resolve(false);
    return fetch(n.href, { credentials: "same-origin" }).then((r) => (r.ok && !r.redirected ? r.text() : "")).then((t) => {
      const f = t ? idFacts(new DOMParser().parseFromString(t, "text/html")) : {};
      if (!f.roll) return false;
      rememberMe(dockUser || {}, f); return true;
    }, () => false);
  }
  function openCardSheet() {
    $$(".fx-sheet").forEach((s) => s.remove());
    if (DB["fxCard:" + me]) dbDel(["fxCard:" + me]);
    const slot = h("div", { class: "fx-sheet-card" });
    const draw = () => slot.replaceChildren(idCard({ size: "lg" }));
    const sheet = h("div", { class: "fx-sheet fx-sheet-solo", role: "dialog", "aria-label": "Student card", "data-fx-own": "" },
      h("div", { class: "fx-sheet-scrim", onclick: () => shut() }),
      h("div", { class: "fx-sheet-panel" }, slot));
    const shut = () => { document.removeEventListener("keydown", esc, true); sheet.classList.add("fx-out"); setTimeout(() => sheet.remove(), calm() ? 0 : 180); };
    const esc = (e) => { if (e.key === "Escape") { e.preventDefault(); shut(); } };
    document.addEventListener("keydown", esc, true);
    draw(); document.body.append(sheet);
    fillCard().then((ok) => ok && sheet.isConnected && draw());
  }

  /* ---------------------------------------------------------------- GPA page: shown in place of the portal content (#gpa) */
  const gpaOpen = () => root.classList.contains("fx-gpa-on");
  function openGpa(push = true) {
    if (gpaOpen()) return;
    root.classList.add("fx-gpa-on");
    if (push) history.pushState({ fxGpa: 1 }, "", location.pathname + location.search + "#gpa");
    document.title = "GPA · Flex+";
    renderGpa();
    window.scrollTo(0, 0);
    buildDock(dockUser);
  }
  function closeGpa(pop) {
    if (!gpaOpen()) return;
    root.classList.remove("fx-gpa-on"); $("#fx-gpa")?.remove();
    if (!pop && location.hash === "#gpa") history.pushState(null, "", location.pathname + location.search);
    const r = routeOf(location.pathname); document.title = (r ? r[2] : "Flex") + " · Flex+";
    buildDock(dockUser);
  }
  addEventListener("popstate", () => { if (location.hash === "#gpa") openGpa(false); else closeGpa(true); });
  /* GPA: a what-if board. The hero holds the number you came for and a CGPA target; each course is a card with a grade ladder:
     tap a grade to plan for it and see what the rest of the course needs. Defaults follow FAST's policy (model.js). */
  const LADDER = ["F", "D", "D+", "C-", "C", "C+", "B-", "B", "B+", "A-", "A", "A+"];
  // Lowest final percentage (before rounding) that lands grade g, given the course's table and options.
  function gradeCut(r, g) {
    if (g === "F") return 0;
    const t = M.tableFor(r.scheme, r.mca, r.opts);
    if (!(g in t)) return NaN;
    return (r.opts && r.opts.round === false ? t[g] : t[g] - 0.5) - (r.scale || 0);
  }
  // What a grade asks of the marks still to come: {need (% on the rest), left (marks left of 100)}.
  function gradeNeed(r, g) {
    const cut = gradeCut(r, g); if (!isFinite(cut) || !r.weighted) return null;
    const left = Math.max(0, 100 - r.done), earned = isFinite(r.earned) ? r.earned : 0;
    return { left, need: left > 0.5 ? ((cut - earned) / left) * 100 : cut <= earned ? -Infinity : Infinity };
  }
  function renderGpa() {
    $("#fx-gpa")?.remove();
    const view = h("section", { id: "fx-gpa", "data-fx-own": "" });
    content.prepend(view);
    view.append(h("header", { class: "fx-banner fx-rise" }, h("div", { class: "fx-banner-text" }, h("h1", { class: "fx-page-title", text: "GPA" }))));
    const marksLink = (nav.find((x) => x.key === "marks") || {}).href;
    if (!DB["fxMarks:" + me]) {
      view.append(card(null, null, h("div", { class: "fx-empty-state" }, icon("marks"), h("b", { text: "Open Marks once" }), h("span", { text: "Flex+ reads this semester's courses from your Marks page, then works out your GPA here." }),
        marksLink ? h("a", { class: "fx-pill fx-pill-primary", href: marksLink, text: "Open Marks" }) : null)));
      return;
    }
    const G = () => Object.assign({ courses: {} }, DB.fxGpa || {});
    const save = (g) => { dbSet({ fxGpa: g }); update(); };
    const edit = (code, patch) => { const g = G(); g.courses = Object.assign({}, g.courses, { [code]: Object.assign({}, g.courses[code], patch) }); save(g); };
    const setOpt = (patch) => { const g = G(); g.opts = Object.assign({}, g.opts, patch); save(g); };
    const chip = (label, val, ph, onset, o = {}) => {
      const i = h("input", { type: "number", inputmode: "decimal", min: o.min ?? 0, max: o.max ?? 100, step: o.step ?? "any", value: isFinite(val) ? String(Math.round(val * 100) / 100) : "", placeholder: ph, "aria-label": o.aria || label });
      i.addEventListener("change", () => { const v = parseFloat(i.value); onset(isFinite(v) ? v : null); });
      return h("label", { class: "fx-gchip" }, h("span", { text: label }), i, o.unit ? h("em", { text: o.unit }) : null);
    };
    const pick = (label, opts, cur, onset) => {
      const sel = h("select", { "aria-label": label }, opts.map(([v, t]) => h("option", { value: v, text: t })));
      sel.value = cur || ""; sel.addEventListener("change", () => onset(sel.value || undefined));
      return h("label", { class: "fx-gchip fx-gchip-sel" }, h("span", { text: label }), sel);
    };
    const toggle = (opts, cur, onpick, label) => {
      const box = h("div", { class: "fx-switch fx-switch-sm", role: "radiogroup", "aria-label": label || "" });
      const paint = (v) => box.querySelectorAll("button").forEach((x) => { const on = x.dataset.v === v; x.classList.toggle("fx-on", on); x.setAttribute("aria-checked", String(on)); });
      opts.forEach(([v, t]) => box.append(h("button", { type: "button", class: "fx-switch-item", role: "radio", "data-v": v, text: t, onclick: (e) => { e.stopPropagation(); paint(v); onpick(v); } })));
      paint(cur ?? opts[0][0]);
      return box;
    };

    // Hero: EGPA, the CGPA it leads to, and a target.
    const big = h("b", { class: "fx-gh-num" }), cgNow = h("b"), cgAfter = h("b", { class: "fx-gh-num2" }), cgDelta = h("span", { class: "fx-gh-delta" }), credits = h("span", { class: "fx-gh-sub" });
    const tIn = h("input", { type: "number", inputmode: "decimal", min: 0, max: 4, step: 0.05, "aria-label": "Target CGPA" });
    const tSay = h("span", { class: "fx-gh-sub fx-gh-say" });
    const stepT = (d) => { const v = Math.round(((parseFloat(tIn.value) || 0) + d) * 100) / 100; tIn.value = clamp(v, 0, 4).toFixed(2); const g = G(); g.target = clamp(v, 0, 4); save(g); };
    tIn.addEventListener("change", () => { const v = parseFloat(tIn.value); const g = G(); g.target = isFinite(v) ? clamp(v, 0, 4) : undefined; save(g); });
    // Three figures in a row, each the same shape: label, number, one line under it.
    const hero = h("section", { class: "fx-card fx-gpa-hero fx-rise", "data-fx-own": "" },
      h("div", { class: "fx-card-body fx-gh-body" },
        h("div", { class: "fx-gh-col fx-gh-main" }, h("span", { class: "fx-gh-label", text: "Estimated GPA" }), big, credits),
        h("div", { class: "fx-gh-col" }, h("span", { class: "fx-gh-label", text: "CGPA after this semester" }),
          h("div", { class: "fx-gh-fig" }, cgAfter, cgDelta), h("span", { class: "fx-gh-sub" }, h("span", { text: "Now " }), cgNow)),
        h("div", { class: "fx-gh-col fx-gh-aim" }, h("span", { class: "fx-gh-label", text: "Goal CGPA" }),
          h("div", { class: "fx-gh-step" }, h("button", { type: "button", "aria-label": "Lower goal", text: "−", onclick: () => stepT(-0.05) }), tIn, h("button", { type: "button", "aria-label": "Raise goal", text: "+", onclick: () => stepT(0.05) })),
          tSay)));

    // Courses: one list, one row per course, read like a GPA calculator (course, credits, where it stands, grade).
    const list = h("div", { class: "fx-gl", role: "list" });
    const cells = new Map();
    const headRow = h("div", { class: "fx-gl-head", "aria-hidden": "true" }, h("span", { text: "Course" }), h("span", { text: "Projected" }), h("span", { class: "fx-gl-r", text: "Cr" }), h("span", { class: "fx-gl-c", text: "Grade" }), h("span"));
    gpaRows().forEach((r, i) => {
      const pct = h("b", { class: "fx-gl-pct" }), crEl = h("span", { class: "fx-gl-cr" }), line = h("span", { class: "fx-gl-line" });
      const bar = h("div", { class: "fx-gl-bar" }, h("i", { class: "fx-gc-got" }), h("i", { class: "fx-gc-proj" }), h("u", { class: "fx-gc-cut" }));
      // Grade stepper: shows where the course is headed; the arrows plan a grade, the dot puts it back.
      const letter = h("b", { class: "fx-gs-letter" }), pts = h("span", { class: "fx-gs-pts" });
      const step = (d) => { const c = cells.get(r.code); const cur = c.shown; const opts = c.ladder; const k = opts.indexOf(cur); const nx = k < 0 ? (opts.includes("B") ? "B" : opts[opts.length >> 1]) : opts[clamp(k + d, 0, opts.length - 1)];
        if (!nx || nx === cur) return; edit(r.code, { grade: nx === c.auto ? undefined : nx }); };
      const down = h("button", { type: "button", class: "fx-gs-btn", "aria-label": `Plan a lower grade for ${r.code}`, onclick: () => step(-1) }, icon("chevron"));
      const up = h("button", { type: "button", class: "fx-gs-btn", "aria-label": `Plan a higher grade for ${r.code}`, onclick: () => step(1) }, icon("chevron"));
      const undo = h("button", { type: "button", class: "fx-gs-undo", title: "Back to the projected grade", "aria-label": `Clear the planned grade for ${r.code}`, onclick: () => edit(r.code, { grade: undefined }) }, icon("close"));
      const stepper = h("div", { class: "fx-gs", role: "group", "aria-label": `Grade for ${r.code}` }, down, h("span", { class: "fx-gs-val", "aria-live": "polite" }, letter, pts), up);
      const mca = chip("Class avg", r.edited.mca, isFinite(r.cls) ? fmt(r.cls, 0) : "–", (v) => edit(r.code, { mca: v }), { unit: "%", aria: `Class average for ${r.code}` });
      const adjust = h("div", { class: "fx-gl-adjust", hidden: "" }, h("div", { class: "fx-gchips" },
        toggle([["relative", "Relative"], ["absolute", "Absolute"]], r.scheme, (v) => edit(r.code, { scheme: v }), `Grading for ${r.code}`),
        chip("On the rest", r.edited.exp, isFinite(r.you) ? fmt(r.you, 0) : "–", (v) => edit(r.code, { exp: v }), { unit: "%", aria: `Expected percent on the rest of ${r.code}` }),
        mca,
        chip("Scale", r.edited.scale, "0", (v) => edit(r.code, { scale: v || undefined }), { min: -50, max: 50, unit: "pts", aria: `Scaling for ${r.code}` }),
        chip("Credits", r.edited.cr, String(r.cr), (v) => edit(r.code, { cr: v }), { max: 6, step: 1 }),
        toggle([["on", "Counted"], ["off", "Left out"]], r.include ? "on" : "off", (v) => edit(r.code, { include: v === "on" }), `Count ${r.code}`)));
      const more = h("button", { type: "button", class: "fx-gl-more", "aria-expanded": "false", "aria-label": `Adjust ${r.code}`, title: "Adjust",
        onclick: () => { const open = adjust.hidden; adjust.hidden = !open; more.setAttribute("aria-expanded", String(open)); el.classList.toggle("fx-gl-open", open); } }, icon("settings"));
      const el = h("div", { class: "fx-gl-row", role: "listitem", style: { "--i": i } },
        h("div", { class: "fx-gl-main" },
          h("div", { class: "fx-gl-course" }, h("span", { class: "fx-gl-name", text: r.name, title: r.name }), h("span", { class: "fx-gl-sub" }, h("span", { class: "fx-gl-code", text: r.code }), line)),
          h("div", { class: "fx-gl-now" }, bar, pct),
          crEl,
          h("div", { class: "fx-gl-grade" }, stepper, undo),
          more),
        adjust);
      cells.set(r.code, { el, letter, pts, bar, line, pct, crEl, down, up, undo, mca, shown: null, auto: null, ladder: LADDER });
      list.append(el);
    });
    const grid = h("section", { class: "fx-card fx-gpa-list fx-rise", style: { "--i": 1 }, "data-fx-own": "" },
      h("div", { class: "fx-card-head" }, h("div", { class: "fx-card-title", text: "This semester" }), h("div", { class: "fx-card-meta" }, h("span", { class: "fx-gl-hint", text: "Use the arrows to plan a grade" }))),
      h("div", { class: "fx-card-body fx-gl-body" }, headRow, list));

    // Assumptions: FAST's policy unless you say otherwise.
    const O = gpaOpts(), past = G().past || {}, st = DB.stats || {};
    const before = (st.rows || []).filter((r) => r.term !== st.currentTerm);
    const pastBase = M.project([], before.length ? { rows: before } : null);
    let pastCr = 0; for (const r of M.counted(before).values()) pastCr += r.cr;
    const meta = h("span", { class: "fx-sum-meta" });
    const reset = h("button", { type: "button", class: "fx-switch-item fx-gpa-reset", text: "Reset", onclick: (e) => { e.preventDefault(); e.stopPropagation(); dbSet({ fxGpa: {} }); renderGpa(); } });
    const fold = h("details", { class: "fx-disclosure fx-fold fx-gpa-fold", "data-fx-own": "" },
      h("summary", null, icon("chevron", "fx-chev"), h("span", { class: "fx-sum-title", text: "Assumptions" }), meta, reset),
      h("div", { class: "fx-disclosure-body" },
        h("div", { class: "fx-gchips" },
          chip("Scale all", O.scale, "0", (v) => setOpt({ scale: v || undefined }), { min: -50, max: 50, unit: "pts", aria: "Scaling on every course" }),
          h("span", { class: "fx-gchip-group" }, h("span", { text: "“-” marks" }), toggle([["auto", "Not in yet"], ["zero", "Zero"]], missingMode(), (v) => { const g = G(); g.missing = v; dbSet({ fxGpa: g }); renderGpa(); })),
          h("span", { class: "fx-gchip-group" }, h("span", { text: "Rounding" }), toggle([["on", "On"], ["off", "Off"]], O.round === false ? "off" : "on", (v) => setOpt({ round: v === "off" ? false : undefined }))),
          h("span", { class: "fx-gchip-group" }, h("span", { text: "Limits" }), toggle([["on", "Policy"], ["off", "None"]], O.limits === false ? "off" : "on", (v) => setOpt({ limits: v === "off" ? false : undefined }))),
          chip("Grade width", O.width, "5", (v) => setOpt({ width: v >= 1 ? v : undefined }), { min: 1, max: 15, step: 1, unit: "pts", aria: "Points per grade" }),
          pick("At class avg", [["", "Policy"], ...["B+", "B", "B-", "C+", "C"].map((x) => [x, x])], O.centre, (v) => setOpt({ centre: v })),
          chip("CGPA before", past.cgpa, isFinite(pastBase.cgpa) ? fmt(pastBase.cgpa, 2) : "–", (v) => { const g = G(); g.past = Object.assign({}, g.past, { cgpa: v }); save(g); }, { max: 4, aria: "CGPA before this semester" }),
          chip("Over", past.credits, isFinite(pastBase.cgpa) ? String(pastCr) : "–", (v) => { const g = G(); g.past = Object.assign({}, g.past, { credits: v }); save(g); }, { max: 400, step: 1, unit: "cr", aria: "Credits before this semester" }))));

    let first = true;
    const update = () => {
      const p = projection(), byCode = new Map(p.courses.map((c) => [c.code, c]));
      const rows = gpaRows();
      for (const r of rows) {
        const c = cells.get(r.code); if (!c) continue;
        const pc = byCode.get(r.code), gr = pc && pc.grade, has = isFinite(r.pct);
        const auto = has ? M.grade(r.pct, r.scheme, r.mca, r.opts) : null, pinned = r.grade;
        c.el.classList.toggle("fx-gl-off", !r.include);
        c.el.classList.toggle("fx-gl-pinned", !!pinned);
        c.letter.textContent = gr || "–"; c.pts.textContent = gr ? fmt(M.POINTS[gr], 2) : "";
        c.crEl.textContent = fmt(r.cr, 0);
        c.crEl.title = `${fmt(r.cr, 0)} credit${r.cr === 1 ? "" : "s"} · ${r.scheme === "relative" ? "relative" : "absolute"} grading${r.replaces ? ` · replaces your ${r.replaces.grade}` : ""}`;
        // The grades this course's table has, so the arrows never land on one that can't happen.
        const table = M.tableFor(r.scheme, r.mca, r.opts);
        c.ladder = LADDER.filter((g) => g === "F" || g in table);
        c.auto = auto; c.shown = gr || pinned || auto || null;
        const k = c.ladder.indexOf(c.shown);
        c.down.disabled = !c.shown || k <= 0; c.up.disabled = k < 0 ? !c.ladder.length : k >= c.ladder.length - 1;
        if (!c.shown) { c.up.disabled = false; c.down.disabled = true; }
        c.undo.hidden = !pinned;
        // Bar: marks secured, where you're projected to end, and the line the planned or next grade needs.
        const left = r.weighted ? Math.max(0, 100 - r.done) : 100, earned = r.weighted && isFinite(r.earned) ? r.earned : 0;
        const target = pinned || (auto && c.ladder[c.ladder.indexOf(auto) + 1]) || null, cut = target ? gradeCut(r, target) + (r.scale || 0) : NaN;
        $(".fx-gc-got", c.bar).style.width = (r.weighted ? clamp(earned) : 0) + "%";
        $(".fx-gc-proj", c.bar).style.width = (has ? clamp(r.pct - (r.scale || 0)) : 0) + "%";
        const cu = $(".fx-gc-cut", c.bar); cu.hidden = !isFinite(cut) || cut > 100; cu.style.left = clamp(cut) + "%"; cu.title = target ? `${target} from ${fmt(cut, 0)}%` : "";
        c.pct.textContent = has ? `${fmt(r.pct, 0)}%` : "–";
        c.bar.title = r.weighted ? `${fmt(earned, 1)} of ${fmt(r.done, 0)} marks so far` : "";
        const nd = target ? gradeNeed(r, target) : null;
        let say = "";
        if (!has) say = "Nothing graded yet";
        else if (!r.weighted) say = pinned ? `Planning ${pinned}` : "";
        else if (nd && pinned) say = nd.need <= 0 ? `${pinned} is secured` : nd.need > 100 ? `${pinned} is out of reach (needs ${fmt(nd.need, 0)}% of the last ${fmt(nd.left, 0)})` : `${pinned} needs ${fmt(nd.need, 0)}% of the last ${fmt(nd.left, 0)} marks`;
        else if (nd && target && nd.need <= 100 && nd.left > 0.5) say = `${target} at ${fmt(Math.max(0, nd.need), 0)}% of the last ${fmt(nd.left, 0)} marks`;
        else if (r.done >= 99.5) say = "Every mark is in";
        c.line.textContent = say;
        c.line.classList.toggle("fx-gc-warn", !!(nd && pinned && nd.need > 100));
        c.mca.hidden = r.scheme !== "relative"; $("input", c.mca).placeholder = isFinite(r.cls) ? fmt(r.cls, 0) : "–";
      }
      // Hero
      const sv = isFinite(p.sgpa) ? fmt(p.sgpa, 2) : "–";
      if (first) countUp(big, sv); else big.textContent = sv;
      const base = M.project([], before.length ? { rows: before } : (past.cgpa != null && past.credits != null ? past : st.past));
      const now = isFinite(past.cgpa) ? past.cgpa : base.cgpa;
      cgNow.textContent = isFinite(now) ? fmt(now, 2) : "–"; cgAfter.textContent = isFinite(p.cgpa) ? fmt(p.cgpa, 2) : "–";
      const d = p.cgpa - now; cgDelta.textContent = isFinite(d) ? `${d >= 0 ? "+" : "−"}${fmt(Math.abs(d), 2)}` : ""; cgDelta.dataset.dir = d >= 0 ? "up" : "down";
      const counted = p.courses.filter((c) => c.include !== false && c.grade);
      credits.textContent = `${counted.length} courses · ${fmt(p.credits, 0)} credits`;
      // Target: CGPA moves in a straight line with this semester's grade points, so two projections give the SGPA it needs.
      const g = G();
      const tgt = isFinite(g.target) ? g.target : isFinite(p.cgpa) ? Math.min(4, Math.ceil((p.cgpa + 0.005) * 10) / 10) : NaN;
      if (document.activeElement !== tIn) tIn.value = isFinite(tgt) ? tgt.toFixed(2) : "";
      const baseRows = st.rows && st.rows.length ? { rows: before } : st.past;
      const top = M.project(p.rows.map((c) => Object.assign({}, c, { grade: "A" })), (past.cgpa != null && past.credits != null) ? past : baseRows);
      let msg = "";
      if (!isFinite(tgt) || !isFinite(p.cgpa) || !isFinite(top.cgpa)) msg = "Open Transcript once to plan your CGPA.";
      else if (Math.abs(top.cgpa - p.cgpa) < 1e-6) msg = "";
      else {
        const need = p.sgpa + ((tgt - p.cgpa) * (4 - p.sgpa)) / (top.cgpa - p.cgpa);
        msg = need <= p.sgpa + 0.005 ? `You're on track: ${fmt(p.sgpa, 2)} this semester is enough.` : need > 4.0001 ? `Not this semester: even straight A's reach ${fmt(top.cgpa, 2)}.` : `Needs an SGPA of ${fmt(need, 2)} this semester.`;
      }
      tSay.textContent = msg;
      // Assumptions summary
      const n = Object.keys(g.opts || {}).filter((k) => g.opts[k] != null).length + (g.missing === "zero" ? 1 : 0) + Object.values(g.past || {}).filter((v) => v != null).length
        + Object.values(g.courses || {}).reduce((s, e) => s + Object.values(e || {}).filter((v) => v != null).length, 0);
      meta.textContent = n ? `${n} changed` : "FAST policy";
      reset.hidden = !n;
      first = false;
    };
    view.append(hero, grid, fold);
    update();
  }

  /* ---------------------------------------------------------------- Grade summary kept on this device for the Home card */
  // Holds numbers only (GPAs, course codes, percentages, credits). Never leaves chrome.storage.local.
  // What is new since you last looked. Only pages you open are read (no requests), so "new" means new since that page last loaded.
  // Pixel fire: a small heat grid that rises and cools each frame (the classic demo-scene fire), drawn crisp on a canvas.
  const FIRE_PAL = [null, "3b0b03", "5e1405", "7d1c06", "9d2707", "bd3509", "da470d", "ef5c13", "fa751d", "ff912f", "ffad4f", "ffca86", "ffe2bb"].map((c) => c && [0, 2, 4].map((j) => parseInt(c.slice(j, j + 2), 16)));
  const FIRE_MAX = FIRE_PAL.length - 1, fires = new Set();
  let fireRaf = 0, fireT = 0;
  function stepFire(f) {
    const { W, H, buf, src } = f, R = Math.random;
    for (let x = 0; x < W; x++) buf[(H - 1) * W + x] = Math.round(FIRE_MAX * src[x] * (0.7 + R() * 0.3));
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) {
      const r = R(), cool = r < 0.2 ? 0 : r < 0.72 ? 1 : 2, q = R(), nx = Math.min(W - 1, Math.max(0, x + (q < 0.28 ? -1 : q > 0.82 ? 1 : 0)));
      buf[y * W + nx] = Math.max(0, buf[(y + 1) * W + x] - cool);
    }
    if (R() < f.sparks) { const x = Math.floor(W * (0.2 + R() * 0.6)), y = Math.floor(H * (0.15 + R() * 0.45)); buf[y * W + x] = 7 + Math.floor(R() * 3); }
  }
  function drawFire(f) {
    const d = f.img.data;
    for (let i = 0; i < f.buf.length; i++) { const v = f.buf[i], c = (f.pal || FIRE_PAL)[v], o = i * 4; if (!c) { d[o + 3] = 0; continue; } d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = v < 3 ? 150 : 255; }
    f.ctx.putImageData(f.img, 0, 0);
  }
  function runFires() {
    if (fireRaf || calm()) return;
    const tick = (t) => {
      fireRaf = requestAnimationFrame(tick);
      if (t - fireT < 75) return; fireT = t;
      for (const f of fires) { if (!f.c.isConnected && f.born < t - 2000) { fires.delete(f); continue; } stepFire(f); drawFire(f); }
      if (!fires.size) { cancelAnimationFrame(fireRaf); fireRaf = 0; }
    };
    fireRaf = requestAnimationFrame(tick);
  }
  // W x H cells; spread: how much of the width the base burns (1 = all of it, peaked in the middle)
  function pixelFire(cls, W = 7, H = 11, spread = 0.6, sparks = 0.12, pal = FIRE_PAL) {
    const c = h("canvas", { class: "fx-px-fire " + cls, width: W, height: H, "aria-hidden": "true", "data-fx-own": "" });
    const src = Float32Array.from({ length: W }, (_, x) => { const d = Math.abs(x - (W - 1) / 2) / (((W - 1) / 2) * spread + 0.5); return Math.max(0, 1 - d * d); });
    const f = { c, pal, ctx: c.getContext("2d"), W, H, buf: new Uint8Array(W * H), src, sparks, born: performance.now() };
    f.img = f.ctx.createImageData(W, H);
    for (let i = 0; i < H * 2; i++) stepFire(f);
    drawFire(f); fires.add(f); runFires();
    return c;
  }
  const flame = (cls = "") => pixelFire("fx-flame " + cls);
  let freshCache = {};
  const FRESH_MS = 3 * 864e5;
  function loadFresh(cb) { freshCache = DB.fresh || {}; cb(freshCache); }
  function saveFresh(area, val) { freshCache = Object.assign({}, freshCache, { [area]: val }); dbSet({ fresh: freshCache }); }
  const freshKeys = (area) => { const a = freshCache[area]; return a ? a.fresh.filter((x) => Date.now() - x.at < FRESH_MS).map((x) => x.k) : []; };
  // keys: everything on the page now. Returns the set that is new, and ack(prefix) to mark a course as seen.
  function trackFresh(area, sid, keys, cb) {
    loadFresh((fr) => {
      const prev = fr[area], now = Date.now(), have = new Set(keys);
      const same = prev && prev.sid === sid && Array.isArray(prev.seen);
      const fresh = (same ? prev.fresh || [] : []).filter((x) => now - x.at < FRESH_MS && have.has(x.k));
      if (same) { const seen = new Set(prev.seen); for (const k of keys) if (!seen.has(k) && !fresh.some((x) => x.k === k)) fresh.push({ k, at: now }); }
      const state = { sid, seen: keys, fresh };
      saveFresh(area, state); paintDockFire();
      const ack = (prefix) => { const left = state.fresh.filter((x) => !x.k.startsWith(prefix + "|")); if (left.length !== state.fresh.length) { state.fresh = left; saveFresh(area, state); paintDockFire(); } };
      cb(new Set(fresh.map((x) => x.k)), ack);
    });
  }
  const FRESH_PAGE = { marks: "marks", att: "attendance" };
  const catName = (btn) => txt(btn).replace(/\s*[\d.]+\s*\/\s*[\d.]+$|\s*\d+ of \d+ graded$/, "");
  function marksKeys(root) {
    const portlet = $$(".m-portlet", root).find((p) => $(".tab-content", p)); if (!portlet) return null;
    const num1 = (tr, cls) => { const c = $("." + cls, tr); return c ? num(txt(c)) : NaN; };
    return $$(".tab-content > .tab-pane", portlet).flatMap((pane, i) => {
      const code = splitCourse(txt($("h5", pane))).code || "c" + i;
      return $$(".card", pane).flatMap((cardEl) => {
        const name = catName($(".card-header .btn-link", cardEl));
        return $$("tr.calculationrow", cardEl).filter((tr) => { const o = num1(tr, "ObtMarks"), t = num1(tr, "GrandTotal"); return isFinite(o) && isFinite(t) && t > 0; }).map((tr) => `${code}|${name}|${txt(tr.cells[0])}`);
      });
    });
  }
  function attKeys(root) {
    const portlet = $(".m-portlet--tabs", root) || $$(".m-portlet", root).find((p) => $(".tab-content", p)); if (!portlet) return null;
    return $$(".tab-content > .tab-pane", portlet).flatMap((pane) => {
      const c = splitCourse(txt($$("h5", pane).find((e) => !e.closest(".progress")))), table = $("table", pane); if (!table) return [];
      const di = colIndex(table, /date/i);
      return rowsOf(table).filter((tr) => /[PAL]/.test(txt(tr.lastElementChild).toUpperCase().slice(0, 1)))
        .map((tr, n) => `${c.code || c.name}|${di >= 0 && tr.cells[di] ? txt(tr.cells[di]) : txt(tr.cells[0])}|${n}`);
    });
  }
  const BG_MS = 15 * 6e4;
  function bgCheck() {
    if (settings.bgCheck === false || page === "marks" || page === "attendance") return;
    try {
      chrome.storage.local.get({ bgAt: 0, fresh: {} }, (r) => {
        if (Date.now() - ((r && r.bgAt) || 0) < BG_MS) return;
        chrome.storage.local.set({ bgAt: Date.now() });
        const fr = (r && r.fresh) || {};
        [["marks", "marks", marksKeys], ["att", "attendance", attKeys]].forEach(([area, key, read], n) => {
          const sid = fr[area] && fr[area].sid, link = nav.find((x) => x.key === key);
          if (!sid || !link) return; // the first visit to the page sets what counts as seen
          const u = new URL(link.href, location.href); u.searchParams.set("semid", sid);
          if (u.origin !== location.origin) return;
          setTimeout(() => fetch(u.href, { credentials: "same-origin" }).then((res) => (res.ok && !res.redirected ? res.text() : ""))
            .then((html) => {
              if (!html) return;
              const doc = new DOMParser().parseFromString(html, "text/html"), keys = read(doc);
              if (keys && keys.length) trackFresh(area, sid, keys, () => {});
              // Keeps this account's comparison snapshot fresh too.
              if (area === "marks") saveSnap("marks", me, sid, readMarks(doc)); else saveSnap("att", me, sid, readAtt(doc));
            }).catch(() => {}), n * 1500);
        });
      });
    } catch {}
  }
  // hot: [{tr, pane, btn?}] new rows; det: the fold whose switcher lists the courses; grid: the course cards; codes[i]: course i's key prefix
  function burn(hot, det, grid, codes, ack) {
    if (!hot.length) return;
    const items = det ? $$(".fx-switch-item", $("summary", det)) : [], cards = grid ? $$(".fx-course", grid) : [];
    const lit = new Set();
    for (const e of hot) {
      e.tr.classList.add("fx-new");
      const c0 = e.tr.cells[0]; if (c0 && !$(".fx-flame", c0)) c0.prepend(flame("fx-row-flame"));
      if (e.btn && !$(".fx-cat-new", e.btn)) e.btn.append(h("span", { class: "fx-cat-new", "data-fx-own": "" }, flame(), "New"));
      lit.add(e.pane);
    }
    for (const i of lit) {
      const it = items[i], cd = cards.find((c) => +c.dataset.i === i);
      if (it) { it.classList.add("fx-fire"); it.prepend(flame()); it.addEventListener("click", () => setTimeout(() => ack(codes[i]), 2500), { once: true }); }
      if (cd) { cd.classList.add("fx-fire"); const code = $(".fx-course-code", cd); if (code) code.append(flame()); }
    }
  }
  function paintDockFire() {
    const dock = $("#fx-dock"); if (!dock) return;
    for (const [area, key] of Object.entries(FRESH_PAGE)) {
      const item = $(`.fx-dock-item[data-key="${key}"]`, dock); if (!item) continue;
      const on = freshKeys(area).length > 0, face = $(".fx-dock-face", item), had = face && $(".fx-dock-fire", face);
      item.classList.toggle("fx-fire", on);
      if (on && face && !had) face.prepend(pixelFire("fx-dock-fire", 14, 14, 1, 0.3)); else if (!on && had) had.remove();
    }
  }

  function loadStats(cb) { const st = Object.assign({}, DB.stats || {}), m = marksStats(); if (m) st.marks = m; else delete st.marks; try { cb(st); } catch (e) { console.warn("[Flex+]", e); } }
  // Re-reads before writing, so a write from another tab in between isn't lost.
  function saveStats(fn) { try { chrome.storage.local.get({ stats: {} }, (r) => { const old = (r && r.stats) || {}; const next = Object.assign({}, old, fn(old)); delete next.marks; DB.stats = next; chrome.storage.local.set({ stats: next }); }); } catch {} }
  const semId = () => { const u = new URLSearchParams(location.search).get("semid"); const s = $("#SemId"); return +(u || (s && s.value) || 0) || 0; };
  // FAST absolute scale, used only for the estimate.
  const SCALE = [[90, 4], [86, 4], [82, 3.67], [78, 3.33], [74, 3], [70, 2.67], [66, 2.33], [62, 2], [58, 1.67], [54, 1.33], [50, 1], [0, 0]];
  const points = (pct) => (SCALE.find(([min]) => pct >= min) || [0, 0])[1];
  // Each assessment type keeps one colour everywhere, so the bars and the key read at a glance.
  const catTone = (name) => { const n = String(name).trim(); const i = /assign|home\s*work/i.test(n) ? 1 : /quiz/i.test(n) ? 2 : /sessional[\s-]*(ii|2)$|mid[\s-]*(ii|2)/i.test(n) ? 4 : /sessional|mid/i.test(n) ? 3 : /final/i.test(n) ? 5 : /project/i.test(n) ? 6 : /lab|practical/i.test(n) ? 7 : 8; return "cat" + i; };
  const isLab = (c) => /^[A-Z]L\d/.test(c.code) || /\blab\b/i.test(c.name);
  function badgesOf(st) {
    const out = [], sems = st.sems || [], last = sems[sems.length - 1], prev = sems[sems.length - 2];
    const marks = ((st.marks || {}).courses || []).filter((c) => c.graded > 0);
    const cat = (c, re) => { const x = (c.cats || []).find((k) => re.test(String(k.name).trim())); return x && isFinite(x.pct) ? x.pct : NaN; };
    const clutch = marks.find((c) => { const a = cat(c, /sessional[\s-]*(i|1)$|^mid/i), b = cat(c, /final/i), b2 = cat(c, /sessional[\s-]*(ii|2)$/i), late = isFinite(b) ? b : b2; return isFinite(a) && isFinite(late) && late - a >= 15; });
    if (clutch) out.push({ name: "The Clutcher", icon: "bolt", tone: "amber", why: `Finished ${clutch.code || clutch.name} far stronger than it started` });
    const vs = marks.filter((c) => isFinite(c.cls));
    if (vs.length >= 2 && vs.every((c) => c.you >= c.cls)) out.push({ name: "Above the Curve", icon: "up", tone: "blue", why: "Ahead of the class average in every course" });
    const quiz = marks.map((c) => cat(c, /quiz/i)).filter(isFinite);
    if (quiz.length >= 2 && quiz.reduce((s, v) => s + v, 0) / quiz.length >= 85) out.push({ name: "Quiz Machine", icon: "spark", tone: "violet", why: "85%+ across your quizzes" });
    if (last && last.sgpa >= 3.5) out.push({ name: "Dean's List", icon: "star", tone: "green", why: `SGPA ${fmt(last.sgpa, 2)} in ${last.term}` });
    if (last && prev && last.sgpa - prev.sgpa >= 0.2) out.push({ name: "On the Rise", icon: "up", tone: "teal", why: `SGPA up ${fmt(last.sgpa - prev.sgpa, 2)} on the semester before` });
    const avgOf = (list) => (list.length ? list.reduce((s, v) => s + v, 0) / list.length : NaN);
    const asg = marks.map((c) => cat(c, /assign/i)).filter(isFinite);
    if (asg.length >= 2 && avgOf(asg) >= 85) out.push({ name: "Deadline Slayer", icon: "check", tone: "blue", why: `${fmt(avgOf(asg), 0)}% across your assignments` });
    const labs = marks.filter(isLab).map((c) => c.you).filter(isFinite);
    if (labs.length && avgOf(labs) >= 85) out.push({ name: "Lab Rat", icon: "spark", tone: "teal", why: `${fmt(avgOf(labs), 0)}% in your labs` });
    const top = marks.filter((c) => isFinite(c.cls) && c.you - c.cls >= 10)[0];
    if (top && !out.some((b) => b.name === "Above the Curve")) out.push({ name: "Curve Breaker", icon: "up", tone: "green", why: `${fmt(top.you - top.cls, 0)} points over the class in ${top.code || top.name}` });
    const att = Object.values(st.att || {}).filter(isFinite);
    if (att.length >= 3 && att.every((v) => v >= 95)) out.push({ name: "Never Misses", icon: "check", tone: "pink", why: "95%+ attendance in every course" });
    const recent = sems.slice(-3).map((s) => s.sgpa).filter(isFinite);
    if (recent.length === 3 && Math.max(...recent) - Math.min(...recent) <= 0.15) out.push({ name: "Steady Hand", icon: "line", tone: "gray", why: "Three semesters within 0.15 of each other" });
    return out.slice(0, 4);
  }

  /* ---------------------------------------------------------------- Player card: a football-style card with holographic foil, tilt from <ProfileCard /> */
  // Ratings run 40 to 99 like a player card. GPAs are out of 4, everything else is a percentage.
  const rate = (v, max) => (isFinite(v) && v !== null ? clamp(Math.round(40 + (59 * v) / max), 1, 99) : NaN);
  function attributesOf(st) {
    const sems = st.sems || [], last = sems[sems.length - 1] || {};
    const marks = ((st.marks || {}).courses || []).filter((c) => c.graded > 0);
    const avg = (l) => (l.length ? l.reduce((s, v) => s + v, 0) / l.length : NaN);
    const cat = (re) => avg(marks.flatMap((c) => (c.cats || []).filter((k) => re.test(String(k.name).trim()) && isFinite(k.pct)).map((k) => k.pct)));
    const est = egpa(st), att = avg(Object.values(st.att || {}).filter(isFinite)), quiz = cat(/quiz/i), exam = cat(/sessional|mid|final/i);
    const gpa = (v) => (Number.isFinite(v) ? fmt(v, 2) : "");
    const pct = (v) => (Number.isFinite(v) ? fmt(v, 0) + "%" : "");
    return [
      { key: "CGP", name: "CGPA", value: rate(last.cgpa, 4), raw: gpa(last.cgpa), page: "transcript", w: 3 },
      { key: "SGP", name: "SGPA", value: rate(last.sgpa, 4), raw: gpa(last.sgpa), page: "transcript", w: 1 },
      { key: "EGP", name: "Estimated GPA", value: rate(est && est.gpa, 4), raw: gpa(est && est.gpa), page: "marks", w: 2 },
      { key: "ATT", name: "Attendance", value: rate(att, 100), raw: pct(att), page: "attendance", w: 1 },
      { key: "QUZ", name: "Quizzes", value: rate(quiz, 100), raw: pct(quiz), page: "marks", w: 1 },
      { key: "EXM", name: "Exams", value: rate(exam, 100), raw: pct(exam), page: "marks", w: 1 },
    ];
  }
  /* ---------------------------------------------------------------- Home headline: one message picked for the moment */
  // Every message that fits right now goes in the pool with a weight; urgent ones weigh more. A different one shows on each visit.
  function homePrompts({ first, events, classes, st, now }) {
    const out = [], hey = first ? `Hey ${first}` : "Hey", name = first ? `, ${first}` : "";
    const add = (id, kicker, text, w) => out.push({ id, kicker, text, w });
    const hr = now.getHours(), dow = now.getDay(), t0 = today();
    const inDays = (n) => (n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`);
    const short = (s) => { const n = String(s || "").split(/\s*\/\s*|\s+-\s+(?!Lab)/)[0].trim(); return n.length > 38 ? n.slice(0, 36).trim() + "…" : n; };

    // Greetings
    const greet = hr >= 5 && hr < 12 ? "Good morning" : hr >= 12 && hr < 17 ? "Good afternoon" : hr >= 17 && hr < 22 ? "Good evening" : null;
    if (greet) add("greet", "", `${greet}${name}.`, 3);
    if (hr >= 0 && hr < 5) add("late", hey, "Still up? Get some sleep.", 3);
    if (hr >= 22) add("night", hey, "Late one tonight? Don't burn out.", 2);
    if (dow === 5) add("friday", "", `Happy Friday${name}.`, 1.5);
    if (dow === 0 || dow === 6) add("weekend", hey, "Enjoy the weekend.", 1.5);
    if (dow === 1 && hr < 12) add("monday", hey, "New week. Let's get it.", 1.2);
    add("welcome", "", `Welcome back${name}.`, 1);

    // The semester itself
    if (classes && classes.start && classes.end) {
      const total = Math.max(1, Math.ceil(days(classes.start, classes.end) / 7));
      const wk = clamp(Math.floor(days(classes.start, t0) / 7) + 1, 1, total), left = days(t0, classes.end);
      if (classes.state === "soon") add("sem-soon", hey, `Classes start ${inDays(days(t0, classes.start))}.`, 3);
      else if (classes.state === "past") add("sem-done", hey, "Classes are done. Good luck in your finals.", 3);
      else if (left <= 0) add("sem-last-day", hey, "Last day of classes.", 4);
      else if (left <= 7) add("sem-end", hey, "The semester is almost over.", 4);
      else if (left <= 21) add("sem-close", hey, `${left} days of classes left.`, 2.5);
      else if (wk <= 2) add("sem-new", hey, "New semester. Clean slate.", 3);
      else if (wk === Math.ceil(total / 2)) add("sem-half", hey, "You're halfway through the semester.", 2.5);
      else add("sem-week", "", `Week ${wk} of ${total}.`, 1);
    }
    // Portal windows: registration, withdrawal, feedback, retakes
    for (const e of events) {
      if (e === classes || !e.start) continue;
      const n0 = e.name;
      const [label, plural] = /withdraw/i.test(n0) ? ["Course withdrawal", false] : /regist/i.test(n0) ? ["Course registration", false]
        : /feedback/i.test(n0) ? ["Course feedback", false] : /retake/i.test(n0) ? ["Retake requests", true] : /grade\s*change/i.test(n0) ? ["Grade change requests", true]
        : [n0.replace(/^online\s+/i, "").replace(/^./, (c) => c.toUpperCase()), false];
      const v = (one) => (plural ? one.replace(/s$/, "") : one);
      if (e.state === "now") { const n = days(t0, e.end); add("open-" + n0, "Heads up", `${label} ${v("closes")} ${inDays(n)}.`, n <= 3 ? 4 : 2.5); }
      else if (e.state === "soon") { const n = days(t0, e.start); if (n <= 10) add("soon-" + n0, "Heads up", `${label} ${v("opens")} ${inDays(n)}.`, 2); }
    }

    // Grades and attendance from the summary kept on this device
    const courses = ((st.marks || {}).courses || []).filter((c) => c.graded > 0 && isFinite(c.you));
    const nameOf = (code) => { const c = ((st.marks || {}).courses || []).find((x) => x.code === code); return c ? short(c.name) : code; };
    const att = Object.entries(st.att || {}).filter(([, v]) => isFinite(v)).sort((a, b) => a[1] - b[1]);
    if (att.length) {
      const [code, pct] = att[0];
      if (pct < 80) add("att-low", "Heads up", `${fmt(pct, 0)}% attendance in ${nameOf(code)}.`, pct < 75 ? 4 : 3);
      else if (att.every(([, v]) => v >= 95)) add("att-perfect", `Nice${name}`, "You've barely missed a class.", 2);
    }
    const sems = st.sems || [], last = sems[sems.length - 1], est = egpa(st);
    if (est && last && isFinite(last.cgpa)) {
      if (est.gpa - last.cgpa >= 0.15) add("egpa-up", hey, "You're on track to beat your CGPA.", 2.5);
      else if (last.cgpa - est.gpa >= 0.3) add("egpa-down", hey, "This semester is running below your CGPA. There's still time.", 2.5);
    }
    if (courses.length >= 2) {
      const best = courses.slice().sort((a, b) => b.you - a.you)[0];
      add("best", `Nice${name}`, `${fmt(best.you, 0)}% in ${short(best.name)}. Your best course.`, 1.5);
      const vs = courses.filter((c) => isFinite(c.cls)), ahead = vs.filter((c) => c.you >= c.cls).length;
      if (vs.length >= 3 && ahead >= Math.ceil(vs.length / 2)) add("ahead", hey, `You're ahead of the class in ${ahead} of ${vs.length} courses.`, 1.5);
      const behind = vs.slice().sort((a, b) => (a.you - a.cls) - (b.you - b.cls))[0];
      if (behind && behind.cls - behind.you >= 10) add("behind", "Heads up", `${short(behind.name)} is ${fmt(behind.cls - behind.you, 0)} points under the class average.`, 2);
    }
    for (const b of badgesOf(st).slice(0, 2)) add("badge-" + b.name, `Nice${name}`, `You've earned ${b.name}.`, 1.2);
    return out;
  }
  function pickPrompt(pool, avoid) {
    const list = pool.filter((p) => p.id !== avoid);
    const from = list.length ? list : pool, total = from.reduce((s, p) => s + p.w, 0);
    let r = Math.random() * total;
    for (const p of from) { r -= p.w; if (r <= 0) return p; }
    return from[from.length - 1];
  }

  /* ---------------------------------------------------------------- Page enhancers */
  const ENHANCE = {
    home() {
      const uni = portletByTitle(/university/i), cal = portletByTitle(/calendar/i), per = portletByTitle(/personal/i);
      const uniPairs = uni ? pairs(uni) : [], perPairs = per ? pairs(per) : [], calPairs = cal ? pairs(cal) : [];
      const user = readUser();
      const fullName = (perPairs.find((p) => /^name$/i.test(p.k)) || {}).v || user.name || "";
      const PREFIX = /^(muhammad|mohammad|muhammed|mohammed|mohd|m\.?|syed|sayed|hafiz|rana|malik|ch\.?|chaudhry|mian|sheikh)$/i;
      const parts = fullName.split(/\s+/).filter(Boolean);
      const first = parts.find((p) => !PREFIX.test(p)) || parts[0] || "";
      const hr = new Date().getHours();
      const greet = hr >= 5 && hr < 12 ? "Good morning" : hr >= 12 && hr < 17 ? "Good afternoon" : "Good evening";
      const get = (re) => (uniPairs.find((p) => re.test(p.k)) || {}).v || "";
      // For the student card: who this account is (no CNIC, phone or email is kept).
      rememberMe(user, idFacts(content));

      const t0 = today();
      const events = calPairs.map((p) => {
        const ds = parseDates(p.v);
        let state = "tbd", when = p.v; const start = ds[0], end = ds[1] || ds[0];
        if (start) {
          if (t0 < start) { const n = days(t0, start); state = "soon"; when = n === 1 ? "Tomorrow" : `In ${n} days`; }
          else if (t0 > end) { state = "past"; when = "Ended"; }
          else { const n = days(t0, end); state = "now"; when = n === 0 ? "Ends today" : `${n} day${n === 1 ? "" : "s"} left`; }
        }
        return { name: p.k, state, when, start, end };
      });
      const classes = events.find((e) => /class/i.test(e.name) && e.end && e.end > e.start);
      let week = null;
      if (classes) {
        const total = Math.max(1, Math.ceil(days(classes.start, classes.end) / 7));
        const wk = clamp(Math.floor(days(classes.start, t0) / 7) + 1, 0, total);
        const pct = clamp((100 * days(classes.start, t0)) / Math.max(1, days(classes.start, classes.end)));
        if (classes.state === "now") week = { pct, label: String(wk), title: `Week ${wk} of ${total}`, sub: `Ends ${shortDate(classes.end)}` };
        else if (classes.state === "soon") week = { pct: 0, label: "0", title: "Before classes", sub: `Starts ${shortDate(classes.start)}` };
        else week = { pct: 100, label: String(total), title: "Semester done", sub: `Ended ${shortDate(classes.end)}` };
      }

      const kicker = h("span", { class: "fx-prompt-kicker" }), line = h("h1", { class: "fx-page-title fx-prompt-text" });
      const prompt = h("div", { class: "fx-prompt" }, kicker, line);
      const actions = h("div", { class: "fx-hero-actions" });
      const panel = h("div", { class: "fx-hero-panel" });
      const hero = h("section", { class: "fx-hero" },
        h("div", { class: "fx-hero-art" }, panel),
        h("div", { class: "fx-hero-body" }, prompt, actions));
      const todoPanel = h("div", { class: "fx-todo-panel" });
      const todo = h("section", { class: "fx-todo" }, h("div", { class: "fx-todo-art" }, todoPanel));
      const top = h("div", { class: "fx-home-top fx-rise", "data-fx-own": "" }, hero, todo);
      const tiles = h("div", { class: "fx-tiles", "data-fx-own": "" });
      content.prepend(top);
      top.after(tiles);

      // Every portal box on Home is replaced.
      $$(".m-portlet", content).forEach((p) => { if (!p.closest("[data-fx-own]")) p.classList.add("fx-hidden"); });
      $$(".row", content).forEach((r) => { if (!r.closest("[data-fx-own]") && r.querySelector(".m-portlet") && !r.querySelector(".m-portlet:not(.fx-hidden)")) r.classList.add("fx-hidden"); });

      loadStats((st) => {
        const attrs = attributesOf(st);
        const link = (k) => (nav.find((x) => x.key === k) || {}).href;
        const label = (k) => (nav.find((x) => x.key === k) || {}).label || k;
        const A = Object.fromEntries(attrs.map((a) => [a.key, a]));
        const section = get(/section/i), degree = get(/degree/i);

        // Floating panel: who you are, where the semester is, three numbers
        const photo = h("span", { class: "fx-hp-photo" });
        const fallback = () => photo.replaceChildren(h("b", { text: (first || fullName || "?").slice(0, 1).toUpperCase() }));
        if (user.photo) { const img = h("img", { src: user.photo, alt: "" }); img.addEventListener("error", fallback); img.addEventListener("load", () => { if (!img.naturalWidth) fallback(); }); photo.append(img); } else fallback();
        const status = week ? week.title : [degree, section].filter(Boolean).join(" · ");
        // Tones: green going well, yellow worth watching, red needs action.
        const gpaTone = (v) => (!isFinite(v) ? "" : v >= 3 ? "good" : v >= 2 ? "mid" : "low");
        const attTone = (v) => (!isFinite(v) ? "" : v >= 85 ? "good" : v >= 80 ? "mid" : "low");
        const pctTone = (v) => (!isFinite(v) ? "" : v >= 70 ? "good" : v >= 50 ? "mid" : "low");
        const bar = (a, max, tone) => {
          const v = parseFloat(a && a.raw), pct = isFinite(v) ? clamp((100 * v) / max) : 0;
          return h("div", { class: "fx-hp-row" }, h("span", { class: "fx-hp-k", text: a ? a.name : "" }),
            h("span", { class: "fx-hp-track" }, h("i", { "data-tone": tone(v), style: { width: pct + "%" } })), h("b", { class: "fx-hp-v", text: (a && a.raw) || "–" }));
        };
        panel.append(
          h("div", { class: "fx-hp-head" }, photo, h("div", { class: "fx-hp-who" },
            h("div", { class: "fx-hp-name", text: first || fullName }),
            status ? h("div", { class: "fx-hp-status" }, icon("check"), h("span", { text: status })) : null)),
          h("div", { class: "fx-hp-rows" }, bar(A.CGP, 4, gpaTone), bar(A.ATT, 100, attTone), bar(A.EGP, 4, gpaTone)));

        // What needs you, most urgent first
        const courses = ((st.marks || {}).courses || []).filter((c) => c.graded > 0);
        const short = (n) => { const t = String(n || "").split(/\s*\/\s*/)[0].trim(); return t.length > 26 ? t.slice(0, 24).trim() + "…" : t; };
        const att = Object.entries(st.att || {}).filter(([, v]) => isFinite(v)).sort((x, y) => x[1] - y[1]);
        const nameOf = (code) => short(((((st.marks || {}).courses || []).find((c) => c.code === code)) || {}).name || code);
        const sems = st.sems || [], last = sems[sems.length - 1] || {}, est = egpa(st);
        const items = [], put = (tone, text, key, rank) => { if (link(key)) items.push({ tone, text, key, rank }); };
        const inDays = (n) => (n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`);
        for (const e of events) {
          if (e === classes || !e.start) continue;
          const [k, what, many] = /withdraw/i.test(e.name) ? ["withdraw", "Course withdrawal"] : /regist/i.test(e.name) ? ["registration", "Course registration"]
            : /feedback/i.test(e.name) ? ["feedback", "Course feedback"] : /retake/i.test(e.name) ? ["retake", "Retake requests", 1] : /grade\s*change/i.test(e.name) ? ["gradechange", "Grade change requests", 1] : [];
          if (!k) continue;
          if (e.state === "now") { const n = days(t0, e.end); put(n <= 3 ? "low" : "mid", `${what} ${many ? "close" : "closes"} ${inDays(n)}`, k, n <= 3 ? 0 : 2); }
          else if (e.state === "soon") { const n = days(t0, e.start); if (n <= 10) put("mid", `${what} ${many ? "open" : "opens"} ${inDays(n)}`, k, 3); }
        }
        for (const [code, v] of att) if (v < 80) put(v < 75 ? "low" : "mid", `${fmt(v, 0)}% attendance in ${nameOf(code)}`, "attendance", v < 75 ? 0 : 1);
        for (const c of (st.marks || {}).courses || []) if (c.missed > 0) put("low", `${c.missed} missed evaluation${c.missed === 1 ? "" : "s"} in ${short(c.name)}`, "marks", 1);
        for (const c of courses) if (isFinite(c.cls) && c.cls - c.you >= 10) put("mid", `${short(c.name)} is ${fmt(c.cls - c.you, 0)} points under the class average`, "marks", 2);
        if (est && isFinite(last.cgpa) && last.cgpa - est.gpa >= 0.3) put("mid", `Estimated GPA ${fmt(est.gpa, 2)} is under your CGPA`, "marks", 2);
        const vs = courses.filter((c) => isFinite(c.cls)), ahead = vs.filter((c) => c.you >= c.cls).length;
        if (vs.length && ahead >= Math.ceil(vs.length / 2)) put("good", `Ahead of the class in ${ahead} of ${vs.length} courses`, "marks", 5);
        if (att.length && att.every(([, v]) => v >= 85)) put("good", "Attendance is safe in every course", "attendance", 5);
        const best = courses.slice().sort((x, y) => y.you - x.you)[0];
        if (best && best.you >= 70) put("good", `${fmt(best.you, 0)}% in ${short(best.name)}`, "marks", 6);
        loadFresh(() => {
          const byCourse = (area) => [...new Set(freshKeys(area).map((k) => k.split("|")[0]))];
          const list = $(".fx-todo-list", todoPanel); if (!list) return;
          const rows = [];
          for (const code of byCourse("marks").slice(0, 2)) rows.push(["marks", `New marks in ${nameOf(code)}`]);
          const att = byCourse("att");
          if (att.length) rows.push(["attendance", att.length === 1 ? `New attendance in ${nameOf(att[0])}` : `New attendance in ${att.length} courses`]);
          rows.reverse().forEach(([k, t]) => { if (link(k)) list.prepend(h("a", { class: "fx-todo-row fx-todo-new", href: link(k), "data-tone": "new" }, flame("fx-todo-flame"), h("span", { class: "fx-todo-text", text: t }), icon("chevron", "fx-todo-chev"))); });
          if (rows.length) { const t = $(".fx-todo-title", todoPanel); if (t) t.textContent = "Needs attention"; $$(".fx-todo-row", list).slice(5).forEach((r) => r.remove()); }
        });
        items.sort((x, y) => x.rank - y.rank);
        const urgent = items.find((x) => x.tone !== "good");
        todoPanel.append(h("h2", { class: "fx-todo-title", text: urgent ? "Needs attention" : "Going well" }),
          h("div", { class: "fx-todo-list" }, items.length
            ? items.slice(0, 5).map((x) => h("a", { class: "fx-todo-row", href: link(x.key), "data-tone": x.tone }, h("i", { class: "fx-todo-dot" }), h("span", { class: "fx-todo-text", text: x.text }), icon("chevron", "fx-todo-chev")))
            : [h("div", { class: "fx-todo-row", "data-tone": "good" }, h("i", { class: "fx-todo-dot" }), h("span", { class: "fx-todo-text", text: "Nothing needs you right now" }))]));

        // Headline: a different message for the moment on each visit; clicking it shows another.
        const pool = homePrompts({ first, events, classes, st, now: new Date() });
        const target = (id) => /withdraw/i.test(id) ? "withdraw" : /regist/i.test(id) ? "registration" : /feedback/i.test(id) ? "feedback" : /retake/i.test(id) ? "retake" : /grade\s*change/i.test(id) ? "gradechange"
          : /^att/.test(id) ? "attendance" : /^sem/.test(id) ? "studyplan" : "marks";
        const ACT = { attendance: "Check attendance", marks: "Review marks", transcript: "Open transcript", studyplan: "See study plan", withdraw: "Withdraw a course",
          registration: "Register courses", feedback: "Give feedback", retake: "Apply for a retake", gradechange: "Request a grade review" };
        let shown = null;
        const show = (pr, animate) => {
          shown = pr;
          const apply = () => {
            kicker.textContent = pr.kicker || ""; kicker.hidden = !pr.kicker; line.textContent = pr.text; prompt.classList.remove("fx-out");
            // The main button is the most urgent thing; the second follows the headline.
            const k = urgent ? urgent.key : target(pr.id), t = target(pr.id), alt = t !== k ? t : k === "marks" ? "transcript" : "marks";
            actions.replaceChildren(...[k, alt].filter(link).map((x, i) => h("a", { class: "fx-pill" + (i ? "" : " fx-pill-primary"), href: link(x) }, i ? label(x) : ACT[x] || label(x))));
          };
          if (animate && !calm()) { prompt.classList.add("fx-out"); setTimeout(apply, 180); } else apply();
          try { chrome.storage.local.set({ homePrompt: pr.id }); } catch {}
        };
        try { chrome.storage.local.get({ homePrompt: "" }, (r) => show(pickPrompt(pool, r && r.homePrompt), false)); } catch { show(pickPrompt(pool, ""), false); }
        prompt.addEventListener("click", () => show(pickPrompt(pool, shown && shown.id), true));

        // Shortcut tiles: gradient art with live chips floating on it, tinted by how each number is doing
        const TILES = [
          ["attendance", "aqua", [A.ATT && A.ATT.raw && ["attendance", `${A.ATT.raw} average`, attTone(parseFloat(A.ATT.raw))], att[0] && ["minus", `${fmt(att[0][1], 0)}% in ${nameOf(att[0][0])}`, attTone(att[0][1])]]],
          ["marks", "peach", [A.EGP && A.EGP.raw && ["spark", `Estimated GPA ${A.EGP.raw}`, gpaTone(parseFloat(A.EGP.raw))], best && ["star", `${fmt(best.you, 0)}% in ${short(best.name)}`, pctTone(best.you)]]],
          ["transcript", "sun", [isFinite(last.cgpa) && ["transcript", `CGPA ${fmt(last.cgpa, 2)}`, gpaTone(last.cgpa)], isFinite(last.sgpa) && ["up", `SGPA ${fmt(last.sgpa, 2)} in ${last.term || "last term"}`, gpaTone(last.sgpa)]]],
          ["studyplan", "violet", [sems.length && ["check", `${sems.length} semester${sems.length === 1 ? "" : "s"} done`], ["arrow", "Your degree plan"]]],
        ];
        TILES.forEach(([k, img, chips], i) => {
          const n = nav.find((x) => x.key === k); if (!n) return;
          const list = chips.filter(Boolean);
          tiles.append(h("a", { class: "fx-tile fx-rise", href: n.href, style: { "--i": i + 1, "--fx-img": `var(--fx-img-${img})` } },
            h("span", { class: "fx-tile-art" }, list.map(([ic, t, tone], j) => h("span", { class: "fx-chip", "data-tone": tone || null, style: { "--j": j } }, icon(ic), h("span", { text: t })))),
            h("span", { class: "fx-tile-text" }, h("span", { class: "fx-tile-title", text: n.label }))));
        });
      });
    },

    attendance() {
      const portlet = $(".m-portlet--tabs", content) || $$(".m-portlet", content).find((p) => $(".tab-content", p));
      const head = pageHead("Attendance");
      if (!portlet) { setSub(head, "No registered courses for this semester."); return; }
      const tabs = $$(".nav-tabs .nav-link", portlet), panes = $$(".tab-content > .tab-pane", portlet);
      const courses = panes.map((pane, i) => {
        const title = txt($$("h5", pane).find((e) => !e.closest(".progress")));
        const bar = $(".progress-bar", pane);
        let pct = bar ? num(txt(bar)) : NaN;
        if (!isFinite(pct) && bar) pct = num(bar.style.width);
        const table = $("table", pane);
        const di = table ? colIndex(table, /date/i) : -1, hi = table ? colIndex(table, /duration|hours/i) : -1;
        const recs = (table ? rowsOf(table) : []).map((tr) => {
          const m = txt(tr.lastElementChild).toUpperCase().slice(0, 1), d = di >= 0 && tr.cells[di] ? parseDates(txt(tr.cells[di]))[0] : null;
          const hrs = hi >= 0 && tr.cells[hi] ? num(txt(tr.cells[hi])) : 1;
          return { m, d, hrs: isFinite(hrs) && hrs > 0 ? hrs : 1, tr, when: di >= 0 && tr.cells[di] ? txt(tr.cells[di]) : txt(tr.cells[0]) };
        });
        const marks = recs.map((r) => r.m);
        return { i, ...splitCourse(title), title, pct, marks, recs, a: marks.filter((m) => m === "A").length, l: marks.filter((m) => m === "L").length };
      });
      if (courses.length) saveStats(() => ({ att: Object.fromEntries(courses.filter((c) => c.code && isFinite(c.pct)).map((c) => [c.code, c.pct])) }));
      const attSid = semId(), attCurrent = !(DB["fxAtt:" + me] && DB["fxAtt:" + me].sid > attSid);
      saveSnap("att", me, attSid, readAtt(content));
      const people = comparing() && attCurrent ? comparePeople("att") : null;
      const low = courses.filter((c) => c.pct < 80);
      const avg = courses.reduce((s, c) => s + (isFinite(c.pct) ? c.pct : 0), 0) / Math.max(1, courses.length);
      setSub(head, low.length ? `${low.length} of ${courses.length} courses are below the 80% line.` : `All ${courses.length} courses are above the 80% line.`);
      aside(head).append(ring(avg, { size: 104, stroke: 9, tone: toneOf(avg), mark: 80, label: fmt(avg, 0) + "%", sub: "average" }));
      $$(".m-alert", content).filter((a) => /24 hours/i.test(txt(a)) && !a.querySelector("input, select, a")).forEach((a) => a.classList.add("fx-hidden"));

      const log = fold(portlet, "Lecture log", "Every class, course by course");
      log.classList.add("fx-log");
      panes.forEach((pane, i) => {
        const bar = $(".progress", pane), col = bar && bar.closest(".col-md-6");
        if (col) col.classList.add("fx-hidden");
        const c = courses[i], h5 = $("h5", pane);
        if (c && h5 && !$(".fx-log-sum", h5.parentNode)) {
          const tone = !isFinite(c.pct) ? "" : c.pct >= 85 ? "good" : c.pct >= 80 ? "mid" : "low";
          const bits = [isFinite(c.pct) ? `${fmt(c.pct, 0)}%` : "", c.a ? `${c.a} absent` : "", c.l ? `${c.l} late` : ""].filter(Boolean);
          if (bits.length) h5.after(h("span", { class: "fx-log-sum", "data-fx-own": "", "data-tone": tone || null, text: bits.join(" · ") }));
        }
      });
      const pickLog = foldSwitch(log, portlet, tabs, panes, courses.map((c) => c.code || c.name));
      let ackAtt = () => {};
      const open = (i) => { pickLog(i); openFold(log); const c = courses[i]; if (c) setTimeout(() => ackAtt(c.code || c.name), 2500); };
      // Attendance across the semester: hours attended so far (cumulative) and each week on its own, against the 80% line.
      const all = courses.flatMap((c) => c.recs).filter((r) => r.d && /[PAL]/.test(r.m)).sort((a, b) => a.d - b.d);
      let chart;
      if (all.length >= 3) {
        const start = all[0].d, wk = (d) => Math.floor(days(start, d) / 7);
        const weeks = [];
        for (const r of all) { const w = wk(r.d); (weeks[w] = weeks[w] || { at: 0, tot: 0 }); weeks[w].tot += r.hrs; if (r.m !== "A") weeks[w].at += r.hrs; }
        let at = 0, tot = 0;
        const cum = [], per = [];
        for (let w = 0; w < weeks.length; w++) { const x = weeks[w]; if (x) { at += x.at; tot += x.tot; } cum.push(tot ? (100 * at) / tot : null); per.push(x && x.tot ? (100 * x.at) / x.tot : null); }
        const body = h("div", { class: "fx-card-body" });
        chart = card("Across the semester", legend([["fx-l-ok", "So far"], ["fx-l-dash", "That week"], ["fx-l-ref", "80% line"]]), body, "fx-glow");
        head.after(chart);
        const lo = Math.max(0, Math.floor(Math.min(60, ...per.filter(isFinite), ...cum.filter(isFinite)) / 10) * 10);
        const ticks = []; for (let v = lo; v <= 100; v += lo <= 40 ? 20 : 10) ticks.push(v);
        body.append(lineChart({ width: body.clientWidth - 36, height: 200, labels: weeks.map((_, w) => `W${w + 1}`), lo, hi: 100, ticks, fmtY: (v) => v + "%", ref: 80, refLabel: "80%", aria: "Attendance by week",
          series: [{ values: per, cls: "soft", dash: true }, { values: cum, area: true, dots: true, labels: (v, i, k, n) => (k === n - 1 ? fmt(v, 0) + "%" : "") }] }));
      } else {
        chart = card("By course", legend([["fx-l-ok", "On track"], ["fx-l-low", "Below 80%"]]),
          vbars(courses.map((c) => ({ label: c.code || c.name.slice(0, 6), value: c.pct, tone: toneOf(c.pct), title: `${c.name}: ${fmt(c.pct, 0)}%`, onclick: () => open(c.i) })), { line: 80, lineLabel: "80%" }), "fx-glow");
        head.after(chart);
      }
      if (people) chart.before(card("Attendance with your friends", raceLegend(people), race(courses.map((c) => ({ label: c.code || c.name, title: c.name, onclick: () => open(c.i),
        points: people.map((p) => { const s = p.me ? c : (p.courses || []).find((x) => x.code === c.code); return s && isFinite(s.pct) ? { p, v: s.pct, short: `${fmt(s.pct, 0)}%`, text: `${fmt(s.pct, 0)}%` + (s.a != null ? `, ${s.a} absent` : "") } : { p, v: NaN }; }) })), people, { ticks: [0, 20, 40, 60, 80, 100] }), "fx-glow fx-race-card"));
      const grid = h("div", { class: "fx-cards", "data-fx-own": "" });
      courses.forEach((c, k) => {
        const vs = people ? people.filter((p) => !p.me).map((p) => ({ p, s: (p.courses || []).find((x) => x.code === c.code) })).filter((x) => x.s && isFinite(x.s.pct)) : [];
        const dots = h("span", { class: "fx-dots", "aria-label": `${c.marks.length} classes` }, c.marks.map((m) => h("i", { class: "fx-dot-" + ({ P: "p", A: "a", L: "l" }[m] || "x"), title: { P: "Present", A: "Absent", L: "Late" }[m] || m })));
        grid.append(h("button", { class: "fx-course fx-rise", type: "button", "data-i": c.i, style: { "--i": k }, onclick: () => open(c.i) },
          ring(c.pct, { size: 52, stroke: 5, tone: toneOf(c.pct), mark: 80, label: fmt(c.pct, 0), fs: 14 }),
          h("span", { class: "fx-course-text" }, h("span", { class: "fx-course-code", text: c.code }), h("span", { class: "fx-course-name", text: c.name, title: c.title }), dots,
            h("span", { class: "fx-course-meta", text: c.a || c.l ? [c.a ? `${c.a} absent` : "", c.l ? `${c.l} late` : ""].filter(Boolean).join(", ") : "No absences" }),
            vs.length ? h("span", { class: "fx-vs" }, vs.map(({ p, s }) => h("span", { class: "fx-vs-chip", title: `${p.full}: ${fmt(s.pct, 1)}%, ${s.a} absent` }, face(p, "fx-vs-face"), h("b", { text: fmt(s.pct, 0) + "%" })))) : null)));
      });
      chart.after(grid);
      const lectures = courses.flatMap((c) => c.recs.filter((r) => /[PAL]/.test(r.m)).map((r, n) => ({ k: `${c.code || c.name}|${r.when}|${n}`, tr: r.tr, pane: c.i })));
      trackFresh("att", semId(), lectures.map((e) => e.k), (fresh, ack) => {
        ackAtt = ack;
        burn(lectures.filter((e) => fresh.has(e.k)), log, grid, courses.map((c) => c.code || c.name), ack);
      });
      for (const pane of panes) for (const tr of $$("tbody tr", pane)) {
        const cell = tr.lastElementChild; if (!cell || cell.dataset.fxDone) continue;
        const v = txt(cell).toUpperCase(); const word = { P: "Present", A: "Absent", L: "Late" }[v];
        cell.dataset.fxDone = "1"; if (!word) continue;
        const target = $$("label, b", cell).pop() || cell;
        target.textContent = word; target.classList.add("fx-pres", v.toLowerCase());
        $$("td", tr).slice(0, -1).forEach((td) => td.classList.add("fx-num"));
      }
    },

    marks() {
      const portlet = $$(".m-portlet", content).find((p) => $(".tab-content", p));
      const head = pageHead("Marks");
      if (!portlet) { setSub(head, "No marks for this semester yet."); return; }
      const tabs = $$(".nav-tabs .nav-link", portlet), panes = $$(".tab-content > .tab-pane", portlet);
      const sid = semId(), raw = readMarks(content) || [];
      const isCurrent = !(DB["fxMarks:" + me] && DB["fxMarks:" + me].sid > sid);
      saveSnap("marks", me, sid, raw);
      const sums = summarize(raw);
      const evals = [];
      const fmtN = (v) => (isFinite(v) ? String(Math.round(v * 100) / 100) : "–");
      const own = (td, v, title) => { if (!td) return; if (!("fxOrig" in td.dataset)) td.dataset.fxOrig = td.textContent; td.textContent = v; td.classList.add("fx-filled"); if (title) td.title = title; };
      const courses = panes.map((pane, i) => {
        const s = sums[i] || M.course({ cats: [] }), r = raw[i] || { cats: [] };
        let ci = 0;
        for (const cardEl of $$(".card", pane)) {
          const rows = $$("tr.calculationrow", cardEl); if (!rows.length) continue;
          const k = s.cats[ci], rk = r.cats[ci]; ci++;
          if (!k) continue;
          const btn = $(".card-header .btn-link", cardEl), name = k.name;
          rows.forEach((tr, j) => {
            const st = (k.items[j] || {}).state;
            tr.classList.toggle("fx-missed", st === "missed"); tr.classList.toggle("fx-pending", st === "pending");
            if (st === "pending" && tr.cells[2] && !tr.cells[2].title) tr.cells[2].title = "Not entered yet. Flex+ leaves it out until it is.";
            if (st === "graded") evals.push({ k: `${s.code}|${name}|${txt(tr.cells[0])}`, tr, btn, pane: i });
          });
          if (btn && !$(".fx-cat-sum", btn)) btn.append(h("span", { class: "fx-cat-sum", "data-fx-own": "", text: k.weighted ? `${fmt(k.earned, 2)} / ${fmtN(k.full)}` : k.graded ? `${fmtN(k.rawO)} / ${fmtN(k.rawFull)}` : `${k.graded} of ${k.n} graded` }));
          if (k.missed && btn && !$(".fx-cat-missed", btn)) btn.append(h("span", { class: "fx-cat-missed", "data-fx-own": "", text: `${k.missed} missed` }));
          if (k.pending && btn && !$(".fx-cat-pending", btn)) btn.append(h("span", { class: "fx-cat-pending", "data-fx-own": "", text: `${k.pending} pending` }));
          // The portal's total row: weights it floors (4.99 -> 4) and averages it leaves blank.
          const foot = $("[class^='totalColumn_'], tfoot tr", cardEl);
          if (foot) {
            const cell = (c) => $(".totalCol" + c, foot);
            if (k.weighted) {
              const sumW = itemsOf(rk).reduce((s2, x) => s2 + (isFinite(x.w) && x.w > 0 ? x.w : 0), 0);
              if (cell("weightage") && !(Math.abs(num(txt(cell("weightage"))) - k.full) < 0.005)) own(cell("weightage"), fmtN(k.full), `The weights add to ${fmtN(sumW)}; Flex stores each to two decimals, so the section is out of ${fmtN(k.full)}.`);
              if (!txt(cell("GrandTotal"))) own(cell("GrandTotal"), fmtN(k.full));
              if (!txt(cell("ObtMarks"))) own(cell("ObtMarks"), fmtN(k.earned));
            } else if (!txt(cell("GrandTotal"))) own(cell("GrandTotal"), fmtN(k.rawFull));
            const tip = "Worked out by Flex+: each item's figure scaled by its weight and added up. The minimum and maximum are sums of each item's, so no one student need have them.";
            if (!txt(cell("AverageMarks"))) own(cell("AverageMarks"), fmtN(k.weighted ? k.cls : k.rawA), tip);
            if (!txt(cell("MinMarks"))) own(cell("MinMarks"), fmtN(k.weighted ? k.min : k.rawMin), tip);
            if (!txt(cell("MaxMarks"))) own(cell("MaxMarks"), fmtN(k.weighted ? k.max : k.rawMax), tip);
          }
        }
        // The grand total adds up each section's total exactly as shown above it (two decimals), so the sums check out by hand.
        const r2 = (v) => Math.round(v * 100) / 100;
        const shown = s.cats.reduce((t, k) => t + (s.weighted ? (k.weighted ? r2(k.earned) : 0) : r2(k.rawO)), 0);
        return Object.assign({ i, shown, cid: r.cid, possible: s.weighted ? s.full : s.rawFull, clsEarned: s.clsEarned, useW: s.weighted }, s, { title: txt($("h5", pane)) });
      });
      // Grand Total card: the portal fills it only after a click and a server call. Flex+ fills it now, then asks the same
      // endpoint (Student/GetClassAvg) for the class's true average, minimum and maximum.
      const clsKey = "fxCls:" + sid, cls = DB[clsKey] || {};
      const paintGrand = (c) => {
        const pane = panes[c.i]; if (!pane) return;
        const gt = $$(".card", pane).find((x) => /grand\s*total/i.test(txt($(".card-header", x)))); if (!gt || !c.graded) return;
        const btn = $(".card-header .btn-link", gt), tbody = $("table tbody", gt);
        if (btn && !$(".fx-cat-sum", btn)) btn.append(h("span", { class: "fx-cat-sum fx-cat-total", "data-fx-own": "", text: `${fmt(c.shown, 2)} / ${fmtN(c.possible)}` }));
        if (!tbody || $$("tr", tbody).some((tr) => !tr.classList.contains("fx-calc"))) return; // the portal filled it
        const sv = cls[c.cid];
        const cells = [fmtN(c.possible), fmtN(c.shown), fmtN(sv ? sv.avg : c.clsEarned), fmtN(sv ? sv.min : NaN), fmtN(sv ? sv.max : NaN), fmtN(sv ? sv.std : NaN)];
        const row = h("tr", { class: "fx-calc", "data-fx-own": "", title: sv ? `Class figures from Flex, ${ago(sv.at)}` : "Worked out by Flex+ from the graded items above" }, cells.map((t) => h("td", { class: "text-center fx-num", text: t })));
        const old = $("tr.fx-calc", tbody); if (old) old.replaceWith(row); else tbody.append(row);
      };
      courses.forEach(paintGrand);
      if (isCurrent) {
        const due = courses.filter((c) => c.cid && c.graded && (!cls[c.cid] || Date.now() - cls[c.cid].at > 2 * 36e5));
        const url = new URL("/Student/GetClassAvg", location.origin).href;
        due.forEach((c, n) => setTimeout(() => {
          fetch(url, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", "X-Requested-With": "XMLHttpRequest" }, body: `CourseId=${encodeURIComponent(c.cid)}&SemID=${encodeURIComponent(sid)}` })
            .then((r) => (r.ok && /json/.test(r.headers.get("content-type") || "") ? r.json() : null)).then((d) => {
              const x = Array.isArray(d) ? d[0] : d; if (!x || !isFinite(x.CLASS_AVG)) return;
              const all = Object.assign({}, DB[clsKey], { [c.cid]: { at: Date.now(), avg: +x.CLASS_AVG, min: +x.CLASS_MIN, max: +x.CLASS_MAX, std: +x.CLASS_STD, tot: +x.TOT_WEIGHT } });
              Object.assign(cls, all); dbSet({ [clsKey]: all }); paintGrand(c);
            }).catch(() => {});
        }, 2500 + n * 700));
      }
      const withData = courses.filter((c) => c.graded > 0);
      const avgYou = withData.reduce((s, c) => s + c.you, 0) / Math.max(1, withData.length);
      setSub(head, withData.length ? "Graded items only." : "Nothing graded yet.");
      aside(head).append(ring(avgYou, { size: 104, stroke: 9, label: fmt(avgYou, 0) + "%", sub: "of graded" }));

      const all = fold(portlet, "All marks", "Every assessment, course by course");
      const pickAll = foldSwitch(all, portlet, tabs, panes, courses.map((c) => c.code || c.name));
      let ackMarks = () => {};
      const open = (i) => { pickAll(i); openFold(all); const c = courses[i]; if (c) setTimeout(() => ackMarks(c.code || c.name), 2500); };
      // You against the class, in percentages or in marks earned so far (out of the course's 100)
      const most = Math.max(0, ...courses.filter((c) => c.useW && c.graded).map((c) => c.possible)), step = most > 50 ? 20 : most > 25 ? 10 : 5;
      const top = Math.max(step, Math.ceil(most / step) * step), ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
      const people = comparing() && isCurrent ? comparePeople("marks") : null;
      const draw = (abs) => people ? marksRace(courses, people, abs, open, { top, ticks }) : dumbbell(courses.map((c) => ({
        label: c.code || c.name, onclick: () => open(c.i),
        you: abs ? (c.useW ? c.earned : NaN) : c.you, cls: abs ? (c.useW ? c.clsEarned : NaN) : c.cls, graded: c.graded > 0 && (!abs || c.useW),
        text: abs && c.useW ? `${fmt(c.earned, 1)}/${fmtN(c.possible)}` : null,
        title: abs && c.useW ? `${c.name}: ${fmt(c.earned, 1)} of ${fmtN(c.possible)}, class ${fmt(c.clsEarned, 1)}` : c.name,
      })), abs ? { max: top, ticks, val: (v) => fmt(v, 1), diff: (v) => fmt(v, 1) } : {});
      const dbBox = h("div", { class: "fx-db-box" });
      const unitBtns = [["pct", "%"], ["abs", "Marks"]].map(([k, t]) => h("button", { type: "button", class: "fx-switch-item", "data-unit": k, text: t, onclick: () => setUnit(k, true) }));
      const setUnit = (k, keep) => {
        unitBtns.forEach((b) => { const on = b.dataset.unit === k; b.classList.toggle("fx-on", on); b.setAttribute("aria-pressed", String(on)); });
        dbBox.replaceChildren(draw(k === "abs"));
        if (keep) dbSet({ marksUnit: k });
      };
      const chart = card(people ? "You against your friends" : "You against the class", h("div", { class: "fx-card-tools" }, people ? raceLegend(people) : legend([["fx-l-ok", "You"], ["fx-l-cls", "Class average"]]),
        h("div", { class: "fx-switch fx-switch-sm", role: "group", "aria-label": "Units" }, unitBtns)), dbBox, "fx-glow" + (people ? " fx-race-card" : ""));
      setUnit(DB.marksUnit === "abs" ? "abs" : "pct");
      head.after(chart);
      const grid = h("div", { class: "fx-cards fx-cards-wide", "data-fx-own": "" });
      courses.forEach((c, k) => {
        const parts = c.cats.filter((x) => x.graded || x.missed).map((x) => {
          const you = x.weighted ? (x.held ? (100 * x.earned) / x.held : 0) : x.rawT ? (100 * x.rawO) / x.rawT : 0;
          const ref = x.weighted ? (x.clsHeld ? (100 * x.cls) / x.clsHeld : NaN) : x.rawT ? (100 * x.rawA) / x.rawT : NaN;
          return { name: x.name, w: x.weighted ? x.held || 0.01 : x.rawT, pct: you, tone: catTone(x.name), text: x.weighted ? `${fmt(x.earned, 1)}/${fmtN(x.full)}` : `${fmtN(x.rawO)}/${fmtN(x.rawFull)}`, title: `${x.name}: you ${fmt(you, 0)}%` + (isFinite(ref) ? `, class ${fmt(ref, 0)}%` : "") };
        });
        const vs = people ? people.filter((p) => !p.me).map((p) => ({ p, s: (p.courses || []).find((x) => x.code === c.code) })).filter((x) => x.s && x.s.graded) : [];
        grid.append(h("button", { class: "fx-course fx-course-marks fx-rise", type: "button", "data-i": c.i, style: { "--i": k }, onclick: () => open(c.i) },
          h("span", { class: "fx-course-top" }, ring(c.you, { size: 48, stroke: 5, tone: c.graded ? (people || c.you >= c.cls ? "ok" : "mid") : "none", label: c.graded ? fmt(c.you, 0) : "–", fs: 13 }),
            h("span", { class: "fx-course-text" }, h("span", { class: "fx-course-code", text: c.code }), h("span", { class: "fx-course-name", text: c.name }),
              h("span", { class: "fx-course-meta", text: c.graded ? (c.useW ? `${fmt(c.earned, 1)} / ${fmtN(c.possible)}` : "") : "Nothing graded yet" }))),
          parts.length ? segbar(parts) : null,
          parts.length ? h("span", { class: "fx-parts" }, parts.map((p) => h("span", { class: `fx-part fx-tone-${p.tone}`, title: p.title }, h("i"), h("span", { class: "fx-part-name", text: p.name }), h("span", { class: "fx-part-val", text: p.text })))) : null,
          vs.length ? h("span", { class: "fx-vs" }, vs.map(({ p, s }) => h("span", { class: "fx-vs-chip", title: `${p.name}: ${fmt(s.you, 1)}% of ${fmtN(s.held)} graded` }, face(p, "fx-vs-face"), h("b", { text: fmt(s.you, 0) + "%" }), h("small", { "data-tone": s.you > c.you ? "low" : "good", text: (s.you > c.you ? "+" : "−") + fmt(Math.abs(s.you - c.you), 0) })))) : null));
      });
      chart.after(grid);
      trackFresh("marks", sid, evals.map((e) => e.k), (fresh, ack) => {
        ackMarks = ack;
        burn(evals.filter((e) => fresh.has(e.k)), all, grid, courses.map((c) => c.code || c.name), ack);
      });
      $$("td.ObtMarks, td.GrandTotal, td.AverageMarks, td.MinMarks, td.MaxMarks, td.weightage, td.StdDev, td[class*='totalCol']", portlet).forEach((td) => td.classList.add("fx-num"));
    },

    transcript() {
      const head = pageHead("Transcript");
      const metaP = $$(".m-portlet", content).find((p) => !$(".m-portlet__head", p) && pairs(p).length);
      const meta = metaP ? pairs(metaP) : [];
      if (metaP) metaP.classList.add("fx-hidden");
      const portlet = portletByTitle(/transcript/i);
      if (!portlet) { setSub(head, meta.map((p) => `${p.k} ${p.v}`).join(" · ")); return; }
      portlet.classList.add("fx-transcript");
      const blocks = $$(".m-section__content > .row > [class*='col-']", portlet).filter((b) => $("table", b));
      const grades = {}, credits = {}, trows = [];
      const sems = blocks.map((b) => {
        const hdr = $(".row", b), term = txt($("h5, h4", b)), table = $("table", b);
        const s = {}; for (const sp of $$("span", hdr || b)) { const m = txt(sp).match(/^([A-Za-z. ]+):\s*([\d.]+)$/); if (m) s[m[1].replace(/[^a-z]/gi, "").toLowerCase()] = parseFloat(m[2]); }
        if (hdr) hdr.classList.add("fx-hidden");
        const gi = colIndex(table, /^grade$/i), ci = colIndex(table, /^code$/i), cri = colIndex(table, /^(cr|crd|credit)/i);
        const ti = colIndex(table, /^type$/i);
        for (const tr of rowsOf(table)) { const k = ci >= 0 && tr.cells[ci] ? txt(tr.cells[ci]) : "", v = cri >= 0 && tr.cells[cri] ? num(txt(tr.cells[cri])) : NaN; if (k && isFinite(v)) credits[k] = v;
          if (k) trows.push({ code: k, cr: isFinite(v) ? v : 0, grade: gi >= 0 && tr.cells[gi] ? txt(tr.cells[gi]) : "", type: ti >= 0 && tr.cells[ti] ? txt(tr.cells[ti]) : "", term }); }
        let n = 0;
        for (const tr of rowsOf(table)) {
          const tds = tr.cells; n++;
          if (ci >= 0 && tds[ci]) tds[ci].classList.add("fx-code");
          const g = gi >= 0 && tds[gi]; if (!g) continue;
          const v = txt(g);
          if (/^[A-D][+-]?$|^F$/.test(v)) grades[v] = (grades[v] || 0) + 1;
          if (g.dataset.fxDone || !v) continue; g.dataset.fxDone = "1";
          const cls = /^I$/i.test(v) ? "prog" : /^F$/i.test(v) ? "fail" : "done";
          g.replaceChildren(h("span", { class: "fx-g " + cls, text: v, title: cls === "prog" ? "In progress" : "" }));
        }
        $$("tbody td.text-center", table).forEach((td) => td.classList.add("fx-num"));
        const inProgress = !(s.sgpa > 0);
        b.classList.add("fx-sem-col");
        fold(table, term, inProgress ? `In progress, ${n} courses` : `SGPA ${fmt(s.sgpa, 2)} · ${s.crernd ?? "–"} credits earned`);
        return { term, ...s, inProgress };
      });
      $$(".fx-transcript .fx-sem-col").forEach((c) => $(".fx-fold", c) && c.classList.add("fx-sem-col-folded"));
      const done = sems.filter((s) => !s.inProgress), last = done[done.length - 1];
      const cur = sems.find((x) => x.inProgress);
      saveStats((old) => ({ sems: done.map((x) => ({ term: x.term, sgpa: x.sgpa, cgpa: x.cgpa })), credits: Object.assign({}, old.credits, credits), rows: trows, currentTerm: cur ? cur.term : "",
        past: last ? { cgpa: last.cgpa, credits: last.cratt } : old.past }));
      setSub(head, last ? `${last.crernd ?? "–"} credits earned over ${done.length} semester${done.length === 1 ? "" : "s"}. ${meta.filter((p) => /roll|batch/i.test(p.k)).map((p) => `${p.k} ${p.v}`).join(" · ")}` : "No graded semester yet.");
      if (last) aside(head).append(ring((100 * last.cgpa) / 4, { size: 104, stroke: 9, label: fmt(last.cgpa, 2), sub: "CGPA" }));
      const row = h("div", { class: "fx-split", "data-fx-own": "" });
      let chartBody = null;
      if (done.length >= 2) { chartBody = h("div", { class: "fx-card-body" }); row.append(card("CGPA over time", legend([["fx-l-ok", "CGPA"], ["fx-l-dash", "SGPA"]]), chartBody, "fx-glow")); }
      const ORDER = ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "F"];
      const present = ORDER.filter((g) => grades[g]);
      if (present.length) {
        // Grade mix as a donut: one hue per letter (A green, B blue, C amber, D orange, F red), lighter for +, deeper for -.
        const HUE = { A: "var(--cat-5)", B: "var(--cat-1)", C: "var(--cat-3)", D: "var(--cat-9)", F: "var(--danger)" };
        const shade = (g) => { const base = HUE[g[0]] || "var(--text-muted)"; return g[1] === "+" ? `color-mix(in oklab, ${base}, white 28%)` : g[1] === "-" ? `color-mix(in oklab, ${base}, black 28%)` : base; };
        const total = present.reduce((s, g) => s + grades[g], 0);
        const segs = present.map((g) => ({ value: grades[g], color: shade(g), label: g }));
        row.append(card("Grade mix", null, h("div", { class: "fx-card-body fx-donut-row" }, donut(segs, { size: 148, stroke: 16, label: total, sub: "courses" }),
          h("div", { class: "fx-donut-legend" }, present.map((g) => h("span", null, h("i", { style: { background: shade(g) } }), h("b", { text: g }), h("span", { text: String(grades[g]) }))))), "fx-glow"));
      }
      if (row.childElementCount) head.after(row);
      if (chartBody) chartBody.append(chart(done, chartBody.clientWidth - 36));
      // The portal's long MCA note moves under the semesters, set small.
      $$(".m-alert, .alert", content).filter((a) => /modified class average|MCA/i.test(txt(a))).forEach((a) => { a.classList.add("fx-quiet-note"); portlet.after(a); });
    },

    studyplan() {
      const head = pageHead("Study plan");
      const portlet = $$(".m-portlet", content).find((p) => $("table", p));
      if (!portlet) return;
      portlet.classList.add("fx-studyplan");
      const now = termNow().toLowerCase();
      const sems = [], planCredits = {};
      for (const col of $$(".m-section__content > .row > [class*='col-']", portlet).filter((c) => $("table", c))) {
        const t = $("table", col), h4 = $("h4", col);
        const ci = colIndex(t, /crd|credit/i), ti = colIndex(t, /type/i), ki = colIndex(t, /code/i);
        let cr = 0, n = 0;
        for (const tr of rowsOf(t)) {
          const tds = tr.cells; n++;
          if (ci >= 0 && tds[ci]) { const v = num(txt(tds[ci])); if (isFinite(v)) { cr += v; if (ki >= 0 && tds[ki]) planCredits[txt(tds[ki])] = v; } tds[ci].classList.add("fx-num"); }
          if (ki >= 0 && tds[ki]) tds[ki].classList.add("fx-code");
          if (ti >= 0 && tds[ti] && !tds[ti].dataset.fxDone) { tds[ti].dataset.fxDone = "1"; const v = txt(tds[ti]); if (v && !/^core$/i.test(v)) tds[ti].replaceChildren(h("span", { class: "fx-tag", text: v })); else tds[ti].style.color = "var(--text-muted)"; }
        }
        const term = txt($("small", h4)).replace(/[()]/g, ""), label = txt(h4).replace(/\(.*\)/, "").trim();
        const current = term.toLowerCase() === now;
        if (h4) h4.classList.add("fx-hidden");
        const det = fold(t, `${label}${term ? " · " + term : ""}`, `${cr} credits, ${n} courses`, current);
        if (current) det.classList.add("fx-current");
        col.classList.add("fx-sem-col");
        sems.push({ label, term, cr, current, det });
      }
      saveStats((old) => ({ credits: Object.assign({}, planCredits, old.credits) }));
      const ci = sems.findIndex((s) => s.current);
      const total = sems.reduce((s, x) => s + x.cr, 0);
      setSub(head, `${sems.length} semesters, ${total} credits${ci >= 0 ? `. You are in semester ${ci + 1}, ${sems[ci].term}.` : "."}`);
      if (sems.length) aside(head).append(ring(ci >= 0 ? (100 * (ci + 1)) / sems.length : 0, { size: 104, stroke: 9, label: ci >= 0 ? `${ci + 1}/${sems.length}` : `${sems.length}`, sub: "semesters" }));
      if (sems.length < 2) return;
      // Credits climbing toward the degree total: solid up to this semester, dashed for the plan ahead.
      const cum = []; sems.reduce((a, s) => (cum.push(a + s.cr), a + s.cr), 0);
      const lab = ["Start", ...sems.map((s, i) => `S${i + 1}`)], vals = [0, ...cum], at = ci >= 0 ? ci + 1 : 0;
      const body = h("div", { class: "fx-card-body" });
      const c = card("Credits toward your degree", legend([["fx-l-ok", "Through this semester"], ["fx-l-dash", "Planned"]]), body, "fx-glow");
      head.after(c);
      const step = total > 100 ? 40 : 20, ticks = []; for (let v = 0; v <= total + step - 1; v += step) ticks.push(Math.min(v, Math.ceil(total / step) * step));
      body.append(lineChart({ width: body.clientWidth - 36, height: 200, labels: lab, lo: 0, hi: Math.ceil(total / step) * step, ticks, marker: ci >= 0 ? at : null, aria: "Cumulative credits by semester",
        series: [{ values: vals.map((v, i) => (i >= at ? v : null)), cls: "soft", dash: true, dots: false },
          { values: vals.map((v, i) => (i <= at ? v : null)), area: true, dots: true, labels: (v, i) => (i === at && i > 0 ? `${v} of ${total}` : "") }] }));
      const chips = h("div", { class: "fx-sem-chips" }, sems.map((s, i) => h("button", { type: "button", class: "fx-sem-chip " + (ci < 0 ? "" : i < ci ? "past" : i === ci ? "now" : "todo"), title: `${s.label} · ${s.term}`, onclick: () => openFold(s.det) },
        h("b", { text: `S${i + 1}` }), h("span", { text: `${s.cr} cr` }))));
      body.append(chips);
    },

    gradereport() {
      const head = pageHead("Grade report");
      const portlet = portletByTitle(/grade report/i) || $$(".m-portlet", content)[0];
      const slot = h("div", { "data-fx-own": "" });
      head.after(slot);
      let folded = null, lastKey = "";
      const update = () => {
        const cols = $$("#TranscriptDivision table.tbl23", content);
        if (!cols.length) return;
        decorateGrades();
        if (portlet && !folded) { portlet.classList.add("fx-gr-grid"); folded = fold(portlet, "Semester tables", "Every course with its grade"); }
        const sems = cols.map((t23) => {
          const wrap = t23.parentElement, ths = $$("th", t23);
          const courses = $$("tbody tr", wrap).map((tr) => ({ name: txt(tr.cells[0]), cell: $("td[id^='Crs_']", tr) })).filter((x) => x.cell && x.name)
            .map((x) => { const g = $(".fx-g", x.cell); const st = g ? (g.classList.contains("prog") ? "prog" : g.classList.contains("todo") ? "todo" : g.classList.contains("fail") ? "fail" : "done") : "todo"; return { ...x, st, grade: g ? txt(g) : "" }; });
          return { name: txt(ths[0]), term: txt(ths[2]), courses };
        });
        const key = sems.map((s) => s.courses.map((c) => c.st + c.grade).join()).join("|");
        if (key === lastKey) return; // same data: don't rebuild (and re-animate) the map
        lastKey = key;
        const n = { done: 0, prog: 0, todo: 0 };
        sems.forEach((s) => s.courses.forEach((c) => (n[c.st === "fail" ? "done" : c.st]++)));
        const all = n.done + n.prog + n.todo || 1;
        setSub(head, `${n.done} of ${all} courses done, ${n.prog} in progress, ${n.todo} to go.`);
        const a = aside(head); a.replaceChildren(ring((100 * n.done) / all, { size: 104, stroke: 9, label: fmt((100 * n.done) / all, 0) + "%", sub: "complete" }));
        const map = h("div", { class: "fx-degmap" }, sems.map((s, i) => h("div", { class: "fx-degcol fx-rise", style: { "--i": i } },
          h("div", { class: "fx-degcol-head" }, h("span", { text: `S${i + 1}` }), h("span", { class: "fx-degcol-term", text: s.term })),
          h("div", { class: "fx-degcol-tiles" }, s.courses.map((c, k) => h("span", { style: { "--d": i * 70 + k * 30 + "ms" }, class: "fx-tile-g " + c.st, title: `${c.name}${c.grade ? ": " + c.grade : c.st === "prog" ? ": in progress" : ": not taken yet"}`, text: c.st === "done" || c.st === "fail" ? c.grade : "" }))))));
        slot.replaceChildren(card("Degree map", legend([["fx-l-done", "Done"], ["fx-l-ok", "In progress"], ["fx-l-todo", "To take"]]), h("div", { class: "fx-card-body" }, map), "fx-glow"));
      };
      update(); LATE.push(update);
    },

    challan() {
      const head = pageHead("Fee challan");
      const portlet = $$(".m-portlet", content).find((p) => $("table", p));
      if (!portlet) return;
      portlet.classList.add("fx-challan");
      const inner = $$("table", portlet).find((t) => !t.querySelector("table") && colIndex(t, /amount/i) >= 0);
      const rows = [];
      if (inner) {
        const idx = { amount: colIndex(inner, /amount/i), gen: colIndex(inner, /generated/i), due: colIndex(inner, /due/i), status: colIndex(inner, /status/i) };
        for (const tr of rowsOf(inner)) {
          const tds = Array.from(tr.cells); const g = (k) => (idx[k] >= 0 && tds[idx[k]] ? txt(tds[idx[k]]) : "");
          rows.push({ amount: num(g("amount")), gen: g("gen"), due: g("due"), status: g("status") });
          if (idx.amount >= 0 && tds[idx.amount]) tds[idx.amount].classList.add("fx-num");
        }
        const wrap = h("div", { class: "fx-scroll-x", "data-fx-own": "" }); inner.before(wrap); wrap.append(inner);
      }
      const howCell = $$(".m-section__content > table > tbody > tr > td", portlet).find((td) => /kuickpay|paid using|bank/i.test(txt(td)) && !td.querySelector("table"));
      if (howCell && !howCell.dataset.fxDone) {
        howCell.dataset.fxDone = "1";
        const kids = Array.from(howCell.childNodes); const wrap = h("div"); kids.forEach((k) => wrap.append(k));
        howCell.removeAttribute("style"); howCell.append(wrap);
        fold(wrap, "How to pay", "Kuickpay, internet banking, or a bank branch").classList.add("fx-howto-fold");
        wrap.classList.add("fx-howto");
      }
      const latest = rows[0];
      if (!latest) return;
      const paid = /paid/i.test(latest.status) && !/unpaid/i.test(latest.status);
      const gen = parseDates(latest.gen)[0], due = parseDates(latest.due)[0], t0 = today();
      const left = due ? days(t0, due) : NaN;
      setSub(head, paid ? `Your latest challan of Rs ${fmt(latest.amount)} is paid.` : `Rs ${fmt(latest.amount)} ${isFinite(left) ? (left < 0 ? `was due ${-left} days ago` : left === 0 ? "is due today" : `is due in ${left} days`) : "is due"}.`);
      aside(head).append(ring(paid ? 100 : due && gen ? clamp((100 * days(gen, t0)) / Math.max(1, days(gen, due))) : 0, { size: 104, stroke: 9, tone: paid ? "good" : left < 0 ? "low" : "mid", label: paid ? "Paid" : isFinite(left) ? (left < 0 ? "Late" : `${left}d`) : "Due", sub: paid ? "settled" : "to due date" }));
      if (gen && due) {
        const st = steps([
          { label: "Generated", sub: shortDate(gen), state: "done" },
          { label: "Due", sub: shortDate(due), state: paid || left < 0 ? "done" : "now" },
          paid ? { label: "Paid", sub: "Settled", state: "done" } : { label: left < 0 ? "Overdue" : "Not paid yet", sub: left < 0 ? `${-left} days late` : `${left} days left`, state: left < 0 ? "late" : "todo" },
        ], paid || left < 0 ? 2 : clamp(days(gen, t0) / Math.max(1, days(gen, due)), 0, 1));
        head.after(card(`Rs ${fmt(latest.amount)}`, h("span", { class: "fx-status " + (paid ? "success" : left < 0 ? "danger" : "warning"), text: latest.status || "Unpaid" }), h("div", { class: "fx-card-body" }, st), "fx-glow"));
      }
      $$("td.fx-num", portlet).forEach((td) => { const v = num(txt(td)); if (isFinite(v) && /rs/i.test(txt(td)) && !td.children.length && !td.dataset.fxRs) { td.dataset.fxRs = "1"; td.textContent = `Rs ${fmt(v)}`; } });
    },

    fees() {
      const head = pageHead("Fee details");
      let done = false;
      const run = () => {
        const box = $("#sample_StdFeeDetail");
        if (done || !box || !$("[id^='rowStdDetailHeader_']", box)) return;
        done = true;
        box.classList.add("fx-fee-rows");
        const labels = $$("[id^='rowStdDetailHeaderRow_'] b", box).map((b) => txt(b).toLowerCase());
        const sem = $$("[id^='rowStdDetailHeader_']", box).filter((r) => /^rowStdDetailHeader_\d+$/.test(r.id)).map((r) => {
          const vals = $$(".col-lg-1 p", r).map((p) => num(txt(p)));
          const o = { term: txt($("label", r)) }; labels.forEach((l, i) => (o[l] = vals[i]));
          return o;
        });
        $$("[id^='BtnhideshowInternal']", box).forEach((b) => { b.setAttribute("aria-label", "Show breakdown"); b.classList.add("fx-expander"); });
        if (!sem.length) return;
        const sum = (k) => sem.reduce((s, x) => s + (isFinite(x[k]) ? x[k] : 0), 0);
        const due = sum("due"), paid = sum("collection"), bal = sum("balance");
        aside(head).append(ring(due ? (100 * paid) / due : 100, { size: 104, stroke: 9, tone: bal > 0 ? "mid" : "good", label: fmt(due ? (100 * paid) / due : 100, 0) + "%", sub: "paid" }));
        const max = Math.max(...sem.map((s) => s.due || 0), 1);
        head.after(card("By semester", null,
          vbars(sem.slice().reverse().map((s) => ({ label: s.term, value: (100 * (s.due || 0)) / max, text: `Rs ${fmt((s.due || 0) / 1000, 0)}k`, tone: (s.balance || 0) > 0 ? "mid" : "good", title: `${s.term}: Rs ${fmt(s.due)} due, Rs ${fmt(s.collection)} paid` })))));
      };
      run(); LATE.push(run);
    },

    plo() {
      const head = pageHead("PLO report", null, true);
      const check = () => {
        const real = Array.from(content.children).filter((c) => !c.hasAttribute("data-fx-own") && c.offsetHeight > 0);
        let empty = $(".fx-empty", content);
        if (!real.length && !empty) {
          empty = h("div", { class: "fx-empty fx-rise", "data-fx-own": "" },
            h("div", { class: "fx-empty-title", text: "No attainment report yet" }),
            h("div", { class: "fx-empty-text", text: "Your CLO and PLO attainment appears here once the portal publishes it for your courses." }),
            (() => { const n = nav.find((x) => x.key === "marks"); return n ? h("a", { class: "btn btn-primary", href: n.href }, "View marks") : null; })());
          head.after(empty);
        } else if (real.length && empty) empty.remove();
        setSub(head, real.length ? "Course and program learning outcome attainment." : "Nothing published for you yet.");
      };
      check(); LATE.push(check);
    },

    registration() {
      const closed = $$(".alert-danger, .alert", content).find((a) => /not active|closed|not open/i.test(txt(a)));
      const hasForm = $$("table, input[type=checkbox]", content).length > 0;
      const head = pageHead("Course registration", null, closed && !hasForm);
      const instBtn = $$("button, .btn", content).find((b) => /instruction/i.test(txt(b)));
      if (closed && !hasForm) {
        closed.classList.add("fx-hidden");
        if (instBtn) instBtn.closest(".row")?.classList.add("fx-hidden");
        const cal = nav.find((x) => x.key === "home");
        head.after(h("div", { class: "fx-empty fx-rise", "data-fx-own": "" },
          h("div", { class: "fx-empty-title", text: "Registration is closed" }),
          h("div", { class: "fx-empty-text", text: `${txt(closed).replace(/\.$/, "")}. Registration dates are in the academic calendar on Home.` }),
          h("div", { style: { display: "flex", gap: "8px", justifyContent: "center" } },
            instBtn ? h("button", { class: "btn btn-primary", type: "button", onclick: () => instBtn.click() }, "Read instructions") : null,
            cal ? h("a", { class: "btn", href: cal.href }, "Open calendar") : null)));
        setSub(head, "Pick courses for next semester when registration opens.");
      } else setSub(head, "Previous and missed courses are required. Labs drop together with their course.");
    },

    feedback() {
      const head = pageHead("Course feedback", "Give feedback for each course when the window opens.");
      const t = $$("table", content).find((x) => colIndex(x, /^status$/i) >= 0);
      if (!t) return;
      const si = colIndex(t, /^status$/i), rows = rowsOf(t).filter((r) => r.cells[si] && txt(r.cells[si])), sub = rows.filter((r) => /submitted|done|complete/i.test(txt(r.cells[si]))).length;
      if (rows.length) { aside(head).append(ring((100 * sub) / rows.length, { size: 104, stroke: 9, tone: sub === rows.length ? "good" : "ok", label: `${sub}/${rows.length}`, sub: "submitted" })); setSub(head, sub === rows.length ? "Feedback is in for every course." : `${rows.length - sub} course${rows.length - sub === 1 ? "" : "s"} still need feedback.`); }
    },
    retake() {
      const head = pageHead("Retake exam", "Apply for every course you need in one request. You can only submit once.");
      const t = $$("table", content).find((x) => colIndex(x, /^status$/i) >= 0);
      if (!t) return;
      // The three notes (file size, appeals, one submission) fold away; their button stays inside.
      const notes = $$(".m-alert, .alert", content).find((a) => /note\s*1/i.test(txt(a)) && !a.closest(".fx-fold"));
      if (notes) fold(notes, "Before you apply", "File size, appeals, and one submission").classList.add("fx-notes-fold");
      const si = colIndex(t, /^status$/i), rows = rowsOf(t).filter((r) => r.cells[si] && txt(r.cells[si])), applied = rows.filter((r) => !/not applied/i.test(txt(r.cells[si])) && txt(r.cells[si])).length;
      aside(head).append(ring(rows.length ? (100 * applied) / rows.length : 0, { size: 104, stroke: 9, label: `${applied}/${rows.length}`, sub: "applied" }));
    },
    withdraw() {
      const head = pageHead("Course withdraw", "Select courses, then start a request. Labs withdraw with their course.");
      const t = $$("table", content).find((x) => colIndex(x, /course/i) >= 0);
      if (t) {
        const rows = rowsOf(t).filter((r) => r.cells.length > 3 && txt(r.cells[1])), cri = colIndex(t, /credit/i);
        const cr = cri >= 0 ? rows.reduce((s, r) => s + (num(txt(r.cells[cri])) || 0), 0) : 0;
        aside(head).append(h("div", { class: "fx-bigstats" }, bigStat(rows.length, "courses"), cr ? bigStat(cr, "credits") : null));
      }
    },
    gradechange() {
      const t = $$("table", content).find((x) => colIndex(x, /grade/i) >= 0);
      const rows = t ? rowsOf(t).filter((r) => r.cells.length > 2 && txt(r)) : [];
      if (!t || rows.length) { pageHead("Grade change", "Requests open for two weeks after grades are approved."); return; }
      // No eligible courses: one calm empty state instead of a note plus a table of headers.
      const head = pageHead("Grade change", "Ask for a review of an approved grade.", true);
      const port = t.closest(".m-portlet"); if (port) port.classList.add("fx-hidden");
      $$(".m-alert, .alert", content).filter((a) => /two weeks|grade change/i.test(txt(a)) && !a.querySelector("input, select, a[href]:not([href='#'])")).forEach((a) => a.classList.add("fx-hidden"));
      const tr = nav.find((x) => x.key === "transcript");
      head.after(h("div", { class: "fx-empty fx-rise", "data-fx-own": "" },
        h("div", { class: "fx-empty-title", text: "No grades to change" }),
        h("div", { class: "fx-empty-text", text: "None of your courses are open for a grade change. Requests open for two weeks after grades are approved." }),
        tr ? h("a", { class: "btn btn-primary", href: tr.href }, "View transcript") : null));
    },
    password() { pageHead("Change password"); },
  };

  /* ---------------------------------------------------------------- Generic decorators (run on load and when the portal adds content) */
  const LATE = [];
  function decorateGrades() {
    for (const td of $$("td[id^='Crs_'], td[id^='lab_']", content)) {
      if (td.dataset.fxDone) continue;
      const v = txt(td);
      if (!v) continue;
      td.dataset.fxDone = "1";
      const cls = /^I$/i.test(v) ? "prog" : v === "-" ? "todo" : /^F$/i.test(v) ? "fail" : "done";
      td.replaceChildren(h("span", { class: "fx-g " + cls, text: v === "-" ? "" : v, title: { prog: "In progress", todo: "Not taken yet", fail: "Failed", done: "" }[cls] }));
      td.removeAttribute("style");
    }
    for (const td of $$("#TranscriptDivision td.text-left[style]", content)) {
      if (/200\s*230\s*255|rgb\(200/i.test(td.getAttribute("style"))) td.classList.add("fx-elective-name");
    }
  }
  const STATUS = [
    [/not\s+applied|not\s+submitted|not\s+started/i, ""],
    [/submitted|approved|accepted|paid|posted|registered|complete|success/i, "success"],
    [/rejected|declined|failed|unpaid|overdue|cancel/i, "danger"],
    [/pending|process|applied|review|waiting/i, "warning"],
  ];
  function decorate() {
    for (const table of $$("table", content)) {
      if (table.closest("[data-fx-own]") && !table.closest(".fx-disclosure, .fx-sem-block, .fx-scroll-x")) continue;
      if (table.querySelector("table")) continue; // layout table, not data
      const si = colIndex(table, /^status$/i), ni = colIndex(table, /^s\.?\s?no\.?$/i), ki = colIndex(table, /^code$/i), cri = colIndex(table, /^credits?$|^crdhrs$/i);
      // Per row, not per table: the portal fills some tables (fee payments) after load.
      if (ni >= 0) for (const tr of table.rows) { if (tr.dataset.fxSno) continue; tr.dataset.fxSno = "1"; const c = tr.cells[ni]; if (c && tr.cells.length > 2 && c.colSpan === 1) c.classList.add("fx-hidden"); }
      if (!table.dataset.fxNw) {
        table.dataset.fxNw = "1";
        const rows = rowsOf(table), cols = headOf(table).length;
        for (let i = 0; i < cols; i++) {
          const vals = rows.map((r) => r.cells[i]).filter(Boolean);
          if (vals.length && vals.every((c) => txt(c).length <= 14)) vals.forEach((c) => c.classList.add("fx-nw"));
        }
      }
      for (const tr of rowsOf(table)) {
        const tds = tr.cells;
        if (ki >= 0 && tds[ki] && !$("a", tds[ki])) tds[ki].classList.add("fx-code");
        if (cri >= 0 && tds[cri]) tds[cri].classList.add("fx-num");
        const sc = si >= 0 && tds[si];
        if (sc && !sc.dataset.fxDone && txt(sc) && !sc.querySelector("input, select, button, a")) {
          sc.dataset.fxDone = "1";
          const v = txt(sc); const tone = (STATUS.find(([re]) => re.test(v)) || [, ""])[1];
          sc.replaceChildren(h("span", { class: "fx-status " + tone, text: v }));
        }
      }
    }
    for (const a of $$(".alert, .m-alert", content)) {
      if (a.dataset.fxTone) continue;
      const t = txt(a);
      a.dataset.fxTone = "1";
      const ic = $(".m-alert__icon", a);
      if (ic && !ic.querySelector("svg")) ic.append(icon("info"));
      if (/sorry|not active|closed|alert!/i.test(t) || a.classList.contains("alert-warning")) a.classList.add("fx-tone-warning");
      else if (a.classList.contains("alert-danger")) a.classList.add("fx-tone-danger");
    }
    // One main button per card (APE rule B2): later blue buttons become secondary.
    const MAIN = ".btn-primary, .btn-brand, .btn-info, .btn-success";
    for (const body of $$(".m-portlet__body", content)) {
      const mains = $$(MAIN, body).filter((b) => !b.closest("table, .modal, [data-fx-own]") && !/^BtnhideshowInternal/.test(b.id));
      mains.slice(1).forEach((b) => b.classList.add("fx-secondary"));
    }
    // Side-by-side blue buttons in one cell or row (e.g. withdraw: request + download form): keep the first.
    const groups = new Map();
    for (const b of $$(MAIN, content)) { if (b.closest("[data-fx-own], .modal") || /^BtnhideshowInternal/.test(b.id)) continue; const k = b.parentElement; groups.set(k, [...(groups.get(k) || []), b]); }
    for (const [parent, list] of groups) if (list.length > 1) { list.slice(1).forEach((b) => b.classList.add("fx-secondary")); parent.classList.add("fx-btn-group");
      // A button cell at the end of a table row spans the row, so it never sets a column's width.
      if (parent.tagName === "TD") { const row = parent.parentElement; [...row.cells].forEach((c) => { if (c !== parent && !c.textContent.trim() && !c.querySelector("input, select, a, button")) c.classList.add("fx-hidden"); }); const cols = Math.max(...[...(parent.closest("table")?.rows || [])].map((r) => r.cells.length)); if ([...row.cells].every((c) => c === parent || c.classList.contains("fx-hidden")) && cols > 1) { parent.dataset.fxSpan = parent.colSpan; parent.colSpan = cols; } } }
    // Wide tables scroll inside their card instead of the page.
    for (const t of $$(".m-portlet__body table, .modal-body table", content)) {
      if (t.closest(".fx-scroll-x, .fx-sem-block, #TranscriptDivision") || t.parentElement.classList.contains("fx-scroll-x")) continue;
      if (t.querySelector("table")) continue;
      const w = h("div", { class: "fx-scroll-x" }); t.before(w); w.append(t);
    }
  }

  function watch() {
    let timer = 0;
    const obs = new MutationObserver((muts) => {
      if (savedView) return; // a saved copy is on screen: nothing to decorate or record
      if (muts.every((m) => Array.from(m.addedNodes).every((n) => n.nodeType !== 1 || n.closest?.("[data-fx-own]") || n.classList?.contains("fx-scroll-x")))) return;
      clearTimeout(timer);
      timer = setTimeout(() => { try { decorate(); LATE.forEach((f) => f()); } catch (e) { console.warn("[Flex+]", e); } }, 120);
    });
    obs.observe(content, { childList: true, subtree: true });
    window.addEventListener("load", () => setTimeout(() => { try { decorate(); LATE.forEach((f) => f()); } catch {} }, 300), { once: true });
  }


  /* ---------------------------------------------------------------- Loading: saved copies while Flex is slow
     When you open a portal page, Flex can take seconds to answer. Flex+ keeps a copy of each page you view (on this
     device, gzip in chrome.storage.local, CNIC/phone/email blanked) and, while the next page loads, offers that copy.
     Loop safety: Flex+ never reloads or navigates on its own here. The copy is only painted into the page you are
     leaving; the browser's own pending navigation replaces it when Flex answers. A copy is never saved from a copy. */
  const PAGE_MAX = 16, PAGE_BYTES = 4e6;
  let savedView = null, navPend = null, navUi = null, snapAt = 0;
  const BLUE_PAL = [null, "06123a", "0a1c5c", "0e287c", "12359c", "1744bb", "1e56d6", "2a6cec", "3d85f8", "58a0ff", "7bb8ff", "a5d1ff", "d3e9ff"].map((c) => c && [0, 2, 4].map((j) => parseInt(c.slice(j, j + 2), 16)));
  const navPaths = () => new Set(nav.map((n) => { try { return new URL(n.href, location.href).pathname.toLowerCase().replace(/\/+$/, ""); } catch { return ""; } }));
  // Only data pages you reach from the menu get a copy, keyed by account, page and query (semester).
  function pageKey(href) {
    let u; try { u = new URL(href, location.href); } catch { return ""; }
    if (u.origin !== location.origin || !me || !SAFE.test(u.pathname)) return "";
    const r = routeOf(u.pathname), path = u.pathname.toLowerCase().replace(/\/+$/, "");
    if (!r || (r[0] !== "home" && !navPaths().has(path))) return "";
    const q = [...u.searchParams].map(([k, v]) => [k.toLowerCase(), v]).sort().map(([k, v]) => `${k}=${v}`).join("&");
    return `${me}|${r[0]}|${q}`;
  }
  const pageIdx = () => DB.fxPageIdx || {};
  // The best copy for a link: the same query, else (a link with no query, like the menu's) the newest of that page.
  function copyFor(href) {
    const key = pageKey(href); if (!key) return null;
    const idx = pageIdx(); if (idx[key]) return { key, ...idx[key] };
    if (!key.endsWith("|")) return null;
    const pre = key.slice(0, key.lastIndexOf("|") + 1);
    const best = Object.entries(idx).filter(([k]) => k.startsWith(pre)).sort((a, b) => b[1].at - a[1].at)[0];
    return best ? { key: best[0], ...best[1] } : null;
  }
  async function gzip(str) {
    const buf = new Uint8Array(await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
    let out = ""; for (let i = 0; i < buf.length; i += 0x8000) out += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(out);
  }
  const gunzip = (b64) => new Response(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  const hashStr = (str) => { let x = 2166136261; for (let i = 0; i < str.length; i += 7) x = Math.imul(x ^ str.charCodeAt(i), 16777619); return (x >>> 0).toString(36) + str.length.toString(36); };
  // Personal numbers never go into a copy.
  const scrub = (html) => html.replace(/\b\d{5}-?\d{7}-?\d\b/g, "•••••").replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "•••@•••").replace(/(\+92[-\s]?|\b0)3\d{2}[-\s]?\d{7}\b/g, "••••");
  function strip(rootEl) {
    rootEl.querySelectorAll("script, noscript, iframe, object, embed, link, meta, base, template, input[type=hidden], #fx-gpa, .fx-hidden, .fx-saved-chip").forEach((n) => n.remove());
    for (const el of rootEl.querySelectorAll("*")) for (const a of [...el.attributes]) {
      if (/^on/i.test(a.name) || (/^(href|src|action|formaction|xlink:href)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name);
    }
  }
  async function snapshot(force) {
    if (!alive() || savedView || !content || !root.classList.contains("fx") || !me || document.prerendering) return;
    const key = pageKey(location.href); if (!key) return;
    if (!force && Date.now() - snapAt < 2000) return; snapAt = Date.now();
    try {
      const clone = content.cloneNode(true), live = $$("canvas", content);
      $$("canvas", clone).forEach((c, i) => { try { c.replaceWith(h("img", { class: c.getAttribute("class") || "", src: live[i].toDataURL(), alt: "" })); } catch { c.remove(); } });
      strip(clone);
      const html = scrub(clone.innerHTML), sig = hashStr(html), idx = Object.assign({}, pageIdx()), old = idx[key];
      if (old && old.sig === sig) { idx[key] = { ...old, at: Date.now() }; dbSet({ fxPageIdx: idx }); return; }
      const data = await gzip(html);
      if (savedView) return;
      idx[key] = { at: Date.now(), n: data.length, sig, t: document.title.replace(/ · Flex\+$/, "") };
      // Oldest copies go first once there are too many or they take too much room.
      const order = Object.entries(idx).sort((a, b) => b[1].at - a[1].at), drop = [];
      let total = 0; order.forEach(([k, v], i) => { total += v.n || 0; if (i >= PAGE_MAX || total > PAGE_BYTES) { drop.push(k); delete idx[k]; } });
      chrome.storage.local.set({ ["fxPage:" + key]: data });
      if (drop.length) chrome.storage.local.remove(drop.map((k) => "fxPage:" + k));
      dbSet({ fxPageIdx: idx });
    } catch (e) { console.warn("[Flex+] page copy", e); }
  }
  const navLabel = (href) => { const r = routeOf(pathOf(href)); return r ? r[2] : "page"; };
  // The page that loaded after a saved copy says so once, then forgets.
  function sayFresh() {
    let was = null; try { was = JSON.parse(sessionStorage.getItem("fxFromCopy") || "null"); sessionStorage.removeItem("fxFromCopy"); } catch {}
    if (!was || Date.now() - was.at > 180000 || was.route !== page) return;
    const slot = $(".fx-banner-text", content); if (!slot) return;
    const chip = h("span", { class: "fx-saved-chip fx-saved-fresh" }, icon("check"), h("span", { text: "Up to date" })), row = h("div", { class: "fx-saved-row", "data-fx-own": "" }, chip);
    slot.append(row); setTimeout(() => chip.classList.add("fx-out"), 2600); setTimeout(() => row.remove(), 3200);
  }

  function watchNav() {
    sayFresh();
    setTimeout(() => (window.requestIdleCallback || setTimeout)(() => snapshot(true)), 4000);
    document.addEventListener("visibilitychange", () => {
      if (!alive()) { // Flex+ updated and reloaded: this tab still runs the old copy, so a read-only page reloads once when seen
        if (document.visibilityState === "visible" && SAFE.test(location.pathname) && !savedView) location.reload();
        return;
      }
      if (document.visibilityState === "hidden") snapshot();
    });
    window.addEventListener("pageshow", (e) => { if (e.persisted) { navDone(); restoreView(); } });
    const N = window.navigation; if (!N || !N.addEventListener) return;
    N.addEventListener("navigate", (e) => {
      if (e.hashChange || (e.destination && e.destination.sameDocument) || typeof e.downloadRequest === "string" || e.formData) return;
      let u; try { u = new URL(e.destination.url); } catch { return; }
      if (u.origin !== location.origin) return;
      snapshot(true);
      const r = routeOf(u.pathname), path = u.pathname.toLowerCase().replace(/\/+$/, "");
      if (!r || (r[0] !== "home" && !navPaths().has(path))) return; // a download or an action: the portal's own loader
      navStart(u.href, e.navigationType);
    });
  }

  function navStart(href, type) {
    navDone(true);
    const p = { href, type, t0: performance.now(), copy: type === "reload" ? null : copyFor(href) };
    navPend = p; root.classList.add("fx-navving");
    p.timer = setTimeout(() => navPend === p && showLoader(p), 320);
  }
  function navDone(keepView) {
    if (navPend) clearTimeout(navPend.timer);
    navPend = null; root.classList.remove("fx-navving");
    if (navUi) { navUi.stop(); navUi = null; }
    if (!keepView) setChip(null);
  }

  function showLoader(p) {
    const copy = p.copy;
    const viewBtn = copy ? h("button", { type: "button", class: "fx-nav-view", title: `Saved ${ago(copy.at)} (V)`, onclick: () => viewCopy(p) },
      h("span", { class: "fx-saved-tile" }, pixelFire("fx-dock-fire", 14, 14, 1, 0.3, BLUE_PAL)), h("span", { text: "View saved copy" })) : null;
    const stopBtn = h("button", { type: "button", class: "fx-nav-x", "aria-label": "Stop loading", title: "Stop (Esc)", onclick: () => navStop() }, icon("close"));
    const card = h("div", { class: "fx-nav-card", role: "status", "aria-label": "Loading" },
      h("span", { class: "fx-nav-spin", "aria-hidden": "true" }), viewBtn, stopBtn);
    const box = h("div", { id: "fx-nav", "data-fx-own": "" }, card);
    document.body.append(box);
    const key = (e) => {
      if (e.target.closest && e.target.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "Escape") { e.preventDefault(); navStop(); }
      else if ((e.key === "v" || e.key === "V") && copy && !box.classList.contains("fx-nav-min")) { e.preventDefault(); viewCopy(p); }
    };
    document.addEventListener("keydown", key, true);
    navUi = { box, card, stop() { document.removeEventListener("keydown", key, true); box.remove(); } };
    requestAnimationFrame(() => box.classList.add("fx-in"));
  }

  // The browser keeps loading; this only stops waiting and puts the page you were on back.
  function navStop() {
    try { window.stop(); } catch {}
    const ov = $("#overlay23"); if (ov) ov.style.display = "none";
    try { sessionStorage.removeItem("fxFromCopy"); } catch {}
    navDone(); restoreView();
  }

  async function viewCopy(p) {
    if (navPend !== p || !p.copy) return;
    let html = "";
    try { const r = await chrome.storage.local.get("fxPage:" + p.copy.key); html = r && r["fxPage:" + p.copy.key] ? await gunzip(r["fxPage:" + p.copy.key]) : ""; } catch {}
    if (navPend !== p) return;   // Flex answered, or you went somewhere else
    if (!html) { const b = $(".fx-pill-primary", navUi && navUi.card); if (b) { b.disabled = true; b.replaceChildren(h("span", { text: "No saved copy" })); } return; }
    const doc = new DOMParser().parseFromString(`<div id="fx-copy">${html}</div>`, "text/html"), body = doc.getElementById("fx-copy");
    strip(body);
    if (gpaOpen()) closeGpa(true);
    if (!savedView) savedView = { nodes: [...content.childNodes], y: scrollY, title: document.title, page };
    content.replaceChildren(...[...body.childNodes].map((n) => document.adoptNode(n)));
    page = (routeOf(pathOf(p.href)) || [])[0] || page;
    document.title = `${navLabel(p.href)} · saved copy`;
    buildDock(dockUser); blueDock();
    window.scrollTo(0, 0);
    setChip(p);
    try { sessionStorage.setItem("fxFromCopy", JSON.stringify({ route: page, at: Date.now() })); } catch {}
    if (navUi) navUi.box.classList.add("fx-nav-min");
  }
  // The dock tile of the page on screen burns blue, the same fire as new marks but cold.
  function blueDock() {
    const item = $(`#fx-dock .fx-dock-item[data-key="${page}"]`), face = item && $(".fx-dock-face", item); if (!face) return;
    $(".fx-dock-fire", face)?.remove();
    item.classList.remove("fx-fire"); item.classList.add("fx-fire", "fx-fire-blue");
    face.prepend(pixelFire("fx-dock-fire", 14, 14, 1, 0.3, BLUE_PAL));
  }
  function restoreView() {
    if (!savedView) return;
    const v = savedView; savedView = null;
    content.replaceChildren(...v.nodes);
    page = v.page; document.title = v.title; buildDock(dockUser);
    window.scrollTo(0, v.y); setChip(null);
  }

  // The note beside the page title and the blue fire on the tab, while a saved copy is on screen.
  let chipEl = null, favTimer = 0, favLinks = null;
  function setChip(p) {
    if (chipEl) { (chipEl.closest(".fx-saved-row") || chipEl).remove(); chipEl = null; }
    clearInterval(favTimer); favTimer = 0;
    if (favLinks) { $("#fx-fav")?.remove(); favLinks.forEach((l) => l.setAttribute("rel", l.dataset.fxRel)); favLinks = null; }
    if (!p || !savedView) return;
    chipEl = h("span", { class: "fx-saved-chip", "data-fx-own": "", role: "status", title: `Saved ${ago(p.copy.at)}. The live page replaces it as soon as Flex answers (Esc stops loading).` },
      h("span", { class: "fx-saved-tile" }, pixelFire("fx-dock-fire", 14, 14, 1, 0.3, BLUE_PAL)), h("b", { text: "Saved copy" }), h("i", { class: "fx-saved-spin", "aria-label": "Loading the live page" }));
    // Its own line under the page title (and the semester picker beside it).
    const slot = $(".fx-banner-text", content);
    if (slot) slot.append(h("div", { class: "fx-saved-row", "data-fx-own": "" }, chipEl)); else content.prepend(chipEl);
    // Tab icon: a small blue fire, drawn into the favicon a few times a second.
    favLinks = $$("link[rel~='icon']"); favLinks.forEach((l) => { l.dataset.fxRel = l.getAttribute("rel"); l.setAttribute("rel", "fx-off"); });
    const link = h("link", { id: "fx-fav", rel: "icon", type: "image/png" }); document.head.append(link);
    const cv = document.createElement("canvas"); cv.width = cv.height = 32;
    const f = { W: 14, H: 14, buf: new Uint8Array(196), src: Float32Array.from({ length: 14 }, (_, x) => { const d = Math.abs(x - 6.5) / (6.5 + 0.5); return Math.max(0, 1 - d * d); }), sparks: 0.3, pal: BLUE_PAL };
    f.ctx = document.createElement("canvas").getContext("2d"); f.ctx.canvas.width = f.ctx.canvas.height = 14; f.img = f.ctx.createImageData(14, 14);
    for (let i = 0; i < 28; i++) stepFire(f);
    const g = cv.getContext("2d");
    const glyph = new Image(), svg = icon(page || "other"); svg.setAttribute("width", "24"); svg.setAttribute("height", "24"); svg.setAttribute("stroke", "#fff"); svg.setAttribute("stroke-width", "2.2");
    glyph.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    const paint = () => {
      stepFire(f); drawFire(f);
      g.clearRect(0, 0, 32, 32); g.save(); g.beginPath(); g.roundRect(0, 0, 32, 32, 8); g.clip();
      const bg = g.createLinearGradient(0, 0, 0, 32); bg.addColorStop(0, "#2c2a33"); bg.addColorStop(1, "#16151b"); g.fillStyle = bg; g.fillRect(0, 0, 32, 32);
      g.imageSmoothingEnabled = false; g.drawImage(f.ctx.canvas, 0, 0, 14, 14, 0, 0, 32, 32); g.restore();
      if (glyph.complete && glyph.naturalWidth) { g.shadowColor = "rgba(4, 16, 60, .8)"; g.shadowBlur = 2; g.shadowOffsetY = 1; g.drawImage(glyph, 7, 7, 18, 18); g.shadowColor = "transparent"; }
      link.href = cv.toDataURL("image/png");
    };
    paint(); if (!calm()) favTimer = setInterval(paint, 180);
  }

  /* ---------------------------------------------------------------- Speed: open pages before the click
     Chrome's Speculation Rules prerender a portal page while the pointer rests on its link (dock, palette, tiles), so
     the click shows it at once. Only pages that just show data are listed; anything that changes something is left out. */
  const SAFE = /^\/(home(\/index)?)?\/?$|^\/student\/(studentattendance|studentmarks|transcript|gradereport|tentativestudyplan|studentplorpt|challan)|^\/consolidatedfeereport/i;
  /* Update alerts: reads the version in the public repo's manifest at most every 6 hours (no cookies, nothing sent). */
  const UPDATE_SRC = "https://raw.githubusercontent.com/rayyanasd/Flex-Plus/main/manifest.json";
  const myVersion = () => { try { return chrome.runtime.getManifest().version; } catch { return "0"; } };
  const newerThan = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; } return false; };
  const newVersion = () => { const u = DB.fxUpd; return settings.updates !== false && u && u.latest && newerThan(u.latest, myVersion()) ? u.latest : ""; };
  const ask = (msg, cb) => { try { chrome.runtime.sendMessage(msg, (r) => { const err = chrome.runtime.lastError; cb && cb(err ? null : r); }); } catch { cb && cb(null); } };
  // Checks GitHub on the first Flex page of each browser session (and at most hourly after that), then installs.
  function checkUpdate(force) {
    if (settings.updates === false) return;
    const fetchIt = () => fetch(UPDATE_SRC, { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" }).then((r) => (r.ok ? r.json() : null)).then((m) => {
      if (!m || !/^\d+(\.\d+){0,3}$/.test(String(m.version || ""))) return;
      const had = newVersion();
      dbSet({ fxUpd: { at: Date.now(), latest: m.version } });
      if (newVersion() !== had) buildDock(dockUser);
      if (newVersion()) autoInstall(force);
    }, () => {});
    if (force) { fetchIt(); return; }
    ask({ fx: "session" }, (r) => { const u = DB.fxUpd || {}; if ((r && r.first) || Date.now() - (u.at || 0) > 3600e3) fetchIt(); else if (newVersion()) autoInstall(); });
  }
  /* Installing: the helper on this PC (set up once from Settings) downloads the new Flex+ over the folder, the
     extension reloads itself, and a read-only page reloads once to show it. Each version is tried at most once
     every 6 hours unless you press Install, so a failed or stale update can never loop. */
  let installing = "";
  function autoInstall(now) {
    const v = newVersion(); if (!v || installing) return;
    const t = DB.fxUpdTry || {};
    if (!now && t.v === v && Date.now() - t.at < 6 * 3600e3) return;
    dbSet({ fxUpdTry: { v, at: Date.now() } }); installing = v;
    ask({ fx: "install", version: v }, (r) => {
      installing = "";
      if (r && r.ok) {
        dbSet({ fxHelper: true });
        const calmPage = SAFE.test(location.pathname) && !savedView && !navPend;
        toast(`Flex+ ${r.version} is installed`, null, calmPage ? "Reloading this page" : "Reload the page to see it");
        if (calmPage) setTimeout(() => location.reload(), 1800);
        return;
      }
      if (r && r.missing) { dbSet({ fxHelper: false }); dbDel(["fxUpdTry"]); } // no helper yet: try again once it is set up
      buildDock(dockUser);
    });
  }
  // One-time setup for automatic updates: a small .cmd made for this extension, saved to Downloads.
  function downloadSetup() {
    ask({ fx: "setup" }, (r) => {
      if (!r || !r.text) { toast("Couldn't make the setup file", null, "Reload Flex+ in chrome://extensions and try again"); return; }
      const url = URL.createObjectURL(new Blob([r.text], { type: "application/octet-stream" }));
      const a = h("a", { href: url, download: "Flex+ automatic updates.cmd" }); document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      toast("Open the file you just downloaded", null, "Run it once (choose Keep if Chrome asks). After that Flex+ updates itself.");
      dbSet({ fxHelper: null });
    });
  }
  function sayUpdated() {
    const j = DB.fxJustUpdated; if (!j) return;
    dbDel(["fxJustUpdated"]);
    if (j.to === myVersion() && Date.now() - j.at < 15 * 60e3) toast(`Updated to Flex+ ${j.to}`, null, `From ${j.from}`);
  }
  function prerenderLinks() {
    if (!HTMLScriptElement.supports || !HTMLScriptElement.supports("speculationrules") || $("#fx-spec")) return;
    const urls = nav.filter((n) => n.key !== page).map((n) => { try { return new URL(n.href, location.href); } catch { return null; } })
      .filter((u) => u && u.origin === location.origin && SAFE.test(u.pathname)).map((u) => u.pathname + u.search);
    if (!urls.length) return;
    const s = document.createElement("script");
    s.type = "speculationrules"; s.id = "fx-spec";
    s.textContent = JSON.stringify({ prerender: [{ source: "list", urls, eagerness: "moderate" }], prefetch: [{ source: "list", urls: urls.slice(0, 3), eagerness: "conservative" }] });
    document.head.append(s);
  }

  /* ---------------------------------------------------------------- CGPA chart */
  function chart(sems, width) {
    const vals = sems.flatMap((s) => [s.cgpa, s.sgpa]).filter(isFinite);
    const lo = Math.max(0, Math.floor((Math.min(...vals) - 0.3) * 2) / 2), hi = Math.min(4, Math.ceil((Math.max(...vals) + 0.3) * 2) / 2);
    const ticks = []; for (let v = Math.ceil(lo * 2) / 2; v <= hi + 1e-9; v += 0.5) ticks.push(v);
    return lineChart({ width, height: 190, labels: sems.map((s) => s.term), lo, hi, ticks, fmtY: (v) => v.toFixed(1), aria: "CGPA and SGPA by semester",
      series: [{ values: sems.map((s) => s.sgpa), cls: "soft", dash: true }, { values: sems.map((s) => s.cgpa), area: true, dots: true, labels: (v) => v.toFixed(2) }] });
  }
})();
