import { useState } from 'react';
import { searchCity } from './api/geocoding';
import { countQuakes, getQuakes, MAX_ALLOWED } from './api/usgs';
import { haversineKm, normalizeQuake, sortQuakes } from './lib/quake';
import MapView from './components/MapView';
import Summary from './components/Summary';
import YearChart from './components/YearChart';
import QuakeList from './components/QuakeList';

const RADII = [100, 300, 500, 1000, 2000];
const MIN_MAGS = [3, 4, 5, 6];

const PERIODS = [
  { key: '7d', label: '7 дней', days: 7 },
  { key: '30d', label: '30 дней', days: 30 },
  { key: '1y', label: '1 год', days: 365 },
  { key: 'since2024', label: 'С 2024 года', start: '2024-01-01' },
  { key: 'all', label: 'Всё время', start: '1900-01-01' },
];

function startDateFor(periodKey) {
  const p = PERIODS.find((x) => x.key === periodKey);
  if (p.start) return p.start;
  const d = new Date(Date.now() - p.days * 864e5);
  return d.toISOString().slice(0, 10);
}

export default function App() {
  const [query, setQuery] = useState('');
  const [cityOptions, setCityOptions] = useState([]);
  const [city, setCity] = useState(null);

  const [radiusKm, setRadiusKm] = useState(500);
  const [minMag, setMinMag] = useState(4);
  const [period, setPeriod] = useState('since2024');

  const [status, setStatus] = useState('idle'); // idle | loading | error | empty | too-many | done
  const [error, setError] = useState('');
  const [tooManyCount, setTooManyCount] = useState(0);
  const [quakes, setQuakes] = useState([]);

  const [sortKey, setSortKey] = useState('time');
  const [sortDir, setSortDir] = useState('desc');

  async function handleCitySearch(e) {
    e.preventDefault();
    if (!query.trim()) return;
    setStatus('idle');
    setQuakes([]);
    try {
      const options = await searchCity(query.trim());
      setCityOptions(options);
      if (options.length === 0) {
        setError('Город не найден. Попробуйте другое название.');
        setStatus('error');
      }
    } catch (err) {
      setError(err.message);
      setStatus('error');
    }
  }

  async function handleFind() {
    if (!city) return;
    setStatus('loading');
    setError('');
    try {
      const filters = {
        lat: city.lat,
        lon: city.lon,
        radiusKm,
        minMag,
        startDate: startDateFor(period),
      };
      // шаг 1: предварительный подсчёт
      const { count } = await countQuakes(filters);
      if (count > MAX_ALLOWED - 1 || count > 2000) {
        setTooManyCount(count);
        setStatus('too-many');
        return;
      }
      // шаг 2: загрузка выборки
      const features = await getQuakes(filters);
      const list = features
        .map(normalizeQuake)
        .filter((q) => q.mag != null && q.lat != null)
        .map((q) => ({ ...q, distKm: haversineKm(city, q) }));
      if (list.length === 0) {
        setStatus('empty');
        return;
      }
      setQuakes(list);
      setStatus('done');
    } catch (err) {
      setError(err.message);
      setStatus('error');
    }
  }

  const sorted = sortQuakes(quakes, sortKey, sortDir);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Трясёт?</h1>
        <p>Землетрясения рядом с городами Казахстана · данные USGS ComCat</p>
      </header>

      {/* Поиск города */}
      <form className="search-form" onSubmit={handleCitySearch}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Название города, например: Алматы"
        />
        <button type="submit">Найти город</button>
      </form>

      {cityOptions.length > 0 && !city && (
        <ul className="city-options">
          {cityOptions.map((c, i) => (
            <li key={`${c.lat}-${c.lon}-${i}`}>
              <button onClick={() => { setCity(c); setCityOptions([]); }}>
                <b>{c.name}</b> <span>{[c.region, c.country].filter(Boolean).join(', ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {city && (
        <div className="filters">
          <span className="city-chip">
            📍 {city.name}
            <button onClick={() => { setCity(null); setQuakes([]); setStatus('idle'); }} title="Сменить город">✕</button>
          </span>
          <label>
            Радиус:
            <select value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))}>
              {RADII.map((r) => <option key={r} value={r}>{r} км</option>)}
            </select>
          </label>
          <label>
            Магнитуда от:
            <select value={minMag} onChange={(e) => setMinMag(Number(e.target.value))}>
              {MIN_MAGS.map((m) => <option key={m} value={m}>M {m}.0</option>)}
            </select>
          </label>
          <label>
            Период:
            <select value={period} onChange={(e) => setPeriod(e.target.value)}>
              {PERIODS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
          </label>
          <button className="primary" onClick={handleFind} disabled={status === 'loading'}>
            {status === 'loading' ? 'Ищем…' : 'Найти землетрясения'}
          </button>
        </div>
      )}

      {/* Состояния */}
      {status === 'idle' && city && <p className="hint">Настройте фильтры и нажмите «Найти землетрясения».</p>}
      {status === 'loading' && <p className="hint">Загружаем данные…</p>}
      {status === 'error' && <p className="message error">⚠️ {error}</p>}
      {status === 'empty' && (
        <p className="message">За выбранный период землетрясений не найдено. Попробуйте увеличить радиус или снизить порог магнитуды.</p>
      )}
      {status === 'too-many' && (
        <p className="message error">
          ⚠️ Найдено слишком много событий ({tooManyCount.toLocaleString('ru-RU')}).
          Сузьте фильтр: уменьшите радиус, повысьте минимальную магнитуду или сократите период.
        </p>
      )}

      {/* Результаты */}
      {status === 'done' && (
        <>
          <Summary quakes={quakes} />
          <MapView city={city} quakes={quakes} />
          <YearChart quakes={quakes} />
          <div className="sort-controls">
            <label>
              Сортировка:
              <select value={sortKey} onChange={(e) => setSortKey(e.target.value)}>
                <option value="time">по дате</option>
                <option value="mag">по магнитуде</option>
                <option value="distKm">по расстоянию</option>
              </select>
            </label>
            <button onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}>
              {sortDir === 'desc' ? '↓ по убыванию' : '↑ по возрастанию'}
            </button>
          </div>
          <QuakeList quakes={sorted} />
        </>
      )}
    </div>
  );
}
