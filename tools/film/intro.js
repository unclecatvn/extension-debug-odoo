// The product film (docs/design/film/PLAN.md): 19 bars at 144 BPM, 31.67 s. A step is a sixteenth, 0.104 s.
//
// bar  score  ground  scene, what lands on what                                          hands over
//  0     0    flood   Extreme close: the field Customer. A click on the score's click    The field sinks as the words
//                     (step 4): it knocks the pointer back and a lock snaps on.           land on it (6, 9)
//  1     1    flood   "Why is this read-only?" Three more clicks on the sticks.           The field turns into a door
//  2     5    deep    "Why can't Marc open it?" He rams it on the snare.                  The door swallows the frame
//  3     6    white   "Why is it slow?" The o is a spinner that sticks.                   Cut at step 12, still turning
//  3-4   7    night   "What did it send?" Requests rush by; the questions pile up on      Step 10, the band stops: all
//                     the clicks at 3 and 6 and the toms at 8 and 9.                      rows fall into one line. Rest.
//  5     2    flood   Slam and hook: the line opens. "Odoo Debug."                        The camera pans on
//  6     3    flood   The same field, the same click; the panel answers.                  A dive into readonly: yes
//  7     4    white   state in ['cancel', 'sale'] meets the order's stage on the click.   Cut on the slam
//  8     8    night   Half time. A rule's door: Marc knocks on the two buzzes, the rule   The door swings on the
//                     is stamped on it on the horns.                                      bells of bar 9
//  9    11    night   Light behind it: the group that would let him in.                   The camera goes through
// 10    14    night   Slam: 62 ms, as a bar right across.                                 The bar holds ten pieces
// 11    15    night   Ten clicks, ten identical queries fall on one line of code.         They are pressed into it
// 12    18    white   Quiet: a total. A sheet slides over it, and code is typed.
// 13    20    flood   Snare roll: 1,706.00 rolls to 1,535.40. Rewind: the sheet drops.    The number was under it
// 14    21    white   "Nothing saved."                                                    The spines cover it
// 15    26    all     Nine clicks, nine tabs, full height.                                They pack into the logo
// 16    27    deep    "Developer mode shows what."                                        The words stay, the ground flips
// 17    28    flood   The signature's three notes: "Odoo Debug shows why."
// 18    29    flood   The pointer of bar 0 clicks again. This time it takes.
//
// The score plays in its own order, but for bars 5 to 7, which come before the hook so that their stop is the film's.
// The cuts are on a pickup into a downbeat (1 to 5, 11 to 14, 21 to 26), on a stop (7 to 2, 18 to 20), on the slam of
// bar 8, and into the quiet of 18.
import { begin, finish } from './stage.js';
import { grounds } from './brand.js';
import { when } from './intro-kit.js';
import { refuses, shutOut, slow, sends } from './intro-questions.js';
import { turn, panelOpens, condition, security, perf, dryRun } from './intro-answers.js';
import { nine, end } from './intro-close.js';

export const bars = [0, 1, 5, 6, 7, 2, 3, 4, 8, 11, 14, 15, 18, 20, 21, 26, 27, 28, 29];
export const duration = bars.length * 5 / 3, poster = 30.6;

const covered = (t) => { if (t < when(16)) dryRun(t); else begin(t, { flat: grounds.deep.ground }); nine(t); };
const scenes = [
  [when(0), refuses], [when(2), shutOut], [when(3), slow], [when(3, 12), sends], [when(5), turn], [when(6) + .16, panelOpens],
  [when(7), condition], [when(8), security], [when(10), perf], [when(12), dryRun], [when(15) - .05, covered], [when(17), end],
];
export function render(t) {
  scenes.findLast(([from]) => t >= from - 1e-6)[1](t);
  finish({ clean: true });
}
