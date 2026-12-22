// The Python expressions of Odoo's views, record rules and actions (modifiers, domains, contexts), evaluated in the
// page: what the webclient's @web/core/py_js/py does, for the live demo.

const TOKEN = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_]\w*)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")|(\*\*|\/\/|[=!<>]=|[-+*/%<>()[\]{}.,:=]))/y;

function tokenize(text) {
  const src = text.trimEnd(), out = [];
  for (TOKEN.lastIndex = 0; TOKEN.lastIndex < src.length;) {
    const at = TOKEN.lastIndex, m = TOKEN.exec(src);
    if (!m) throw new Error(`Invalid expression at ${at}: ${src}`);
    if (m[1]) out.push({ value: Number(m[1]) });
    else if (m[2]) out.push({ name: m[2] });
    else if (m[3]) out.push({ value: m[3].slice(1, -1).replace(/\\(.)/gs, (_, c) => ({ n: '\n', t: '\t' })[c] ?? c) });
    else out.push({ op: m[4] });
  }
  return out;
}

export const truthy = (v) => (Array.isArray(v) ? v.length > 0 : v && Object.getPrototypeOf(v) === Object.prototype ? Object.keys(v).length > 0 : !!v);
const num = (v) => (typeof v === 'boolean' ? Number(v) : v);
const equal = (a, b) => (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => equal(x, b[i])) : num(a) === num(b) || (a == null && b == null));
const has = (box, v) => (Array.isArray(box) ? box.some((x) => equal(x, v)) : typeof box === 'string' ? box.includes(v) : v in box);
const COMPARE = {
  '==': equal, '!=': (a, b) => !equal(a, b), '<': (a, b) => num(a) < num(b), '>': (a, b) => num(a) > num(b), '<=': (a, b) => num(a) <= num(b), '>=': (a, b) => num(a) >= num(b),
  in: (a, b) => has(b, a), 'not in': (a, b) => !has(b, a), is: equal, 'is not': (a, b) => !equal(a, b),
};
const MATH = {
  '+': (a, b) => (Array.isArray(a) ? [...a, ...b] : num(a) + num(b)), '-': (a, b) => num(a) - num(b), '*': (a, b) => num(a) * num(b),
  '/': (a, b) => num(a) / num(b), '//': (a, b) => Math.floor(num(a) / num(b)), '%': (a, b) => ((num(a) % num(b)) + num(b)) % num(b), '**': (a, b) => num(a) ** num(b),
};
const pad = (n) => String(n).padStart(2, '0');
const strftime = (d, format) => format.replace(/%(.)/g, (_, c) => ({ Y: d.getFullYear(), m: pad(d.getMonth() + 1), d: pad(d.getDate()), H: pad(d.getHours()), M: pad(d.getMinutes()), S: pad(d.getSeconds()) })[c] ?? c);
const BUILTINS = {
  True: true, False: false, None: null, len: (v) => v.length, bool: truthy, int: (v) => Math.trunc(num(v)), str: String, abs: Math.abs, min: Math.min, max: Math.max,
  set: (v = []) => [...new Set(v)], list: (v = []) => [...v],
  context_today: () => ({ strftime: (f) => strftime(new Date(), f) }), time: { strftime: (f) => strftime(new Date(), f) },
};
const METHODS = { // of a dict or a string
  get: (o) => (k, other = null) => o[k] ?? other, lower: (s) => () => s.toLowerCase(), upper: (s) => () => s.toUpperCase(), strip: (s) => () => s.trim(),
  startswith: (s) => (x) => s.startsWith(x), endswith: (s) => (x) => s.endsWith(x),
};

/** Parses to a function of the context. One level of precedence per function, as Python's grammar. */
function compile(text) {
  const tokens = tokenize(text);
  let i = 0;
  const is = (t) => tokens[i] && (tokens[i].op === t || tokens[i].name === t);
  const eat = (t) => is(t) && !!++i;
  const need = (t) => { if (!eat(t)) throw new Error(`Invalid expression, ${t} expected: ${text}`); };
  const until = (close, item) => { const items = []; while (!eat(close)) { items.push(item()); if (!is(close)) need(','); } return items; };

  const ternary = () => {
    const yes = or();
    if (!eat('if')) return yes;
    const test = or();
    need('else');
    const no = ternary();
    return (c) => (truthy(test(c)) ? yes : no)(c);
  };
  const or = () => { let a = and(); while (eat('or')) { const l = a, r = and(); a = (c) => { const v = l(c); return truthy(v) ? v : r(c); }; } return a; };
  const and = () => { let a = not(); while (eat('and')) { const l = a, r = not(); a = (c) => { const v = l(c); return truthy(v) ? r(c) : v; }; } return a; };
  const not = () => { if (!eat('not')) return comparison(); const a = not(); return (c) => !truthy(a(c)); };
  const comparison = () => {
    const first = binary(0), rest = [];
    for (;;) {
      const op = eat('not') ? (need('in'), 'not in') : eat('is') ? (eat('not') ? 'is not' : 'is') : Object.keys(COMPARE).find((o) => is(o) && eat(o));
      if (!op) break;
      rest.push([op, binary(0)]);
    }
    if (!rest.length) return first;
    return (c) => { let a = first(c); return rest.every(([op, right]) => { const b = right(c), ok = COMPARE[op](a, b); a = b; return ok; }); };
  };
  const LEVELS = [['+', '-'], ['*', '/', '//', '%'], ['**']];
  const binary = (level) => {
    if (level === LEVELS.length) return unary();
    let a = binary(level + 1);
    for (let op; (op = LEVELS[level].find((o) => eat(o)));) { const l = a, r = binary(level + 1); a = (c) => MATH[op](l(c), r(c)); }
    return a;
  };
  const unary = () => { if (eat('-')) { const a = unary(); return (c) => -num(a(c)); } return postfix(atom()); };
  const postfix = (a) => {
    for (;;) {
      const of = a;
      if (eat('.')) {
        const { name } = tokens[i++];
        a = (c) => {
          const o = of(c);
          if (o && typeof o === 'object' && !Array.isArray(o) && name in o) return o[name];
          if (o != null && METHODS[name]) return METHODS[name](o);
          throw new Error(`Unknown attribute: ${name}`);
        };
      } else if (eat('(')) {
        const args = until(')', () => { if (tokens[i + 1]?.op === '=') i += 2; return ternary(); });
        a = (c) => of(c)(...args.map((x) => x(c)));
      } else if (eat('[')) { const key = ternary(); need(']'); a = (c) => { const o = of(c), k = key(c); return k < 0 ? o.at(k) : o[k]; }; } else return a;
    }
  };
  const atom = () => {
    if (eat('(')) {
      if (eat(')')) return () => [];
      const first = ternary();
      if (eat(')')) return first;
      need(',');
      const items = [first, ...until(')', ternary)]; // a tuple
      return (c) => items.map((x) => x(c));
    }
    if (eat('[')) { const items = until(']', ternary); return (c) => items.map((x) => x(c)); }
    if (eat('{')) { const items = until('}', () => { const k = ternary(); need(':'); return [k, ternary()]; }); return (c) => Object.fromEntries(items.map(([k, v]) => [k(c), v(c)])); }
    const t = tokens[i++];
    if (!t || t.op) throw new Error(`Invalid expression: ${text}`);
    if ('value' in t) return () => t.value;
    return (c) => {
      if (c && t.name in c) return c[t.name];
      if (t.name in BUILTINS) return BUILTINS[t.name];
      throw new Error(`Name '${t.name}' is not defined`);
    };
  };
  const all = ternary();
  if (i < tokens.length) throw new Error(`Invalid expression: ${text}`);
  return all;
}

const compiled = new Map();
export function evaluateExpr(text, context = {}) {
  if (!compiled.has(text)) compiled.set(text, compile(text));
  return compiled.get(text)(context);
}
export const evaluateBooleanExpr = (text, context) => !!text && truthy(evaluateExpr(text, context));
