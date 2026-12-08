import type { AssistMode, GameId, GradeLevel, SessionRecord } from '../types';

const HISTORY_KEY = 'claviecole_sessions_v1';
const PREFS_KEY = 'claviecole_prefs_v1';

export interface UserPrefs {
  grade: GradeLevel;
  assistMode: AssistMode;
  muted: boolean;
}

const DEFAULT_PREFS: UserPrefs = {
  grade: 'CE1',
  assistMode: 'facile',
  muted: false,
};

export function loadPrefs(): UserPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UserPrefs>;
    return {
      grade: parsed.grade || DEFAULT_PREFS.grade,
      assistMode: parsed.assistMode || DEFAULT_PREFS.assistMode,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(prefs: UserPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSessions(): SessionRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SessionRecord[]) : [];
  } catch {
    return [];
  }
}

export function appendSession(record: SessionRecord): SessionRecord[] {
  const existing = loadSessions();
  const next = [...existing, record].slice(-250); // Keep last 250 runs cleanly
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function clearAllSessions(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export function getBestAlphabetTimeMs(
  sessions: SessionRecord[],
  grade: GradeLevel,
  variant: 'az' | 'za' | 'speciaux' = 'az'
): number | null {
  let best: number | null = null;
  for (const s of sessions) {
    if (s.gameId !== 'alphabet' || !s.won || s.grade !== grade) continue;
    const v = s.extra?.alphabetVariant || 'az';
    if (v !== variant) continue;
    if (best === null || s.durationMs < best) best = s.durationMs;
  }
  return best;
}

export function getBestScoreForGame(
  sessions: SessionRecord[],
  gameId: GameId,
  grade: GradeLevel
): SessionRecord | null {
  let best: SessionRecord | null = null;
  for (const s of sessions) {
    if (s.gameId !== gameId || s.grade !== grade) continue;
    if (!best || s.score > best.score) best = s;
  }
  return best;
}

export function exportSessionsToCSV(sessions: SessionRecord[]): string {
  const header = [
    'Date',
    'Jeu',
    'Niveau',
    'ModeClavier',
    'Victoire',
    'Score',
    'DureeMs',
    'Precision%',
    'FrappesParMin',
    'Erreurs',
    'Etoiles',
  ].join(';');

  const rows = sessions.map((s) =>
    [
      new Date(s.timestamp).toLocaleString('fr-FR'),
      s.gameId,
      s.grade,
      s.assistMode,
      s.won ? 'Oui' : 'Non',
      s.score,
      Math.round(s.durationMs),
      s.accuracy,
      s.cpm,
      s.errorCount,
      s.stars,
    ].join(';')
  );

  return [header, ...rows].join('\n');
}
