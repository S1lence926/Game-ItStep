import { describe, expect, it } from 'vitest';
import fixture from './fixtures/mini.json';
import {
  buildGraph,
  shortestPath,
  crossings,
  withinCrossings,
  doublyLandlocked,
  countryName,
  dailyIndex,
  scoreGame,
  initialGame,
  gameReducer,
} from './borders.js';

describe('country graph contract', () => {
  const graph = buildGraph(fixture);

  it('builds a Map with all fixture codes', () => {
    expect(graph).toBeInstanceOf(Map);
    expect([...graph.keys()].sort()).toEqual(['AUS', 'CHN', 'GBR', 'JPN', 'KAZ', 'KGZ', 'RUS', 'TKM', 'UZB']);
  });

  it('sorts neighbors and makes borders symmetric', () => {
    expect(graph.get('KAZ')).toEqual(['CHN', 'KGZ', 'RUS', 'TKM', 'UZB']);
    expect(graph.get('UZB')).toContain('KAZ');
  });

  it('returns an empty neighbor list for an island', () => {
    expect(graph.get('AUS')).toEqual([]);
  });

  it('drops unknown border codes', () => {
    expect(buildGraph([{ cca3: 'AAA', borders: ['ZZZ'] }]).get('AAA')).toEqual([]);
  });

  it('finds the deterministic BFS path', () => {
    expect(shortestPath(graph, 'CHN', 'RUS')).toEqual(['CHN', 'RUS']);
  });

  it('handles from equal to to', () => {
    expect(shortestPath(graph, 'KAZ', 'KAZ')).toEqual(['KAZ']);
  });

  it('returns null for unreachable and unknown codes', () => {
    expect(shortestPath(graph, 'KAZ', 'AUS')).toBeNull();
    expect(shortestPath(graph, 'KAZ', 'XXX')).toBeNull();
  });

  it('calculates crossings', () => {
    expect(crossings(graph, 'CHN', 'RUS')).toBe(1);
    expect(crossings(graph, 'CHN', 'AUS')).toBeNull();
  });

  it('finds countries within crossings without the start', () => {
    expect(withinCrossings(graph, 'KAZ', 1)).toEqual(['CHN', 'KGZ', 'RUS', 'TKM', 'UZB']);
  });

  it('rejects invalid radius and unknown starts', () => {
    expect(withinCrossings(graph, 'KAZ', 0)).toEqual([]);
    expect(withinCrossings(graph, 'XXX', 3)).toEqual([]);
  });

  it('finds doubly landlocked countries', () => {
    expect(doublyLandlocked(fixture)).toEqual(['TKM', 'UZB']);
  });
});

describe('names, dates and scoring', () => {
  it('uses Russian name before English and code', () => {
    expect(countryName(fixture.find((country) => country.cca3 === 'KAZ'))).toBe('Казахстан');
    expect(countryName({ cca3: 'AAA', name: { common: 'Alpha' } })).toBe('Alpha');
    expect(countryName({ cca3: 'AAA' })).toBe('AAA');
  });

  it('calculates daily index and rejects invalid n', () => {
    expect(dailyIndex('2026-12-02', 10)).toBe('2026-12-02'.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0) % 10);
    expect(dailyIndex('2026-12-02', 0)).toBe(-1);
  });

  it('scores only finished games and applies minimum', () => {
    expect(scoreGame({ finished: true, steps: 6, optimal: 4, hints: 1 })).toBe(600);
    expect(scoreGame({ finished: true, steps: 20, optimal: 1, hints: 10 })).toBe(100);
    expect(scoreGame({ finished: false, steps: 3, optimal: 2, hints: 0 })).toBe(0);
  });
});

describe('game reducer', () => {
  const graph = buildGraph(fixture);

  it('starts in idle state', () => {
    expect(initialGame).toEqual({ from: null, to: null, path: [], hints: 0, status: 'idle' });
  });

  it('starts a valid game and ignores invalid starts', () => {
    const started = gameReducer(initialGame, { type: 'START', from: 'KAZ', to: 'RUS' }, graph);
    expect(started).toEqual({ from: 'KAZ', to: 'RUS', path: ['KAZ'], hints: 0, status: 'playing' });
    expect(gameReducer(initialGame, { type: 'START', from: 'KAZ', to: 'KAZ' }, graph)).toBe(initialGame);
  });

  it('allows START to replace a playing game', () => {
    const playing = gameReducer(initialGame, { type: 'START', from: 'KAZ', to: 'RUS' }, graph);
    expect(gameReducer(playing, { type: 'START', from: 'CHN', to: 'UZB' }, graph).from).toBe('CHN');
  });

  it('moves only to neighbors and detects victory', () => {
    const started = gameReducer(initialGame, { type: 'START', from: 'KAZ', to: 'RUS' }, graph);
    expect(gameReducer(started, { type: 'MOVE', to: 'AUS' }, graph)).toBe(started);
    const won = gameReducer(started, { type: 'MOVE', to: 'RUS' }, graph);
    expect(won.status).toBe('won');
  });

  it('undoes without removing the start, counts hints and gives up', () => {
    const started = gameReducer(initialGame, { type: 'START', from: 'KAZ', to: 'CHN' }, graph);
    const moved = gameReducer(started, { type: 'MOVE', to: 'UZB' }, graph);
    expect(gameReducer(moved, { type: 'UNDO' }, graph).path).toEqual(['KAZ']);
    expect(gameReducer(started, { type: 'UNDO' }, graph)).toBe(started);
    expect(gameReducer(started, { type: 'HINT' }, graph).hints).toBe(1);
    expect(gameReducer(started, { type: 'GIVE_UP' }, graph).status).toBe('gaveup');
  });

  it('does not mutate the original state', () => {
    const started = gameReducer(initialGame, { type: 'START', from: 'KAZ', to: 'RUS' }, graph);
    gameReducer(started, { type: 'HINT' }, graph);
    expect(started.hints).toBe(0);
  });

  it('ignores actions after victory or giving up', () => {
    const won = { from: 'KAZ', to: 'RUS', path: ['KAZ', 'RUS'], hints: 0, status: 'won' };
    const gaveup = { ...won, status: 'gaveup' };
    expect(gameReducer(won, { type: 'HINT' }, graph)).toBe(won);
    expect(gameReducer(gaveup, { type: 'MOVE', to: 'CHN' }, graph)).toBe(gaveup);
  });
});
