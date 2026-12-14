export function evaluateFormula(expression: string, values: Record<string, unknown>): number {
  const tokens = expression.match(/[A-Za-z][A-Za-z0-9]*|(?:\d+\.?\d*|\.\d+)|[()+\-*/]/g) ?? [];
  if (!tokens.length || tokens.join("") !== expression.replace(/\s/g, "")) throw new Error("Invalid formula");
  let index = 0;
  const primary = (): number => {
    const token = tokens[index++];
    if (token === "(") { const result = sum(); if (tokens[index++] !== ")") throw new Error("Missing closing parenthesis"); return result; }
    if (token === "+") return primary();
    if (token === "-") return -primary();
    if (token && /^(?:\d+\.?\d*|\.\d+)$/.test(token)) return Number(token);
    if (token && /^[A-Za-z][A-Za-z0-9]*$/.test(token)) { const number = Number(values[token]); if (!Number.isFinite(number)) throw new Error(`Value for ${token} is not numeric`); return number; }
    throw new Error("Expected a number or access key");
  };
  const product = (): number => { let value = primary(); while (tokens[index] === "*" || tokens[index] === "/") { const op = tokens[index++]; const right = primary(); if (op === "/" && right === 0) throw new Error("Division by zero"); value = op === "*" ? value * right : value / right; } return value; };
  const sum = (): number => { let value = product(); while (tokens[index] === "+" || tokens[index] === "-") { const op = tokens[index++]; const right = product(); value = op === "+" ? value + right : value - right; } return value; };
  const result = sum(); if (index !== tokens.length || !Number.isFinite(result)) throw new Error("Invalid formula result"); return result;
}
