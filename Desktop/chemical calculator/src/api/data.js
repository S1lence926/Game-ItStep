const ELEMENTS_URL = "https://cdn.jsdelivr.net/gh/Bowserinator/Periodic-Table-JSON@a4859536499c2cb7ddf2666d8273e4ec98084d0a/PeriodicTableJSON.json";

let elementsPromise = null;
const pubChemCache = new Map();
const formulaCache = new Map();

export function loadElements() {
  if (!elementsPromise) {
    elementsPromise = fetch(ELEMENTS_URL).then((response) => {
      if (!response.ok) throw new Error("Не удалось загрузить таблицу Менделеева");
      return response.json();
    }).then((data) => data.elements || []);
  }
  return elementsPromise;
}

export function elementsToMasses(elements) {
  const masses = {};
  for (const element of elements) {
    if (element?.symbol && Number.isFinite(Number(element.atomic_mass))) {
      masses[element.symbol] = Number(element.atomic_mass);
    }
  }
  return masses;
}

export async function lookupPubChem(name) {
  const key = name.trim().toLowerCase();
  if (pubChemCache.has(key)) return pubChemCache.get(key);
  const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(name.trim())}/property/MolecularFormula,MolecularWeight,IUPACName/JSON`;
  try {
    const response = await fetch(url);
    if (response.status === 404) {
      const result = { error: "Вещество не найдено, введите английское название" };
      pubChemCache.set(key, result);
      return result;
    }
    if (!response.ok) throw new Error("Ошибка PubChem");
    const data = await response.json();
    const result = data.PropertyTable?.Properties?.[0] || { error: "Вещество не найдено" };
    pubChemCache.set(key, result);
    return result;
  } catch {
    const result = { error: "Ошибка сети или ответ PubChem недоступен" };
    pubChemCache.set(key, result);
    return result;
  }
}

export async function lookupFormula(formula) {
  if (formulaCache.has(formula)) return formulaCache.get(formula);
  const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/fastformula/${encodeURIComponent(formula)}/cids/JSON`;
  try {
    const response = await fetch(url);
    if (response.status === 404) return [];
    if (!response.ok) throw new Error("Ошибка PubChem");
    const data = await response.json();
    const result = data.IdentifierList?.CID || [];
    formulaCache.set(formula, result);
    return result;
  } catch {
    return [];
  }
}
