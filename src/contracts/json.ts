// Contract shared by every context: what crosses a boundary as JSON (page function arguments and results through
// chrome.scripting, JSON-RPC params). Pure: no DOM, no chrome.* (tsconfig.contracts.json).

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json | undefined };

/** An object, not null nor an array (a JSON object, or a value to read as one). */
export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
