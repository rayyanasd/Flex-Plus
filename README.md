<img src="icons/logo.svg" width="64" height="64" alt="Flex+">

# Flex+

A redesign of the FAST-NU Flex student portal (flexstudent.nu.edu.pk) in the APE design language. Works for every student: it reads values from the page structure, never from one student's data.

## Install (Chrome, about 30 seconds)

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick this folder (`flex-plus`).
4. Reload the Flex tab.

Navigation is a floating dock at the bottom (Home, Marks, Attendance, Search, Profile, Settings). Right-click or long-press an icon to move or remove it; Settings pins any page to the dock and switches the theme. Press `Ctrl K` on any portal page to jump between pages.

## What each page shows

Every page opens on a clean header with the page's key number. The look is neutral (near-black or off-white) with a few soft gradient cards for accents. Each kind of data gets its own kind of chart:

- Home: a card about you (photo, week of the semester, CGPA, attendance and estimated GPA as bars coloured green, yellow or red) on art from your own background set, with a headline under it that changes on each visit. Its main button goes to the most urgent thing. Beside it, a Needs attention list: new marks and lectures, closing request windows, low attendance, missed evaluations, and courses under the class average. Below, shortcut tiles with live numbers tinted by how they are doing. EGPA is an estimate on FAST's absolute scale.
- Page headers: the title and semester picker on the left, the page's key numbers in a stat pill on the right. On Marks, You against the class switches between percentages and marks earned so far; missed evaluations are red, and the course switcher sits in the All marks row. On Attendance, the lecture log spans the panel and absent classes are tinted red.
- New since your last visit: when Marks or Attendance loads with evaluations or lectures you haven't seen, the rows, their course and the dock button catch fire, and Home lists them first. With Check for new marks on, the dock catches fire before you open the page; a course stops burning once you open it.
- Attendance: a line chart of your attendance across the semester (so far, and week by week) against the 80% line, then a card per course with a ring and one dot per class. Lecture log folded below.
- Marks: a dumbbell chart of you against the class average per course, then a card per course with a segment bar (one segment per assessment type, sized by its weight). All marks folded below.
- Transcript: CGPA ring, CGPA over time (line), grade mix (donut), semesters folded.
- Grade report: completion ring and a degree map (one tile per course, by semester).
- Study plan: credits climbing toward your degree total (line), with the current semester marked; semesters folded.
- Fee challan: a generated, due, paid timeline. Fee details: fee by semester (columns), and semester rows on one aligned grid.
- Requests: progress rings or counts where the page has them. Closed or empty pages get an empty state.

Charts animate in once (lines draw, rings and numbers count up, your marks dot travels from the class average), and all motion turns off when the system asks for reduced motion.

After updating the files, press the reload icon on Flex+ in `chrome://extensions`.

## Privacy

- Runs only on `https://flexstudent.nu.edu.pk/*`. Only permission: `storage`.
- Talks to nothing but the portal. Fonts and images are embedded in the stylesheet, and no extension files are exposed to the page.
- Check for new marks (on by default, switch in the popup): at most every 15 minutes, while you're on another portal page, Flex+ reloads your Marks and Attendance pages from flexstudent.nu.edu.pk with your existing session, reads them on this device and lights the dock if something is new. Nothing goes anywhere else.
- Stores your settings (on/off, theme, dock) and, for the Home card, a small grade summary on this device only: SGPA and CGPA per semester, credits, assessment percentages and attendance percentages. It fills in as you open Transcript, Marks and Attendance. Nothing is sent anywhere.
- Portal text is inserted with `textContent` only.

## Safety

The extension hides and restyles the old layout but leaves every portal form, tab, button, and modal in place, so all portal actions work as before. If a page doesn't match what it expects, it switches itself off for that page and the original portal shows.

## Development

- `tools/build_assets.py` regenerates `content/assets.css` (embedded fonts, including Barlow Condensed under the SIL Open Font License, and gradient images from `C:\Graphic Background`).
- `tools/harness.mjs <outDir> [all|desktop|interact|light|mobile|toggle|probe]` loads the extension in headless Chrome and serves the portal from pages saved in `C:\Flex+\html`, blocking every other host. `FX_PHOTO=<jpg>` serves a stand-in profile photo.
- `tools/icons.mjs` renders the icons and `icons/logo.svg` from one shape: an F whose middle arm runs through the stem as a plus, off-white on a graphite tile. 16 and 32 px use a pixel-snapped cut. Set `CHROME=<path>` if Chrome is not in the default place.
