import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { getSummary, loadCountries } from './api/data';
import {
  buildGraph,
  countryName,
  crossings,
  dailyIndex,
  gameReducer,
  initialGame,
  scoreGame,
  shortestPath,
  withinCrossings,
} from './lib/borders';
import { ACTIVE_GAME_KEY, HISTORY_KEY, readJson, writeJson } from './lib/storage';

const START_CODE = 'KAZ';

function useCountries() {
  const [countries, setCountries] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    loadCountries().then(setCountries).catch((reason) => setError(reason.message));
  }, []);
  return { countries, error };
}

function flagUrl(country) {
  return `https://flagcdn.com/w80/${country.cca2.toLowerCase()}.png`;
}

function Loading({ error }) {
  return error
    ? <div className="notice error">{error}</div>
    : <div className="notice">Загрузка данных…</div>;
}

function Layout({ children }) {
  return <>
    <header className="topbar">
      <Link className="brand" to="/">Через границы</Link>
      <nav>
        <Link to="/">Новая игра</Link>
        <Link to="/nearby">Рядом</Link>
        <Link to="/history">История</Link>
      </nav>
    </header>
    <main>{children}</main>
  </>;
}

function CountryLink({ country }) {
  return (
    <Link className="country-chip" to={`/country/${country.cca3}`}>
      <img src={flagUrl(country)} alt="" />
      <span>{countryName(country)}</span>
    </Link>
  );
}

function NewGame() {
  const { countries, error } = useCountries();
  const navigate = useNavigate();
  const [from, setFrom] = useState(START_CODE);
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (countries && !to) {
      const first = countries.find((country) => country.cca3 !== from);
      if (first) setTo(first.cca3);
    }
  }, [countries, from, to]);

  if (!countries) return <Loading error={error} />;
  const graph = buildGraph(countries);
  const sorted = [...countries].sort((a, b) => countryName(a).localeCompare(countryName(b), 'ru'));
  const visible = sorted.filter((country) =>
    countryName(country).toLowerCase().includes(search.toLowerCase()),
  );

  function startGame(destination = to) {
    if (!from || !destination || from === destination) return;
    const state = gameReducer(initialGame, { type: 'START', from, to: destination }, graph);
    if (state.status !== 'playing') return;
    writeJson(ACTIVE_GAME_KEY, {
      ...state,
      id: `${Date.now()}-${from}-${destination}`,
      optimal: crossings(graph, from, destination),
    });
    navigate('/play');
  }

  function startDaily() {
    const date = new Date().toISOString().slice(0, 10);
    const reachable = countries
      .filter((country) => country.cca3 !== START_CODE &&
        shortestPath(graph, START_CODE, country.cca3) !== null)
      .sort((a, b) => a.cca3.localeCompare(b.cca3));
    if (!reachable.length) return;
    const selected = reachable[dailyIndex(date, reachable.length)];
    setFrom(START_CODE);
    setTo(selected.cca3);
    startGame(selected.cca3);
  }

  return (
    <section>
      <div className="hero-panel">
        <p className="eyebrow">Географическая игра</p>
        <h1>Проложи путь через границы</h1>
        <p>Переходи только в соседнюю по суше страну и постарайся пройти маршрут за минимальное число ходов.</p>
      </div>
      <div className="panel game-form">
        <label>Стартовая страна
          <select value={from} onChange={(event) => setFrom(event.target.value)}>
            {sorted.map((country) =>
              <option value={country.cca3} key={country.cca3}>{countryName(country)} ({country.cca3})</option>,
            )}
          </select>
        </label>
        <label>Поиск цели
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Например, Франция" />
        </label>
        <label>Целевая страна
          <select value={to} onChange={(event) => setTo(event.target.value)}>
            {visible.filter((country) => country.cca3 !== from).map((country) =>
              <option value={country.cca3} key={country.cca3}>{countryName(country)} ({country.cca3})</option>,
            )}
          </select>
        </label>
      </div>
      <div className="action-row">
        <button className="primary" onClick={() => startGame()} disabled={!to}>Начать игру</button>
        <button className="secondary" onClick={startDaily}>Задание дня</button>
      </div>
      {from && to && crossings(graph, from, to) === null &&
        <div className="notice error">По суше добраться из этой страны в выбранную невозможно.</div>}
    </section>
  );
}

function Play() {
  const { countries, error } = useCountries();
  const navigate = useNavigate();
  const [game, setGame] = useState(() => readJson(ACTIVE_GAME_KEY, null));

  useEffect(() => {
    if (game) writeJson(ACTIVE_GAME_KEY, game);
  }, [game]);

  useEffect(() => {
    if (!countries || !game || !['won', 'gaveup'].includes(game.status)) return;
    const graph = buildGraph(countries);
    const optimal = shortestPath(graph, game.from, game.to)?.length - 1;
    const steps = game.path.length - 1;
    const points = scoreGame({
      finished: game.status === 'won',
      steps,
      optimal,
      hints: game.hints,
    });
    const history = readJson(HISTORY_KEY, []);
    if (!history.some((item) => item.id === game.id)) {
      writeJson(HISTORY_KEY, [{
        ...game,
        optimal,
        steps,
        points,
        date: new Date().toISOString(),
      }, ...history].slice(0, 20));
    }
  }, [countries, game]);

  if (!countries) return <Loading error={error} />;
  if (!game) return <Navigate to="/" replace />;

  const graph = buildGraph(countries);
  if (['won', 'gaveup'].includes(game.status)) {
    const optimal = shortestPath(graph, game.from, game.to)?.length - 1;
    const steps = game.path.length - 1;
    const points = scoreGame({
      finished: game.status === 'won',
      steps,
      optimal,
      hints: game.hints,
    });
    const optimalPath = shortestPath(graph, game.from, game.to) || [];
    return (
      <section className="panel result">
        <p className="eyebrow">{game.status === 'won' ? 'Маршрут проложен' : 'Игра завершена'}</p>
        <h1>{game.status === 'won' ? `${points} очков` : 'Вы сдались'}</h1>
        <div className="route-row">
          <div><h2>Ваш путь</h2><p>{game.path.join(' → ')}</p><p>{steps} ходов</p></div>
          <div><h2>Кратчайший путь</h2><p>{optimalPath.join(' → ')}</p><p>{optimal ?? 0} ходов</p></div>
        </div>
        <button className="primary" onClick={() => navigate('/')}>Новая игра</button>
      </section>
    );
  }

  const currentCode = game.path[game.path.length - 1];
  const current = countries.find((country) => country.cca3 === currentCode);
  const destination = countries.find((country) => country.cca3 === game.to);
  const neighbors = (graph.get(currentCode) || [])
    .map((code) => countries.find((country) => country.cca3 === code))
    .filter(Boolean);

  function dispatch(action) {
    setGame((state) => gameReducer(state, action, graph));
  }

  function hint() {
    const path = shortestPath(graph, currentCode, game.to);
    if (path?.[1]) dispatch({ type: 'HINT', hintCode: path[1] });
  }

  return (
    <section>
      <div className="game-heading">
        <div><p className="eyebrow">Текущая позиция</p><h1>{current ? countryName(current) : currentCode}</h1></div>
        {current && <img className="large-flag" src={flagUrl(current)} alt={`Флаг ${countryName(current)}`} />}
      </div>
      {destination && <p className="destination">Цель: <strong>{countryName(destination)}</strong></p>}
      <div className="panel">
        <h2>Соседние страны</h2>
        <div className="country-grid">
          {neighbors.map((country) =>
            <button className="country-button" key={country.cca3} onClick={() => dispatch({ type: 'MOVE', to: country.cca3 })}>
              <img src={flagUrl(country)} alt="" /><span>{countryName(country)}</span>
            </button>,
          )}
        </div>
      </div>
      <div className="panel route-panel">
        <h2>Пройденный путь</h2>
        <p>{game.path.join(' → ')}</p>
        <p>Ходов: {game.path.length - 1} · Подсказок: {game.hints}</p>
      </div>
      <div className="action-row">
        <button className="secondary" onClick={() => dispatch({ type: 'UNDO' })} disabled={game.path.length <= 1}>Отменить ход</button>
        <button className="secondary" onClick={hint}>Подсказка</button>
        <button className="danger" onClick={() => dispatch({ type: 'GIVE_UP' })}>Сдаться</button>
      </div>
    </section>
  );
}

function History() {
  const history = readJson(HISTORY_KEY, []);
  const best = history.reduce((maximum, item) => Math.max(maximum, item.points || 0), 0);
  return (
    <section>
      <div className="hero-panel compact"><p className="eyebrow">Личный журнал</p><h1>История игр</h1></div>
      <div className="stats">
        <div><span>Лучший результат</span><strong>{best}</strong></div>
        <div><span>Сыграно</span><strong>{history.length}</strong></div>
      </div>
      {!history.length && <div className="notice">История пока пуста.</div>}
      <div className="history-list">
        {history.map((item) => (
          <article className="history-card" key={item.id}>
            <div><strong>{item.from} → {item.to}</strong><p>{item.path?.join(' → ')}</p></div>
            <div className="history-score"><strong>{item.points}</strong><span>{item.status === 'won' ? 'победа' : 'сдался'}</span></div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Nearby() {
  const { countries, error } = useCountries();
  const [radius, setRadius] = useState(1);
  if (!countries) return <Loading error={error} />;
  const graph = buildGraph(countries);
  const nearby = withinCrossings(graph, START_CODE, radius)
    .map((code) => countries.find((country) => country.cca3 === code))
    .filter(Boolean);
  return (
    <section>
      <div className="hero-panel compact"><p className="eyebrow">Вариант 1 · Казахстан</p><h1>Страны рядом</h1></div>
      <div className="panel slider-panel">
        <label htmlFor="radius">Расстояние: {radius} границ</label>
        <input id="radius" type="range" min="1" max="6" value={radius}
          onChange={(event) => setRadius(Number(event.target.value))} />
      </div>
      <div className="country-grid wide">{nearby.map((country) => <CountryLink country={country} key={country.cca3} />)}</div>
    </section>
  );
}

function CountryPage() {
  const { code } = useParams();
  const { countries, error } = useCountries();
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState('');

  useEffect(() => {
    if (!countries) return;
    const country = countries.find((item) => item.cca3 === code);
    if (!country) return;
    setSummary(null);
    setSummaryError('');
    getSummary(countryName(country)).then(setSummary).catch((reason) => setSummaryError(reason.message));
  }, [code, countries]);

  if (!countries) return <Loading error={error} />;
  const country = countries.find((item) => item.cca3 === code);
  if (!country) return <div className="notice error">Страна не найдена.</div>;
  const graph = buildGraph(countries);
  const neighbors = (graph.get(code) || [])
    .map((neighborCode) => countries.find((item) => item.cca3 === neighborCode))
    .filter(Boolean);
  const capital = Array.isArray(country.capital) ? country.capital.join(', ') : country.capital || 'Не указана';

  return (
    <section>
      <div className="country-header">
        <img src={flagUrl(country)} alt={`Флаг ${countryName(country)}`} />
        <div><p className="eyebrow">{code} · {country.region}</p><h1>{countryName(country)}</h1></div>
      </div>
      <div className="stats">
        <div><span>Столица</span><strong>{capital}</strong></div>
        <div><span>Площадь</span><strong>{country.area?.toLocaleString('ru-RU')} км²</strong></div>
        <div><span>Соседи</span><strong>{neighbors.length}</strong></div>
      </div>
      <div className="panel summary-panel">
        <h2>Справка</h2>
        {summaryError && <div className="notice error">{summaryError}</div>}
        {!summary && !summaryError && <div className="notice">Загрузка справки…</div>}
        {summary && <>
          {summary.thumbnail && <img src={summary.thumbnail.source} alt="" />}
          <p>{summary.extract}</p>
          {summary.type === 'disambiguation' && <p className="notice error">Название статьи неоднозначно.</p>}
          {summary.content_urls?.desktop?.page &&
            <a className="external" href={summary.content_urls.desktop.page} target="_blank" rel="noreferrer">Открыть в Википедии</a>}
        </>}
      </div>
      <div className="panel">
        <h2>Соседние страны</h2>
        <div className="country-grid wide">{neighbors.map((neighbor) => <CountryLink country={neighbor} key={neighbor.cca3} />)}</div>
        {!neighbors.length && <p>Сухопутных соседей нет.</p>}
      </div>
    </section>
  );
}

function NotFound() {
  return <div className="notice error">Страница не найдена. <Link to="/">На главную</Link></div>;
}

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<NewGame />} />
        <Route path="/play" element={<Play />} />
        <Route path="/history" element={<History />} />
        <Route path="/nearby" element={<Nearby />} />
        <Route path="/country/:code" element={<CountryPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
}
