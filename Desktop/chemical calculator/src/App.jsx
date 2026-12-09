import { useEffect, useMemo, useReducer, useState } from "react";
import { Link, NavLink, Route, Routes, useParams, useSearchParams } from "react-router-dom";
import {
  gramsToMoles, hillFormula, initialSaved, massFractions, molarMass,
  molesToGrams, parseFormula, parseFormulaWithError, percentDiff,
  sameComposition, savedReducer,
} from "./lib/chem.js";
import { elementsToMasses, loadElements, lookupFormula, lookupPubChem } from "./api/data.js";

const VARIANT = 1;
const hints = [
  { formula: "aspirin", label: "Ацетилсалициловая кислота", english: "aspirin" },
  { formula: "CuSO4·5H2O", label: "Медный купорос", english: "copper sulfate pentahydrate" },
];

function Layout() {
  return (
    <>
      <header className="topbar">
        <Link className="brand" to="/">Chem<span>Lab</span></Link>
        <nav>
          <NavLink to="/">Калькулятор</NavLink>
          <NavLink to="/table">Таблица</NavLink>
          <NavLink to="/saved">Избранное</NavLink>
        </nav>
      </header>
      <main><Routes>
        <Route path="/" element={<Calculator />} />
        <Route path="/table" element={<PeriodicTable />} />
        <Route path="/element/:symbol" element={<ElementPage />} />
        <Route path="/saved" element={<SavedPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes></main>
    </>
  );
}

function useElements() {
  const [elements, setElements] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    loadElements().then((value) => active && setElements(value)).catch((err) => active && setError(err.message));
    return () => { active = false; };
  }, []);
  return { elements, error };
}

function Calculator() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [formula, setFormula] = useState(searchParams.get("f") || "CuSO4·5H2O");
  const [saved, dispatch] = useReducer(savedReducer, initialSaved, (initial) => {
    try {
      const value = JSON.parse(localStorage.getItem("savedChemicals"));
      return Array.isArray(value) ? value : initial;
    } catch {
      return initial;
    }
  });
  const [grams, setGrams] = useState("");
  const [moles, setMoles] = useState("");
  const [pubChem, setPubChem] = useState(null);
  const [name, setName] = useState("aspirin");
  const [formulaSearch, setFormulaSearch] = useState("");
  const [cids, setCids] = useState([]);
  const [concentration, setConcentration] = useState("");
  const [volume, setVolume] = useState("");
  const { elements, error: elementsError } = useElements();
  const masses = useMemo(() => elementsToMasses(elements), [elements]);

  useEffect(() => {
    localStorage.setItem("savedChemicals", JSON.stringify(saved));
  }, [saved]);

  useEffect(() => {
    if (formula) setSearchParams({ f: formula }, { replace: true });
  }, [formula, setSearchParams]);

  const parsed = parseFormulaWithError(formula);
  const fractions = parsed.counts ? massFractions(parsed.counts, masses) : null;
  const mass = parsed.counts ? molarMass(parsed.counts, masses) : null;
  const hill = parsed.counts ? hillFormula(parsed.counts) : "";
  const unknown = parsed.counts ? Object.keys(parsed.counts).filter((symbol) => !masses[symbol]) : [];

  function updateFormula(value) {
    setFormula(value);
    setPubChem(null);
  }

  function convertGrams(value) {
    setGrams(value);
    setMoles(mass ? gramsToMoles(value, mass) ?? "" : "");
  }

  function convertMoles(value) {
    setMoles(value);
    setGrams(mass ? molesToGrams(value, mass) ?? "" : "");
  }

  async function verify() {
    setPubChem({ loading: true });
    const result = await lookupPubChem(name);
    setPubChem(result);
  }

  async function findCids() {
    setCids(await lookupFormula(hill));
  }

  return (
    <div className="page">
      <section className="hero">
        <div>
          <p className="eyebrow">Химический калькулятор · вариант {VARIANT}</p>
          <h1>Разберём формулу до атомов</h1>
          <p className="muted">Молярная масса, доли элементов и перевод граммов в моли.</p>
        </div>
        <div className="hint-row">
          {hints.map((hint) => (
            <button key={hint.formula} onClick={() => hint.english ? setName(hint.english) : updateFormula(hint.formula)}>
              {hint.label}<strong>{hint.english || hint.formula}</strong>
            </button>
          ))}
        </div>
      </section>

      {elementsError && <div className="alert">{elementsError}</div>}

      <div className="grid-main">
        <section className="card formula-card">
          <label htmlFor="formula">Химическая формула</label>
          <div className="formula-input">
            <input id="formula" value={formula} onChange={(event) => updateFormula(event.target.value)} spellCheck="false" />
            {parsed.counts && <button className="save-btn" onClick={() => dispatch({ type: "ADD", formula })}>★</button>}
          </div>
          {parsed.counts ? (
            <div className="formula-status"><span className="ok-dot">✓</span> Формула разобрана <b>{hill}</b></div>
          ) : (
            <div className="formula-status error"><span>!</span> {parsed.error}<small>позиция {parsed.position + 1}</small></div>
          )}
          {unknown.length > 0 && <div className="alert">Неизвестные элементы: {unknown.join(", ")}</div>}
        </section>

        <section className="card mass-card">
          <p>Молярная масса</p>
          <div className="mass-value">{mass === null ? "—" : mass}<span> г/моль</span></div>
          {hill && <p className="hill">Хилл: <b>{hill}</b></p>}
        </section>
      </div>

      {parsed.counts && (
        <>
          <section className="card">
            <div className="section-heading"><h2>Состав вещества</h2></div>
            <div className="composition-table">
              <div className="table-head"><span>Элемент</span><span>Атомов</span><span>Масса</span><span>Доля</span></div>
              {Object.entries(parsed.counts).map(([symbol, count]) => (
                <div className="table-row" key={symbol}>
                  <span><Link className="element-chip" to={`/element/${symbol}`}>{symbol}</Link></span>
                  <span>{count}</span>
                  <span>{masses[symbol] ? (count * masses[symbol]).toFixed(3) : "—"}</span>
                  <span>{fractions?.[symbol] ?? "—"}%</span>
                </div>
              ))}
            </div>
          </section>

          <div className="grid-two">
            <section className="card">
              <h2>Пересчёт</h2>
              <div className="converter">
                <label>Масса, г<input type="number" value={grams} onChange={(e) => convertGrams(e.target.value)} /></label>
                <span>⇄</span>
                <label>Количество, моль<input type="number" value={moles} onChange={(e) => convertMoles(e.target.value)} /></label>
              </div>
            </section>

            <section className="card">
              <h2>Раствор</h2>
              <div className="converter">
                <label>Концентрация, моль/л<input type="number" value={concentration} onChange={(e) => setConcentration(e.target.value)} /></label>
                <label>Объём, л<input type="number" value={volume} onChange={(e) => setVolume(e.target.value)} /></label>
              </div>
              <p className="solution-result">
                Масса: <b>{mass && concentration && volume ? ((Number(concentration) * Number(volume) * mass).toFixed(3)) : "—"} г</b>
              </p>
            </section>
          </div>

          <section className="card pubchem">
            <div className="section-heading"><h2>Сверка с PubChem</h2></div>
            <div className="pubchem-controls">
              <input aria-label="Название на английском" value={name} onChange={(e) => setName(e.target.value)} placeholder="English name" />
              <button className="primary" onClick={verify}>Сверить</button>
              <button onClick={findCids}>Найти по формуле Хилл</button>
            </div>
            {pubChem?.loading && <p>Загрузка…</p>}
            {pubChem && !pubChem.loading && pubChem.error && <div className="alert">{pubChem.error}</div>}
            {pubChem && !pubChem.loading && !pubChem.error && (
              <div className="pubchem-result">
                <div>
                  <p><b>{pubChem.IUPACName || name}</b></p>
                  <p>PubChem: {pubChem.MolecularFormula}</p>
                  <p>Масса PubChem: {pubChem.MolecularWeight} г/моль</p>
                  <p>Расхождение: {percentDiff(mass, pubChem.MolecularWeight)}%</p>
                  <p>Совпадает состав: {sameComposition(hill, pubChem.MolecularFormula) ? "да" : "нет"}</p>
                </div>
                {pubChem.CID && <img src={`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${pubChem.CID}/PNG`} alt="Структура молекулы" />}
              </div>
            )}
            {cids.length > 0 && <p>Найдено CID: {cids.slice(0, 10).join(", ")}</p>}
          </section>
        </>
      )}
    </div>
  );
}

function PeriodicTable() {
  const { elements, error } = useElements();
  const [searchParams] = useSearchParams();
  const currentCounts = parseFormula(searchParams.get("f") || "") || {};
  return (
    <div className="page">
      <div className="section-heading"><div><p className="eyebrow">118 элементов</p><h1>Таблица Менделеева</h1></div></div>
      {error && <div className="alert">{error}</div>}
      <div className="periodic-grid">
        {elements.map((element) => (
          <Link
            key={element.number}
            to={`/element/${element.symbol}`}
            className={`element ${currentCounts[element.symbol] ? "highlight" : ""}`}
            style={{ gridColumn: element.xpos, gridRow: element.ypos }}
            title={element.name}
          >
            <span>{element.number}</span><b>{element.symbol}</b><small>{element.atomic_mass}</small>
          </Link>
        ))}
      </div>
    </div>
  );
}

function ElementPage() {
  const { symbol } = useParams();
  const { elements, error } = useElements();
  const element = elements.find((item) => item.symbol === symbol);
  return (
    <div className="page narrow">
      {error && <div className="alert">{error}</div>}
      {!element ? <p>Загрузка элемента…</p> : (
        <article className="card element-detail">
          <div className="element-detail-top">
            <div className="big-symbol">{element.symbol}</div>
            <div><p className="eyebrow">Элемент № {element.number}</p><h1>{element.name}</h1></div>
          </div>
          <dl>
            <div><dt>Атомная масса</dt><dd>{typeof element.atomic_mass === "number" ? element.atomic_mass : String(element.atomic_mass)}</dd></div>
            <div><dt>Категория</dt><dd>{element.category || "—"}</dd></div>
            <div><dt>Номер периода</dt><dd>{element.period}</dd></div>
          </dl>
          {element.summary && <p>{element.summary}</p>}
          {element.number >= 104 && element.number <= 119 && <div className="notice">atomic_mass для элементов 104–119 может быть диапазоном или дано приближённо: в калькуляторе такое значение показано как текст и используется числовое приближение.</div>}
        </article>
      )}
    </div>
  );
}

function SavedPage() {
  const [saved, dispatch] = useReducer(savedReducer, initialSaved, (initial) => {
    try {
      const value = JSON.parse(localStorage.getItem("savedChemicals"));
      return Array.isArray(value) ? value : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => localStorage.setItem("savedChemicals", JSON.stringify(saved)), [saved]);
  return (
    <div className="page narrow">
      <div className="section-heading"><h1>Избранные формулы</h1>{saved.length > 0 && <button onClick={() => dispatch({ type: "CLEAR" })}>Очистить</button>}</div>
      {saved.length === 0 ? <div className="card empty">Сохранённых формул пока нет.</div> :
        <div className="saved-list">{saved.map((item) => (
          <div className="card saved-item" key={item.hill}>
            <Link to={`/?f=${encodeURIComponent(item.formula)}`}><b>{item.formula}</b><span>{item.hill}</span></Link>
            <button onClick={() => dispatch({ type: "REMOVE", hill: item.hill })}>×</button>
          </div>
        ))}</div>}
    </div>
  );
}

function NotFound() {
  return <div className="page narrow"><div className="card empty"><h1>404</h1><p>Страница не найдена.</p><Link to="/">На главную</Link></div></div>;
}

export default Layout;
