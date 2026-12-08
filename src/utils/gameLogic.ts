import { GRADE_CONFIGS, MOTS_INVARIABLES } from '../data/curriculum';
import { getPrimaryKeyId } from '../data/keyboardLayout';
import type { GameId, GradeLevel, SessionRecord } from '../types';

export function calculateAccuracy(correct: number, errors: number): number {
  const total = correct + errors;
  if (total <= 0) return 100;
  return Math.round((correct / total) * 100);
}

export function calculateCPM(correctChars: number, durationMs: number): number {
  if (durationMs <= 100 || correctChars <= 0) return 0;
  const minutes = durationMs / 60000;
  return Math.round(correctChars / minutes);
}

export function calculateStars(
  accuracy: number,
  cpm: number,
  grade: GradeLevel,
  won: boolean
): 1 | 2 | 3 {
  if (!won) return 1;
  const cfg = GRADE_CONFIGS[grade];
  if (accuracy >= cfg.targetAccuracy && cpm >= cfg.targetCPM * 0.85) return 3;
  if (accuracy >= cfg.targetAccuracy - 10) return 2;
  return 1;
}

export function formatDurationMs(ms: number): string {
  const safe = Math.max(0, ms);
  return `${(safe / 1000).toFixed(3)} s`;
}

export function formatDurationShort(ms: number): string {
  const secs = Math.max(0, ms) / 1000;
  if (secs < 60) return `${secs.toFixed(1)} s`;
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}m ${s.toString().padStart(2, '0')}s`;
}

/**
 * Deterministic PRNG (Mulberry32) so tests and maze generation can be reproducible.
 */
export function createRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Game 2 (Chrono Turbo): Generates a sequence of strictly single letters (no words).
 * Prevents accidental immediate repetition and common 2-3 letter French words by shuffling buckets.
 */
export function generateRacingSequence(
  grade: GradeLevel,
  length: number,
  rng: () => number = Math.random
): string[] {
  const pool = GRADE_CONFIGS[grade].raceLetters;
  const result: string[] = [];
  let prev = '';

  for (let i = 0; i < length; i++) {
    const candidates = pool.filter((ch) => ch !== prev);
    const pick = candidates[Math.floor(rng() * candidates.length)] || pool[0];
    result.push(pick);
    prev = pick;
  }
  return result;
}

/**
 * Game 2 speed physics helper: accuracy and hit streak govern car velocity (km/h).
 */
export function computeCarTargetSpeed(
  accuracy: number,
  streak: number,
  recentHitBoost: number,
  grade: GradeLevel
): number {
  const baseMax = GRADE_CONFIGS[grade].racePaceSpeed * 1.45;
  const accuracyFactor = Math.max(0.25, Math.min(1, accuracy / 100));
  const streakBonus = Math.min(28, streak * 2.5);
  const boostFactor = Math.max(0, Math.min(1, recentHitBoost));
  const raw = (24 + baseMax * boostFactor + streakBonus) * accuracyFactor;
  return Math.round(Math.max(0, Math.min(baseMax + 35, raw)));
}

/**
 * Game 3 (Maze of Invariable Words): Solvable grid maze with BFS shortest path.
 */
export interface MazeCell {
  col: number;
  row: number;
  walls: { top: boolean; right: boolean; bottom: boolean; left: boolean };
}

export interface MazeCoord {
  col: number;
  row: number;
}

export interface GeneratedMaze {
  cols: number;
  rows: number;
  cells: MazeCell[][];
  path: MazeCoord[];
}

export function generateMaze(
  cols: number,
  rows: number,
  seed: number = Date.now()
): GeneratedMaze {
  const rng = createRng(seed);
  const cells: MazeCell[][] = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => ({
      col,
      row,
      walls: { top: true, right: true, bottom: true, left: true },
    }))
  );

  const visited: boolean[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => false)
  );

  const stack: MazeCoord[] = [{ col: 0, row: 0 }];
  visited[0][0] = true;

  const dirs: Array<{
    dc: number;
    dr: number;
    wall: keyof MazeCell['walls'];
    opposite: keyof MazeCell['walls'];
  }> = [
    { dc: 0, dr: -1, wall: 'top', opposite: 'bottom' },
    { dc: 1, dr: 0, wall: 'right', opposite: 'left' },
    { dc: 0, dr: 1, wall: 'bottom', opposite: 'top' },
    { dc: -1, dr: 0, wall: 'left', opposite: 'right' },
  ];

  while (stack.length > 0) {
    const curr = stack[stack.length - 1];
    const unvisited = dirs.filter((d) => {
      const nc = curr.col + d.dc;
      const nr = curr.row + d.dr;
      return nc >= 0 && nc < cols && nr >= 0 && nr < rows && !visited[nr][nc];
    });

    if (unvisited.length === 0) {
      stack.pop();
      continue;
    }

    const chosen = unvisited[Math.floor(rng() * unvisited.length)];
    const nc = curr.col + chosen.dc;
    const nr = curr.row + chosen.dr;

    cells[curr.row][curr.col].walls[chosen.wall] = false;
    cells[nr][nc].walls[chosen.opposite] = false;
    visited[nr][nc] = true;
    stack.push({ col: nc, row: nr });
  }

  const path = solveMazeBFS(cells, { col: 0, row: 0 }, { col: cols - 1, row: rows - 1 });
  return { cols, rows, cells, path };
}

export function solveMazeBFS(
  cells: MazeCell[][],
  start: MazeCoord,
  goal: MazeCoord
): MazeCoord[] {
  const rows = cells.length;
  const cols = cells[0].length;
  const queue: MazeCoord[] = [start];
  const cameFrom = new Map<string, MazeCoord | null>();
  const key = (c: MazeCoord) => `${c.col},${c.row}`;
  cameFrom.set(key(start), null);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr.col === goal.col && curr.row === goal.row) break;

    const cell = cells[curr.row][curr.col];
    const neighbors: MazeCoord[] = [];
    if (!cell.walls.top && curr.row > 0) neighbors.push({ col: curr.col, row: curr.row - 1 });
    if (!cell.walls.right && curr.col < cols - 1) neighbors.push({ col: curr.col + 1, row: curr.row });
    if (!cell.walls.bottom && curr.row < rows - 1) neighbors.push({ col: curr.col, row: curr.row + 1 });
    if (!cell.walls.left && curr.col > 0) neighbors.push({ col: curr.col - 1, row: curr.row });

    for (const n of neighbors) {
      const nk = key(n);
      if (!cameFrom.has(nk)) {
        cameFrom.set(nk, curr);
        queue.push(n);
      }
    }
  }

  const path: MazeCoord[] = [];
  let cursor: MazeCoord | null | undefined = goal;
  while (cursor) {
    path.push(cursor);
    cursor = cameFrom.get(key(cursor));
  }
  return path.reverse();
}

/**
 * Selects a progression of French invariable words for the maze according to grade level.
 */
export function selectMazeWords(
  grade: GradeLevel,
  count: number,
  rng: () => number = Math.random
): string[] {
  const primary = shuffleArray(MOTS_INVARIABLES[grade], rng);
  if (primary.length >= count) {
    return primary.slice(0, count);
  }
  return primary;
}

/**
 * Game 4 (Pendu Informatique): Pure state evaluator.
 */
export interface HangmanEval {
  maskedWord: string[];
  wrongLetters: string[];
  correctLetters: string[];
  wrongCount: number;
  isWon: boolean;
  isLost: boolean;
}

export function evaluateHangmanState(
  word: string,
  guessedLetters: string[],
  maxErrors: number
): HangmanEval {
  const target = word.toUpperCase();
  const uniqueGuessed = Array.from(new Set(guessedLetters.map((l) => l.toUpperCase())));
  const correctLetters = uniqueGuessed.filter((l) => target.includes(l));
  const wrongLetters = uniqueGuessed.filter((l) => !target.includes(l));
  const maskedWord = target.split('').map((ch) => (correctLetters.includes(ch) ? ch : '_'));
  const isWon = !maskedWord.includes('_');
  const isLost = !isWon && wrongLetters.length >= maxErrors;

  return {
    maskedWord,
    wrongLetters,
    correctLetters,
    wrongCount: wrongLetters.length,
    isWon,
    isLost,
  };
}

/**
 * Performance report aggregation across grade & game filters.
 */
export interface AggregatedReport {
  totalSessions: number;
  winRate: number;
  avgAccuracy: number;
  avgCPM: number;
  bestCPM: number;
  totalErrors: number;
  totalKeystrokes: number;
  totalDurationMs: number;
  bestAlphabetMs: number | null;
  bestByGame: Partial<Record<GameId, { bestScore: number; bestAccuracy: number; bestDurationMs: number; plays: number }>>;
  keyHeatmap: Record<string, { hits: number; misses: number; errorRate: number }>;
  weakestKeys: Array<{ keyLabel: string; keyId: string; misses: number; errorRate: number }>;
  trend: Array<{ index: number; label: string; accuracy: number; cpm: number; gameId: GameId }>;
}

export function aggregatePerformanceReport(
  sessions: SessionRecord[],
  gradeFilter: GradeLevel | 'ALL',
  gameFilter: GameId | 'ALL'
): AggregatedReport {
  const filtered = sessions
    .filter((s) => (gradeFilter === 'ALL' ? true : s.grade === gradeFilter))
    .filter((s) => (gameFilter === 'ALL' ? true : s.gameId === gameFilter))
    .sort((a, b) => a.timestamp - b.timestamp);

  if (filtered.length === 0) {
    return {
      totalSessions: 0,
      winRate: 0,
      avgAccuracy: 0,
      avgCPM: 0,
      bestCPM: 0,
      totalErrors: 0,
      totalKeystrokes: 0,
      totalDurationMs: 0,
      bestAlphabetMs: null,
      bestByGame: {},
      keyHeatmap: {},
      weakestKeys: [],
      trend: [],
    };
  }

  let wins = 0;
  let sumAcc = 0;
  let sumCpm = 0;
  let bestCPM = 0;
  let totalErrors = 0;
  let totalKeystrokes = 0;
  let totalDurationMs = 0;
  let bestAlphabetMs: number | null = null;
  const bestByGame: AggregatedReport['bestByGame'] = {};
  const rawKeyStats: Record<string, { hits: number; misses: number; label: string }> = {};

  for (const s of filtered) {
    if (s.won) wins++;
    sumAcc += s.accuracy;
    sumCpm += s.cpm;
    if (s.cpm > bestCPM) bestCPM = s.cpm;
    totalErrors += s.errorCount;
    totalKeystrokes += s.correctCount + s.errorCount;
    totalDurationMs += s.durationMs;

    if (
      s.gameId === 'alphabet' &&
      s.won &&
      (!s.extra?.alphabetVariant || s.extra.alphabetVariant === 'az')
    ) {
      if (bestAlphabetMs === null || s.durationMs < bestAlphabetMs) {
        bestAlphabetMs = s.durationMs;
      }
    }

    const prevGame = bestByGame[s.gameId];
    if (!prevGame) {
      bestByGame[s.gameId] = {
        bestScore: s.score,
        bestAccuracy: s.accuracy,
        bestDurationMs: s.won ? s.durationMs : Infinity,
        plays: 1,
      };
    } else {
      prevGame.plays += 1;
      if (s.score > prevGame.bestScore) prevGame.bestScore = s.score;
      if (s.accuracy > prevGame.bestAccuracy) prevGame.bestAccuracy = s.accuracy;
      if (s.won && s.durationMs < prevGame.bestDurationMs) prevGame.bestDurationMs = s.durationMs;
    }

    for (const [char, count] of Object.entries(s.hitKeys || {})) {
      const keyId = getPrimaryKeyId(char) || `char-${char}`;
      if (!rawKeyStats[keyId]) rawKeyStats[keyId] = { hits: 0, misses: 0, label: char.toUpperCase() };
      rawKeyStats[keyId].hits += count;
    }
    for (const [char, count] of Object.entries(s.missedKeys || {})) {
      const keyId = getPrimaryKeyId(char) || `char-${char}`;
      if (!rawKeyStats[keyId]) rawKeyStats[keyId] = { hits: 0, misses: 0, label: char.toUpperCase() };
      rawKeyStats[keyId].misses += count;
    }
  }

  const keyHeatmap: AggregatedReport['keyHeatmap'] = {};
  const weakestKeys: AggregatedReport['weakestKeys'] = [];

  for (const [keyId, stat] of Object.entries(rawKeyStats)) {
    const total = stat.hits + stat.misses;
    const errorRate = total > 0 ? Math.round((stat.misses / total) * 100) : 0;
    keyHeatmap[keyId] = { hits: stat.hits, misses: stat.misses, errorRate };
    if (stat.misses > 0) {
      weakestKeys.push({
        keyId,
        keyLabel: stat.label,
        misses: stat.misses,
        errorRate,
      });
    }
  }

  weakestKeys.sort((a, b) => b.misses - a.misses || b.errorRate - a.errorRate);

  const recentForTrend = filtered.slice(-14);
  const trend = recentForTrend.map((s, idx) => ({
    index: idx + 1,
    label: `#${idx + 1}`,
    accuracy: s.accuracy,
    cpm: s.cpm,
    gameId: s.gameId,
  }));

  return {
    totalSessions: filtered.length,
    winRate: Math.round((wins / filtered.length) * 100),
    avgAccuracy: Math.round(sumAcc / filtered.length),
    avgCPM: Math.round(sumCpm / filtered.length),
    bestCPM,
    totalErrors,
    totalKeystrokes,
    totalDurationMs,
    bestAlphabetMs,
    bestByGame,
    keyHeatmap,
    weakestKeys: weakestKeys.slice(0, 6),
    trend,
  };
}
