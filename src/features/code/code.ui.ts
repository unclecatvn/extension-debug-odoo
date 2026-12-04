// Code tab: the pieces its parts share. Markup: code.tpl.html.
import { translateDom } from '../../i18n/i18n.ts';
import { templates } from '../../ui/template.ts';
import { tip } from '../../ui/tooltip.ts';
import html from './code.tpl.html';
import { box, button, link as newTab, row, text } from '../../ui/parts.ts';

export const tpl = templates(html, translateDom);

export { box, button, row, text };

/** A link opening `href` (a record of the inspected Odoo) in a new tab. */
export const link = (label: string, href: string, hint = '') => newTab(label, href, hint, 'rec-link');

export function check(label: string, checked: boolean, onChange: (on: boolean) => void, hint = ''): HTMLLabelElement {
  const r = tpl('check', { label: HTMLLabelElement, box: HTMLInputElement, text: HTMLSpanElement }).refs;
  r.text.textContent = label;
  r.box.checked = checked;
  r.box.addEventListener('change', () => onChange(r.box.checked));
  if (hint) tip(r.label, hint);
  return r.label;
}
