// chrome.* for the extension's own code in the live demo (docs/design/website/PLAN-3.md): the members src/ uses, and no
// more. Loaded before that code in every frame of it: /demo/ itself (the inspected "tab": content scripts and
// background.js), the panel (in the page, or in its own window) and the toolbar popup. All are same-origin, so a function
// runs in the tab by a direct call; messages go over a BroadcastChannel, which reaches frames and windows alike.
(() => {
  const ROOT = new URL('.', document.currentScript.src).href; // …/demo/
  const isTab = (w) => { try { return new URL('.', w.location.href).href === ROOT; } catch { return false; } }; // gone, or another site's
  /** The window of /demo/: this one, the panel's parent, what opened the panel's own window, or the popup's sibling. */
  const tabWindow = () => [window, parent, opener, ...Array.from({ length: parent.length }, (_, i) => parent[i])].find((w) => w && isTab(w));
  const tab = tabWindow();
  const inTab = tab === window;
  const popup = location.pathname.endsWith('/popup/index.html');
  const ownWindow = !inTab && parent === window && new URLSearchParams(location.search).get('tab');

  // The tab's id: the frames of one browser tab share its sessionStorage, and a reload keeps it.
  const TAB = Number(ownWindow || (sessionStorage['demo-tab'] ??= Math.ceil(Math.random() * 1e9)));
  const tabInfo = () => ({ id: TAB, index: 0, windowId: 0, active: true, url: tabWindow()?.location.href });
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  /** To the page around the demo, if there is one (the landing page). */
  const tell = (data) => { const w = popup ? parent : tab?.parent; if (w && w !== tab && w !== window) w.postMessage(data, location.origin); };

  const on = { content: [], extension: [], command: [], updated: [], tabRemoved: [], windowRemoved: [], bounds: [], storage: [] };
  const event = (name) => ({ addListener: (f) => { on[name].push(f); } });
  const fire = (name, ...args) => { for (const f of on[name]) f(...args); };

  // ---------- messages: runtime.sendMessage reaches the extension's pages, tabs.sendMessage the tab's content scripts ----------
  const bus = new BroadcastChannel(`odoo-debug-demo-${TAB}`);
  const waiting = new Map(); // message id → resolve
  let sent = 0;
  const post = (packet) => { bus.postMessage(packet); if (inTab) setTimeout(receive, 0, packet); }; // background.js and the content scripts share the tab's window
  function receive({ to, id, msg, sender, answer, event: name, args }) {
    if (name) return fire(name, ...args);
    if (!to) { waiting.get(id)?.(answer); return void waiting.delete(id); }
    let answered = false, later = false;
    const reply = (value) => { if (!answered) post({ id, answer: clone(value) }); answered = true; };
    for (const f of on[to]) later = f(msg, sender, reply) === true || later;
    if (inTab && !later) reply(); // both ends that answer are here: heard, nothing to say
  }
  bus.onmessage = (e) => receive(e.data);
  const send = (to, msg) => new Promise((resolve) => {
    const id = `${location.pathname}${performance.timeOrigin}:${++sent}`;
    waiting.set(id, resolve);
    setTimeout(() => { if (waiting.delete(id)) resolve(undefined); }, 2000); // the tab is loading
    post({ to, id, msg: clone(msg), sender: popup ? {} : { tab: tabInfo() } });
  });

  // ---------- storage.local over localStorage: `theme` is the site's own key ----------
  const PREFIX = 'odoo-debug-ext-';
  const keyOf = (k) => (k === 'theme' ? k : PREFIX + k);
  const parse = (k, text) => (text == null ? undefined : k === 'theme' ? text : JSON.parse(text));
  const area = (store) => ({
    get: async (keys) => {
      await manifestRead;
      return Object.fromEntries([keys].flat().map((k) => [k, parse(k, store.getItem(keyOf(k)))]).filter(([, v]) => v !== undefined));
    },
    set: async (items) => {
      for (const [k, v] of Object.entries(items)) {
        const oldValue = parse(k, store.getItem(keyOf(k)));
        if (k === 'theme' && v === 'auto') store.removeItem(k); // no key: the system's
        else store.setItem(keyOf(k), k === 'theme' ? v : JSON.stringify(v));
        if (store !== localStorage) continue;
        fire('storage', { [k]: { oldValue, newValue: clone(v) } }, 'local'); // the other frames: the storage event
        if (k === 'theme') tell({ demo: 'theme', theme: v });
      }
    },
  });
  addEventListener('storage', (e) => {
    const k = e.key === 'theme' ? e.key : e.key?.startsWith(PREFIX) && e.key.slice(PREFIX.length);
    if (k && e.storageArea === localStorage) fire('storage', { [k]: { oldValue: parse(k, e.oldValue), newValue: parse(k, e.newValue) } }, 'local');
  });

  // ---------- windows: the panel in its own one. Held by the tab that opened it; after the tab's reload the window says it is there ----------
  const windows = new Map(); // id → its window
  const watch = (id, w) => {
    windows.set(id, w);
    const bounds = () => [w.screenX, w.screenY, w.outerWidth, w.outerHeight];
    let last = String(bounds());
    const timer = setInterval(() => {
      if (w.closed) { clearInterval(timer); windows.delete(id); return fire('windowRemoved', id); }
      const [left, top, width, height] = bounds();
      if (String(bounds()) !== last) fire('bounds', { id, left, top, width, height });
      last = String(bounds());
    }, 500);
  };
  if (inTab) window.demoOwnWindow = (w) => { if (!windows.size) watch(TAB, w); };
  if (ownWindow) {
    setInterval(() => {
      if (isTab(opener)) { try { opener.demoOwnWindow?.(window); } catch { /* loading */ } } else fire('tabRemoved', TAB);
    }, 300);
  }

  /** An address of the inspected Odoo (/odoo/…, a module's file): this site has no such page, the demo's webclient opens it. */
  const isOdoo = (href) => { const url = new URL(href, location.href); return url.protocol.startsWith('http') && url.origin === location.origin && !url.href.startsWith(ROOT); };
  const open = (href) => {
    if (!isOdoo(href)) return;
    tabWindow().demo.open(href);
    chrome.tabs.sendMessage(TAB, { type: 'odoo-full', on: false }); // full screen, the panel would hide it
  };

  const popupManifest = {};
  // before the first storage read answers, so that getManifest() can stay synchronous
  const manifestRead = popup ? fetch(`${ROOT}ext/manifest.json`).then((r) => r.json()).then((m) => Object.assign(popupManifest, m)) : null;
  const glyphs = (keys) => (navigator.platform.startsWith('Mac') ? keys.replace('Alt', '⌥').replace('Shift', '⇧').replaceAll('+', '') : keys);

  window.chrome = {
    runtime: {
      id: 'odoo-debug-demo',
      getURL: (path) => `${ROOT}ext/${path}`,
      getManifest: () => popupManifest,
      sendMessage: (msg) => send('extension', msg),
      onMessage: { addListener: (f) => { on[inTab && !document.currentScript?.src.endsWith('/background.js') ? 'content' : 'extension'].push(f); } },
      onInstalled: { addListener: () => {} },
    },
    storage: { local: area(localStorage), session: area(sessionStorage), onChanged: event('storage') },
    i18n: { getUILanguage: () => { const w = popup ? parent : tab?.parent; return (w && w !== tab && w.document.documentElement.lang) || navigator.language; } },
    tabs: {
      getCurrent: async () => tabInfo(),
      get: async (id) => { if (id !== TAB || !tabWindow()) throw new Error(`No tab with id: ${id}.`); return tabInfo(); },
      query: async () => (tabWindow() ? [tabInfo()] : []),
      update: async () => { tabWindow().top.focus(); },
      create: async ({ url }) => { open(url); },
      sendMessage: (_id, msg) => send('content', msg),
      onUpdated: event('updated'),
      onRemoved: event('tabRemoved'),
    },
    scripting: {
      /** The function's source, run in the tab's own realm: its location, document, fetch and odoo are the tab's. */
      executeScript: async ({ func, args = [] }) => {
        const w = tabWindow();
        if (!w) throw new Error('No tab.');
        const result = await w.eval(`(${func})`)(...w.JSON.parse(JSON.stringify(args)));
        return [{ frameId: 0, result: clone(result) ?? null }];
      },
    },
    windows: {
      create: async ({ url, incognito, left, top, width, height }) => {
        if (incognito) throw new Error('This demo has no login page. Install Odoo Debug and run it on your Odoo.'); // Security's "log in as"
        const at = Object.entries({ left, top, width, height }).filter(([, v]) => v != null).map(([k, v]) => `${k}=${v}`);
        const w = window.open(url, `odoo-debug-${TAB}`, ['popup', ...at].join());
        if (!w) return null; // blocked
        watch(TAB, w);
        return { id: TAB };
      },
      get: async (id) => {
        for (let i = 0; i < 4 && !windows.has(id); i++) await new Promise((r) => setTimeout(r, 200)); // this page was just loaded: the window says so
        if (!windows.has(id)) throw new Error(`No window with id: ${id}.`);
        return { id };
      },
      update: async (id) => { (windows.get(id) ?? window.top).focus(); },
      remove: async (id) => { windows.get(id)?.close(); },
      onRemoved: event('windowRemoved'),
      onBoundsChanged: event('bounds'),
    },
    commands: {
      getAll: async () => Object.entries(popupManifest.commands).map(([name, c]) => ({ name, description: c.description, shortcut: glyphs(c.suggested_key?.default ?? '') })),
      onCommand: event('command'),
    },
    cookies: { get: async () => ({ httpOnly: true, secure: false, sameSite: 'unspecified', session: false }) }, // as Odoo sets session_id
    downloads: { download: async ({ url, filename }) => { Object.assign(document.createElement('a'), { href: url, download: filename.split('/').pop() }).click(); return 1; } },
    extension: { getViews: () => (popup && parent !== window ? [window] : []) },
    // the toolbar icon is the landing page's
    action: { disable: () => {} },
    declarativeContent: {},
  };

  // The manifest's shortcuts, whichever frame has the focus.
  addEventListener('keydown', (e) => {
    const command = e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && { KeyO: 'toggle-panel', KeyD: 'toggle-debug' }[e.code];
    if (!command) return;
    e.preventDefault();
    post({ event: 'command', args: [command, tabInfo()] });
  }, true);

  // What the visitor does, for the page around: their own events only, not the tour's.
  const touched = (e) => {
    if (!e.isTrusted || popup) return;
    // a finger that goes down may be scrolling past: its tap is the click
    if (e.type === 'keydown' || (e.type === 'click') === (e.pointerType === 'touch')) { tell({ demo: 'touch' }); tab?.demo?.stop(); }
    if (inTab) return;
    const shown = () => document.querySelector('.tabs .active')?.dataset.tab;
    const before = shown();
    setTimeout(() => { if (shown() !== before) tell({ demo: 'tab', tab: shown() }); });
  };
  for (const type of ['pointerdown', 'keydown', 'click']) addEventListener(type, touched, true);

  if (inTab) {
    // tabs.onUpdated: the webclient moves with the history API, once drawn too (no event for the page's load: the panel would
    // read the same screen a second time). demoMoved: when, for demo.js: the panel draws its tab again half a second later.
    const moved = () => { window.demoMoved = performance.now(); post({ event: 'updated', args: [TAB, { url: location.href }, tabInfo()] }); };
    for (const name of ['pushState', 'replaceState']) {
      const real = history[name];
      history[name] = function (...args) { Reflect.apply(real, this, args); moved(); };
    }
    addEventListener('popstate', moved);
  } else if (popup) {
    window.close = () => tell({ demo: 'popup-close' });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector(':popover-open')) close(); }); // a menu closes first
  } else {
    if (!ownWindow && tab) {
      tab.demoPanel = window; // its iframe is in a closed shadow root
      // odoo.css leaves room under the page for the panel lying over it on a phone
      new tab.ResizeObserver(([{ contentRect }]) => tab.document.documentElement.toggleAttribute('data-panel', contentRect.width > 0)).observe(frameElement);
    }
    // Nothing the panel does by itself moves the page around it: a scroll stays in the panel (the browser's would go on to
    // the landing page), and the tour (demo.js) takes no focus.
    Element.prototype.scrollIntoView = function ({ block = 'start', behavior } = {}) {
      for (let box = this.parentElement; box; box = box.parentElement) {
        if (box.scrollHeight <= box.clientHeight || !/auto|scroll/.test(getComputedStyle(box).overflowY)) continue;
        const own = this.getBoundingClientRect(), view = box.getBoundingClientRect();
        const up = own.top - view.top - box.clientTop - (parseFloat(getComputedStyle(this).scrollMarginTop) || 0), down = own.bottom - view.top - box.clientTop - box.clientHeight;
        const by = block === 'center' ? (up + down) / 2 : block === 'start' ? up : up < 0 ? up : Math.max(0, Math.min(down, up));
        box.scrollBy({ top: by, behavior: window.demoQuiet ? 'instant' : behavior });
      }
    };
    // An app's icon is a file of its module: the demo's server has it, or it is left out. So are the pictures of its description.
    const setter = (proto, name, set) => { const real = Object.getOwnPropertyDescriptor(proto, name); Object.defineProperty(proto, name, { ...real, set(v) { set.call(this, v, (x) => real.set.call(this, x)); } }); };
    setter(HTMLImageElement.prototype, 'src', async function (url, real) {
      if (!isOdoo(url)) return real(url);
      const r = await tab.__odooDebugHook.fetch(new URL(url).pathname);
      this.hidden = !r.ok;
      if (r.ok) real(URL.createObjectURL(await r.blob()));
    });
    setter(HTMLIFrameElement.prototype, 'srcdoc', (html, real) => real(html.replace(/<img\b[^>]*>/gi, '')));
    for (const it of [HTMLElement.prototype, window]) {
      const real = it.focus;
      it.focus = function (...args) { if (!window.demoQuiet) Reflect.apply(real, this, args); };
    }
    addEventListener('click', (e) => {
      const link = e.target.closest?.('a[href]');
      if (!link || !isOdoo(link.href)) return;
      e.preventDefault();
      open(link.href);
    });
  }
})();
