import { describe, it, expect } from "vitest";
import {
  parseFormula, unknownElements, molarMass, massFractions, hillFormula,
  sameComposition, gramsToMoles, molesToGrams, percentDiff,
  savedReducer, initialSaved,
} from "./chem.js";

const masses = { H: 1.008, O: 15.999, C: 12.011, Na: 22.99, Cl: 35.45, Ca: 40.078, Fe: 55.845, S: 32.06, Cu: 63.546, N: 14.007, K: 39.098 };

describe("parseFormula", () => {
  it("parses simple elements", () => expect(parseFormula("H2O")).toEqual({ H: 2, O: 1 }));
  it("parses nested square and round brackets", () => expect(parseFormula("K4[Fe(CN)6]")).toEqual({ K: 4, Fe: 1, C: 6, N: 6 }));
  it("parses hydrate dot", () => expect(parseFormula("CuSO4·5H2O")).toEqual({ Cu: 1, S: 1, O: 9, H: 10 }));
  it("parses star and dot hydrate", () => expect(parseFormula("CaSO4*2H2O")).toEqual({ Ca: 1, S: 1, O: 6, H: 4 }));
  it("parses start coefficient", () => expect(parseFormula("2H2O")).toEqual({ H: 4, O: 2 }));
  it("merges repeated elements", () => expect(parseFormula("CH3COOH")).toEqual({ C: 2, H: 4, O: 2 }));
  it("rejects empty", () => expect(parseFormula("")).toBeNull());
  it("rejects non-string", () => expect(parseFormula(123)).toBeNull());
  it("rejects lowercase start", () => expect(parseFormula("h2o")).toBeNull());
  it("rejects zero index", () => expect(parseFormula("H0")).toBeNull());
  it("rejects unmatched close", () => expect(parseFormula("H2O)")).toBeNull());
  it("rejects unmatched open", () => expect(parseFormula("Ca(OH")).toBeNull());
  it("rejects empty group", () => expect(parseFormula("Mg()")).toBeNull());
  it("rejects end dot", () => expect(parseFormula("CO2.)")).toBeNull());
  it("rejects unknown punctuation", () => expect(parseFormula("Na@Cl")).toBeNull());
});

it("calculates mass and fractions", () => {
  expect(molarMass(parseFormula("Ca(OH)2"), masses)).toBe(74.092);
  expect(massFractions(parseFormula("H2O"), masses)).toEqual({ H: 11.19, O: 88.81 });
});

it("supports contract helpers", () => {
  expect(unknownElements({ Xx: 1, H: 2 }, masses)).toEqual(["Xx"]);
  expect(hillFormula(parseFormula("C2H5OH"))).toBe("C2H6O");
  expect(hillFormula(parseFormula("NaCl"))).toBe("ClNa");
  expect(sameComposition("C2H5OH", "CH3OCH3")).toBe(true);
  expect(gramsToMoles(36, 18)).toBe(2);
  expect(molesToGrams(2, 18)).toBe(36);
  expect(percentDiff(18.015, "18")).toBe(0.083);
});

it("updates saved formulas immutably", () => {
  const first = savedReducer(initialSaved, { type: "ADD", formula: "H2O" });
  expect(first).toEqual([{ formula: "H2O", hill: "H2O" }]);
  expect(initialSaved).toEqual([]);
  expect(savedReducer(first, { type: "ADD", formula: "h2o" })).toBe(first);
  expect(savedReducer(first, { type: "CLEAR" })).toEqual([]);
});
