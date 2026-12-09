#!/usr/bin/env python3
"""Builds the two pages of docs/design/security-user from the website's demo (website/panel/index.html?tab=security):

  today.html  Security's user bar as the panel draws it today (security.bar.ts), in the states the owner tried:
              ?state=collapsed (yourself, folded), open (unfolded: the searches, 12 companies as chips),
              compare (folded, a user compared), acting (folded, Marc Demo simulated: the demo's own).
  mock.html   the proposed bar (redesign.css over panel.css): one line of three slots, each opening a popover:
              ?state=collapsed, user (the user's picker open), companies (12 companies, their picker open),
              compare (a user compared), acting (Marc Demo simulated, header "as Marc Demo").

Only the bar changes; the view under it is the demo's (Security › Record for Marc Demo) in every state.
Run: python3 docs/design/security-user/make.py  (no dependencies). Shots: node docs/design/security-user/shoot.mjs
"""
import html
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
DEMO = HERE.parents[2] / 'website' / 'panel' / 'index.html'
REL = '../../../website/panel/'
e = html.escape

# ---------------------------------------------------------------- data (Odoo 18 demo + the owner's companies)
ME = dict(name='Mitchell Admin', ini='MA', login='admin', id=2, groups=157)
MARC = dict(name='Marc Demo', ini='MD', login='demo', id=6, groups=10)
JOEL = dict(name='Joel Willis', ini='JW', login='portal', id=7, groups=2, kind='portal')
COMPANIES = ['AE', 'BE Company CoA', 'Dominicana', 'My Belgian Company', 'My Belgian Office', 'My Belgian Restaurant',
             'My Company (Chicago)', 'My Company (San Francisco)', 'My Indian Company', 'My Mexican Company',
             'My US Company', 'oksh2']
CURRENT = 'My Company (San Francisco)'
ON = [CURRENT, 'My Company (Chicago)', 'My US Company']  # the current one first


def groups(n: int) -> str:
    return f'{n} group' if n == 1 else f'{n} groups'


# ---------------------------------------------------------------- today (security.bar.ts as it draws)
def search(placeholder: str, n: int) -> str:
    return (f'<span class="search" data-icon="search" data-kind="pick"><input type="search" spellcheck="false" autocomplete="off" tabindex="-1" '
            f'placeholder="{placeholder}" aria-label="{placeholder}" role="combobox" aria-autocomplete="list" aria-controls="search-list-{n}" aria-expanded="false">'
            f'<button type="button" class="icon-btn search-clear" data-icon="close" title="Clear" aria-label="Clear" tabindex="-1"></button>'
            f'<ul class="suggest" role="listbox" hidden id="search-list-{n}"></ul></span>')


def today_bar(summary: str, open_: bool) -> str:
    chips = ''.join(f'<button type="button" class="chip" aria-pressed="{str(c in ON[:1]).lower()}" tabindex="-1"'
                    f'{" title=\"The current company (the first one on)\"" if c == CURRENT else ""}>{"★ " if c == CURRENT else ""}{e(c)}</button>'
                    for c in COMPANIES)
    who = (f'<span class="row who"><span class="strong">{ME["name"]}</span><span class="pill accent">me</span>'
           f'<span class="muted">{ME["login"]} · #{ME["id"]} · {groups(ME["groups"])}</span></span>')
    return (f'<div class="sec-bar"><details class="sec-who"{" open" if open_ else ""}>'
            f'<summary><span class="muted">User</span><span class="who-line">{e(summary)}</span><span class="sec-change">Change</span></summary>'
            f'<dl class="facts">'
            f'<div class="fact"><dt>User</dt><dd>{who}{search("Search a user", 1)}</dd></div>'
            f'<div class="fact"><dt>Companies</dt><dd>{chips}</dd></div>'
            f'<div class="fact"><dt>Compare with</dt><dd>{search("Search a user to compare", 2)}</dd></div>'
            f'<div class="fact"><dt></dt><dd><label class="check archived-box"><input type="checkbox" tabindex="-1"> <span>Archived too</span></label>'
            f'<button type="button" class="chip sec-close" tabindex="-1">Close</button></dd></div>'
            f'</dl></details><div></div></div>')


TODAY = {
    'collapsed': today_bar(f'{ME["name"]} · (me) · {groups(ME["groups"])}', False),
    'open': today_bar(f'{ME["name"]} · (me) · {groups(ME["groups"])}', True),
    'compare': today_bar(f'{ME["name"]} · (me) · {groups(ME["groups"])} · ↔ {MARC["name"]}', False),
    'acting': today_bar(f'{MARC["name"]} · {groups(MARC["groups"])}', False),
}

# ---------------------------------------------------------------- mock: one line, three slots, popovers


def ident(u: dict, anchor: str, *, me=False, acting=False, expanded=False, label='') -> str:
    """A person as a button that opens their picker: initials, name, (me), login · #id · groups, ▾."""
    meta = f'{u["login"]} · #{u["id"]} · {groups(u["groups"])}'
    cls = 'ident acting' if acting else 'ident'
    tag = '<span class="pill accent">me</span>' if me else ''
    return (f'<button type="button" class="{cls}" style="anchor-name:{anchor}" aria-haspopup="dialog" aria-expanded="{str(expanded).lower()}" tabindex="-1" '
            f'aria-label="{label}: {u["name"]}, {meta}" title="{u["name"]} · {meta}">'
            f'<span class="avatar" aria-hidden="true">{u["ini"]}</span><span class="ident-name">{u["name"]}</span>{tag}'
            f'<span class="ident-meta">{meta}</span><span class="caret" data-icon="chevron-down"></span></button>')


def icon_btn(icon: str, label: str, cls: str = '') -> str:
    return f'<button type="button" class="icon-btn {cls}" data-icon="{icon}" title="{label}" aria-label="{label}" tabindex="-1"></button>'


def companies_btn(on: list, total: int, expanded=False) -> str:
    if total == 1:
        return f'<span class="ctx-static" title="Their only company">{e(on[0])}</span>'
    more = f'<span class="count">+{len(on) - 1}</span>' if len(on) > 1 else ''
    tip = 'On: ' + ', '.join(on) + f' ({len(on)} of {total}). ★ the current one'
    return (f'<button type="button" class="ctx-btn" style="anchor-name:--ctx-co" aria-haspopup="dialog" aria-expanded="{str(expanded).lower()}" tabindex="-1" '
            f'aria-label="Companies: {len(on)} of {total} on, current {e(on[0])}" title="{e(tip)}">'
            f'<span class="star" data-icon="star" aria-hidden="true"></span><span class="ctx-text">{e(on[0])}</span>{more}'
            f'<span class="caret" data-icon="chevron-down"></span></button>')


def compare_slot(other: dict | None, expanded=False) -> str:
    if not other:
        return (f'<button type="button" class="ctx-btn ghost" style="anchor-name:--ctx-cmp" aria-haspopup="dialog" aria-expanded="{str(expanded).lower()}" tabindex="-1">'
                f'<span class="ctx-text">Choose a user</span><span class="caret" data-icon="chevron-down"></span></button>')
    return (ident(other, '--ctx-cmp', label='Compare with', expanded=expanded)
            + icon_btn('external', f'Log in as {other["name"]} in an incognito window')
            + icon_btn('close', 'Stop comparing', 'ctx-x'))


def mock_bar(user: dict, *, me: bool, on: list, total: int, other: dict | None = None, open_: str = '') -> str:
    acting = not me
    user_extra = ''
    if acting:
        user_extra = icon_btn('external', f'Log in as {user["name"]} in an incognito window') + icon_btn('close', 'Back to my user', 'ctx-x')
    return (f'<div class="sec-bar"><div class="sec-ctx" role="group" aria-label="Who Security is about">'
            f'<div class="ctx-slot"><span class="ctx-label">User</span>{ident(user, "--ctx-user", me=me, acting=acting, expanded=open_ == "user", label="User")}{user_extra}</div>'
            f'<span class="ctx-sep" aria-hidden="true"></span>'
            f'<div class="ctx-slot"><span class="ctx-label">Companies</span>{companies_btn(on, total, open_ == "companies")}</div>'
            f'<span class="ctx-sep" aria-hidden="true"></span>'
            f'<div class="ctx-slot"><span class="ctx-label">Compare with</span>{compare_slot(other, open_ == "compare")}</div>'
            f'</div><div></div></div>')


def person_option(u: dict, selected=False, typed='') -> str:
    name = u['name']
    if typed and name.lower().startswith(typed.lower()):
        name = f'<b>{name[:len(typed)]}</b>{name[len(typed):]}'
    kind = f'<span class="pill">{u["kind"]}</span>' if u.get('kind') else ''
    return (f'<li role="option" aria-selected="{str(selected).lower()}"><span class="avatar" aria-hidden="true">{u["ini"]}</span>'
            f'<span class="name">{name}</span>{kind}<span class="muted">{u["login"]} · #{u["id"]}</span>'
            f'<span class="opt-end muted">{groups(u["groups"])}</span></li>')


USER_POP = (
    '<div class="menu ctx-pop" popover id="pop-user" role="dialog" aria-label="Simulate a user" style="position-anchor:--ctx-user">'
    '<span class="search" data-icon="search" data-kind="pick"><input type="search" spellcheck="false" autocomplete="off" tabindex="-1" placeholder="Search a user" '
    'aria-label="Search a user" role="combobox" aria-autocomplete="list" aria-controls="ctx-user-list" aria-expanded="true">'
    '<button type="button" class="icon-btn search-clear" data-icon="close" title="Clear" aria-label="Clear" tabindex="-1"></button></span>'
    '<div class="pop-sub">Recent</div>'
    f'<ul class="ctx-list" role="listbox" id="ctx-user-list" aria-label="Recent">{person_option(MARC, True)}{person_option(JOEL)}</ul>'
    '<div class="pop-foot"><label class="check"><input type="checkbox" tabindex="-1"> <span>Archived too</span></label>'
    '<span class="grow"></span><span class="muted keys">Name or login · ↑ ↓ Enter</span></div>'
    '</div>')


def company_row(c: str, on: bool) -> str:
    current = c == CURRENT
    return (f'<li class="co{" on" if on else ""}{" current" if current else ""}">'
            f'<label class="co-check"><input type="checkbox" tabindex="-1"{" checked" if on else ""} aria-label="On: {e(c)}"></label>'
            f'<button type="button" class="co-name" tabindex="-1" aria-pressed="{str(current).lower()}" title="Switch to {e(c)}">{e(c)}</button>'
            f'{"<span class=\"co-star\" data-icon=\"star\" title=\"The current company\" aria-label=\"current\"></span>" if current else ""}</li>')


COMPANIES_POP = (
    '<div class="menu ctx-pop co-pop" popover id="pop-companies" role="dialog" aria-label="Companies of Mitchell Admin" style="position-anchor:--ctx-co">'
    f'<div class="pop-head"><span class="pop-title">Companies</span><span class="muted">{len(ON)} of {len(COMPANIES)} on</span><span class="grow"></span>'
    '<button type="button" class="chip" tabindex="-1">All</button><button type="button" class="chip" tabindex="-1">Current only</button></div>'
    '<span class="search" data-icon="search" data-kind="filter"><input type="search" spellcheck="false" autocomplete="off" tabindex="-1" placeholder="Filter companies" aria-label="Filter companies">'
    '<span class="search-key">/</span></span>'
    f'<ul class="co-list" role="group" aria-label="Companies">{"".join(company_row(c, c in ON) for c in COMPANIES)}</ul>'
    '<div class="pop-note">Ticked: on in their switcher, as record rules read them (<code>company_ids</code>). A name switches to it at once. Ticks apply when this closes, as Odoo\'s switcher.</div>'
    '</div>')

MOCK = {
    'collapsed': (mock_bar(ME, me=True, on=ON, total=len(COMPANIES)), ''),
    'user': (mock_bar(ME, me=True, on=ON, total=len(COMPANIES), open_='user'), USER_POP),
    'companies': (mock_bar(ME, me=True, on=ON, total=len(COMPANIES), open_='companies'), COMPANIES_POP),
    'compare': (mock_bar(ME, me=True, on=ON, total=len(COMPANIES), other=MARC), ''),
    'acting': (mock_bar(MARC, me=False, on=[CURRENT], total=1), ''),
}

STATE_JS = '''
    // docs/design/security-user: the bar in the state ?state= names (the view under it is the demo's in every state)
    {
      const BARS = %s, POPS = %s;
      const st = new URLSearchParams(location.search).get('state') || 'collapsed';
      const bars = document.querySelector('#security .subview-bars');
      bars.innerHTML = BARS[st] ?? BARS.collapsed;
      const acting = document.getElementById('who-acting');
      if (acting) acting.hidden = st !== 'acting';
      // the demo scrolls to what the tab is shown for ([data-focus]): the bar is what these pages are about, from the top
      requestAnimationFrame(() => { document.querySelector('main').scrollTop = 0; });
      if (POPS[st]) {
        bars.insertAdjacentHTML('beforeend', POPS[st]);
        const pop = bars.querySelector('[popover]');
        requestAnimationFrame(() => { pop.showPopover?.(); pop.querySelector('input[type=search]')?.classList.add('focused'); });
      }
    }
'''


def build() -> None:
    demo = DEMO.read_text()
    demo = demo.replace('href="panel.css"', f'href="{REL}panel.css"').replace('src="icon-32.png"', f'src="{REL}icon-32.png"')
    import json
    for name, bars, pops, css in (('today', {k: v for k, v in TODAY.items()}, {}, ''),
                                  ('mock', {k: v[0] for k, v in MOCK.items()}, {k: v[1] for k, v in MOCK.items() if v[1]}, 'redesign.css')):
        page = demo.replace('<title>Odoo Debug panel (demo)</title>', f'<title>Security user bar: {name}</title>')
        if css:
            page = page.replace(f'<link rel="stylesheet" href="{REL}panel.css">', f'<link rel="stylesheet" href="{REL}panel.css">\n<link rel="stylesheet" href="{css}">')
        # the demo's script reads ?tab= last; the bar is filled before it (hoist() measures the header with it)
        page = page.replace("    const q = new URLSearchParams(location.search);", STATE_JS % (json.dumps(bars), json.dumps(pops)) + "    const q = new URLSearchParams(location.search);", 1)
        (HERE / f'{name}.html').write_text(page)


if __name__ == '__main__':
    build()
    print('today.html, mock.html written')
