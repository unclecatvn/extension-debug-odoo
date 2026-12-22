// The films' colours: the website's Dark and Light (website/shared/tokens.css). No other film file names a colour.
// A ground is what a scene stands on, with what reads on it.
const aubergine = '#22101d', night = '#1b0c17', plum = '#2a1525', cream = '#f6eef3', mint = '#2fd3b2';
export const grounds = {
  flood: { ground: mint, ink: '#1f1020', soft: '#1f1020', rule: '#2a9886', tint: '#2ec7a9', hi: '#1f1020', good: '#1f1020', bad: '#1f1020' },
  deep: { ground: aubergine, ink: cream, soft: '#c8b4c2', rule: '#4a3143', tint: '#33202e', hi: '#7fe0cb', good: '#8fd9ab', bad: '#ff8f8f' },
  night: { ground: night, ink: cream, soft: '#c8b4c2', rule: '#4a3143', tint: '#2f202b', hi: '#7fe0cb', good: '#8fd9ab', bad: '#ff8f8f' },
  page: { ground: '#ffffff', ink: plum, soft: '#5e485a', rule: '#e3d8df', tint: '#f4eef2', hi: '#2c6b64', good: '#1f5c31', bad: '#961d20' },
};
export const fill = mint, onFill = '#1f1020', brand = '#714b67';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, p) => a + (b - a) * p;
export const at = (t, a, b) => clamp((t - a) / (b - a));
export const inOut = (t, a, b) => { const p = at(t, a, b); return p * p * p * (10 + p * (-15 + 6 * p)); };
export const out = (t, a, b) => 1 - (1 - at(t, a, b)) ** 4;
