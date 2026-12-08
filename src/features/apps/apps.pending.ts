// Apps tab, view "Pending": the modules waiting for an operation (to install / to upgrade / to remove), usually left by
// an operation that failed or was started from the Apps menu without "Apply". Odoo runs them at its next module
// operation (18.0, 20.0: along with it; 19.0 refuses one until they are gone). Apply them now, or cancel them all: Odoo's
// "Apply Scheduled Upgrades" wizard (base.module.upgrade, same in 18.0 / 19.0 / 20.0).
import { N_, _t, plural } from '../../i18n/i18n.ts';
import type { OdooAdapter } from '../../odoo/adapter.ts';
import { fill } from '../../ui/sections.ts';
import { empty } from '../../ui/components.ts';
import { box, button, frag, note, row } from '../../ui/parts.ts';
import { matrix, type MxRow } from '../../ui/matrix.ts';
import { reloadPage, scheduled } from './apps.data.ts';
import { pendingOf } from './apps.logic.ts';
import { run } from './apps.ops.ts';
import type { AppsCtx } from './apps.state.ts';
import { stateLabel, statePill, stepLog, tpl } from './apps.ui.ts';
import { confirmAction } from '../../ui/dialog.ts';

/** What the waiting modules mean on this Odoo version (the Modules view's warning says it too). */
export const consequence = (a: OdooAdapter): string => a.modules.refusesWhilePending
  ? _t('Odoo refuses to install, upgrade or uninstall anything while modules wait ("Odoo is currently processing another module operation").')
  : _t('Odoo %s runs the waiting modules along with the next install, upgrade or uninstall: an install could also uninstall a module waiting here.', a.major);

/** "4 modules wait for an operation." and what follows from it. */
export const waitingText = (n: number, a: OdooAdapter): string =>
  `${plural(n, N_('%s module waits for an operation.'), N_('%s modules wait for an operation.'), n)} ${consequence(a)}`;

export function pendingView(body: HTMLElement, c: AppsCtx) {
  fill(body, async () => {
    const pending = pendingOf(await c.modules);
    const why = note(consequence(c.a));
    if (!pending.length) return frag(empty(_t('No module is waiting for an operation.')), why);
    const warn = tpl('warn', { bar: HTMLDivElement, text: HTMLSpanElement }).refs;
    warn.text.textContent = waitingText(pending.length, c.a);
    const rows: MxRow[] = pending.map((m) => ({ label: [m.shortdesc || m.name], sub: m.name, q: m.name, cells: [statePill(m.state)] }));
    const { log: ul } = tpl('steps', { log: HTMLUListElement }).refs;
    const log = stepLog(ul);
    const ops: HTMLButtonElement[] = [];
    const apply = button(_t('Apply Now'), async () => {
      const removing = pending.some((m) => m.state === 'to remove');
      if (!await confirmAction(_t('Run every waiting operation now?\n\n%s', pending.map((m) => `${m.name}: ${stateLabel(m.state)}`).join('\n')), _t('Apply Now'), { danger: removing })) return;
      void run(log, ops, async (begin) => {
        const st = begin(_t('Apply Scheduled Upgrades'));
        await scheduled('apply');
        st.done();
        begin(_t('Reloading the Odoo page…'));
        setTimeout(() => void reloadPage(), 800);
      });
    }, 'btn', _t('Odoo\'s Apply Scheduled Upgrades: installs, upgrades and uninstalls them'));
    apply.classList.add('primary');
    const cancel = button(_t('Cancel All'), async () => {
      if (!await confirmAction(_t('Cancel every waiting operation? The modules go back to installed / not installed.'), _t('Cancel All'), { dismiss: _t('Keep Them') })) return;
      void run(log, ops, async (begin) => {
        const st = begin(_t('Cancel the waiting operations'));
        await scheduled('cancel');
        st.done();
        c.rerender();
      });
    }, 'btn', _t('Nothing runs: each module goes back to installed or not installed'));
    cancel.classList.add('danger');
    ops.push(apply, cancel);
    const view = box(warn.bar, matrix(_t('Module'), [_t('Waiting for')], [{ rows }]), row(apply, cancel), ul);
    view.className = 'pending';
    return view;
  }, 'rows');
}
