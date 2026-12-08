// Code tab: the pieces its parts share. Markup: code.tpl.html.
import { translateDom } from '../../i18n/i18n.ts';
import { templates } from '../../ui/template.ts';
import html from './code.tpl.html';
import { link as newTab } from '../../ui/parts.ts';

export const tpl = templates(html, translateDom);

/** A link opening `href` (a record of the inspected Odoo) in a new tab. */
export const link = (label: string, href: string, hint = '') => newTab(label, href, hint, 'rec-link');

