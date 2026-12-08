// The templates of what opens over the content: menus, help popovers, the tooltip (overlay.tpl.html). Apart from
// components.ts so the toolbar popup, which uses a menu, does not load the panel's whole set.
import { translateDom } from '../i18n/i18n.ts';
import { templates } from './template.ts';
import html from './overlay.tpl.html';

export const tpl = templates(html, translateDom);
