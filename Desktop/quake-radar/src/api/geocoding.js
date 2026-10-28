const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';

/** Поиск города по названию. Возвращает до 5 вариантов:
 *  { name, country, region, lat, lon }. */
export async function searchCity(name) {
  const params = new URLSearchParams({
    name,
    count: '5',
    language: 'ru',
    format: 'json',
  });
  const res = await fetch(`${GEO_URL}?${params}`);
  if (!res.ok) throw new Error(`Ошибка геокодера: ${res.status}`);
  const data = await res.json();
  return (data.results ?? []).map((r) => ({
    name: r.name,
    country: r.country ?? '',
    region: r.admin1 ?? '',
    lat: r.latitude,
    lon: r.longitude,
  }));
}
