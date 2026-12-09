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

- Home: a headline picked for the moment (a greeting, the semester almost over, a deadline closing, a low attendance, your best course, a new badge), different on each visit; click it for another. Beside it, a profile card: your portal photo, an overall rating, and six ratings (CGPA, SGPA, estimated GPA, attendance, quizzes, exams) on a 40 to 99 scale. The overall rating sets the tier, bronze, silver, gold, or holo from 85, which colours the card's light. Cards share a spotlight (a port of React Bits SpotlightCard) that follows the pointer and catches their edges. Each rating also gets a tile with its real value, and your badges show their reasons. EGPA is an estimate on FAST's absolute scale. The dock's profile icon is your photo.
- One material: cards, panels, buttons and empty states use the dock's tile tokens (gradient, inset edge, top highlight), so pages and the dock match in dark and light.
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
- No network requests. Fonts and images are embedded in the stylesheet, and no extension files are exposed to the page.
- Stores your settings (on/off, theme, dock) and, for the Home card, a small grade summary on this device only: SGPA and CGPA per semester, credits, assessment percentages and attendance percentages. It fills in as you open Transcript, Marks and Attendance. Nothing is sent anywhere.
- Portal text is inserted with `textContent` only.

## Safety

The extension hides and restyles the old layout but leaves every portal form, tab, button, and modal in place, so all portal actions work as before. If a page doesn't match what it expects, it switches itself off for that page and the original portal shows.

## Development

- `tools/build_assets.py` regenerates `content/assets.css` (embedded fonts, including Barlow Condensed under the SIL Open Font License, and gradient images from `C:\Graphic Background`).
- `tools/harness.mjs <outDir> [all|desktop|interact|light|mobile|toggle|probe]` loads the extension in headless Chrome and serves the portal from pages saved in `C:\Flex+\html`, blocking every other host. `FX_PHOTO=<jpg>` serves a stand-in profile photo.
- `tools/icons.mjs` renders the icons.
