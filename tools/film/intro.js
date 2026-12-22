// The product film (docs/design/film/PLAN.md): 42 bars at 130 BPM, 77.5 s. A launch film: the recorded page and panel are objects
// in space, seen by a camera that never quite stops; what answers is lifted off them. One thought at a time, cut on the song.
// Every cut is on a bar line, but for the one to the number wheels, on the third beat; clicks and type come on a beat.
//
// bar  the song            shot                        what is seen
//  0   break, on C         grazing dolly               The Odoo page, lying away from us; the hand reaches Customer, clicks on bar 1
//  2   break, on D         close, a part lifted        The field stands off the page and rattles, a lock: "Why is this field" "read-only?"
//  4   THE RIFF comes in   orbit, type behind          "Odoo" "Debug" the height of the frame, the panel comes round: "A free Chrome extension"
//  6   riff                two macros, a bar each      The button in the page's corner is clicked; the nine tabs, grazing
//  8   riff                whole window, the landing   The panel flies down beside the page: "It opens" "right beside your Odoo page."
// 11   riff                window on the right         "Click" "the field."; the pick and the click
// 13   riff, turnaround    part lifted, panel left     readonly: yes comes off: "The order is" "confirmed." state = "sale"
// 16   second tune         panel left, type right      "Why can't" "Marc" "open it?"
// 18   second tune         grazing macro               Marc is chosen
// 19   its turnaround      table as a floor, row up    "Personal Orders" rises out of the rules on bar 20: "refuses him."
// 22   the bass thins out  window low, type above      "Why is it" "slow?", a letter every half beat
// 24                       macro                       The profiler's button, clicked
// 25                       depth fly-past              The same line 18 times out of the dark, counted 1× to 18×
// 26                       part lifted, centred        "One query runs 18×" "in one request."
// 28                       grazing dolly               The code types itself: "What would 10% off change?"
// 30   break, on C         macro; number wheels        Run · Dry run, clicked; from beat 2, 1,706.00 turns to 1,535.40
// 32   break, on D         the page's own total        It still says $ 1,706.00: "Nothing saved." "The order keeps its total."
// 34   THE RIFF is back    a row of panels passing     Four of the answers
// 35   riff                cards off the tab bar       "Nine tabs", a sixteenth apart, each by icon and name
// 38   the last turnaround end card                    Logo and name; "Developer mode shows what."
// 40   the last chord      end card                    "Odoo Debug shows why.", free on the Chrome Web Store; it rings out
//
// Poster: 10 s, the name and the panel.
import { finish } from './stage.js';
import { grounds } from './brand.js';
import { disc, when } from './intro-kit.js';
import { open } from './intro-open.js';
import { VIEW, TABS, answer } from './intro-answers.js';
import { END, nine, end } from './intro-close.js';

const run = (bar, n) => Array.from({ length: n }, (_, i) => bar + i);
/** The song's bars. Three joins, each from the end of one phrase to the start of another that follows it in the song too. */
export const bars = [...run(46, 12), ...run(26, 10), ...run(38, 16), ...run(76, 4)];
/** From a bar to a bar the song steps back, so that the riff's two entrances hit. */
export const quiet = [[0, 4], [28, 34]];
export const duration = when(bars.length), poster = 10;

export async function render(t) {
  if (t < VIEW) await open(t);
  else if (t < TABS) await answer(t);
  else if (t < END) { await nine(t); disc(t, END, grounds.night.ground, 960, 540); }
  else end(t);
  finish();
}
