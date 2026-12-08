// What was typed in a tab's form: kept across re-renders and reloads, forgotten on ⟳ Reload Data.
// localStorage of the panel (every instance): a per-viewer convenience only, never anything that must persist.

const FORM = 'odoo-debug-form:';

/** The value kept as JSON under `key` (localStorage, or sessionStorage if `session`), else `fallback`: none kept, not
 * JSON, or storage off. */
export function readJson<T>(key: string, fallback: T, session = false): T {
  try {
    const v = (session ? sessionStorage : localStorage).getItem(key);
    return v ? (JSON.parse(v) as T | null) ?? fallback : fallback;
  } catch { return fallback; }
}

/** Keeps `value` as JSON under `key` (localStorage, or sessionStorage if `session`); storage off: nothing kept. */
export function writeJson(key: string, value: unknown, session = false) {
  try { (session ? sessionStorage : localStorage).setItem(key, JSON.stringify(value)); } catch { /* storage off */ }
}

export const formValues = <T extends object>(key: string): Partial<T> => readJson<Partial<T>>(FORM + key, {});

export const saveForm = (key: string, values: object) => writeJson(FORM + key, values);

export function clearForms() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(FORM)) localStorage.removeItem(k); } catch { /* storage off */ }
}
