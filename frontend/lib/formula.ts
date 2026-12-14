const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

const UNARY_FUNCTIONS: Record<string, (x: number) => number> = {
  abs: Math.abs,
  acos: Math.acos,
  asin: Math.asin,
  atan: Math.atan,
  cbrt: Math.cbrt,
  ceil: Math.ceil,
  cos: Math.cos,
  cosh: Math.cosh,
  exp: Math.exp,
  expm1: Math.expm1,
  floor: Math.floor,
  log: Math.log,
  log10: Math.log10,
  log2: Math.log2,
  log1p: Math.log1p,
  signum: Math.sign,
  sin: Math.sin,
  sinh: Math.sinh,
  sqrt: Math.sqrt,
  tan: Math.tan,
  tanh: Math.tanh,
};

const startsFactor = (token: string | undefined): boolean =>
  Boolean(token && (token === "(" || /^(?:\d+\.?\d*|\.\d+)$/.test(token) || /^[A-Za-z][A-Za-z0-9]*$/.test(token)));

export function evaluateFormula(expression: string, values: Record<string, unknown>): number {
  const tokens = expression.match(/[A-Za-z][A-Za-z0-9]*|(?:\d+\.?\d*|\.\d+)|[()+\-*/%^,]/g) ?? [];
  if (!tokens.length || tokens.join("") !== expression.replace(/\s/g, "")) throw new Error("Invalid formula");
  let index = 0;

  const atom = (): number => {
    const token = tokens[index++];
    if (token === "(") {
      const result = sum();
      if (tokens[index++] !== ")") throw new Error("Missing closing parenthesis");
      return result;
    }
    if (token && /^(?:\d+\.?\d*|\.\d+)$/.test(token)) return Number(token);
    if (token && /^[A-Za-z][A-Za-z0-9]*$/.test(token)) {
      if (tokens[index] === "(") {
        index++; // consume '('
        const firstArg = sum();
        if (token === "pow") {
          if (tokens[index++] !== ",") throw new Error("pow expects two arguments");
          const secondArg = sum();
          if (tokens[index++] !== ")") throw new Error("Missing closing parenthesis");
          const result = Math.pow(firstArg, secondArg);
          if (!Number.isFinite(result)) throw new Error("Invalid function result");
          return result;
        }
        if (tokens[index++] !== ")") throw new Error("Missing closing parenthesis");
        const fn = UNARY_FUNCTIONS[token];
        if (!fn) throw new Error(`Unknown function ${token}`);
        const result = fn(firstArg);
        if (!Number.isFinite(result)) throw new Error("Invalid function result");
        return result;
      }
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, token)) {
        return CONSTANTS[token];
      }
      const number = Number(values[token]);
      if (!Number.isFinite(number)) throw new Error(`Value for ${token} is not numeric`);
      return number;
    }
    throw new Error("Expected a number or access key");
  };

  // ^ binds tighter than unary +/- (so -2^2 == -(2^2) == -4),
  // while RHS uses unary() so 2^-1 == 0.5 and 2^3^2 == 512.
  const power = (): number => {
    let value = atom();
    if (tokens[index] === "^") {
      index++;
      value = Math.pow(value, unary());
    }
    return value;
  };

  const unary = (): number => {
    if (tokens[index] === "+") {
      index++;
      return unary();
    }
    if (tokens[index] === "-") {
      index++;
      return -unary();
    }
    return power();
  };

  const product = (): number => {
    let value = unary();
    while (
      tokens[index] === "*" ||
      tokens[index] === "/" ||
      tokens[index] === "%" ||
      startsFactor(tokens[index])
    ) {
      if (startsFactor(tokens[index])) {
        value = value * unary();
      } else {
        const op = tokens[index++];
        const right = unary();
        if ((op === "/" || op === "%") && right === 0) throw new Error("Division by zero");
        value = op === "*" ? value * right : op === "/" ? value / right : value % right;
      }
    }
    return value;
  };

  const sum = (): number => {
    let value = product();
    while (tokens[index] === "+" || tokens[index] === "-") {
      const op = tokens[index++];
      const right = product();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  };

  const result = sum();
  if (index !== tokens.length || !Number.isFinite(result)) throw new Error("Invalid formula result");
  return Math.round(result * 100) / 100;
}
