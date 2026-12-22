import { $, $$, calm } from '../../shared/page.js';
import { playWhenSeen } from '../../shared/scene.js';

// Apps: the two figures count the modules as they appear.
const part = $('#tab-apps');
if (!calm) for (const kind of ['new', 'auto']) {
  const sum = $(`.sum.${kind} .n`, part).firstChild;
  sum.data = 0;
  for (const dot of $$(`.${kind}[style] circle`, part)) dot.addEventListener('animationstart', () => { sum.data = +sum.data + 1; });
}
playWhenSeen(part, $('.tree', part), .6);
