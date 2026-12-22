// window.demo: what the landing page drives (docs/design/website/PLAN-3.md → Contracts). ask() is the tour: it uses the
// real panel as tools/screenshots.mjs does, by its own elements, and gives way to the visitor or to the next question.
const webclient = import('./odoo.js'); // it waits for the session: window.demo is there before it, at the page's load event

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const $ = (sel) => window.demoPanel?.document.querySelector(sel);
const $$ = (sel) => [...(window.demoPanel?.document.querySelectorAll(sel) ?? [])];
const tell = (type, more) => chrome.tabs.sendMessage(0, { type, ...more });
const shown = () => window.demoPanel?.frameElement?.getClientRects().length > 0; // minimized, the launcher hides its frame

let turn = 0;
const STOPPED = Symbol('another question, or the visitor');
/** One question's own calls: each stops it once it is no longer its turn. */
const steps = (mine) => {
  const here = () => { if (mine !== turn) throw STOPPED; };
  const until = async (test, ms = 10_000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(40)) { here(); const found = test(); if (found) return found; }
    throw new Error(`The panel shows no answer: ${test}`);
  };
  /** The tab open, its sections `keys` unfolded, the others folded, all loaded. */
  const tab = async (name, keys) => {
    here();
    if ($(`#tab-${name}`).getAttribute('aria-selected') !== 'true') $(`#tab-${name}`).click();
    await until(() => $(`#${name}`)?.childElementCount);
    for (const s of keys ? $$(`#${name} details.section`) : []) if (s.open !== keys.includes(s.dataset.key)) s.open = !s.open;
    await until(() => $$(`#${name} .section-body, #${name} .subview-body`).filter((b) => b.closest('details')?.open ?? true).every((b) => b.childElementCount && !b.querySelector(':scope > .loading, :scope > .skeleton')));
  };
  /** What `find` gives at the top of the panel (the tab's own top without it), once it stays there: found again each time,
   * as the panel may draw it again, fill what follows, or scroll by itself (a detail opened). A wheel first: the panel
   * stops putting back the tab's last scroll position. */
  const top = async (find) => {
    const main = $('main');
    for (let still = 0, last = -1, tries = 0; still < 3 && tries < 60; tries++) {
      here();
      const el = find?.();
      main.dispatchEvent(new window.demoPanel.WheelEvent('wheel'));
      if (el) el.scrollIntoView({ block: 'start' }); else if (!find) main.scrollTop = 0;
      const ready = (el || !find) && !$$('main .tab.active .loading').some((x) => x.checkVisibility());
      still = ready && main.scrollTop === last ? still + 1 : 0;
      last = main.scrollTop;
      await sleep(40);
    }
  };
  const type = (input, text) => { here(); input.value = text; input.dispatchEvent(new window.demoPanel.Event('input', { bubbles: true })); };
  return { here, until, tab, top, type };
};

const ANSWERS = {
  async view({ until, tab, top }) {
    await tab('view', ['field']);
    await chrome.runtime.sendMessage({ type: 'odoo-pick', name: 'partner_id' }); // what its Pick on Page sends for a click on the customer
    const field = () => { const d = $('#view details.section[data-key=field]'); return /partner_id/.test(d?.textContent) && /state in/.test(d.textContent) && d; };
    await until(field);
    await top(field);
  },
  async security({ until, tab, top, type }) {
    await tab('security');
    const who = await until(() => $('#security .sec-ctx .ident'));
    if (!/Marc Demo/.test(who.textContent)) {
      who.click();
      const pop = await until(() => $('#security .ctx-pop:popover-open'));
      type(pop.querySelector('.search input'), 'marc');
      const marc = await until(() => [...pop.querySelectorAll('.suggest li')].find((li) => /Marc Demo/.test(li.textContent)));
      marc.dispatchEvent(new window.demoPanel.MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    }
    // the group rules' title: found by its rule, whatever the panel's language
    const title = () => $$('#security .subview table.matrix tr').find((r) => /Personal Orders/.test(r.textContent))?.closest('tbody').querySelector('.mx-section');
    await until(title);
    await top(title);
  },
  async record({ until, tab, top, type }) {
    await tab('record', ['fields']);
    type($('#record details.section[data-key=fields] input[type=search]'), 'amount_total');
    const row = await until(() => $('#record .field-table > li[data-name="amount_total"]:not([hidden])'));
    if (!row.classList.contains('open')) row.click();
    await until(() => row.querySelector('.detail dd'));
    await top();
  },
  async perf({ until, tab, top }) {
    await tab('perf');
    const row = await until(() => { const rows = $$('#perf table.matrix tr[data-id]'); return rows.find((r) => /web_read/.test(r.textContent)) ?? rows[0]; });
    if (!$('#perf .perf-diag')) row.click();
    const diagnosis = () => { const d = $('#perf .perf-diag'); d?.style.setProperty('scroll-margin-top', '46px'); return d; }; // clear of the bar that sticks above it (Back)
    await until(diagnosis);
    const folds = $$('#perf .groups-pane details, #perf .detail details'); // …, by line, repeated, slowest
    if (folds.length > 2) folds.at(-2).open = true;
    await top(diagnosis);
  },
  async rpc({ until, tab, top }) {
    await tab('rpc');
    const row = await until(() => $$('#rpc .list > li').find((li) => li.querySelector('.name')?.textContent === 'web_read' && /sale\.order/.test(li.textContent)));
    if (!$('#rpc .detail')?.checkVisibility()) row.click();
    await until(() => $('#rpc .detail'));
    await top();
  },
};

/** The order on screen and the panel open on it, as the questions are about both. */
async function atOrder({ here, until }) {
  const { START, drawn, open, shownNow } = await webclient;
  await drawn;
  here();
  if (shownNow()?.model !== 'sale.order' || shownNow().resId !== START.id) await open('?model=sale.order&id=7');
  if (!shown()) await tell('odoo-toggle', { open: true });
  // the panel reads a screen half a second after the page moved, and draws its tab again: not under an answer
  await until(() => performance.now() - (window.demoMoved ?? 0) > 600 && shown() && $('#status')?.textContent.includes(`sale.order#${START.id}`) && !$('#refresh.spin'));
}

async function ask(name) {
  const step = steps(++turn);
  const mine = turn;
  try {
    if (!window.demoPanel) tell('odoo-toggle', { open: true });
    await until0(() => window.demoPanel);
    window.demoPanel.demoQuiet = true; // chrome.js: no focus taken, no smooth scroll
    await atOrder(step);
    for (const pop of $$(':popover-open')) pop.hidePopover();
    await ANSWERS[name](step);
  } catch (e) {
    if (e !== STOPPED) throw e;
  } finally {
    if (mine === turn && window.demoPanel) window.demoPanel.demoQuiet = false;
  }
}
const until0 = async (test) => { while (!test()) await sleep(40); };

window.demo = {
  /** The panel drawn; not open (the visitor minimized it before a reload): the page alone. */
  ready: webclient.then((w) => w.drawn).then(() => until0(() => (sessionStorage['odoo-debug-open'] ? shown() && $('#status')?.textContent.includes('.') && $('main .tab.active')?.childElementCount : document.querySelector('odoo-debug-root')))),
  ask,
  /** The visitor takes over. */
  stop() { turn++; if (window.demoPanel) window.demoPanel.demoQuiet = false; },
  /** What the question is about on the Odoo page. */
  target: (name) => document.querySelector({ view: '[name=partner_id]', security: '.oe_title h1', record: '.o_tax_totals .o_total', perf: '[name=order_line] table', rpc: '.o_form_sheet' }[name]),
  panel: () => window.demoPanel,
  /** Did the visitor change a record? The tour's answers are the sample's: it starts again from /demo/?fresh. */
  changed: () => !!window.demoChanged?.(),
  /** A place of the demo's webclient (chrome.js: the panel's links). */
  open: async (url) => (await webclient).open(url),
};
