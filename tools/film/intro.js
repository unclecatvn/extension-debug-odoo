// The product film (docs/design/film/PLAN.md): the whole of the song "Show Me Why", 80.8 s, and two seconds more of the last card.
// The recorded page and panel are objects in space, seen by a camera that never quite stops. Every shot is cut on a word or a beat
// of the song (tempo.js). The voice says it, the picture does it; the type gives what the voice does not: names, conditions, files,
// numbers. Sung words are set only for the first questions and for the hook. No picture is empty.
//
//  s     sung                                      seen
//  0     (the pickup)                              The Odoo page, grazing; the hand reaches Customer
//  0.9   Locked! Why is it locked?                 The field stands off the page: "Locked." turns into the question
//  3.4   I click, I click, but it won't unlock     Closer, from the other side: two clicks, a rattling lock. "Customer is read-only."
//  7.9   Slow! Why is it slow?                     The page comes in lumps under a line that hardly moves
// 10.6   Everybody asks me, and I don't know       Six people's questions land, and fall
// 14.0   Don't tell me what...                     The stop: type on nothing
// 15.7   Show me why! (why, why, why)              The word fills the frame, the crowd's are rows of it, the panel comes through
// 18.5   Show me why! (why, why, why)              On each of the crowd's, one answer, huge
// 22.0   Open it up                                The button in the page's corner, clicked
// 23.1   and look inside                           The panel goes home on the page
// 25.6   Odoo Debug, show me why!                  The name, a word at a time; "A free Chrome extension" over the riff
// 30.4   Click on the field, there's the reason    One move from the field to the panel
// 32.9   One little word had it locked up tight    state = "sale"; the lock snaps on
// 37.5   Look through his eyes, check the rules    Marc is chosen; down the table
// 40.3   One says no, and it's in plain sight      "Personal Orders" stands up
// 44.2   Same old query, time after time           The same line, 1× to 18×
// 47.7   Here's the file, and here's the line      ir_rule.py, :134
// 51.3   Try what you want, it's a dry run         Typed; Run · Dry run, clicked
// 54.9   Nothing is saved, no harm done            The row it gives, 1,535.40; the order still says 1,706.00
// 59.5   Nine tabs! One click! Nine tabs! Go!      Four tabs, a beat each; a click; five more; all of them come past
// 66.7   Show me why! (why, why, why)              The word again, in the dark
// 70.2   Show me why! (why, why, why)              The field of the first picture, and three reasons on it
// 73.5   They tell you what, we show you why       "Developer mode shows what. Odoo Debug shows why." beside the turning panel
// 77.2   Odoo Debug, show me why!                  Free on the Chrome Web Store; the last hit on the logo
//
// Poster: 29.6 s, the name and the panel.
import { finish } from './stage.js';
import { VIEW, open } from './intro-open.js';
import { TABS, answer } from './intro-answers.js';
import { close } from './intro-close.js';

export const duration = 83, poster = 29.6;

export async function render(t) {
  if (t < VIEW) await open(t);
  else if (t < TABS) await answer(t);
  else await close(t);
  finish();
}
