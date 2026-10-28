// Чистые функции: без fetch, без state. Всё тестируется через vitest.

const EARTH_RADIUS_KM = 6371;

const toRad = (deg) => (deg * Math.PI) / 180;

/** Расстояние между двумя точками на сфере (формула гаверсинуса).
 *  a, b — объекты { lat, lon }. Возвращает километры. */
export function haversineKm(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

const MAG_CLASSES = [
  { key: 'micro',    label: 'micro',    color: '#9ca3af', max: 3.0 },
  { key: 'minor',    label: 'minor',    color: '#22c55e', max: 4.0 },
  { key: 'light',    label: 'light',    color: '#eab308', max: 5.0 },
  { key: 'moderate', label: 'moderate', color: '#f97316', max: 6.0 },
  { key: 'strong',   label: 'strong',   color: '#ef4444', max: 7.0 },
  { key: 'major',    label: 'major',    color: '#9f1239', max: Infinity },
];

/** Класс землетрясения по магнитуде: { key, label, color }. */
export function magClass(mag) {
  return MAG_CLASSES.find((c) => mag < c.max) ?? MAG_CLASSES[MAG_CLASSES.length - 1];
}

/** Сырой GeoJSON-feature USGS -> удобный объект.
 *  Порядок coordinates: [долгота, широта, глубина]! */
export function normalizeQuake(feature) {
  const [lon, lat, depthKm] = feature.geometry.coordinates;
  return {
    id: feature.id,
    mag: feature.properties.mag,
    place: feature.properties.place,
    time: feature.properties.time, // миллисекунды от 1970, UTC
    lat,
    lon,
    depthKm,
  };
}

/** Сортировка копии списка по числовому полю (time | mag | distKm). */
export function sortQuakes(list, key = 'time', dir = 'desc') {
  const k = dir === 'desc' ? -1 : 1;
  return [...list].sort((a, b) => (a[key] - b[key]) * k);
}

const almatyFormatter = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Almaty',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** Миллисекунды UTC -> "23.01.2024, 00:09" по времени Алматы. */
export function formatAlmaty(ms) {
  return almatyFormatter.format(new Date(ms));
}

export function formatDistance(km) {
  return `${Math.round(km)} км`;
}

export function formatDepth(km) {
  return `${Math.round(km)} км`;
}
