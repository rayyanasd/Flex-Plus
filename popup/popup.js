const DEFAULTS = { enabled: true, theme: "dark", privacy: true };
const $ = (s) => document.querySelector(s);

function render(s) {
  $("#enabled").checked = s.enabled;
  $("#state").textContent = s.enabled ? "On for flexstudent.nu.edu.pk" : "Off. The portal shows its original design.";
  $("#opts").setAttribute("aria-disabled", String(!s.enabled));
  document.querySelectorAll("#theme button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.v === s.theme)));
  $("#privacy").checked = s.privacy;
  document.documentElement.dataset.theme = s.theme === "system" ? "" : s.theme;
}

chrome.storage.local.get(DEFAULTS, (s) => {
  render(s);
  $("#enabled").addEventListener("change", (e) => { s.enabled = e.target.checked; chrome.storage.local.set({ enabled: s.enabled }); render(s); });
  $("#privacy").addEventListener("change", (e) => { s.privacy = e.target.checked; chrome.storage.local.set({ privacy: s.privacy }); });
  document.querySelectorAll("#theme button").forEach((b) => b.addEventListener("click", () => { s.theme = b.dataset.v; chrome.storage.local.set({ theme: s.theme }); render(s); }));
});
