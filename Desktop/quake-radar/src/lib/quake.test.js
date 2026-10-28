import { describe, it, expect } from 'vitest';
import {
  haversineKm,
  magClass,
  normalizeQuake,
  sortQuakes,
  formatAlmaty,
} from './quake';

const ALMATY = { lat: 43.25, lon: 76.92 };
const BISHKEK = { lat: 42.87, lon: 74.59 };

describe('haversineKm', () => {
  it('Алматы–Бишкек ≈ 194 км', () => {
    const d = haversineKm(ALMATY, BISHKEK);
    expect(d).toBeGreaterThan(185);
    expect(d).toBeLessThan(205);
  });
});

describe('magClass', () => {
  it('граница классов: 3.99 → minor, 4.0 → light', () => {
    expect(magClass(3.99).key).toBe('minor');
    expect(magClass(4.0).key).toBe('light');
  });
  it('7.0 и выше → major', () => {
    expect(magClass(7.0).key).toBe('major');
  });
});

describe('normalizeQuake', () => {
  it('coordinates [lon, lat, depth] → lat/lon/depthKm', () => {
    const q = normalizeQuake({
      id: 'us6000xyz',
      properties: { mag: 7.0, place: 'Тест', time: 1705946940000 },
      geometry: { coordinates: [78.65, 41.26, 13] },
    });
    expect(q.lat).toBe(41.26);
    expect(q.lon).toBe(78.65);
    expect(q.depthKm).toBe(13);
    expect(q.mag).toBe(7.0);
  });
});

describe('sortQuakes', () => {
  const list = [
    { id: 1, mag: 4.0, time: 100, distKm: 50 },
    { id: 2, mag: 6.0, time: 300, distKm: 10 },
    { id: 3, mag: 5.0, time: 200, distKm: 30 },
  ];
  it('по магнитуде по убыванию', () => {
    expect(sortQuakes(list, 'mag', 'desc')[0].id).toBe(2);
  });
  it('по времени по возрастанию', () => {
    expect(sortQuakes(list, 'time', 'asc')[0].id).toBe(1);
  });
  it('не мутирует исходный массив', () => {
    sortQuakes(list, 'mag', 'desc');
    expect(list[0].id).toBe(1);
  });
});

describe('formatAlmaty', () => {
  it('1705946940000 → "23.01.2024, 00:09" (UTC+6)', () => {
    expect(formatAlmaty(1705946940000)).toBe('23.01.2024, 00:09');
  });
});
