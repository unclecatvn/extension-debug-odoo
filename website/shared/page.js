// What every script of the site uses.
export const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
export const root = document.documentElement;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const EASE = 'cubic-bezier(.2, .8, .2, 1)'; // --ease in the stylesheets
