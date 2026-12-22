import { $, $$, calm } from '../../shared/page.js';

// Apps: the two figures count the modules as they appear.
const part = $('.s-apps');
if (!calm) for (const kind of ['new', 'auto']) {
  const sum = $(`.sums .${kind} b`, part).firstChild;
  sum.data = 0;
  for (const dot of $$(`.tree .${kind} circle`, part)) dot.addEventListener('animationstart', () => { sum.data = +sum.data + 1; });
}
