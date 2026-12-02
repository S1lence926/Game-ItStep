function sortedCodes(codes) {
  return [...new Set(codes)].sort((a, b) => a.localeCompare(b));
}

export function buildGraph(countries) {
  const graph = new Map();
  const validCountries = Array.isArray(countries) ? countries : [];
  const codes = new Set(
    validCountries
      .map((country) => country?.cca3)
      .filter((code) => typeof code === 'string'),
  );

  for (const code of codes) {
    graph.set(code, []);
  }

  for (const country of validCountries) {
    const code = country?.cca3;
    if (!codes.has(code)) continue;

    for (const neighbor of Array.isArray(country.borders) ? country.borders : []) {
      if (codes.has(neighbor) && neighbor !== code) {
        graph.get(code).push(neighbor);
      }
    }
  }

  for (const [code, neighbors] of graph) {
    for (const neighbor of [...neighbors]) {
      if (!graph.has(neighbor)) continue;
      if (!graph.get(neighbor).includes(code)) {
        graph.get(neighbor).push(code);
      }
    }
    graph.set(code, sortedCodes(neighbors));
  }

  return graph;
}

export function shortestPath(graph, from, to) {
  if (!(graph instanceof Map) || !graph.has(from) || !graph.has(to)) {
    return null;
  }
  if (from === to) return [from];

  const queue = [from];
  let head = 0;
  const previous = new Map([[from, null]]);

  while (head < queue.length) {
    const code = queue[head++];
    const neighbors = [...(graph.get(code) || [])].sort((a, b) => a.localeCompare(b));

    for (const neighbor of neighbors) {
      if (previous.has(neighbor)) continue;
      previous.set(neighbor, code);
      if (neighbor === to) {
        const path = [to];
        let current = to;
        while (previous.get(current) !== null) {
          current = previous.get(current);
          path.push(current);
        }
        return path.reverse();
      }
      queue.push(neighbor);
    }
  }

  return null;
}

export function crossings(graph, from, to) {
  const path = shortestPath(graph, from, to);
  return path ? path.length - 1 : null;
}

export function withinCrossings(graph, from, k) {
  if (!(graph instanceof Map) || k < 1 || !graph.has(from)) return [];

  const distances = new Map([[from, 0]]);
  const queue = [from];
  let head = 0;

  while (head < queue.length) {
    const code = queue[head++];
    const distance = distances.get(code);
    if (distance >= k) continue;

    for (const neighbor of graph.get(code) || []) {
      if (!distances.has(neighbor)) {
        distances.set(neighbor, distance + 1);
        queue.push(neighbor);
      }
    }
  }

  return [...distances.keys()]
    .filter((code) => code !== from && distances.get(code) <= k)
    .sort((a, b) => a.localeCompare(b));
}

export function doublyLandlocked(countries) {
  if (!Array.isArray(countries)) return [];

  const countriesByCode = new Map(
    countries
      .filter((country) => typeof country?.cca3 === 'string')
      .map((country) => [country.cca3, country]),
  );
  const graph = buildGraph(countries);

  return [...countriesByCode.entries()]
    .filter(([code, country]) => {
      if (!country.landlocked) return false;
      const neighbors = graph.get(code) || [];
      return neighbors.length > 0 && neighbors.every((neighbor) => {
        const neighborCountry = countriesByCode.get(neighbor);
        return neighborCountry?.landlocked === true;
      });
    })
    .map(([code]) => code)
    .sort((a, b) => a.localeCompare(b));
}

export function countryName(country) {
  if (!country) return '';
  return country.translations?.rus?.common
    || country.name?.common
    || country.cca3
    || '';
}

export function dailyIndex(dateISO, n) {
  if (n < 1) return -1;
  if (typeof dateISO !== 'string') return -1;

  let sum = 0;
  for (const character of dateISO) {
    sum += character.charCodeAt(0);
  }
  return sum % n;
}

export function scoreGame({ finished, steps, optimal, hints }) {
  if (!finished) return 0;
  const safeSteps = Number.isFinite(steps) ? steps : 0;
  const safeOptimal = Number.isFinite(optimal) ? optimal : 0;
  const safeHints = Number.isFinite(hints) ? hints : 0;
  return Math.max(100, 1000 - 150 * (safeSteps - safeOptimal) - 100 * safeHints);
}

export const initialGame = {
  from: null,
  to: null,
  path: [],
  hints: 0,
  status: 'idle',
};

export function gameReducer(state, action, graph) {
  if (!state || !action) return state;
  if (state.status === 'won' || state.status === 'gaveup') return state;

  switch (action.type) {
    case 'START': {
      if (
        state.status !== 'idle'
        || action.from === action.to
        || !(graph instanceof Map)
        || !graph.has(action.from)
        || !graph.has(action.to)
      ) {
        return state;
      }
      return {
        from: action.from,
        to: action.to,
        path: [action.from],
        hints: 0,
        status: 'playing',
      };
    }
    case 'MOVE': {
      if (state.status !== 'playing' || !(graph instanceof Map)) return state;
      const current = state.path[state.path.length - 1];
      const neighbors = graph.get(current) || [];
      if (!neighbors.includes(action.to)) return state;

      const path = [...state.path, action.to];
      return {
        ...state,
        path,
        status: action.to === state.to ? 'won' : 'playing',
      };
    }
    case 'UNDO': {
      if (state.status !== 'playing' || state.path.length <= 1) return state;
      return { ...state, path: state.path.slice(0, -1) };
    }
    case 'HINT': {
      if (state.status !== 'playing') return state;
      return { ...state, hints: state.hints + 1 };
    }
    case 'GIVE_UP': {
      if (state.status !== 'playing') return state;
      return { ...state, status: 'gaveup' };
    }
    default:
      return state;
  }
}
