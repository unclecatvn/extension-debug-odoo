// View tab: the field being inspected, shared by View inheritance (its views come forward) and Inspect a
// field (what each view does to it), and the way Inspect a field shows a line of a view's own arch in the first.

let inspected = '';
const listeners = new Set<(field: string) => void>();
let end = new AbortController(); // the listeners of the render's parts on the window's width, with the followers
let revealer: ((type: string, viewId: number, line: number) => void) | null = null;

export const inspectedField = () => inspected;

/** Inspects `field` ('' = none): every part following it updates. */
export function inspect(field: string) {
  inspected = field;
  for (const l of listeners) l(field);
}

export const onInspect = (listener: (field: string) => void) => { listeners.add(listener); };

/** Shows line `line` of view `viewId` (of the `type` composition) in View inheritance. */
export const revealLine = (type: string, viewId: number, line: number) => revealer?.(type, viewId, line);
export const setRevealer = (fn: typeof revealer) => { revealer = fn; };

/** Ends with the render: for what a part listens to outside this module. */
export const followersEnd = () => end.signal;

/** A new render: the parts of the previous one stop following. */
export function resetFollowers() {
  end.abort();
  end = new AbortController();
  listeners.clear();
  revealer = null;
}
