// What one tab hands another: tabs never import each other, so the sender leaves it here and the receiver takes it
// when it renders. Both come from the RPC tab.
import type { AccessProblem } from '../odoo/access-error.ts';

/** A call to send again: the route and the JSON body as the page sent them, its label (method · model). */
export interface CallToProfile { route: string; body: string; label: string }

// To the Perf tab ("Profile"): sent again with the profiler on, its profile opened.
let callToProfile: CallToProfile | null = null;
export const reportCallToProfile = (c: CallToProfile) => { callToProfile = c; };
export const takeCallToProfile = (): CallToProfile | null => { const c = callToProfile; callToProfile = null; return c; };

// To the Security tab ("Why?"): an AccessError it recorded.
let accessProblem: AccessProblem | null = null;
export const reportAccessProblem = (p: AccessProblem) => { accessProblem = p; };
export const takeAccessProblem = (): AccessProblem | null => { const p = accessProblem; accessProblem = null; return p; };
