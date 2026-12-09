#!/usr/bin/env python3
"""Builds the two pages of docs/design/wide-shell from the website's demo (website/panel/index.html):

  today.html  the demo as the panel draws it today, with more data where the demo has too little to judge the
              owner's points: Record › Fields unfiltered (18 rows of sale.order 7), Translations › Languages
              (?view=langs). Styles: the extension's own panel.css, nothing else.
  mock.html   the same data in the proposed wide shell: panel.css + redesign.css, and the few DOM changes the CSS
              cannot make (the header's sub-nav slot and identity, Record's summary and calmer table, Security's
              rule pane, Languages' aside). ?acting=1 shows "as Marc Demo" in the header.

Run: python3 docs/design/wide-shell/make.py  (no dependencies). Re-run when the demo changes.
"""
import html
import pathlib
import re

HERE = pathlib.Path(__file__).resolve().parent
DEMO = HERE.parents[2] / 'website' / 'panel' / 'index.html'
REL = '../../../website/panel/'
e = html.escape

# ---------------------------------------------------------------- data: sale.order 7 (Odoo 18 demo), a sample of its 100 fields
# name, label, type, relation, value shown (fmtValue), long?, link, flags (short definition), groups label, describeField() line
F = [
    ('access_token', 'Security Token', 'char', '', 'a1c948fb-1dd5-4417-b317-32f4a19bb44e', False, '', [], '', 'Security Token · stored · [portal, sale]'),
    ('activity_ids', 'Activities', 'one2many', 'mail.activity', '[22]', False, '', [], 'Internal User',
     'Activities · → mail.activity · stored · groups base.group_user · [mail] · change → recomputes activity_date_deadline, activity_state, activity_summary, activity_type_id, activity_user_id, my_activity_date_deadline'),
    ('amount_tax', 'Taxes', 'monetary', '', '0', False, '', ['computed', 'readonly'], '',
     'Taxes · stored · ƒ order_line.price_tax, currency_id, company_id · readonly · [sale] · change → recomputes amount_total'),
    ('amount_total', 'Total', 'monetary', '', '1706', False, '', ['computed', 'readonly'], '',
     'Total · stored · ƒ order_line.price_subtotal, currency_id, company_id, payment_term_id · readonly · [sale] · change → recomputes partner_credit_warning'),
    ('amount_untaxed', 'Untaxed Amount', 'monetary', '', '1706', False, '', ['computed', 'readonly'], '',
     'Untaxed Amount · stored · ƒ order_line.price_subtotal, currency_id, company_id, payment_term_id · readonly · [sale] · change → recomputes amount_total, amount_to_invoice'),
    ('client_order_ref', 'Customer Reference', 'char', '', '', False, '', [], '', 'Customer Reference · stored · [sale]'),
    ('company_id', 'Company', 'many2one', 'res.company', 'My Company (San Francisco) (#1)', False, 'res.company/1', ['required', 'indexed'], '',
     'Company · → res.company · stored · required · indexed · [sale] · change → recomputes currency_id, fiscal_position_id, journal_id, pricelist_id, team_id, user_id'),
    ('currency_id', 'Currency', 'many2one', 'res.currency', 'USD (#1)', False, 'res.currency/1', ['computed'], '',
     'Currency · → res.currency · stored · ƒ pricelist_id, company_id · [sale] · change → recomputes amount_tax, amount_total, amount_untaxed'),
    ('date_order', 'Order Date', 'datetime', '', '2026-12-03 18:21:51', False, '', ['required', 'indexed'], '', 'Order Date · stored · required · indexed · [sale]'),
    ('display_name', 'Display Name', 'char', '', 'S00007', False, '', ['computed', 'store=False'], '', 'Display Name · non-stored · ƒ name · readonly · [base]'),
    ('invoice_status', 'Invoice Status', 'selection', '', 'no · Nothing to Invoice', False, '', ['computed', 'readonly'], '',
     'Invoice Status · stored · ƒ state, order_line.invoice_status · readonly · [sale]'),
    ('message_follower_ids', 'Followers', 'one2many', 'mail.followers', '[12, 13]', False, '', [], 'Internal User', 'Followers · → mail.followers · stored · groups base.group_user · [mail]'),
    ('name', 'Order Reference', 'char', '', 'S00007', False, '', ['required', 'indexed'], '', 'Order Reference · stored · required · indexed · [sale]'),
    ('note', 'Terms and conditions', 'html', '', '<p>Payment terms: 30 Days. Delivery within 15 working days of the order confirmation; the prices are firm for 30 days.</p>', True, '', ['computed'], '',
     'Terms and conditions · stored · ƒ partner_id · [sale]'),
    ('order_line', 'Order Lines', 'one2many', 'sale.order.line', '[19, 20, 21]', False, '', [], '',
     'Order Lines · → sale.order.line · stored · [sale] · change → recomputes amount_tax, amount_total, amount_untaxed, invoice_status, delivery_status'),
    ('partner_id', 'Customer', 'many2one', 'res.partner', 'Gemini Furniture (#9)', False, 'res.partner/9', ['required', 'indexed'], '',
     'Customer · → res.partner · stored · required · indexed · [sale] · change → recomputes currency_id, fiscal_position_id, note, partner_invoice_id, partner_shipping_id, pricelist_id, user_id'),
    ('pricelist_id', 'Pricelist', 'many2one', 'product.pricelist', 'Public Pricelist (#1)', False, 'product.pricelist/1', ['computed'], 'Pricelists',
     'Pricelist · → product.pricelist · stored · ƒ partner_id, company_id · groups product.group_product_pricelist · [sale] · change → recomputes currency_id'),
    ('state', 'Status', 'selection', '', 'sale · Sales Order', False, '', ['readonly', 'indexed'], '', 'Status · stored · readonly · indexed · [sale] · change → recomputes invoice_status'),
    ('user_id', 'Salesperson', 'many2one', 'res.users', 'Mitchell Admin (#2)', False, 'res.users/2', ['computed', 'indexed'], '',
     'Salesperson · → res.users · stored · ƒ partner_id · indexed · [sale] · change → recomputes team_id'),
]

ACTIVE = [('English (US)', 'en_US', True, 3), ('French / Français', 'fr_FR', False, 1), ('Vietnamese / Tiếng Việt', 'vi_VN', False, 1)]
OFF = [('Arabic / الْعَرَبيّة', 'ar_001'), ('Bulgarian / български', 'bg_BG'), ('Catalan / Català', 'ca_ES'), ('Chinese (Simplified) / 简体中文', 'zh_CN'),
       ('Chinese (Traditional) / 繁體中文', 'zh_TW'), ('Croatian / hrvatski jezik', 'hr_HR'), ('Czech / Čeština', 'cs_CZ'), ('Danish / Dansk', 'da_DK'),
       ('Dutch / Nederlands', 'nl_NL'), ('English (UK)', 'en_GB'), ('Estonian / Eesti keel', 'et_EE'), ('Finnish / Suomi', 'fi_FI'),
       ('French (BE) / Français (BE)', 'fr_BE'), ('French (CA) / Français (CA)', 'fr_CA'), ('German / Deutsch', 'de_DE'), ('German (CH) / Deutsch (CH)', 'de_CH'),
       ('Greek / Ελληνικά', 'el_GR'), ('Hebrew / עִבְרִי', 'he_IL'), ('Hindi / हिंदी', 'hi_IN'), ('Hungarian / Magyar', 'hu_HU'),
       ('Indonesian / Bahasa Indonesia', 'id_ID'), ('Italian / Italiano', 'it_IT'), ('Japanese / 日本語', 'ja_JP'), ('Korean (KR) / 한국어 (KR)', 'ko_KR'),
       ('Latvian / latviešu valoda', 'lv_LV'), ('Lithuanian / Lietuvių kalba', 'lt_LT'), ('Norwegian Bokmål / Norsk bokmål', 'nb_NO'), ('Persian / فارسی', 'fa_IR'),
       ('Polish / Język polski', 'pl_PL'), ('Portuguese / Português', 'pt_PT'), ('Portuguese (BR) / Português (BR)', 'pt_BR'), ('Romanian / română', 'ro_RO'),
       ('Russian / русский язык', 'ru_RU'), ('Serbian (Latin) / srpski', 'sr@latin'), ('Slovak / Slovenský jazyk', 'sk_SK'), ('Slovenian / slovenščina', 'sl_SI'),
       ('Spanish / Español', 'es_ES'), ('Spanish (MX) / Español (MX)', 'es_MX'), ('Swedish / Svenska', 'sv_SE'), ('Thai / ภาษาไทย', 'th_TH'),
       ('Turkish / Türkçe', 'tr_TR'), ('Ukrainian / українська', 'uk_UA')]

SYM = {True: '<span class="sym yes"><span class="ic" data-icon="check">✓</span></span>', 'na': '<span class="sym na">·</span>'}


def wbr(name: str) -> str:
    return re.sub(r'(?<=[_.])', '<wbr>', e(name))


def pill(text: str, cls: str = '') -> str:
    return f'<span class="pill{(" " + cls) if cls else ""}">{text}</span>'


def link(target: str) -> str:
    return f'<a class="btn" target="_blank" aria-label="Open /odoo/{target}" title="Open {target}"></a>' if target else ''


def section(key: str, title: str, body: str) -> str:
    return (f'<details class="section" data-key="{key}" open>\n<summary class="section-head"><h3>{title}</h3><span class="section-note"></span>'
            f'<span class="spacer"></span><span class="section-tools"></span></summary>\n<div class="section-body">{body}</div></details>\n')


SEARCH = ('<span class="search" data-icon="search" data-kind="filter"><input type="search" spellcheck="false" autocomplete="off" tabindex="-1" '
          'placeholder="{ph}" aria-label="{ph}" value="{v}"><kbd class="search-key" aria-hidden="true">/</kbd>'
          '<button type="button" class="icon-btn search-clear" data-icon="close" title="Clear" aria-label="Clear" tabindex="-1"></button></span>')

# ---------------------------------------------------------------- Record, today (record.tab.ts as it draws it)


def record_today() -> str:
    ident = ('<dl class="facts kv">'
             '<div class="fact"><dt>model</dt><dd>sale.order</dd></div><div class="fact"><dt>id</dt><dd>7</dd></div>'
             '<div class="fact"><dt>xmlid</dt><dd>sale.sale_order_7 (noupdate)</dd></div>'
             '<div class="fact"><dt>created by</dt><dd>OdooBot (#1) · 2026-12-03 18:21:51</dd></div>'
             '<div class="fact"><dt>last updated by</dt><dd>OdooBot (#1) · 2026-12-03 18:21:51</dd></div></dl>')
    chips = ''.join(f'<button type="button" class="chip" aria-pressed="false" tabindex="-1">{c}</button>' for c in ['Stored', 'Computed', 'Relational', 'Required', 'groups'])
    bar = (f'<div class="toolbar filter-bar">{SEARCH.format(ph="Filter fields", v="")}<span class="muted">100 fields</span>{chips}'
           '<button type="button" class="chip" tabindex="-1">Copy as JSON</button>'
           '<div class="list-head" aria-hidden="true"><span>Field</span><span>Type</span><span>Value</span><span>Definition</span></div></div>')
    rows = []
    for name, label, typ, rel, val, long, target, flags, groups, meta in F:
        lock = f'<span class="pill info lock" title="groups …">{e(groups)}</span>' if groups else ''
        v = (f'<button type="button" class="copy grow val{" long" if len(val) > 40 else ""}" tabindex="-1">{e(val)}</button>' if val else '<span class="grow"></span>')
        rows.append(f'<li aria-expanded="false" tabindex="-1"><div class="row"><button type="button" class="copy name" tabindex="-1">{wbr(name)}</button>'
                    f'{pill(wbr(typ))}{lock}<span class="value-cell">{v}{link(target)}</span></div><div class="meta">{e(meta)}</div></li>')
    fields = bar + '<ul class="list field-table">' + ''.join(rows) + '</ul>'
    return section('identity', 'About this record', ident) + section('fields', 'Fields', fields) + compare_section()


def compare_section() -> str:
    return section('compare', 'Compare saved records', '<div class="compare"><div class="toolbar compare-bar pad-x"><button type="button" class="chip" tabindex="-1">Pin current record</button></div>'
                   '<p class="note compare-intro pad-x">Select 2–5 saved records in a list or kanban, or pin one and open another. Unsaved edits are not compared; Reload Data clears the pin.</p></div>')

# ---------------------------------------------------------------- Record, mock


def record_mock() -> str:
    # the summary: what the header does not say (it says model and id), one line of facts, the label over its value
    summary = ('<dl class="facts rec-sum">'
               '<div class="fact"><dt>Name</dt><dd><button type="button" class="copy" tabindex="-1">S00007</button></dd></div>'
               '<div class="fact"><dt>External id</dt><dd><button type="button" class="copy" tabindex="-1">sale.sale_order_7</button> <span class="pill">noupdate</span></dd></div>'
               '<div class="fact"><dt>Created</dt><dd>2026-12-03 18:21:51 <span class="muted">· OdooBot #1</span></dd></div>'
               '<div class="fact"><dt>Last updated</dt><dd>2026-12-03 18:21:51 <span class="muted">· OdooBot #1</span></dd></div></dl>')
    # the quick filters stay toggle chips (their state in sight), made quiet: no box until pressed; Copy as JSON at the end
    chips = ''.join(f'<button type="button" class="chip" aria-pressed="false" tabindex="-1">{c}</button>' for c in ['Stored', 'Computed', 'Relational', 'Required', 'groups'])
    menu = ('<span class="muted show-only">Show only</span>' + chips + '<button type="button" class="chip copy-json" tabindex="-1">Copy as JSON</button>')
    bar = (f'<div class="toolbar filter-bar">{SEARCH.format(ph="Filter fields", v="")}<span class="muted">100 fields</span>{menu}'
           '<div class="list-head" aria-hidden="true"><span>Field</span><span>Value</span><span>Definition</span></div></div>')
    rows = []
    for i, (name, label, typ, rel, val, long, target, flags, groups, meta) in enumerate(F):
        lock = f'<span class="ic fx-lock" data-icon="lock" title="Only for: {e(groups)}" aria-label="Only for: {e(groups)}"></span>' if groups else ''
        v = (f'<button type="button" class="copy grow val{" long" if len(val) > 40 else ""}" tabindex="-1">{e(val)}</button>' if val else '<span class="grow val none">—</span>')
        defn = (f'<span class="fx-def"><span class="fx-type">{e(typ)}</span>{f"<span class=fx-rel>{e(rel)}</span>" if rel else ""}'
                f'{"".join(f"<span class=fx-flag>{e(x)}</span>" for x in flags)}{lock}</span>')
        is_open = name == 'note'
        detail = ''
        if is_open:
            detail = ('<div class="detail"><div class="fx-open-val"><pre class="code-plain boxed fx-html">&lt;p&gt;Payment terms: 30 Days. Delivery within 15 working days of the order confirmation; the prices are firm for 30 days.&lt;/p&gt;</pre></div></div>')
        rows.append(f'<li class="{"open" if is_open else ""}" aria-expanded="{"true" if is_open else "false"}" tabindex="-1"><div class="row">'
                    f'<span class="fx-name"><button type="button" class="copy name" tabindex="-1">{wbr(name)}</button><span class="fx-label">{e(label)}</span></span>'
                    f'<span class="value-cell">{v}{link(target)}</span>{defn}</div><div class="meta">{e(meta)}</div>{detail}</li>')
    fields = bar + '<ul class="list field-table calm">' + ''.join(rows) + '</ul>'
    return section('identity', 'About this record', summary) + section('fields', 'Fields', fields) + compare_section()

# ---------------------------------------------------------------- Translations › Languages (translations.langs.ts)


def langs_active_table() -> str:
    rows = ''.join(
        f'<tr><td class="mx-label"><div class="mx-name"><div class="mx-text"><div class="row">{e(n)}</div><div class="meta">{c}</div></div></div></td>'
        f'<td class="c">{SYM[True] if mine else SYM["na"]}</td><td class="c n">{u}</td>'
        f'<td class="c"><div class="row"><button type="button" class="chip" tabindex="-1">Update</button>{"" if mine else "<button type=button class=chip tabindex=-1>Use</button>"}</div></td></tr>'
        for n, c, mine, u in ACTIVE)
    return ('<table class="matrix" style="--mx-n: 3;"><thead><tr><th>Language</th><th class="c">Yours</th><th class="c n">Users</th><th class="c"></th></tr></thead>'
            f'<tbody>{rows}</tbody></table>')


def langs_off_table(shown: bool) -> str:
    rows = ''.join(f'<tr{"" if shown else " hidden"}><td class="mx-label"><div class="mx-name"><div class="mx-text"><div class="row">{e(n)}</div><div class="meta">{e(c)}</div></div></div></td>'
                   f'<td class="c"><div class="row"><button type="button" class="chip" tabindex="-1">Activate</button></div></td></tr>' for n, c in OFF)
    return f'<table class="matrix langs-off" style="--mx-n: 1;"><thead><tr><th>Language</th><th class="c"></th></tr></thead><tbody>{rows}</tbody></table>'


LEGEND = '<div class="note legend">Users: internal users with this language. Update reloads the terms from the modules, like a module upgrade.</div>'


def sec(title: str, body: str, hidden: bool = False, note: str = '') -> str:
    n = f'<span class="section-note">{note}</span>' if note else ''
    return f'<section class="section"{" hidden" if hidden else ""}><div class="section-head"><h3>{title}</h3>{n}</div><div class="section-body">{body}</div></section>'


def langs_today() -> str:
    bar = f'<div class="toolbar filter-bar">{SEARCH.format(ph="Filter languages", v="")}<span class="muted">3 languages</span></div>'
    return bar + sec('Active', langs_active_table()) + sec('Not active', langs_off_table(False), hidden=True) + LEGEND


def langs_mock() -> str:
    bar = f'<div class="toolbar filter-bar">{SEARCH.format(ph="Filter languages", v="")}<span class="muted">45 languages</span></div>'
    main = sec('Active', langs_active_table()) + LEGEND
    aside = sec('Not active', langs_off_table(True), note='Activate loads its terms for every installed module')
    return (bar + '<div class="split langs-split"><div class="split-main">' + main + '</div><aside class="split-aside"><div class="split-inner">'
            + aside + '</div></aside></div>')

# ---------------------------------------------------------------- Security › Record: the rule opened, in the aside (mock)


RULE_PANE = ('<section class="section rule-pane"><div class="section-head"><h3>Rule</h3></div><div class="section-body">'
             '<div class="pane-title"><span class="name">Personal Orders</span><span class="muted">group rule · Sales / User: Own Documents Only · read, write, create, delete</span></div>'
             '<div class="rule-detail">'
             '<div class="kv-line"><span class="muted">As written</span><code class="code-plain">[\'|\', (\'user_id\', \'=\', user.id), (\'user_id\', \'=\', False)]</code></div>'
             '<div class="kv-line"><span class="muted">For the user</span><code class="code-plain">[\'|\', (\'user_id\', \'=\', 6), (\'user_id\', \'=\', False)]</code></div>'
             '<div class="kv-line"><span class="muted">This record</span><span><span class="sym no"><span class="ic" data-icon="close">✗</span></span> doesn\'t match it: read, write, create, delete refused by it</span></div>'
             '</div><p class="note">The next rule: ↑ ↓ in the table. A rule refused for the user opens here first.</p></div></section>')

# ---------------------------------------------------------------- the pages

LANGS_VIEW_JS = '''
    // Translations: Find a text, or Languages (?view=langs), as the real sub-nav switches its view
    const tr = document.querySelector('#translations');
    const views = { find: tr.querySelector('.subview-body').innerHTML, langs: %s };
    const trTabs = [...tr.querySelectorAll('.subnav [role=tab]')];
    const trShow = (v) => {
      tr.querySelector('.subview-body').innerHTML = views[v];
      const label = v === 'langs' ? 'Languages' : 'Find a text';
      trTabs.forEach((b) => b.setAttribute('aria-selected', String(b.textContent === label)));
    };
    trTabs.forEach((b) => b.addEventListener('click', () => { if (b.textContent === 'Languages') trShow('langs'); else if (b.textContent === 'Find a text') trShow('find'); }));
    if (new URLSearchParams(location.search).get('view') === 'langs') trShow('langs');
'''

MOCK_JS = '''
    // The shell's part of the proposal (entrypoints/panel/index.ts in the plan): on the wide panel the open tab's sub-nav
    // goes up into the header line, between the context and the identity; back into its tab when the tab closes, when
    // the panel gets narrow, or when it would cut the model's name (then it keeps its band under the header, as today).
    const wideMq = matchMedia('(min-width: 900px)');
    const subnavSlot = document.getElementById('top-subnav');
    let up = null, marker = null;
    function hoist() {
      if (up) { marker.replaceWith(up); up = null; }
      document.body.classList.remove('subnav-up');
      const head = document.querySelector('main > .tab.active .subview-head');
      if (!wideMq.matches || !head) return;
      marker = document.createComment('sub-nav');
      head.replaceWith(marker); subnavSlot.append(head); up = head;
      document.body.classList.add('subnav-up');
      const row = document.querySelector('.brand-row'), model = document.querySelector('#status .model');
      if (row.scrollWidth > row.clientWidth + 1 || (model && model.scrollWidth > model.clientWidth + 1)) {
        marker.replaceWith(up); up = null; document.body.classList.remove('subnav-up'); // does not fit: its band, as today
      }
    }
    for (const b of document.querySelectorAll('.tabs button')) b.addEventListener('click', hoist);
    wideMq.addEventListener('change', hoist);
    addEventListener('resize', hoist);
    hoist();
    if (new URLSearchParams(location.search).get('acting')) document.querySelector('.who-acting').hidden = false;
'''


def build() -> None:
    demo = DEMO.read_text()
    demo = demo.replace('href="panel.css"', f'href="{REL}panel.css"').replace('src="icon-32.png"', f'src="{REL}icon-32.png"')
    rec_a = demo.index('<section id="record"')
    rec_b = demo.index('<section id="view"')
    open_tag = demo[rec_a:demo.index('>', rec_a) + 1]

    # today
    today = demo[:rec_a] + open_tag + record_today() + '</section>\n    ' + demo[rec_b:]
    today = today.replace('<title>Odoo Debug panel (demo)</title>', '<title>Wide shell: today</title>')
    today = today.replace('  </script>\n</body>', LANGS_VIEW_JS % repr(langs_today()) + '  </script>\n</body>')
    (HERE / 'today.html').write_text(today)

    # mock
    mock = demo[:rec_a] + open_tag + record_mock() + '</section>\n    ' + demo[rec_b:]
    mock = mock.replace('<title>Odoo Debug panel (demo)</title>', '<title>Wide shell: mock</title>')
    mock = mock.replace(f'<link rel="stylesheet" href="{REL}panel.css">', f'<link rel="stylesheet" href="{REL}panel.css">\n<link rel="stylesheet" href="redesign.css">')
    # header: the identity leaves the context for the right side (user over database, as Odoo's own user menu in debug
    # mode); a slot for the open tab's sub-nav after the context
    who = re.search(r'<span class="status-who">.*?</span></span>', mock).group(0)
    mock = mock.replace(who, '')
    stack = ('<span class="who-stack" id="who"><span class="who-line1"><span class="who-user" title="User: Mitchell Admin">Mitchell Admin</span>'
             '<span class="who-acting" title="Security is simulating Marc Demo" hidden>as Marc Demo</span></span>'
             '<span class="who-db" data-icon="database" title="Database: prod_acme">prod_acme</span></span>')
    mock = mock.replace('<span id="odoo-version">', '<nav id="top-subnav" class="top-subnav" aria-label="Views of the open tab"></nav>\n      <span id="odoo-version">')
    mock = mock.replace('<button id="refresh"', stack + '\n      <button id="refresh"', 1)
    # Security › Record: the rule opened in the aside, under To allow it; its row selected in the table
    mock = mock.replace('<tr class="opens" aria-expanded="false" tabindex="-1">\n                  <td class="mx-label">\n                    <div class="mx-name"><span class="mx-marks"><span class="mark has"><span class="ic" data-icon="dot">●</span></span></span><div class="mx-text"><div class="row">Personal Orders',
                        '<tr class="opens selected" aria-expanded="true" tabindex="-1">\n                  <td class="mx-label">\n                    <div class="mx-name"><span class="mx-marks"><span class="mark has"><span class="ic" data-icon="dot">●</span></span></span><div class="mx-text"><div class="row">Personal Orders', 1)
    aside_end = mock.index('</div></aside></div>', mock.index('<section id="security"'))
    mock = mock[:aside_end] + RULE_PANE + mock[aside_end:]
    mock = mock.replace('  </script>\n</body>', LANGS_VIEW_JS % repr(langs_mock()) + MOCK_JS + '  </script>\n</body>')
    (HERE / 'mock.html').write_text(mock)


if __name__ == '__main__':
    build()
    print('today.html, mock.html written')
