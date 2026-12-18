// js/math-expr.js — Parser matemático seguro e compilador para EDOs de 1ª ordem (dfieldX v2.0)

const CONSTANTS = Object.freeze({
  pi: Math.PI,
  PI: Math.PI,
  e: Math.E,
  E: Math.E,
});

const UNARY_FUNCTIONS = Object.freeze({
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  asin: (x) => Math.asin(x),
  arcsin: (x) => Math.asin(x),
  acos: (x) => Math.acos(x),
  arccos: (x) => Math.acos(x),
  atan: (x) => Math.atan(x),
  arctan: (x) => Math.atan(x),
  sinh: (x) => Math.sinh(x),
  cosh: (x) => Math.cosh(x),
  tanh: (x) => Math.tanh(x),
  exp: (x) => Math.exp(x),
  log: (x) => Math.log(x),
  ln: (x) => Math.log(x),
  log10: (x) => Math.log10(x),
  log2: (x) => Math.log2(x),
  sqrt: (x) => Math.sqrt(x),
  cbrt: (x) => Math.cbrt(x),
  abs: (x) => Math.abs(x),
  sgn: (x) => (Number.isNaN(x) ? Number.NaN : Math.sign(x)),
  sign: (x) => (Number.isNaN(x) ? Number.NaN : Math.sign(x)),
  heaviside: (x) => (Number.isNaN(x) ? Number.NaN : x >= 0 ? 1.0 : 0.0),
  step: (x) => (Number.isNaN(x) ? Number.NaN : x >= 0 ? 1.0 : 0.0),
  sec: (x) => {
    const c = Math.cos(x);
    return c === 0 ? Number.NaN : 1.0 / c;
  },
  csc: (x) => {
    const s = Math.sin(x);
    return s === 0 ? Number.NaN : 1.0 / s;
  },
  cot: (x) => {
    const t = Math.tan(x);
    return t === 0 ? Number.NaN : 1.0 / t;
  },
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  round: (x) => Math.round(x),
});

const BINARY_FUNCTIONS = Object.freeze({
  atan2: (a, b) => Math.atan2(a, b),
  pow: (a, b) => Math.pow(a, b),
  min: (a, b) => Math.min(a, b),
  max: (a, b) => Math.max(a, b),
});

function isDigit(ch) {
  return ch >= '0' && ch <= '9';
}

function isIdentStart(ch) {
  return (
    (ch >= 'a' && ch <= 'z') ||
    (ch >= 'A' && ch <= 'Z') ||
    ch === '_'
  );
}

function isIdentPart(ch) {
  return isIdentStart(ch) || isDigit(ch);
}

export function tokenize(input) {
  if (typeof input !== 'string' || !input.trim()) {
    throw new Error('EMPTY_EXPRESSION');
  }

  const tokens = [];
  const src = input.trim();
  let i = 0;

  while (i < src.length) {
    const ch = src[i];

    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (isDigit(ch) || (ch === '.' && i + 1 < src.length && isDigit(src[i + 1]))) {
      let numStr = '';
      let hasDot = false;
      while (i < src.length) {
        const c = src[i];
        if (isDigit(c)) {
          numStr += c;
          i += 1;
        } else if (c === '.' && !hasDot) {
          hasDot = true;
          numStr += c;
          i += 1;
        } else if ((c === 'e' || c === 'E') && numStr.length > 0) {
          const next = src[i + 1];
          const next2 = src[i + 2];
          if (isDigit(next) || ((next === '+' || next === '-') && isDigit(next2))) {
            numStr += c;
            i += 1;
            if (src[i] === '+' || src[i] === '-') {
              numStr += src[i];
              i += 1;
            }
          } else {
            break;
          }
        } else {
          break;
        }
      }
      const value = Number(numStr);
      if (!Number.isFinite(value)) {
        throw new Error(`INVALID_NUMBER:${numStr}`);
      }
      tokens.push({ type: 'number', value });
      continue;
    }

    if (isIdentStart(ch)) {
      let name = '';
      while (i < src.length && isIdentPart(src[i])) {
        name += src[i];
        i += 1;
      }
      tokens.push({ type: 'ident', value: name });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i += 1;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i += 1;
      continue;
    }

    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',' });
      i += 1;
      continue;
    }

    throw new Error(`UNEXPECTED_CHAR:${ch}`);
  }

  return tokens;
}

function canStartPrimary(token) {
  if (!token) return false;
  return token.type === 'number' || token.type === 'ident' || token.type === 'lparen';
}

function canEndPrimary(token) {
  if (!token) return false;
  return token.type === 'number' || token.type === 'ident' || token.type === 'rparen';
}

function insertImplicitMultiplication(tokens, knownIdentifiers) {
  const out = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const curr = tokens[i];
    out.push(curr);
    if (i + 1 >= tokens.length) continue;
    const next = tokens[i + 1];

    // Número seguido de identificador ou '(' -> ex: 2x, 3(x+1)
    if (curr.type === 'number' && canStartPrimary(next)) {
      out.push({ type: 'op', value: '*' });
      continue;
    }

    // ')' seguido de número, identificador ou '(' -> ex: (x+1)(x-1), (x+1)2
    if (curr.type === 'rparen' && canStartPrimary(next)) {
      out.push({ type: 'op', value: '*' });
      continue;
    }

    // Identificador que NÃO é função seguida de '(' ou outro identificador
    if (curr.type === 'ident') {
      const isFunc =
        Object.prototype.hasOwnProperty.call(UNARY_FUNCTIONS, curr.value) ||
        Object.prototype.hasOwnProperty.call(BINARY_FUNCTIONS, curr.value);

      if (!isFunc && canStartPrimary(next)) {
        // Evita multiplicar nome de parâmetro/variável por chamada de função se não fizer sentido;
        // se next é ident e não é conhecido como variável/constante, deixa o parser acusar erro claro.
        if (next.type === 'lparen' || knownIdentifiers.has(next.value)) {
          out.push({ type: 'op', value: '*' });
        }
      }
    } else if (canEndPrimary(curr) && next.type === 'lparen') {
      out.push({ type: 'op', value: '*' });
    }
  }
  return out;
}

export function parseExpressionAST(
  expressionString,
  {
    independentVar = 't',
    dependentVar = 'x',
    paramNames = [],
  } = {}
) {
  const tName = String(independentVar || 't').trim();
  const xName = String(dependentVar || 'x').trim();
  const params = Array.isArray(paramNames)
    ? paramNames.map((p) => String(p).trim()).filter(Boolean)
    : Object.keys(paramNames || {});

  if (!tName || !xName || tName === xName) {
    throw new Error('INVALID_VARIABLES');
  }

  const paramSet = new Set(params);
  for (const p of paramSet) {
    if (p === tName || p === xName) {
      throw new Error(`PARAM_COLLISION:${p}`);
    }
  }

  const allowedIdents = new Set([
    tName,
    xName,
    ...paramSet,
    ...Object.keys(CONSTANTS),
    ...Object.keys(UNARY_FUNCTIONS),
    ...Object.keys(BINARY_FUNCTIONS),
  ]);

  const rawTokens = tokenize(expressionString);
  const tokens = insertImplicitMultiplication(rawTokens, allowedIdents);
  let pos = 0;

  function peek() {
    return tokens[pos] || null;
  }

  function consume() {
    const tok = tokens[pos] || null;
    pos += 1;
    return tok;
  }

  function parseAddSub() {
    let node = parseMulDiv();
    while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMulDiv();
      node = { type: 'binary', op, left: node, right };
    }
    return node;
  }

  function parseMulDiv() {
    let node = parseUnary();
    while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value;
      const right = parseUnary();
      node = { type: 'binary', op, left: node, right };
    }
    return node;
  }

  function parseUnary() {
    const tok = peek();
    if (tok && tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      const op = consume().value;
      const operand = parseUnary();
      return { type: 'unary', op, operand };
    }
    return parsePower();
  }

  function parsePower() {
    const base = parsePrimary();
    const tok = peek();
    if (tok && tok.type === 'op' && tok.value === '^') {
      consume();
      // Exponenciação associativa à direita: a^b^c = a^(b^c)
      const exponent = parseUnary();
      return { type: 'binary', op: '^', left: base, right: exponent };
    }
    return base;
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) {
      throw new Error('UNEXPECTED_END');
    }

    if (tok.type === 'number') {
      consume();
      return { type: 'number', value: tok.value };
    }

    if (tok.type === 'lparen') {
      consume();
      const expr = parseAddSub();
      const close = consume();
      if (!close || close.type !== 'rparen') {
        throw new Error('MISSING_RPAREN');
      }
      return expr;
    }

    if (tok.type === 'ident') {
      consume();
      const name = tok.value;

      // Chamada de função com parênteses
      if (peek() && peek().type === 'lparen') {
        consume(); // '('
        const args = [];
        if (peek() && peek().type !== 'rparen') {
          args.push(parseAddSub());
          while (peek() && peek().type === 'comma') {
            consume(); // ','
            args.push(parseAddSub());
          }
        }
        const close = consume();
        if (!close || close.type !== 'rparen') {
          throw new Error(`MISSING_RPAREN_IN_CALL:${name}`);
        }

        if (Object.prototype.hasOwnProperty.call(UNARY_FUNCTIONS, name)) {
          if (args.length !== 1) {
            throw new Error(`ARG_COUNT_MISMATCH:${name}`);
          }
          return { type: 'call1', fnName: name, arg: args[0] };
        }

        if (Object.prototype.hasOwnProperty.call(BINARY_FUNCTIONS, name)) {
          if (args.length !== 2) {
            throw new Error(`ARG_COUNT_MISMATCH:${name}`);
          }
          return { type: 'call2', fnName: name, arg1: args[0], arg2: args[1] };
        }

        throw new Error(`UNKNOWN_FUNCTION:${name}`);
      }

      if (name === tName) {
        return { type: 'indep' };
      }
      if (name === xName) {
        return { type: 'dep' };
      }
      if (paramSet.has(name)) {
        return { type: 'param', name };
      }
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, name)) {
        return { type: 'number', value: CONSTANTS[name] };
      }

      throw new Error(`UNKNOWN_IDENTIFIER:${name}`);
    }

    throw new Error(`UNEXPECTED_TOKEN:${tok.value}`);
  }

  const ast = parseAddSub();
  if (pos < tokens.length) {
    throw new Error(`TRAILING_TOKEN:${tokens[pos].value}`);
  }

  return {
    ast,
    independentVar: tName,
    dependentVar: xName,
    paramNames: [...paramSet],
  };
}

export function compileODEFunction(
  expressionString,
  {
    independentVar = 't',
    dependentVar = 'x',
    parameters = {},
  } = {}
) {
  const paramEntries = Object.entries(parameters || {});
  const paramNames = paramEntries.map(([k]) => String(k).trim());
  const paramValues = paramEntries.map(([, v]) => {
    const num = Number(v);
    return Number.isFinite(num) ? num : 0.0;
  });

  const paramIndexMap = new Map();
  paramNames.forEach((name, idx) => paramIndexMap.set(name, idx));

  const { ast } = parseExpressionAST(expressionString, {
    independentVar,
    dependentVar,
    paramNames,
  });

  function evalNode(node, t, x, pVals) {
    switch (node.type) {
      case 'number':
        return node.value;
      case 'indep':
        return t;
      case 'dep':
        return x;
      case 'param':
        return pVals[paramIndexMap.get(node.name)];
      case 'unary': {
        const v = evalNode(node.operand, t, x, pVals);
        return node.op === '-' ? -v : v;
      }
      case 'binary': {
        const a = evalNode(node.left, t, x, pVals);
        const b = evalNode(node.right, t, x, pVals);
        if (!Number.isFinite(a) || !Number.isFinite(b)) return Number.NaN;
        if (node.op === '+') return a + b;
        if (node.op === '-') return a - b;
        if (node.op === '*') return a * b;
        if (node.op === '/') return b === 0 ? Number.NaN : a / b;
        if (node.op === '^') return Math.pow(a, b);
        return Number.NaN;
      }
      case 'call1': {
        const a = evalNode(node.arg, t, x, pVals);
        if (!Number.isFinite(a)) return Number.NaN;
        return UNARY_FUNCTIONS[node.fnName](a);
      }
      case 'call2': {
        const a = evalNode(node.arg1, t, x, pVals);
        const b = evalNode(node.arg2, t, x, pVals);
        if (!Number.isFinite(a) || !Number.isFinite(b)) return Number.NaN;
        return BINARY_FUNCTIONS[node.fnName](a, b);
      }
      default:
        return Number.NaN;
    }
  }

  // Teste rápido inicial para falhar cedo se houver erro de avaliação
  const probe = evalNode(ast, 1.0, 1.0, paramValues);
  if (typeof probe !== 'number') {
    throw new Error('EVAL_PROBE_FAILED');
  }

  return function evalODE(t, x, overrideParams = null) {
    if (!Number.isFinite(t) || !Number.isFinite(x)) {
      return Number.NaN;
    }
    const vals = overrideParams || paramValues;
    try {
      const y = evalNode(ast, t, x, vals);
      return Number.isFinite(y) ? y : Number.NaN;
    } catch {
      return Number.NaN;
    }
  };
}
