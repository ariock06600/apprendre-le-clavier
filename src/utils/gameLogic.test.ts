import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregatePerformanceReport,
  calculateAccuracy,
  calculateCPM,
  calculateStars,
  computeCarTargetSpeed,
  createRng,
  evaluateHangmanState,
  formatDurationMs,
  generateMaze,
  generateRacingSequence,
  selectMazeWords,
} from './gameLogic';
import { GRADE_ORDER, MOTS_INVARIABLES, PENDU_INFORMATIQUE } from '../data/curriculum';
import { getKeyIdsForChar } from '../data/keyboardLayout';
import type { SessionRecord } from '../types';

test('accuracy and CPM metrics compute cleanly', () => {
  assert.equal(calculateAccuracy(20, 0), 100);
  assert.equal(calculateAccuracy(18, 2), 90);
  assert.equal(calculateAccuracy(0, 0), 100);
  assert.equal(calculateCPM(60, 60000), 60);
  assert.equal(calculateCPM(30, 30000), 60);
  assert.equal(formatDurationMs(12345), '12.345 s');
});

test('stars scale by grade target accuracy and win state', () => {
  assert.equal(calculateStars(95, 50, 'CE1', true), 3);
  assert.equal(calculateStars(78, 30, 'CE1', true), 2);
  assert.equal(calculateStars(95, 150, '6eme', false), 1);
});

test('AZERTY key mapping highlights modifiers for special and accented characters', () => {
  assert.deepEqual(getKeyIdsForChar('@'), ['k-altgr', 'k-0']);
  assert.deepEqual(getKeyIdsForChar('€'), ['k-altgr', 'k-e']);
  assert.deepEqual(getKeyIdsForChar('?'), ['k-maj-l', 'k-comma']);
  assert.deepEqual(getKeyIdsForChar('ê'), ['k-caret', 'k-e']);
  assert.deepEqual(getKeyIdsForChar('a'), ['k-a']);
});

test('Game 2 racing sequence generates strictly single letters without immediate repeats', () => {
  const rng = createRng(42);
  const seq = generateRacingSequence('CM1', 60, rng);
  assert.equal(seq.length, 60);
  for (let i = 0; i < seq.length; i++) {
    assert.equal(seq[i].length, 1);
    if (i > 0) {
      assert.notEqual(seq[i], seq[i - 1]);
    }
  }
  const highAccSpeed = computeCarTargetSpeed(98, 10, 1, 'CM1');
  const lowAccSpeed = computeCarTargetSpeed(45, 0, 1, 'CM1');
  assert.ok(highAccSpeed > lowAccSpeed);
});

test('Game 3 maze is always solvable from (0,0) to (cols-1, rows-1) and has rich French invariable words', () => {
  const maze = generateMaze(7, 5, 12345);
  assert.equal(maze.path[0].col, 0);
  assert.equal(maze.path[0].row, 0);
  assert.equal(maze.path[maze.path.length - 1].col, 6);
  assert.equal(maze.path[maze.path.length - 1].row, 4);
  assert.ok(maze.path.length >= 11);

  // Verify every step in BFS path moves by Manhattan distance 1 and has no wall between cells
  for (let i = 1; i < maze.path.length; i++) {
    const a = maze.path[i - 1];
    const b = maze.path[i];
    const dist = Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
    assert.equal(dist, 1);
    if (b.col === a.col + 1) assert.equal(maze.cells[a.row][a.col].walls.right, false);
    if (b.col === a.col - 1) assert.equal(maze.cells[a.row][a.col].walls.left, false);
    if (b.row === a.row + 1) assert.equal(maze.cells[a.row][a.col].walls.bottom, false);
    if (b.row === a.row - 1) assert.equal(maze.cells[a.row][a.col].walls.top, false);
  }

  // Verify extensive French invariable word list across all grades
  let totalInvariables = 0;
  for (const grade of GRADE_ORDER) {
    assert.ok(MOTS_INVARIABLES[grade].length >= 40, `Expected >= 40 words for ${grade}`);
    totalInvariables += MOTS_INVARIABLES[grade].length;
    const picked = selectMazeWords(grade, 8, createRng(7));
    assert.equal(picked.length, 8);
  }
  assert.ok(totalInvariables >= 200);
});

test('Game 4 IT hangman dictionary has clues for every grade and evaluates guesses properly', () => {
  for (const grade of GRADE_ORDER) {
    const entries = PENDU_INFORMATIQUE[grade];
    assert.ok(entries.length >= 10, `Expected >= 10 IT terms for ${grade}`);
    for (const e of entries) {
      assert.ok(e.word.length >= 3);
      assert.ok(e.hint.length >= 10);
      assert.match(e.word, /^[A-Z]+$/);
    }
  }

  const mid = evaluateHangmanState('SOURIS', ['S', 'O', 'Z'], 7);
  assert.deepEqual(mid.maskedWord, ['S', 'O', '_', '_', '_', 'S']);
  assert.equal(mid.wrongCount, 1);
  assert.equal(mid.isWon, false);
  assert.equal(mid.isLost, false);

  const won = evaluateHangmanState('SOURIS', ['S', 'O', 'U', 'R', 'I'], 7);
  assert.equal(won.isWon, true);
  assert.equal(won.isLost, false);

  const lost = evaluateHangmanState('CLIC', ['A', 'B', 'D', 'E', 'F', 'G'], 6);
  assert.equal(lost.isWon, false);
  assert.equal(lost.isLost, true);
});

test('Performance report aggregates records, best alphabet time, and AZERTY key heatmap', () => {
  const sample: SessionRecord[] = [
    {
      id: '1',
      gameId: 'alphabet',
      grade: 'CM1',
      assistMode: 'facile',
      timestamp: 1000,
      won: true,
      score: 950,
      durationMs: 14520,
      correctCount: 26,
      errorCount: 2,
      accuracy: 93,
      cpm: 107,
      stars: 3,
      hitKeys: { a: 1, z: 1 },
      missedKeys: { w: 2 },
      extra: { alphabetVariant: 'az' },
    },
    {
      id: '2',
      gameId: 'alphabet',
      grade: 'CM1',
      assistMode: 'expert',
      timestamp: 2000,
      won: true,
      score: 1120,
      durationMs: 11205,
      correctCount: 26,
      errorCount: 0,
      accuracy: 100,
      cpm: 139,
      stars: 3,
      hitKeys: { a: 1, w: 1 },
      missedKeys: {},
      extra: { alphabetVariant: 'az' },
    },
  ];

  const report = aggregatePerformanceReport(sample, 'CM1', 'ALL');
  assert.equal(report.totalSessions, 2);
  assert.equal(report.winRate, 100);
  assert.equal(report.bestAlphabetMs, 11205);
  assert.equal(report.bestCPM, 139);
  assert.equal(report.weakestKeys[0].keyId, 'k-w');
  assert.equal(report.weakestKeys[0].misses, 2);
});
