# Films: one that sells, six that show (2026-12-22)

The owner: separate the videos, the feature demos and the product intro are different things; make them again, more attractive.

## What was wrong

`intro.mp4` (65 s) was both. It toured six tabs of one recorded session in one layout: a bar on top, the browser in the middle, a line of text under it. Too slow and too small for an introduction; too long for someone who wants to see one feature. Its purple neon was not the website's look.

## Two kinds

| | Intro | Demos |
|---|---|---|
| Question it answers | Why would I want this? | How does this one thing work? |
| Files | `intro` | `view` `security` `rpc` `perf` `code` `record` |
| Length | 28 to 32 s | 8 to 15 s each |
| Made of | motion graphics: type, numbers, shapes; the panel only as large fragments | the recorded session, the real cursor, close up |
| Sound | the score, cut on its bars | none; loops |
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
6. **End.** Logo, "Developer mode shows what. Odoo Debug shows why.", "Free on the Chrome Web Store", Odoo 18 · 19 · 20.

## Demo: the pattern

One question, one gesture, one answer. The question as large type for about a second, then the recording fills the frame; the camera is already where the action is; at most three short captions; the answer is held and marked, and the last frame gives it in large type. It cuts back to the first frame cleanly, because it loops. The six share this skeleton, but not the framing: each takes the ground and the composition of its scene on the website.

Every value shown is one the recording shows.

## Build

`npm run film -- <name>`; `--preview` for 720p30, `--stills 1,2.5` for pictures only. A film is a module that exports `duration`, `poster`, `render(t)` and, for sound, `bars` (the bars of the score to play, in order).

## As built (2026-12-22)

- `intro` 31.7 s, 19 bars, −14.4 LUFS; `view` 9.6 s, `security` 11 s, `rpc` 10 s, `perf` 9.4 s, `code` 10.6 s, `record` 10.6 s. 12 MB in all, against 13 MB for the one film before; each is fetched only when opened.
- The intro uses the website's figures (10×, 62 ms), the demos those of their recording (18×, 67 ms).
- Translations, Apps and Menus have no demo: the recorded session does not visit them.
- Nobody has listened to the intro's re-ordered bars; they were chosen from the score and measured.
- Shots: `shots/posters.jpg`, `shots/intro.jpg`.
