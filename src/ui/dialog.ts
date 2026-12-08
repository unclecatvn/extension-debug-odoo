// The panel's own dialog (docs/UI.md → Actions and safety): asked before what cannot be undone, in place of the
// browser's confirm() and prompt(), whose buttons say "OK" whatever happens next. A native <dialog>: it keeps the focus
// inside and Esc cancels. Markup in components.tpl.html, styles in panel.css.
import { tpl } from './components.ts';

type Ask = {
  /** the button that goes on destroys something */
  danger?: boolean;
  /** a name to type before the button works (the gravest), under `typedLabel` */
  typed?: string;
  typedLabel?: string;
  /** a text is asked for: the button works once there is one */
  input?: boolean;
  /** the button that gives up, when "Cancel" would be read as the action (cancelling something) */
  dismiss?: string;
};

/** `question`: its first line is the title, the rest the detail. → what was typed ('' when no field) or null: cancelled. */
function ask(question: string, action: string, { danger = false, typed = '', typedLabel = '', input = false, dismiss = '' }: Ask = {}): Promise<string | null> {
  const r = tpl('dialog', { dialog: HTMLDialogElement, title: HTMLHeadingElement, detail: HTMLParagraphElement, field: HTMLLabelElement,
    label: HTMLSpanElement, input: HTMLInputElement, cancel: HTMLButtonElement, ok: HTMLButtonElement }).refs;
  const [title = '', ...rest] = question.split('\n');
  r.title.textContent = title;
  r.detail.textContent = rest.join('\n').trim();
  r.dialog.setAttribute('aria-label', title);
  r.ok.textContent = action;
  r.ok.classList.toggle('danger', danger);
  if (dismiss) r.cancel.textContent = dismiss;
  r.field.hidden = !typed && !input;
  r.label.textContent = typedLabel;
  const ready = () => { r.ok.disabled = typed ? r.input.value.trim() !== typed : input && !r.input.value.trim(); };
  r.input.addEventListener('input', ready);
  ready();
  r.cancel.addEventListener('click', () => r.dialog.close());
  document.body.append(r.dialog);
  r.dialog.showModal();
  (r.field.hidden ? r.cancel : r.input).focus(); // never on the button that goes on: Enter must not destroy by habit
  return new Promise((resolve) => r.dialog.addEventListener('close', () => {
    r.dialog.remove();
    resolve(r.dialog.returnValue === 'ok' ? r.input.value : null);
  }, { once: true }));
}

/** Asks before doing what `action` (the button's label: the outcome, not "OK") says. → true when confirmed. */
export const confirmAction = (question: string, action: string, opts: Omit<Ask, 'input'> = {}): Promise<boolean> =>
  ask(question, action, opts).then((v) => v !== null);

/** Asks for a text (a name). → it, trimmed; null when cancelled. */
export const askText = (question: string, action: string): Promise<string | null> =>
  ask(question, action, { input: true }).then((v) => v?.trim() || null);
