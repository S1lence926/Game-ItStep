export const MAX_SAVED = 20;
export const initialSaved = [];

const round = (value, digits) => {
  if (!Number.isFinite(value)) return null;
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

export function parseFormula(formula) {
  if (typeof formula !== "string" || formula.trim() === "") return null;

  const source = formula.replace(/\s/g, "");
  if (!source) return null;

  if (/[^\w()[\]·*.]+/.test(source)) return null;
  if (/[A-Za-z_]/.test(source) === false && !source.includes("(") && !source.includes("[")) {
    // digits-only and punctuation are handled as syntax errors below
  }

  const dotParts = [];
  let start = 0;
  for (let i = 0; i < source.length; i += 1) {
    if (source[i] === "·" || source[i] === "*" || source[i] === ".") {
      if (i === start || i === source.length - 1) return null;
      dotParts.push(source.slice(start, i));
      start = i + 1;
    }
  }
  dotParts.push(source.slice(start));

  const counts = {};

  for (const part of dotParts) {
    if (!part) return null;
    let offset = 0;
    let segmentCoefficient = 1;
    let digits = "";
    while (/[0-9]/.test(part[offset] || "")) {
      digits += part[offset];
      offset += 1;
    }
    if (digits) {
      segmentCoefficient = Number(digits);
      if (segmentCoefficient === 0) return null;
      if (offset === part.length) return null;
    }

    const body = part.slice(offset);
    const stack = [[]];
    let i = 0;

    while (i < body.length) {
      const ch = body[i];

      if (/[A-Z]/.test(ch)) {
        let symbol = ch;
        i += 1;
        while (i < body.length && /[a-z]/.test(body[i])) {
          symbol += body[i];
          i += 1;
        }

        let indexText = "";
        while (i < body.length && /[0-9]/.test(body[i])) {
          indexText += body[i];
          i += 1;
        }
        const index = indexText ? Number(indexText) : 1;
        if (indexText && index === 0) return null;
        stack[stack.length - 1].push({ symbol, count: index });
      } else if (ch === "(" || ch === "[") {
        stack.push([ch]);
        i += 1;
      } else if (ch === ")" || ch === "]") {
        if (stack.length === 1) return null;
        const close = ch;
        const open = close === ")" ? "(" : "[";
        const groupInfo = stack.pop();
        if (groupInfo[0] !== open || groupInfo.length === 1) return null;
        i += 1;
        let indexText = "";
        while (i < body.length && /[0-9]/.test(body[i])) {
          indexText += body[i];
          i += 1;
        }
        const index = indexText ? Number(indexText) : 1;
        if (indexText && index === 0) return null;
        const group = groupInfo.slice(1);
        if (!group.length) return null;
        stack[stack.length - 1].push(...group.map((item) => ({
          symbol: item.symbol,
          count: item.count * index,
        })));
      } else {
        return null;
      }
    }

    if (stack.length !== 1) return null;
    for (const item of stack[0]) {
      counts[item.symbol] = (counts[item.symbol] || 0) + item.count * segmentCoefficient;
    }
  }

  return Object.keys(counts).length ? counts : null;
}

export function parseFormulaWithError(formula) {
  const counts = parseFormula(formula);
  if (counts) return { counts, error: null, position: null };
  if (typeof formula !== "string" || formula.trim() === "") {
    return { counts: null, error: "Введите химическую формулу", position: 0 };
  }
  let position = 0;
  for (; position < formula.length; position += 1) {
    const candidate = formula.slice(0, position + 1);
    if (parseFormula(candidate) === null && candidate.trim()) {
      const next = formula[position];
      if (/[a-z]/.test(next) && (position === 0 || !/[A-Za-z]/.test(formula[position - 1]))) {
        return { counts: null, error: "Элемент должен начинаться с заглавной буквы", position };
      }
      return { counts: null, error: "Неожиданный символ или незакрытая группа", position };
    }
  }
  return { counts: null, error: "Неверная химическая формула", position: Math.max(0, formula.length - 1) };
}

export function unknownElements(counts, masses) {
  if (!counts || typeof counts !== "object" || !masses || typeof masses !== "object") return [];
  return Object.keys(counts).filter((symbol) => !(symbol in masses)).sort();
}

export function molarMass(counts, masses) {
  if (!counts || typeof counts !== "object" || !masses || typeof masses !== "object") return null;
  if (unknownElements(counts, masses).length) return null;
  let total = 0;
  for (const symbol of Object.keys(counts)) {
    if (!Number.isInteger(counts[symbol]) || counts[symbol] <= 0) return null;
    const mass = Number(masses[symbol]);
    if (!Number.isFinite(mass) || mass <= 0) return null;
    total += counts[symbol] * mass;
  }
  return round(total, 3);
}

export function massFractions(counts, masses) {
  const total = molarMass(counts, masses);
  if (total === null || !counts) return null;
  const exactTotal = Object.keys(counts).reduce((sum, symbol) => sum + counts[symbol] * Number(masses[symbol]), 0);
  if (exactTotal <= 0) return null;
  const result = {};
  for (const symbol of Object.keys(counts)) {
    result[symbol] = round((counts[symbol] * Number(masses[symbol]) / exactTotal) * 100, 2);
  }
  return result;
}

export function hillFormula(counts) {
  if (!counts || typeof counts !== "object") return "";
  const symbols = Object.keys(counts).filter((symbol) => counts[symbol] > 0);
  if (!symbols.length) return "";
  const format = (symbol) => `${symbol}${counts[symbol] === 1 ? "" : counts[symbol]}`;
  if (symbols.includes("C")) {
    const rest = symbols.filter((symbol) => symbol !== "C" && symbol !== "H").sort();
    const result = [format("C")];
    if (symbols.includes("H")) result.push(format("H"));
    return result.concat(rest.map(format)).join("");
  }
  return symbols.sort().map(format).join("");
}

export function sameComposition(a, b) {
  const ac = parseFormula(a);
  const bc = parseFormula(b);
  if (!ac || !bc) return false;
  return hillFormula(ac) === hillFormula(bc);
}

export function gramsToMoles(g, M) {
  if (g === null || g === undefined || g === "" || M === null || M === undefined || M === "") return null;
  if (!Number.isFinite(Number(g)) || !Number.isFinite(Number(M)) || Number(M) <= 0) return null;
  return round(Number(g) / Number(M), 4);
}

export function molesToGrams(n, M) {
  if (n === null || n === undefined || n === "" || M === null || M === undefined || M === "") return null;
  if (!Number.isFinite(Number(n)) || !Number.isFinite(Number(M)) || Number(M) <= 0) return null;
  return round(Number(n) * Number(M), 3);
}

export function percentDiff(mine, reference) {
  if (mine === null || mine === undefined || mine === "" || reference === null || reference === undefined || reference === "") return null;
  const a = Number(mine);
  const b = typeof reference === "string" ? Number(reference) : reference;
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return null;
  return round((Math.abs(a - b) / Math.abs(b)) * 100, 3);
}

export function savedReducer(state, action) {
  if (!Array.isArray(state)) state = [];
  switch (action?.type) {
    case "ADD": {
      const formula = action.formula;
      const counts = parseFormula(formula);
      if (!counts) return state;
      const hill = hillFormula(counts);
      const next = state.filter((item) => item.hill !== hill);
      return [{ formula, hill }, ...next].slice(0, MAX_SAVED);
    }
    case "REMOVE":
      return state.filter((item) => item.hill !== action.hill);
    case "CLEAR":
      return [];
    default:
      return state;
  }
}
