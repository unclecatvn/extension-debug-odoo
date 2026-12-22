// The scenes: when each one plays, and what CSS cannot do in them. The contract with the stylesheets is three classes: .wait holds
// a scene's start, .seen plays it, once and for good, .in is there while it is on screen: loops run only then. A scene that
// has none of them (no script, reduced motion) shows its finished state.
import { $$, calm } from './page.js';

// Once, when `share` of the element is on screen, or when it takes most of the screen.
export const whenSeen = (el, share, then) => new IntersectionObserver((entries, o) => {
  if (!entries.some((e) => e.intersectionRatio >= share || e.intersectionRect.height > e.rootBounds.height * .6)) return;
  o.disconnect();
  then();
}, { threshold: [share, .1, .2, .3, .4, .5, .6, .7] }).observe(el);
export const whileSeen = (el, then) => new IntersectionObserver((entries) => then(entries.at(-1).isIntersecting)).observe(el);

export const play = (el) => { if (el.classList.replace('wait', 'seen')) el.dispatchEvent(new Event('seen')); };
export const playWhenSeen = (el, picture, share) => {
  if (calm) return;
  el.classList.add('wait');
  whenSeen(picture, share, () => play(el));
};
if (!calm) for (const s of $$('.scene')) whileSeen(s, (on) => s.classList.toggle('in', on));
// data-plays: its own script starts it, when its picture is there: the heading alone is a third of the scene.
for (const s of $$('.scene:not([data-plays])')) playWhenSeen(s, s, .33);
