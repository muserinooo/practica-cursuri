/* labs/_lib/logic.js — DOM-free helpers shared by labs. Import rule: labs -> lib -> core. */
(function (global) {
  'use strict';
  var L = {};

  /* Bilingual strings: the page's <html lang> decides. RO pages keep the
     original Romanian; EN twin pages (lang="en") get English. */
  var EN = (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang === 'en');
  function tr(ro, en){ return EN ? en : ro; }

  /* ---------- Kleene 3-valued logic: values 0, 1, 'X' ---------- */
  L.kNot = function (a) { return a === 'X' ? 'X' : 1 - a; };
  L.kAnd = function (a, b) { if (a === 0 || b === 0) return 0; if (a === 'X' || b === 'X') return 'X'; return 1; };
  L.kOr  = function (a, b) { if (a === 1 || b === 1) return 1; if (a === 'X' || b === 'X') return 'X'; return 0; };
  L.kXor = function (a, b) { if (a === 'X' || b === 'X') return 'X'; return a ^ b; };
  L.evalGate = function (type, ins) {
    var a = ins[0], b = ins[1];
    switch (type) {
      case 'AND': return L.kAnd(a, b);
      case 'OR': return L.kOr(a, b);
      case 'NAND': return L.kNot(L.kAnd(a, b));
      case 'NOR': return L.kNot(L.kOr(a, b));
      case 'XOR': return L.kXor(a, b);
      case 'XNOR': return L.kNot(L.kXor(a, b));
      case 'NOT': return L.kNot(a);
      case 'BUF': return a;
      default: return 'X';
    }
  };

  /* ---------- Gray code (never invert the order: 00,01,11,10) ---------- */
  L.grayOrder = function (bits) {
    var out = [];
    for (var i = 0; i < (1 << bits); i++) out.push(i ^ (i >> 1));
    return out; // index -> gray-coded value
  };
  L.binToGray = function (v) { return v ^ (v >> 1); };
  L.grayToBin = function (g) { var b = 0; while (g) { b ^= g; g >>= 1; } return b; };

  /* ---------- Cube enumeration for prime implicants (3^n cubes, n<=4) ----------
     A cube is a string of length n over '0','1','-'. A cube covers a minterm if
     every non-dash position matches. Prime = cube covering only 1s/dcs that
     cannot be enlarged (no dash added) without covering a 0. */
  L.cubes = function (n, ones, dcs) {
    var allowed = {}; ones.concat(dcs).forEach(function (m) { allowed[m] = true; });
    var zero = {}; for (var i = 0; i < (1 << n); i++) if (!allowed[i]) zero[i] = true;
    var all = [];
    (function gen(pos, cur) {
      if (pos === n) { all.push(cur); return; }
      gen(pos + 1, cur + '0'); gen(pos + 1, cur + '1'); gen(pos + 1, cur + '-');
    })(0, '');
    function covers(cube, m) {
      for (var i = 0; i < n; i++) {
        var bit = (m >> (n - 1 - i)) & 1;
        if (cube[i] !== '-' && (+cube[i]) !== bit) return false;
      }
      return true;
    }
    function cubeMinterms(cube) { var r = []; for (var m = 0; m < (1 << n); m++) if (covers(cube, m)) r.push(m); return r; }
    var implicants = all.filter(function (c) {
      var ms = cubeMinterms(c);
      return ms.length > 0 && ms.every(function (m) { return !zero[m]; }) && ms.some(function (m) { return ones.indexOf(m) >= 0; });
    });
    // prime: cannot remove a literal (turn 0/1 into '-') and stay an implicant
    var primes = implicants.filter(function (c) {
      for (var i = 0; i < n; i++) {
        if (c[i] === '-') continue;
        var bigger = c.slice(0, i) + '-' + c.slice(i + 1);
        if (implicants.indexOf(bigger) >= 0) return false;
      }
      return true;
    });
    return { primes: primes, covers: covers, cubeMinterms: cubeMinterms };
  };
  /* Minimal SOP cover: exact search — branch on the uncovered 1 with the
     fewest candidate primes (essentials come first). */
  L.minCover = function (n, ones, dcs) {
    var res = L.cubes(n, ones, dcs), primes = res.primes, covers = res.covers;
    function lits(p) { return (p.match(/[01]/g) || []).length; }
    var best = null, bestLit = Infinity;
    (function search(chosen, lit) {
      if (best && (chosen.length > best.length || (chosen.length === best.length && lit >= bestLit))) return;
      /* branch on the uncovered 1 that has the fewest candidate primes (essentials come first) */
      var cand = null;
      for (var i = 0; i < ones.length; i++) {
        var m = ones[i];
        if (chosen.some(function (p) { return covers(p, m); })) continue;
        var c = primes.filter(function (p) { return covers(p, m); });
        if (!cand || c.length < cand.length) cand = c;
        if (c.length === 1) break;
      }
      if (!cand) { best = chosen; bestLit = lit; return; }
      if (best && chosen.length + 1 > best.length) return;
      cand.forEach(function (p) { search(chosen.concat(p), lit + lits(p)); });
    })([], 0);
    return { terms: best || [], primes: primes, covers: covers, cubeMinterms: res.cubeMinterms };
  };
  L.cubeToTerm = function (cube, vars, neg) {
    var parts = [];
    for (var i = 0; i < cube.length; i++) {
      if (cube[i] === '-') continue;
      parts.push(cube[i] === '1' ? vars[i] : (neg || '̄') + vars[i]);
      // use overline char via combining: build as vars[i] + combining macron handled by caller display
    }
    if (parts.length === 0) return '1';
    return parts.join('·');
  };
  /* Term string with proper overline: negated var rendered as "a\u0305" */
  L.cubeToTermStr = function (cube, vars) {
    var parts = [];
    for (var i = 0; i < cube.length; i++) {
      if (cube[i] === '-') continue;
      parts.push(cube[i] === '1' ? vars[i] : vars[i] + '\u0305');
    }
    return parts.length ? parts.join('·') : '1';
  };
  L.sopString = function (terms, vars) {
    if (!terms.length) return '0';
    return terms.map(function (c) { return L.cubeToTermStr(c, vars); }).join(' + ');
  };
  /* POS: minimize the complement's SOP, then negate (De Morgan). */
  L.minPos = function (n, ones, dcs) {
    var zeros = [];
    for (var m = 0; m < (1 << n); m++) if (ones.indexOf(m) < 0 && dcs.indexOf(m) < 0) zeros.push(m);
    var comp = L.minCover(n, zeros, dcs); // SOP of F-bar
    // each product term of F-bar becomes a sum term of F with literals flipped
    var sums = comp.terms.map(function (c) {
      var parts = [];
      for (var i = 0; i < c.length; i++) {
        if (c[i] === '-') continue;
        parts.push(c[i] === '1' ? 'x' + i : 'x' + i); // placeholder, replaced below
      }
      return c;
    });
    return { zeroCubes: comp.terms, zeros: zeros };
  };
  L.posString = function (n, ones, dcs, vars) {
    var zeros = [];
    for (var m = 0; m < (1 << n); m++) if (ones.indexOf(m) < 0 && dcs.indexOf(m) < 0) zeros.push(m);
    if (!zeros.length) return '1';
    var comp = L.minCover(n, zeros, dcs);
    var sums = comp.terms.map(function (c) {
      var parts = [];
      for (var i = 0; i < c.length; i++) {
        if (c[i] === '-') continue;
        // term of F-bar has literal L; in POS it becomes the negated literal
        parts.push(c[i] === '1' ? vars[i] + '\u0305' : vars[i]);
      }
      return '(' + (parts.length ? parts.join(' + ') : '0') + ')';
    });
    return sums.join('·');
  };
  /* Two independent coverage checks for a chosen SOP cover. */
  L.checkCover = function (n, ones, dcs, terms) {
    var res = L.cubes(n, ones, dcs);
    var check1 = ones.every(function (m) { return terms.some(function (t) { return res.covers(t, m); }); });
    var check2 = true; // recompute truth table from the SOP and compare
    for (var m = 0; m < (1 << n); m++) {
      var val = terms.some(function (t) { return res.covers(t, m); }) ? 1 : 0;
      var want = ones.indexOf(m) >= 0 ? 1 : 0;
      if (dcs.indexOf(m) >= 0) continue;
      if (val !== want) { check2 = false; break; }
    }
    return { everyOneCovered: check1, truthTableMatches: check2 };
  };

  /* ---------- Base conversion (integer + fractional) ---------- */
  L.validDigits = function (base) { return '0123456789ABCDEF'.slice(0, base); };
  L.parseNum = function (str, base) {
    str = (str || '').trim().toUpperCase();
    if (!str) return { ok: false, err: 'gol' };
    var neg = false;
    if (str[0] === '-') { neg = true; str = str.slice(1); }
    var parts = str.split('.');
    if (parts.length > 2) return { ok: false, err: tr('prea multe puncte', 'too many decimal points') };
    var digits = L.validDigits(base);
    var val = 0;
    for (var i = 0; i < parts[0].length; i++) {
      var d = digits.indexOf(parts[0][i]);
      if (d < 0) return { ok: false, err: tr('cifra "' + parts[0][i] + '" nu există în baza ' + base, 'digit "' + parts[0][i] + '" does not exist in base ' + base) };
      val = val * base + d;
      /* Un număr cu sute de cifre depășește Number (devine Infinity); refuză-l
         aici, ca toBase() și tabelele să nu intre într-o buclă infinită. */
      if (!isFinite(val)) return { ok: false, err: tr('număr prea mare (depășește limita)', 'number too large (out of range)') };
    }
    var frac = 0;
    if (parts[1]) {
      for (var j = 0; j < parts[1].length; j++) {
        var fd = digits.indexOf(parts[1][j]);
        if (fd < 0) return { ok: false, err: tr('cifra "' + parts[1][j] + '" nu există în baza ' + base, 'digit "' + parts[1][j] + '" does not exist in base ' + base) };
        frac += fd / Math.pow(base, j + 1);
      }
    }
    var total = val + frac;
    if (!isFinite(total)) return { ok: false, err: tr('număr prea mare (depășește limita)', 'number too large (out of range)') };
    return { ok: true, value: neg ? -total : total };
  };
  L.toBase = function (value, base, fracDigits) {
    if (typeof value !== 'number' || !isFinite(value)) throw new Error(tr('valoare prea mare pentru conversie', 'value too large to convert'));
    fracDigits = fracDigits == null ? 10 : fracDigits;
    var neg = value < 0; value = Math.abs(value);
    var ip = Math.floor(value), fp = value - ip;
    var out = ip === 0 ? '0' : '';
    var digits = '0123456789ABCDEF';
    while (ip > 0) { out = digits[ip % base] + out; ip = Math.floor(ip / base); }
    if (fp > 0) {
      out += '.';
      for (var i = 0; i < fracDigits && fp > 0; i++) { fp *= base; var d = Math.floor(fp); out += digits[d]; fp -= d; }
    }
    return (neg ? '-' : '') + out;
  };

  /* ---------- Boolean AST: parse, normalize, simplify in 3 stages ----------
     Grammar: variables a..z (single letters), ' for NOT (postfix), · or * AND,
     + OR, ^ or ⊕ XOR, parentheses. Precedence: NOT > AND > XOR > OR (XOR binds
     tighter than OR, so a+b^c parses as a+(b⊕c); use parens for clarity). */
  function tokenize(s) {
    var toks = [], i = 0;
    s = s.normalize('NFD').replace(/\s+/g, '');
    while (i < s.length) {
      var c = s[i];
      if (/[a-zA-Z]/.test(c)) { toks.push({ t: 'var', v: c.toLowerCase() }); i++; }
      else if (c === "'" || c === '\u0304' || c === '\u0305' || c === '~' || c === '!' || c === '¬') {
        toks.push({ t: 'not', pre: c === '!' || c === '~' || c === '¬' }); i++; }
      else if (c === '·' || c === '*' || c === '&') { toks.push({ t: 'and' }); i++; }
      else if (c === '+') { toks.push({ t: 'or' }); i++; }
      else if (c === '^' || c === '⊕') { toks.push({ t: 'xor' }); i++; }
      else if (c === '(') { toks.push({ t: '(' }); i++; }
      else if (c === ')') { toks.push({ t: ')' }); i++; }
      else if (c === '0' || c === '1') { toks.push({ t: 'const', v: +c }); i++; }
      else throw new Error(tr('Caracter necunoscut: ', 'Unknown character: ') + c);
    }
    return toks;
  }
  function parseExpr(toks) {
    var pos = 0;
    function peek() { return toks[pos]; }
    function next() { return toks[pos++]; }
    function parseOr() {
      var l = parseXor();
      while (peek() && peek().t === 'or') { next(); l = { op: 'or', l: l, r: parseXor() }; }
      return l;
    }
    function parseXor() {
      var l = parseAnd();
      while (peek() && peek().t === 'xor') { next(); l = { op: 'xor', l: l, r: parseAnd() }; }
      return l;
    }
    function parseAnd() {
      var l = parseNot();
      while (peek()) { var k = peek().t;
        if (k === 'and') next();
        else if (!(k === 'var' || k === 'const' || k === '(' || (k === 'not' && peek().pre))) break;
        l = { op: 'and', l: l, r: parseNot() }; }
      return l;
    }
    function parseNot() {
      if (peek() && peek().t === 'not' && peek().pre) { next(); return { op: 'not', l: parseNot() }; }
      var n = parseAtom();
      while (peek() && peek().t === 'not' && !peek().pre) { next(); n = { op: 'not', l: n }; }
      return n;
    }
    function parseAtom() {
      var t = next();
      if (!t) throw new Error(tr('Expresie neterminată', 'Unfinished expression'));
      if (t.t === 'var') return { op: 'var', v: t.v };
      if (t.t === 'const') return { op: 'const', v: t.v };
      if (t.t === '(') { var e = parseOr(); if (!peek() || peek().t !== ')') throw new Error(tr('Lipsește )', 'Missing )')); next(); return e; }
      throw new Error(tr('Simbol neașteptat', 'Unexpected symbol'));
    }
    var e = parseOr();
    if (pos !== toks.length) throw new Error(tr('Simbol în plus după expresie', 'Extra symbol after expression'));
    return e;
  }
  L.parseBool = function (s) { return parseExpr(tokenize(s)); };
  L.astToString = function (e) {
    if (e.op === 'var') return e.v;
    if (e.op === 'const') return String(e.v);
    if (e.op === 'not') {
      var s = L.astToString(e.l);
      return e.l.op === 'var' ? e.v || (e.l.v + "'") : '(' + s + ")'";
    }
    var op = e.op === 'and' ? '·' : e.op === 'or' ? ' + ' : ' ⊕ ';
    return '(' + L.astToString(e.l) + op + L.astToString(e.r) + ')';
  };
  L.astVars = function (e, acc) {
    acc = acc || {};
    if (e.op === 'var') acc[e.v] = true;
    if (e.l) L.astVars(e.l, acc);
    if (e.r) L.astVars(e.r, acc);
    return Object.keys(acc).sort();
  };
  L.astEval = function (e, env) {
    switch (e.op) {
      case 'var': return env[e.v] ? 1 : 0;
      case 'const': return e.v;
      case 'not': return 1 - L.astEval(e.l, env);
      case 'and': return L.astEval(e.l, env) & L.astEval(e.r, env);
      case 'or': return L.astEval(e.l, env) | L.astEval(e.r, env);
      case 'xor': return L.astEval(e.l, env) ^ L.astEval(e.r, env);
    }
    return 0;
  };
  /* Truth table of an AST over its variables (ordered as given). */
  L.astTruth = function (e, vars) {
    var rows = [];
    for (var m = 0; m < (1 << vars.length); m++) {
      var env = {};
      vars.forEach(function (v, i) { env[v] = (m >> (vars.length - 1 - i)) & 1; });
      rows.push(L.astEval(e, env));
    }
    return rows;
  };
  /* The 8 algebraic rules, with Romanian names (used by the simplifier lab). */
  L.RULES = [
    { id: 'idempotenta', name: tr('Idempotență', 'Idempotence'), desc: tr('x·x = x și x+x = x — un termen repetat se scrie o singură dată.', 'x·x = x and x+x = x — a repeated term is written once.') },
    { id: 'complementare', name: tr('Complementare', 'Complementation'), desc: tr('x·x̄ = 0 și x+x̄ = 1 — o variabilă cu negata ei se anulează.', 'x·x̄ = 0 and x+x̄ = 1 — a variable with its negation cancels out.') },
    { id: 'identitate', name: tr('Element neutru', 'Identity element'), desc: tr('x·1 = x, x+0 = x — 1 la AND și 0 la OR nu schimbă nimic.', 'x·1 = x, x+0 = x — 1 for AND and 0 for OR change nothing.') },
    { id: 'anihilare', name: tr('Element absorbant', 'Annihilator'), desc: tr('x·0 = 0, x+1 = 1 — 0 la AND și 1 la OR „înghit" tot.', 'x·0 = 0, x+1 = 1 — 0 for AND and 1 for OR swallow everything.') },
    { id: 'dubla-negatie', name: tr('Dublă negație', 'Double negation'), desc: tr('x̄̄ = x — două negații se anulează.', 'x̄̄ = x — two negations cancel out.') },
    { id: 'absorbtie', name: tr('Absorbție', 'Absorption'), desc: tr('x + x·y = x și x·(x+y) = x — termenul mai mare e înghițit de cel mic.', 'x + x·y = x and x·(x+y) = x — the larger term is swallowed by the smaller one.') },
    { id: 'demorgan', name: tr('De Morgan', 'De Morgan'), desc: tr('Negația unei sume e produsul negațiilor: (x+y)̄ = x̄·ȳ, iar (x·y)̄ = x̄+ȳ.', 'The negation of a sum is the product of negations: (x+y)̄ = x̄·ȳ, and (x·y)̄ = x̄+ȳ.') },
    { id: 'factor-comun', name: tr('Factor comun / adiacență', 'Common factor / adjacency'), desc: tr('x·y + x·ȳ = x — doi termeni care diferă printr-o singură variabilă se reduc la partea comună.', 'x·y + x·ȳ = x — two terms differing in a single variable reduce to their common part.') }
  ];
  /* Simplify in 3 stages; returns {steps:[{rule, text, expr}], result, vars, ones}. */
  L.simplifyBool = function (src) {
    var steps = [];
    var ast = L.parseBool(src);
    var vars = L.astVars(ast);
    if (vars.length > 4) throw new Error(tr('Cel mult 4 variabile (a–d).', 'At most 4 variables (a–d).'));
    function note(ruleId, expr) {
      var r = L.RULES.filter(function (x) { return x.id === ruleId; })[0];
      steps.push({ rule: r ? r.name : ruleId, desc: r ? r.desc : '', expr: expr });
    }
    // Stage 1 — normalization: push NOTs down (De Morgan), drop double negations.
    function norm(e) {
      if (e.op === 'not') {
        var inner = norm(e.l);
        if (inner.op === 'not') { note('dubla-negatie', L.astToString(inner.l)); return inner.l; }
        if (inner.op === 'and' || inner.op === 'or') {
          var swapped = inner.op === 'and' ? 'or' : 'and';
          var res = { op: swapped, l: norm({ op: 'not', l: inner.l }), r: norm({ op: 'not', l: inner.r }) };
          note('demorgan', L.astToString(res)); return res;
        }
        return { op: 'not', l: inner };
      }
      if (e.l) e.l = norm(e.l);
      if (e.r) e.r = norm(e.r);
      return e;
    }
    var n1 = norm(ast);
    steps.unshift({ rule: tr('Etapa 1 — Normalizare', 'Step 1 — Normalization'), desc: tr('Negațiile se coboară spre variabile (De Morgan) și dublele negații dispar.', 'Negations are pushed down to the variables (De Morgan) and double negations disappear.'), expr: L.astToString(n1) });
    // Stage 2 — algebraic rules on the SOP form (via truth table, applied as term rewriting).
    var truth = L.astTruth(n1, vars);
    var ones = []; truth.forEach(function (v, i) { if (v) ones.push(i); });
    var cover = L.minCover(vars.length, ones, []);
    // Stage 2 note: show absorption/factor comun by comparing canonical SOP with minimal SOP.
    var canonTerms = ones.map(function (m) {
      var s = '';
      for (var i = 0; i < vars.length; i++) s += ((m >> (vars.length - 1 - i)) & 1) ? vars[i] : vars[i] + "'";
      return s;
    });
    steps.push({ rule: tr('Etapa 2 — Reguli algebrice', 'Step 2 — Algebraic rules'), desc: tr('Din forma canonică (sumă de mintermeni) se aplică factorul comun și absorbția: termenii care diferă printr-o singură variabilă se reduc.', 'From the canonical form (sum of minterms) the common factor and absorption apply: terms differing in a single variable reduce.'), expr: canonTerms.join(' + ') || '0' });
    // Stage 3 — minimal cover (Karnaugh-equivalent, exact for ≤4 vars).
    var sop = L.sopString(cover.terms, vars);
    steps.push({ rule: tr('Etapa 3 — Minimizare', 'Step 3 — Minimization'), desc: tr('Se aleg implicanții primi esențiali și cea mai mică acoperire — rezultatul e forma minimă (verificată cu tabelul de adevăr).', 'The essential prime implicants and the smallest cover are chosen — the result is the minimal form (checked against the truth table).'), expr: sop });
    return { steps: steps, result: sop, vars: vars, ones: ones, terms: cover.terms };
  };

  global.LabLogic = L;
})(typeof window !== 'undefined' ? window : globalThis);
