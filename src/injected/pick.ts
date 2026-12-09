// Page pickers (View › Inspect a field, Translations › Find a text), functions run IN the Odoo page (MAIN world): only
// each function's own source text reaches it (npm run check:page).

/** Cancels the page picker that is running, if any (the panel's Esc, when the focus is not on the page). */
export function pageCancelPick(): void {
  window.__odooDebugPick?.();
}
