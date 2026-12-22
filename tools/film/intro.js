// The product film (docs/design/film/PLAN.md): 39 bars at 144 BPM, 65 s. A launch film: the recorded page and panel are objects
// in space, seen by a camera that never quite stops; what answers is lifted off them. One thought at a time, cut on the beat.
//
// at     shot                        what is seen; words are from..to, seconds of the film                        out by
//  0.0   grazing dolly               The Odoo page, lying away from us; the hand reaches Customer, clicks 1.25    cut on the beat
//  1.7   close, a part lifted        The field stands off the page and rattles, a lock: "Why is this field"       a beat of silence 4.6
//                                    1.7..5.0, "read-only?" 2.1..5.0
//  5.0   DROP: orbit, type behind    "Odoo" "Debug" the height of the frame, the panel comes round in front,      cut
//                                    "A free Chrome extension" 5.4..8.3
//  8.3   two macros                  The button in the page's corner is clicked 8.75; the nine tabs, grazing      disc, then a band
// 10.0   whole window, the landing   The panel flies down beside the page: "It opens" 10.4..14.8,                  disc from the field
//                                    "right beside your Odoo page." 11.7..14.8
// 15.0   window on the right         "Click" "the field." 15.4..18.3; the pick and the click                     match cut: push in
// 18.3   part lifted, panel left     readonly: yes and its expression come off: "The order is / confirmed."      band from the row
//                                    19.2..23.1, state = "sale" 19.6..23.1
// 23.3   panel left, type right      "Why can't" "Marc" "open it?" 23.5..26.7                                    cut
// 26.7   grazing macro               Marc is chosen, 27.5                                                         cut
// 28.3   table as a floor, row up    The rules; silence; "Personal Orders" rises out of them: its name 30.0,      band from the row
//                                    "refuses him." 30.4, both to 33.1
// 33.3   window low, type above      "Why is it" "slow?", a letter at a time, 33.5..36.25                          cut
// 36.3   macro                       The profiler's button, clicked                                               cut
// 37.1   depth fly-past              The same line 18 times out of the dark, counted 1× to 18×                    one lands
// 38.3   part lifted, centred        The N+1 box: "One query runs 18×" 38.4..41.5, "in one request." 38.8..41.5   disc
// 41.7   BREAKDOWN: grazing dolly    The code types itself: "What would 10% off change?" 42.1..44.9               cut
// 45.0   macro                       Run · Dry run, clicked                                                       cut
// 46.3   number wheels               1,706.00 turns to 1,535.40 above the result row, "Dry run" 46.3..48.3        silence, cut
// 48.3   the page's own total        It still says $ 1,706.00: "Dry run: 1,535.40" stays above it, "Nothing saved." 48.75..51.5                        disc
// 51.7   a row of panels passing     Four of the answers, on the finale's first bar                               cut
// 53.3   cards off the tab bar       "Nine tabs", each by icon and name, standing from 54.5 to 58.1               disc
// 58.3   end card                    Logo, "Developer mode shows what." "Odoo Debug shows why.", free on the
//                                    Chrome Web Store, Odoo 18 · 19 · 20; all still from 60.4
//
// Poster: 7.9, the name and the panel.
//
// The score, by its own bars: its quietest (0, 19, 1) under the hook, its title bar (2) on the name, the half time for the rule,
// its break (18 to 21) under the code, the finale (22 to 25) under the tabs, the signature last.
import { finish } from './stage.js';
import { grounds } from './brand.js';
import { disc, when } from './intro-kit.js';
import { open } from './intro-open.js';
import { VIEW, TABS, answer } from './intro-answers.js';
import { END, nine, end } from './intro-close.js';

export const bars = [0, 19, 1, 2, 3, 4, 5, 6, 7, 4, 5, 6, 7, 12, 8, 9, 10, 11, 13, 14, 15, 16, 17, 12, 13, 18, 19, 20, 18, 19, 21, 22, 23, 24, 25, 26, 27, 28, 29];
export const duration = when(bars.length), poster = 7.9;
/** Beats without a sound: before the name, before the rule comes out, before the new total. */
export const hush = [[when(3) - 5 / 12, when(3)], [when(17) - 5 / 12, when(17)], [when(27, 3) - 5 / 12, when(27, 3)]];

export async function render(t) {
  if (t < VIEW) await open(t);
  else if (t < TABS) await answer(t);
  else if (t < END) { await nine(t); disc(t, END, grounds.night.ground, 960, 540); }
  else end(t);
  finish();
}
