export type GradeLevel = 'CE1' | 'CE2' | 'CM1' | 'CM2' | '6eme';

export type AssistMode = 'facile' | 'intermediaire' | 'expert';

export type GameId = 'bulles' | 'course' | 'labyrinthe' | 'pendu' | 'alphabet';

export type AppView = 'hub' | 'game' | 'reports';

export type GamePhase = 'ready' | 'playing' | 'paused' | 'victory' | 'gameover';

export interface GradeConfig {
  id: GradeLevel;
  label: string;
  shortLabel: string;
  ageRange: string;
  defaultAssist: AssistMode;
  summary: string;
  // Game 1: Bubbles
  bubbleLetters: string[];
  bubbleTargetCount: number;
  bubbleSpeedBase: number; // px/sec
  bubbleSpawnMs: number;
  bubbleLives: number;
  // Game 2: Car Race (strictly single letters)
  raceLetters: string[];
  raceDistance: number; // meters
  racePaceSpeed: number; // km/h equivalent AI car
  // Game 3: Maze of invariable words
  mazeCols: number;
  mazeRows: number;
  mazeWordsCount: number;
  mazeShowWordByDefault: boolean;
  // Game 4: IT Hangman
  hangmanMaxErrors: number;
  hangmanWordsPerSession: number;
  // Game 5: Alphabet Chrono
  alphabetTargetSeconds: number;
  targetCPM: number;
  targetAccuracy: number;
}

export interface KeyDef {
  id: string;
  m: string; // main legend
  s?: string; // shift legend
  a?: string; // altgr legend
  w: number; // flex weight
  spec?: boolean;
  isLetter?: boolean;
  finger?: 'pinky-l' | 'ring-l' | 'middle-l' | 'index-l' | 'thumb' | 'index-r' | 'middle-r' | 'ring-r' | 'pinky-r';
}

export interface HangmanEntry {
  word: string;
  hint: string;
  category: string;
  grade: GradeLevel;
}

export interface KeyErrorRecord {
  [key: string]: {
    hits: number;
    misses: number;
  };
}

export interface SessionRecord {
  id: string;
  gameId: GameId;
  grade: GradeLevel;
  assistMode: AssistMode;
  timestamp: number;
  won: boolean;
  score: number;
  durationMs: number;
  correctCount: number;
  errorCount: number;
  accuracy: number; // 0-100
  cpm: number; // characters per minute
  stars: 1 | 2 | 3;
  missedKeys: Record<string, number>;
  hitKeys: Record<string, number>;
  extra?: {
    alphabetVariant?: 'az' | 'za' | 'speciaux';
    wordsCompleted?: number;
    distanceMeters?: number;
    topSpeedKmh?: number;
    isNewRecord?: boolean;
  };
}

export interface GameRunResult {
  won: boolean;
  score: number;
  durationMs: number;
  correctCount: number;
  errorCount: number;
  accuracy: number;
  cpm: number;
  stars: 1 | 2 | 3;
  missedKeys: Record<string, number>;
  hitKeys: Record<string, number>;
  summaryHeadline: string;
  summaryDetail: string;
  extra?: SessionRecord['extra'];
}

export interface GameMeta {
  id: GameId;
  number: string;
  title: string;
  subtitle: string;
  objective: string;
  accentHex: string;
  surfaceTint: string;
}
