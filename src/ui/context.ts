// Who the Security tab simulates belongs to the header (entrypoints/panel shows it beside the database and the user); the
// tab says it here, without reaching into the header, as ui/window-mode.ts does for the window mode.
let acting: string | null = null;
let changed = (): void => {};

/** Security simulates this user (their name), or null: yourself, back to normal. */
export const setActingAs = (name: string | null): void => { if (name !== acting) { acting = name; changed(); } };
/** The user Security simulates, for the header to draw. */
export const actingAs = (): string | null => acting;
/** The shell's redraw of the header's context, once at startup. */
export const onActingAs = (f: () => void): void => { changed = f; };
