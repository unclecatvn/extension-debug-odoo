// The panel's window mode belongs to the shell (entrypoints/panel: the header's mode button and its menu); a tab that
// needs the Odoo page in sight asks for it here, without reaching into the header.
let leave = (): void => {};

/** Full screen covers the page: back to where the panel was before (docked or floating). Nothing when not full screen. */
export const leaveFullScreen = (): void => leave();
/** The shell's own way of leaving full screen (entrypoints/panel), once at startup. */
export const onLeaveFullScreen = (f: () => void): void => { leave = f; };
