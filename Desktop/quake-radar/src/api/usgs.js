const USGS = 'https://earthquake.usgs.gov/fdsnws/event/1';
export const MAX_ALLOWED = 20000; // лимит USGS: больше — ошибка 400
export const LOAD_LIMIT = 2000;   // столько максимум грузим в приложение

function buildParams({ lat, lon, radiusKm, minMag, startDate, endDate }) {
  const params = new URLSearchParams({
    format: 'geojson',
    latitude: String(lat),
    longitude: String(lon),
    maxradiuskm: String(radiusKm),
    minmagnitude: String(minMag),
    starttime: startDate,
  });
  if (endDate) params.set('endtime', endDate);
  return params;
}

/** Сначала узнаём, СКОЛЬКО событий подходит под фильтр. */
export async function countQuakes(filters) {
  const res = await fetch(`${USGS}/count?${buildParams(filters)}`);
  if (res.status === 204) return { count: 0, maxAllowed: MAX_ALLOWED };
  if (!res.ok) throw new Error(`Ошибка USGS: ${res.status}`);
  return res.json(); // { count, maxAllowed }
}

/** Загрузка выборки GeoJSON. Пустой ответ (204) = пустой список. */
export async function getQuakes(filters, limit = LOAD_LIMIT) {
  const params = buildParams(filters);
  params.set('orderby', 'time');
  params.set('limit', String(limit));
  const res = await fetch(`${USGS}/query?${params}`);
  if (res.status === 204) return []; // нет данных — пустой список
  if (!res.ok) throw new Error(`Ошибка USGS: ${res.status}`);
  const data = await res.json();
  return data.features ?? [];
}
