# Films: one that sells, six that show (2026-12-22)

The owner: separate the videos, the feature demos and the product intro are different things; make them again, more attractive.

## What was wrong

`intro.mp4` (65 s) was both. It toured six tabs of one recorded session in one layout: a bar on top, the browser in the middle, a line of text under it. Too slow and too small for an introduction; too long for someone who wants to see one feature. Its purple neon was not the website's look.

## Two kinds

| | Intro | Demos |
|---|---|---|
| Question it answers | Why would I want this? | How does this one thing work? |
| Files | `intro` | `view` `security` `rpc` `perf` `code` `record` |
| Length | about a minute | 20 to 22 s each |
| Made of | motion graphics: type, numbers, shapes; the panel only as large fragments | the recorded session, the real cursor, close up |
| Sound | the score, cut on its bars | the score, quieter; loops |
| Where | the hero's button, the README | the button by the tab's name, in that tab's scene |

## Look: the website's

- `tools/film/brand.js` has the only colours: the site's Dark and Light. Grounds are flat and full: flood (mint), deep (aubergine), page (white). No neon, glow, lens flare, stars, gradients on text, glass or metal.
- Familjen Grotesk, very large, tight; mono for code. Text is never under 40 px on the 1920 × 1080 artboard, except inside the recorded interface, which is shown large enough to read (at least 2 px per CSS pixel where something must be read).
- `bad` only for refused or slow, `good` only for allowed.
- The owner turned down: a cartoon with the mascot ("trẻ con"), one layout from start to end ("đơn điệu"), pale washes. The mascot is a logo.

## Intro: the arc

A cut lands on the beat (144 BPM, a bar is 1.667 s). Every scene has its own ground, composition and movement; a scene hands a shape over to the next one (the bar that becomes the total, the line that becomes the wire), as the website's hero does. Something moves in every frame, but what must be read stays still long enough: about 0.3 s a word.

1. **Hook, in the first 2 seconds.** A real annoyance, not a logo: a field that will not take the click. "Why is this read-only?"
2. **Escalation.** The other questions, faster and faster: "Why can't Marc open it?", "Why is it slow?", "What did it send?"
3. **Turn.** All of it stops. "Odoo Debug." and the panel slides in.
4. **Answers, one image each**, not a tutorial: the condition `state in ['cancel', 'sale']`; the rule that refuses Marc; one query, 10×, down to `ir_rule.py:134`; 1,706.00 → 1,535.40 and back, nothing saved.
5. **Breadth.** Nine tabs in one quick rhythm.
6. **End.** Logo, "Developer mode shows what. Odoo Debug shows why.", "Free on the Chrome Web Store".

## Demo: the pattern

One question, one gesture, one answer. The question as large type for about a second, then the recording fills the frame; the camera is already where the action is; at most three short captions; the answer is held and marked, and the last frame gives it in large type. It cuts back to the first frame cleanly, because it loops. The six share this skeleton, but not the framing: each takes the ground and the composition of its scene on the website.

Every value shown is one the recording shows.

## Build

`npm run film -- <name>`; `--preview` for 720p30, `--stills 1,2.5` for pictures only. A film is a module that exports `duration`, `poster`, `render(t)` and, for sound, `bars` (the bars of the score to play, in order).

## Second cut (2026-12-22)

The owner on the first cut (32 s intro, 10 s demos): too fast, "chưa hình dung được gì"; the page seemed to have one video; then: every video needs music, and the intro must captivate as the product films of the large technology companies do, not look plain and monotonous. What this changes above:

- **Intro, 65 s, 39 bars.** The recorded window and panel are on screen from the first second, as objects in space: a camera that never quite stops, macros, parts lifted off the interface, focus, light, three beats of silence before a hit. Dark lit grounds as well as flat ones. The beat sheet is the comment at the top of `tools/film/intro.js`.
- **Demos, 20 to 22 s.** The whole Odoo window first, then numbered steps, one thing at a time; the answer still for 3.5 s or more. Each has its own bars of the score, quieter than the intro, and loops with it.
- **Page.** `#videos`, under the hero, shows all seven at once.
- From published breakdowns of launch films (Notion, Linear, Figma, Loom, Raycast, Cursor; Apple): about a minute; the product by second 8; one idea and one line a scene; cuts on the music; contrast of pace; a legible end card.

Not known: nobody has listened to the re-ordered bars; they were measured only. Translations, Apps and Menus have no demo: the recorded session does not visit them. Shots: `shots/posters.jpg`, `shots/intro.jpg`.

## Third cut (2026-12-22): to a song

The owner chose "Groovy Funky Disco" by Shane Ivers (CC BY 4.0, credited on the end card and under the films on the page) out of four, and asked that the picture follow the music, that the music have no faults, and that no film name Odoo versions. This replaces the score and the timings above.

- **The song, bar by bar** (130 BPM, first beat 14 ms in): intro 0, riff 2 to 11, second tune 12 to 19, riff 20 to 29, second tune 30 to 37, thin part 38 to 45, break 46 to 49, riff 50 to 59, second tune 60 to 75, last turnaround 76, last chord 78. A stray hit in the file at bar 80 is not used.
- **Intro, 42 bars, 77.5 s.** The break is under the question, the riff comes in with the name; the thin part and the break are under the profiler and the code, and the riff comes back with the finale; the last chord carries "Odoo Debug shows why.". Three joins, all from the end of a phrase to the start of one. The two breaks are 5 dB down. Every cut is on a beat.
- **Demos, 12 or 14 bars, 22 to 26 s**, each on an unbroken stretch of the song that leads back to its own start.

Measured, not listened to: joins against the same bar lines of the untouched song, drop-outs, peaks, the attack against the beat, the cuts against the beat.
