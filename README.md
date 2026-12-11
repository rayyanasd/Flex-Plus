<img src="icons/logo.svg" width="64" height="64" alt="Flex+">

# Flex+

A redesign of the FAST-NU Flex student portal (flexstudent.nu.edu.pk) in the APE design language. Works for every student: it reads values from the page structure, never from one student's data.

## Install (Chrome, about 30 seconds)

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick this folder (`flex-plus`).
4. Reload the Flex tab.

Navigation is a floating dock at the bottom (Home, Marks, Attendance, GPA, Search, Profile, Settings). Right-click or long-press an icon to move or remove it; Settings pins any page to the dock and switches the theme. Press `Ctrl K` on any portal page to jump between pages.

## What each page shows

Every page opens on a clean header with the page's key number. The look is neutral (near-black or off-white) with a few soft gradient cards for accents. Each kind of data gets its own kind of chart:

- Home: a card about you (photo, week of the semester, CGPA, attendance and estimated GPA as bars coloured green, yellow or red) on art from your own background set, with a headline under it that changes on each visit. Its main button goes to the most urgent thing. Beside it, a Needs attention list: new marks and lectures, closing request windows, low attendance, missed evaluations, and courses under the class average. Below, shortcut tiles with live numbers tinted by how they are doing. EGPA is the projected SGPA from the GPA calculator.
- Page headers: the title and semester picker on the left, the page's key numbers in a stat pill on the right. On Marks, You against the class switches between percentages and marks earned so far; missed evaluations are red, and the course switcher sits in the All marks row. On Attendance, the lecture log spans the panel and absent classes are tinted red.
- New since your last visit: when Marks or Attendance loads with evaluations or lectures you haven't seen, the rows, their course and the dock button catch fire, and Home lists them first. With Check for new marks on, the dock catches fire before you open the page; a course stops burning once you open it.
- Attendance: a line chart of your attendance across the semester (so far, and week by week) against the 80% line, then a card per course with a ring and one dot per class. Lecture log folded below.
- Marks: a dumbbell chart of you against the class average per course, then a card per course with a segment bar (one segment per assessment type, sized by its weight). All marks folded below.
- Marks totals: each section's footer gets its missing total, class average, minimum and maximum, and totals the portal floors (4.99, 9.94) are snapped to the whole number they stand for. Marks shown as "-" after your last graded item count as not entered yet, not as zero (switch in the GPA tab). Every section header reads earned out of the section's listed total (pending items included), and the Grand Total adds those section totals exactly as shown.
- GPA: three figures across the top (your estimated GPA, the CGPA it leads to, and a CGPA goal with the SGPA it needs), then one list of this semester's courses read like a GPA calculator: course, projected percentage with its bar (the tick is the next grade's cutoff), credits and grade. The − and + beside a grade plan a lower or higher one (the same stepper as the goal), a planned grade turns solid and tapping it goes back to the projection, and the note under the course says what the rest of the course needs. The sliders icon on a row changes its grading, class average, scaling, credits or whether it counts; the Assumptions fold holds what-ifs for every course. Defaults follow the NUCES Grading Policy (Spring 2020); Reset puts them back. Your GPA choices are kept across updates: a change made in a tab that Flex+ was updated under is parked and saved by the next load.
- Profile: your student card, filled in from Flex (photo, name, roll number, degree, campus, department, expiry), with the CNIC strip scraped off. Compare accounts: add a friend's account (they sign in once on this device), switch comparison on, and Marks and Attendance show everyone's photo on one bar per course instead of the class average. Percentages compare only what has been graded so far.
- Transcript: CGPA ring, CGPA over time (line), grade mix (donut), semesters folded.
- Grade report: completion ring and a degree map (one tile per course, by semester).
- Study plan: credits climbing toward your degree total (line), with the current semester marked; semesters folded.
- Fee challan: a generated, due, paid timeline. Fee details: fee by semester (columns), and semester rows on one aligned grid.
- Requests: progress rings or counts where the page has them. Closed or empty pages get an empty state.

Charts animate in once (lines draw, rings and numbers count up, your marks dot travels from the class average), and all motion turns off when the system asks for reduced motion.

Updating: Settings, then Set up automatic updates, saves a one-time setup file (`Flex+ automatic updates.cmd`, Windows). Run it once: it installs a small helper for your Windows user that finds the Flex+ folder Chrome loads, and registers it with Chrome, Edge and Brave. From then on, with Automatic updates on, the first Flex page of each browser session checks GitHub, and when a newer version is out the helper downloads it over the folder and Flex+ reloads itself, with no zip to handle. Without the helper, copy the new files over the folder and press the reload icon on Flex+ in `chrome://extensions` (also needed once for 1.16.0, which adds the background worker).

## Privacy

- Runs only on `https://flexstudent.nu.edu.pk/*`. Permissions: `storage`, and `nativeMessaging` for the optional update helper.
- Talks to nothing but the portal, apart from the update check and the optional update helper below. Fonts and images are embedded in the stylesheet, and no extension files are exposed to the page.
- Check for new marks (on by default, switch in the popup): at most every 15 minutes, while you're on another portal page, Flex+ reloads your Marks and Attendance pages from flexstudent.nu.edu.pk with your existing session, reads them on this device and lights the dock if something is new. Nothing goes anywhere else.
- Stores your settings (on/off, theme, dock) and, for the Home card, a small grade summary on this device only: SGPA and CGPA per semester, credits, assessment percentages and attendance percentages. It fills in as you open Transcript, Marks and Attendance. Nothing is sent anywhere.
- Compare accounts: when a friend signs in to add their account, Flex+ reads their Marks and Attendance once and keeps a snapshot (name, photo, roll number, marks, attendance) on this device. Flex allows one session at a time, so comparisons use the latest snapshot and say how old it is. Remove an account in Profile to delete its data.
- The student card reads your Home page (once, if you haven't opened it on this device). The CNIC, phone number and email on the Home page are never read into storage.
- On Marks, Flex+ asks the portal for the class average of current-semester courses (the same request as the Grand Total button), at most every 2 hours.
- Automatic updates (on by default, switch in Settings): on the first Flex page of each browser session, and otherwise at most once an hour, Flex+ reads the version number in this repository's `manifest.json` on raw.githubusercontent.com, with no cookies or referrer. When a newer version is out, the Settings tile gets a green dot. If the helper is set up, Flex+ asks it to install: it downloads this repository's zip from github.com, checks it is Flex+, copies it over the extension folder (nothing else on the PC is touched) and Flex+ reloads, once per version at most every 6 hours, so a failed install cannot loop. Read-only pages reload once to pick up the new version; pages with forms are left alone. These are the only requests that don't go to the portal.
- Loading: while Flex is slow to open a page, a small pill in the middle of the screen holds a spinner, View saved copy and a close button. View saved copy (`V`) shows the copy Flex+ kept the last time you opened that page, and Stop (`Esc`) cancels the load and keeps you where you were. A saved copy burns a blue fire (the new-marks dock fire, in blue) on the tab icon and on that page's dock tile, with a Saved copy note and a small spinner under the page title. The live page replaces it as soon as Flex answers, then says "Up to date" for a moment. Flex+ never reloads or navigates by itself here, so it cannot loop.
- Saved copies: up to 16 read-only pages (Home, Marks, Attendance, Transcript and similar), per account, gzip-compressed in this browser's extension storage (about 4 MB at most, oldest dropped first). CNIC, phone numbers and email addresses are blanked before saving, scripts and hidden form tokens are removed, and nothing is sent anywhere.
- Hovering a portal link lets Chrome prerender read-only pages (Home, Marks, Attendance, Transcript and similar), so they open instantly. Pages with forms are never prerendered.
- Portal text is inserted with `textContent` only.

## Safety

The extension hides and restyles the old layout but leaves every portal form, tab, button, and modal in place, so all portal actions work as before. If a page doesn't match what it expects, it switches itself off for that page and the original portal shows.

## Development

- `tools/build_assets.py` regenerates `content/assets.css` (embedded fonts, including Barlow Condensed under the SIL Open Font License, and gradient images from `C:\Graphic Background`).
- `tools/harness.mjs <outDir> [all|desktop|interact|light|mobile|toggle|probe|v111|v112|v113|v115|v116|perf]` loads the extension in headless Chrome and serves the portal from pages saved in `C:\Flex+\html`, blocking every other host. `FX_PHOTO=<jpg>` serves a stand-in profile photo, `FX_SAVED=<dir>` points at the saved pages on other machines, `FX_CLSAVG=1` mocks the class average request and `FX_NOSANDBOX=1` runs Chrome without its sandbox (containers), and `FX_UPDATE=<version>` mocks the GitHub version check. Plans `v111` (profile, card, GPA, comparison) and `perf` (Flex+ time per page) `v112` (update alert, profile, bare card), `v113` (GPA board) `v115` (section totals, slow loads with saved copies, Stop, no reload loops) and `v116` (automatic updates against a stand-in helper; `FX_HELPER=missing` leaves it out) cover the newer features.
- `content/model.js` holds the grading model (scales, totals, projections) with no DOM access; `tools/card_assets.py` cuts the seal and logotype for the student card into `content/card-assets.css`.
- `tools/icons.mjs` renders the icons and `icons/logo.svg` from one shape: an F whose middle arm runs through the stem as a plus, off-white on a graphite tile. 16 and 32 px use a pixel-snapped cut. Set `CHROME=<path>` if Chrome is not in the default place.
