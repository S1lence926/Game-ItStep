const COUNTRIES_URL = 'https://cdn.jsdelivr.net/npm/world-countries@5.1.0/countries.json';

let countriesPromise = null;
const summaryCache = new Map();

export function loadCountries() {
  if (!countriesPromise) {
    countriesPromise = fetch(COUNTRIES_URL).then((response) => {
      if (!response.ok) throw new Error(`Не удалось загрузить страны: ${response.status}`);
      return response.json();
    }).catch((error) => {
      countriesPromise = null;
      throw error;
    });
  }
  return countriesPromise;
}

export async function getSummary(title) {
  if (summaryCache.has(title)) return summaryCache.get(title);

  const url = `https://ru.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
  const response = await fetch(url);
  if (response.status === 404) {
    const result = { title, extract: 'Справка не найдена.', type: 'not-found', content_urls: null };
    summaryCache.set(title, result);
    return result;
  }
  if (!response.ok) throw new Error(`Не удалось загрузить справку: ${response.status}`);

  const data = await response.json();
  const result = {
    title: data.title,
    extract: data.extract,
    thumbnail: data.thumbnail,
    type: data.type,
    content_urls: data.content_urls,
  };
  summaryCache.set(title, result);
  return result;
}
