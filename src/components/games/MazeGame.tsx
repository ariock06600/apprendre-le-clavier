import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Eye, EyeOff, Volume2 } from 'lucide-react';
import { GRADE_CONFIGS } from '../../data/curriculum';
import { getKeyIdsForChar } from '../../data/keyboardLayout';
import type { AssistMode, GamePhase, GameRunResult, GradeLevel } from '../../types';
import { soundEngine } from '../../utils/audio';
import {
  calculateAccuracy,
  calculateCPM,
  calculateStars,
  generateMaze,
  selectMazeWords,
} from '../../utils/gameLogic';
import { AzertyKeyboard, type KeyFlashState } from '../AzertyKeyboard';

interface MazeGameProps {
  grade: GradeLevel;
  assistMode: AssistMode;
  phase: GamePhase;
  runKey: number;
  onStart: () => void;
  onFinish: (result: GameRunResult) => void;
  onChangeAssistMode: (mode: AssistMode) => void;
  onHudUpdate: (hud: React.ReactNode) => void;
}

export const MazeGame: React.FC<MazeGameProps> = ({
  grade,
  assistMode,
  phase,
  runKey,
  onStart,
  onFinish,
  onChangeAssistMode,
  onHudUpdate,
}) => {
  const cfg = GRADE_CONFIGS[grade];
  const [mazeSeed, setMazeSeed] = useState(() => Date.now());
  const maze = useMemo(
    () => generateMaze(cfg.mazeCols, cfg.mazeRows, mazeSeed),
    [cfg.mazeCols, cfg.mazeRows, mazeSeed]
  );

  const [words, setWords] = useState<string[]>(() => selectMazeWords(grade, cfg.mazeWordsCount));
  const [wordIndex, setWordIndex] = useState(0);
  const [typedPrefix, setTypedPrefix] = useState('');
  const [showDictatedWord, setShowDictatedWord] = useState(cfg.mazeShowWordByDefault);
  const [wordErrorShake, setWordErrorShake] = useState(false);
  const [correctChars, setCorrectChars] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [flash, setFlash] = useState<KeyFlashState | null>(null);

  const statsRef = useRef({
    startTime: 0,
    correctChars: 0,
    errorCount: 0,
    finished: false,
    missedKeys: {} as Record<string, number>,
    hitKeys: {} as Record<string, number>,
  });

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  // Reset maze & invariable word list on runKey or grade change
  useEffect(() => {
    const c = GRADE_CONFIGS[grade];
    setMazeSeed(Date.now() + runKey * 97);
    setWords(selectMazeWords(grade, c.mazeWordsCount));
    setWordIndex(0);
    setTypedPrefix('');
    setShowDictatedWord(c.mazeShowWordByDefault || assistMode === 'facile');
    setWordErrorShake(false);
    setCorrectChars(0);
    setErrorCount(0);

    statsRef.current = {
      startTime: performance.now(),
      correctChars: 0,
      errorCount: 0,
      finished: false,
      missedKeys: {},
      hitKeys: {},
    };
  }, [grade, runKey]);

  const currentWord = words[wordIndex] || '';
  const nextExpectedChar = currentWord[typedPrefix.length] || null;

  // Map word progress cleanly onto the solvable BFS path cells
  const pathStepIdx = useMemo(() => {
    if (words.length === 0) return 0;
    const ratio = wordIndex / words.length;
    return Math.min(maze.path.length - 1, Math.round(ratio * (maze.path.length - 1)));
  }, [wordIndex, words.length, maze.path.length]);

  const playerPos = maze.path[pathStepIdx] || { col: 0, row: 0 };
  const visitedSet = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i <= pathStepIdx; i++) {
      const p = maze.path[i];
      if (p) set.add(`${p.col},${p.row}`);
    }
    return set;
  }, [maze.path, pathStepIdx]);

  // Speak the active French invariable word whenever a new word starts while playing
  useEffect(() => {
    if (phase === 'playing' && currentWord) {
      soundEngine.speakFrenchWord(currentWord);
    }
  }, [phase, currentWord, wordIndex]);

  // Update GameShell HUD
  useEffect(() => {
    const acc = calculateAccuracy(correctChars, errorCount);
    onHudUpdate(
      <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm">
        <div className="flex items-center gap-1.5 font-mono tabular-nums">
          <Compass className="w-4 h-4 text-[#00FF9D]" aria-hidden="true" />
          <span className="text-slate-400 font-sans">Étape</span>
          <strong className="text-white">
            {wordIndex}/{words.length}
          </strong>
        </div>
        <div className="font-mono tabular-nums">
          <span className="text-slate-400 font-sans mr-1">Précision</span>
          <strong className={acc >= 85 ? 'text-[#00FF9D]' : 'text-[#FF2A85]'}>{acc}%</strong>
        </div>
        <div className="font-mono tabular-nums">
          <span className="text-slate-400 font-sans mr-1">Erreurs</span>
          <strong className="text-[#FF2A85]">{errorCount}</strong>
        </div>
      </div>
    );
  }, [wordIndex, words.length, correctChars, errorCount, onHudUpdate]);

  const finishMaze = useCallback(() => {
    const st = statsRef.current;
    if (st.finished) return;
    st.finished = true;
    const durationMs = Math.max(500, performance.now() - st.startTime);
    const acc = calculateAccuracy(st.correctChars, st.errorCount);
    const cpm = calculateCPM(st.correctChars, durationMs);
    const stars = calculateStars(acc, cpm, grade, true);
    const score = Math.round(words.length * 150 + acc * 6 - st.errorCount * 15);
    soundEngine.playVictory();

    onFinishRef.current({
      won: true,
      score: Math.max(100, score),
      durationMs,
      correctCount: st.correctChars,
      errorCount: st.errorCount,
      accuracy: acc,
      cpm,
      stars,
      missedKeys: { ...st.missedKeys },
      hitKeys: { ...st.hitKeys },
      summaryHeadline: 'Sortie du labyrinthe trouvée !',
      summaryDetail: `Tu as orthographié les ${words.length} mots invariables de ${cfg.label} avec ${acc}% de précision.`,
      extra: {
        wordsCompleted: words.length,
      },
    });
  }, [grade, words.length, cfg.label]);

  const handleCharInput = useCallback(
    (rawChar: string) => {
      if (phaseRef.current !== 'playing') return;
      const st = statsRef.current;
      if (st.finished || !currentWord) return;

      const expected = currentWord[typedPrefix.length];
      if (!expected) return;

      const pressed = rawChar.toLowerCase();
      if (pressed === expected.toLowerCase()) {
        st.correctChars += 1;
        st.hitKeys[pressed] = (st.hitKeys[pressed] || 0) + 1;
        setCorrectChars(st.correctChars);
        setFlash({ ids: getKeyIdsForChar(pressed), status: 'correct', nonce: Date.now() });

        const nextPrefix = typedPrefix + expected;
        if (nextPrefix.length >= currentWord.length) {
          soundEngine.playStep();
          const nextIdx = wordIndex + 1;
          setTypedPrefix('');
          setWordIndex(nextIdx);
          if (nextIdx >= words.length) {
            finishMaze();
          }
        } else {
          soundEngine.playKeyHit(1.0 + nextPrefix.length * 0.03);
          setTypedPrefix(nextPrefix);
        }
      } else {
        st.errorCount += 1;
        st.missedKeys[expected.toLowerCase()] = (st.missedKeys[expected.toLowerCase()] || 0) + 1;
        setErrorCount(st.errorCount);
        soundEngine.playError();
        setFlash({ ids: getKeyIdsForChar(pressed), status: 'error', nonce: Date.now() });
        setWordErrorShake(true);
        window.setTimeout(() => setWordErrorShake(false), 260);
      }
    },
    [currentWord, typedPrefix, wordIndex, words.length, finishMaze]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.ctrlKey || e.metaKey) return;
      if (["'", '/', 'Tab', 'Backspace'].includes(e.key)) {
        if (phaseRef.current === 'playing') e.preventDefault();
      }
      if (phaseRef.current === 'ready' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        statsRef.current.startTime = performance.now();
        onStart();
        return;
      }
      if (phaseRef.current !== 'playing') return;
      if (e.key.length === 1) {
        handleCharInput(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCharInput, onStart]);

  const cellSize = 44;
  const svgW = maze.cols * cellSize + 16;
  const svgH = maze.rows * cellSize + 16;

  return (
    <div className="flex-1 flex flex-col justify-between gap-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch flex-1">
        {/* Left: Solvable 2D Neon Tron Maze SVG */}
        <div
          data-testid="maze-stage"
          className="lg:col-span-6 relative rounded-2xl bg-[#071915] border border-emerald-400/35 p-4 flex items-center justify-center min-h-[260px] shadow-[0_0_24px_rgba(0,255,157,0.12)]"
        >
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full max-w-[420px] h-auto max-h-[290px]"
            role="img"
            aria-label={`Labyrinthe ${maze.cols} par ${maze.rows}, position colonne ${playerPos.col + 1}, ligne ${playerPos.row + 1}`}
          >
            {/* Dark cyber floor */}
            <rect
              x="8"
              y="8"
              width={maze.cols * cellSize}
              height={maze.rows * cellSize}
              rx="10"
              fill="#060D14"
              stroke="rgba(0, 255, 157, 0.35)"
              strokeWidth="2"
            />

            {/* Breadcrumb trail & goal tile */}
            {maze.cells.map((row) =>
              row.map((cell) => {
                const x = 8 + cell.col * cellSize;
                const y = 8 + cell.row * cellSize;
                const isGoal = cell.col === maze.cols - 1 && cell.row === maze.rows - 1;
                const isVisited = visitedSet.has(`${cell.col},${cell.row}`);

                return (
                  <g key={`${cell.col}-${cell.row}`}>
                    {isVisited && !isGoal && (
                      <rect
                        x={x + 4}
                        y={y + 4}
                        width={cellSize - 8}
                        height={cellSize - 8}
                        rx="6"
                        fill="rgba(0, 255, 157, 0.16)"
                      />
                    )}
                    {isGoal && (
                      <g>
                        <rect
                          x={x + 4}
                          y={y + 4}
                          width={cellSize - 8}
                          height={cellSize - 8}
                          rx="6"
                          fill="rgba(255, 184, 0, 0.18)"
                          stroke="#FFB800"
                          strokeWidth="1.5"
                        />
                        {/* Glowing Neon Flag */}
                        <path
                          d={`M${x + 17} ${y + 32} V${y + 13} L${x + 31} ${y + 18} L${x + 17} ${y + 23}`}
                          fill="#FFB800"
                          stroke="#FEF08A"
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />
                      </g>
                    )}

                    {/* Neon Emerald Maze Walls */}
                    <g stroke="#00FF9D" strokeWidth="2.8" strokeLinecap="round">
                      {cell.walls.top && <line x1={x} y1={y} x2={x + cellSize} y2={y} />}
                      {cell.walls.right && (
                        <line x1={x + cellSize} y1={y} x2={x + cellSize} y2={y + cellSize} />
                      )}
                      {cell.walls.bottom && (
                        <line x1={x} y1={y + cellSize} x2={x + cellSize} y2={y + cellSize} />
                      )}
                      {cell.walls.left && <line x1={x} y1={y} x2={x} y2={y + cellSize} />}
                    </g>
                  </g>
                );
              })
            )}

            {/* Next step guide dot */}
            {maze.path[pathStepIdx + 1] && (
              <circle
                cx={8 + maze.path[pathStepIdx + 1].col * cellSize + cellSize / 2}
                cy={8 + maze.path[pathStepIdx + 1].row * cellSize + cellSize / 2}
                r="4"
                fill="#00FF9D"
                opacity="0.7"
              />
            )}

            {/* Luminous Cyan Explorer Character */}
            <g
              style={{
                transform: `translate(${8 + playerPos.col * cellSize + cellSize / 2}px, ${
                  8 + playerPos.row * cellSize + cellSize / 2
                }px)`,
                transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <circle r="13" fill="#00F0FF" stroke="#FFFFFF" strokeWidth="2" />
              <circle cx="-4" cy="-2" r="2.2" fill="#070614" />
              <circle cx="4" cy="-2" r="2.2" fill="#070614" />
              <path
                d="M-4 4 Q0 7 4 4"
                fill="none"
                stroke="#070614"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
          </svg>

          {phase === 'ready' && (
            <div className="absolute inset-0 bg-[#050410]/70 rounded-2xl flex items-center justify-center p-4">
              <div className="bg-[#120F29] rounded-2xl border border-emerald-400/45 shadow-[0_0_32px_rgba(0,255,157,0.2)] max-w-sm w-full p-5 text-center">
                <h2 className="text-lg font-display font-bold text-white tracking-wide">
                  Labyrinthe Invariable · <span className="text-[#00FF9D]">{cfg.label}</span>
                </h2>
                <p className="mt-1.5 text-sm text-slate-300">
                  Écoute le mot invariable dicté et écris-le sans faute pour faire avancer ton
                  explorateur jusqu’au drapeau doré.
                </p>
                <button
                  type="button"
                  data-start="true"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    statsRef.current.startTime = performance.now();
                    onStart();
                  }}
                  className="mt-4 px-5 py-2.5 rounded-xl bg-[#00FF9D] hover:bg-emerald-300 text-slate-950 font-bold text-sm shadow-[0_0_20px_rgba(0,255,157,0.4)] transition-all"
                >
                  Entrer dans le labyrinthe
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Dictation & Spelling Panel */}
        <div className="lg:col-span-6 neon-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#00FF9D]">
                Mot invariable {Math.min(wordIndex + 1, words.length)} sur {words.length}
              </p>
              <h3 className="text-base font-display font-bold text-white mt-0.5 tracking-wide">
                Dictée orthographique · Niveau {cfg.label}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (currentWord) soundEngine.speakFrenchWord(currentWord);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#092920] hover:bg-[#0D382B] border border-emerald-400/40 text-[#00FF9D] text-xs font-semibold transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                Réécouter
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setShowDictatedWord((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-500/35 bg-[#120F29] hover:border-cyan-400/50 text-slate-200 text-xs font-medium transition-colors"
              >
                {showDictatedWord ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    Masquer le mot
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    Afficher le mot
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Word Display & Letter-by-Letter Typing Progress */}
          <div className="py-4 px-4 rounded-xl bg-[#0A081A] border border-indigo-500/30 text-center">
            <div className="text-xs text-slate-400 mb-3">
              {showDictatedWord
                ? 'Modèle affiché · Recopie le mot sans erreur'
                : 'Mode dictée audio · Écris le mot entendu (ou clique « Afficher le mot »)'}
            </div>

            {/* Exposed active word attribute for accessibility & verification */}
            <div
              data-testid="maze-word-slots"
              data-word={currentWord}
              className={`flex flex-wrap items-center justify-center gap-1.5 transition-transform ${
                wordErrorShake ? 'translate-x-1' : ''
              }`}
            >
              {currentWord.split('').map((ch, idx) => {
                const isTyped = idx < typedPrefix.length;
                const isCurrent = idx === typedPrefix.length;
                const visibleChar = isTyped
                  ? ch
                  : showDictatedWord || (assistMode === 'facile' && isCurrent)
                    ? ch
                    : '•';

                return (
                  <span
                    key={`${wordIndex}-${idx}`}
                    className={`min-w-[32px] h-11 px-1.5 rounded-lg border-2 font-mono font-bold text-xl flex items-center justify-center transition-colors ${
                      isTyped
                        ? 'bg-[#082B22] border-[#00FF9D] text-[#00FF9D] shadow-[0_0_10px_rgba(0,255,157,0.3)]'
                        : isCurrent
                          ? wordErrorShake
                            ? 'bg-[#360A21] border-[#FF2A85] text-[#FF2A85] shadow-[0_0_12px_rgba(255,42,133,0.4)]'
                            : 'bg-[#332205] border-[#FFB800] text-[#FEF08A] shadow-[0_0_12px_rgba(255,184,0,0.35)]'
                          : 'bg-[#13102B] border-indigo-500/35 text-slate-400'
                    }`}
                  >
                    {visibleChar}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Upcoming words progress trail */}
          <div className="flex items-center justify-between text-xs text-slate-400 border-t border-indigo-500/25 pt-3">
            <span>
              Mots validés : <strong className="text-white">{wordIndex}</strong>
            </span>
            <span>
              {nextExpectedChar
                ? assistMode === 'facile'
                  ? `Prochaine touche : ${nextExpectedChar.toUpperCase()}`
                  : 'Tape les lettres directement au clavier'
                : 'Bravo !'}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom: Tactile AZERTY Keyboard */}
      <AzertyKeyboard
        assistMode={assistMode}
        targetChar={phase === 'playing' ? nextExpectedChar : null}
        flash={flash}
        onVirtualKeyPress={handleCharInput}
        onChangeAssistMode={onChangeAssistMode}
      />
    </div>
  );
};
