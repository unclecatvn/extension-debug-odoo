/** The song, "Show Me Why": 130.1 BPM, four beats to a bar; its bar 0 starts START seconds into the file. Also read by tools/film.mjs. */
export const BAR = 1.84472, START = .942;
/** When the words the intro acts out are sung, in seconds. A word sung on a beat is not here: that is when(bar, beat). */
export const SUNG = {
  locked: .9, whyLocked: 1.79, isLocked: 2.53, click: 3.93, again: 4.65, unlock: 6.09,
  slow: 7.97, whySlow: 9.19, dontKnow: 13.12, dontTell: 14.06, what: 14.72,
  show: 15.14, crowd: [16.57, 16.88, 17.28], showAgain: 18.58, crowdAgain: [20.25, 20.56, 20.97],
  inside: 24.55, odoo: 25.66, debug: 26.53,
  word: 33.87, tight: 35.68, look: 37.54, check: 38.95, says: 40.35, no: 41.24,
  query: 44.2, file: 47.73, lineAt: 50.47, tryIt: 51.32, dry: 53.76,
  tabs: 59.51, one: 61.33, go: 65.46,
  last: 66.77, lastCrowd: [68.18, 68.49, 68.9], lastAgain: 70.2, crowdEnd: [71.92, 72.18, 72.58],
  they: 73.49, we: 75.35, name: 77.24,
};
