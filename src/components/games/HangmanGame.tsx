import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, Sparkles } from 'lucide-react';
import { GRADE_CONFIGS, PENDU_INFORMATIQUE } from '../../data/curriculum';
import { getKeyIdsForChar } from '../../data/keyboardLayout';
import type { AssistMode, GamePhase, GameRunResult, GradeLevel, HangmanEntry } from '../../types';
import { soundEngine } from '../../utils/audio';
import {
  calculateAccuracy,
  calculateCPM,
  calculateStars,
  evaluateHangmanState,
  shuffleArray,
} from '../../utils/gameLogic';
import { AzertyKeyboard, type KeyFlashState } from '../AzertyKeyboard';

interface HangmanGameProps {
  grade: GradeLevel;
  assistMode: AssistMode;
  phase: GamePhase;
  runKey: number;
  onStart: () => void;
  onFinish: (result: GameRunResult) => void;
  onChangeAssistMode: (mode: AssistMode) => void;
  onHudUpdate: (hud: React.ReactNode) => void;
}

export const HangmanGame: React.FC<HangmanGameProps> = ({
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
  const [entries, setEntries] = useState<HangmanEntry[]>(() =>
    shuffleArray(PENDU_INFORMATIQUE[grade]).slice(0, cfg.hangmanWordsPerSession)
  );
  const [wordIdx, setWordIdx] = useState(0);
  const [guessedLetters, setGuessedLetters] = useState<string[]>([]);
  const [wordsWon, setWordsWon] = useState(0);
  const [roundOutcome, setRoundOutcome] = useState<'playing' | 'word_won' | 'word_lost'>('playing');
  const [flash, setFlash] = useState<KeyFlashState | null>(null);
  const [hintLetter, setHintLetter] = useState<string | null>(null);

  const statsRef = useRef({
    startTime: 0,
    totalCorrect: 0,
    totalErrors: 0,
    wordsWon: 0,
    finished: false,
    missedKeys: {} as Record<string, number>,
    hitKeys: {} as Record<string, number>,
  });

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    const c = GRADE_CONFIGS[grade];
    setEntries(shuffleArray(PENDU_INFORMATIQUE[grade]).slice(0, c.hangmanWordsPerSession));
    setWordIdx(0);
    setGuessedLetters([]);
    setWordsWon(0);
    setRoundOutcome('playing');
    setHintLetter(null);

    statsRef.current = {
      startTime: performance.now(),
      totalCorrect: 0,
      totalErrors: 0,
      wordsWon: 0,
      finished: false,
      missedKeys: {},
      hitKeys: {},
    };
  }, [grade, runKey]);

  const currentEntry = entries[wordIdx];
  const evalState = useMemo(() => {
    if (!currentEntry) {
      return {
        maskedWord: [],
        wrongLetters: [],
        correctLetters: [],
        wrongCount: 0,
        isWon: false,
        isLost: false,
      };
    }
    return evaluateHangmanState(currentEntry.word, guessedLetters, cfg.hangmanMaxErrors);
  }, [currentEntry, guessedLetters, cfg.hangmanMaxErrors]);

  // Compute an automatic keyboard target letter in Easy mode when player requests a hint
  // or highlight a valid unguessed letter gently in Easy mode after 2 errors
  const keyboardTargetChar = useMemo(() => {
    if (phase !== 'playing' || roundOutcome !== 'playing' || !currentEntry) return null;
    if (hintLetter && !guessedLetters.includes(hintLetter)) return hintLetter.toLowerCase();
    if (assistMode === 'facile' && evalState.wrongCount >= 2) {
      const unguessed = currentEntry.word
        .split('')
        .find((ch) => !guessedLetters.includes(ch));
      return unguessed ? unguessed.toLowerCase() : null;
    }
    return null;
  }, [phase, roundOutcome, currentEntry, hintLetter, guessedLetters, assistMode, evalState.wrongCount]);

  // Update GameShell HUD
  useEffect(() => {
    onHudUpdate(
      <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm">
        <div className="font-mono tabular-nums">
          <span className="text-slate-400 font-sans mr-1">Mot</span>
          <strong className="text-white">
            {Math.min(wordIdx + 1, entries.length)}/{entries.length}
          </strong>
        </div>
        <div className="font-mono tabular-nums">
          <span className="text-slate-400 font-sans mr-1">Trouvés</span>
          <strong className="text-[#00FF9D]">{wordsWon}</strong>
        </div>
        <div className="font-mono tabular-nums">
          <span className="text-slate-400 font-sans mr-1">Essais restants</span>
          <strong
            className={
              cfg.hangmanMaxErrors - evalState.wrongCount <= 2
                ? 'text-[#FF2A85]'
                : 'text-[#C084FC]'
            }
          >
            {Math.max(0, cfg.hangmanMaxErrors - evalState.wrongCount)}/{cfg.hangmanMaxErrors}
          </strong>
        </div>
      </div>
    );
  }, [wordIdx, entries.length, wordsWon, cfg.hangmanMaxErrors, evalState.wrongCount, onHudUpdate]);

  const finishSession = useCallback(
    (finalWordsWon: number) => {
      const st = statsRef.current;
      if (st.finished) return;
      st.finished = true;
      const durationMs = Math.max(500, performance.now() - st.startTime);
      const accuracy = calculateAccuracy(st.totalCorrect, st.totalErrors);
      const cpm = calculateCPM(st.totalCorrect, durationMs);
      const won = finalWordsWon >= Math.ceil(entries.length * 0.6);
      const stars = calculateStars(accuracy, cpm, grade, won);
      const score = Math.max(100, finalWordsWon * 250 + accuracy * 5 - st.totalErrors * 10);

      if (won) soundEngine.playVictory();
      else soundEngine.playDefeat();

      onFinishRef.current({
        won,
        score,
        durationMs,
        correctCount: st.totalCorrect,
        errorCount: st.totalErrors,
        accuracy,
        cpm,
        stars,
        missedKeys: { ...st.missedKeys },
        hitKeys: { ...st.hitKeys },
        summaryHeadline: won
          ? 'Vocabulaire informatique validé !'
          : 'Continue à explorer le dictionnaire !',
        summaryDetail: `Tu as découvert ${finalWordsWon} mot(s) sur ${entries.length} avec ${accuracy}% de précision.`,
        extra: { wordsCompleted: finalWordsWon },
      });
    },
    [entries.length, grade]
  );

  const advanceToNextWord = useCallback(() => {
    const nextIdx = wordIdx + 1;
    if (nextIdx >= entries.length) {
      finishSession(statsRef.current.wordsWon);
      return;
    }
    setWordIdx(nextIdx);
    setGuessedLetters([]);
    setRoundOutcome('playing');
    setHintLetter(null);
  }, [wordIdx, entries.length, finishSession]);

  const handleLetterGuess = useCallback(
    (rawChar: string) => {
      if (phaseRef.current !== 'playing' || roundOutcome !== 'playing' || !currentEntry) return;
      const upper = rawChar.toUpperCase();
      if (!/^[A-Z]$/.test(upper)) return;
      if (guessedLetters.includes(upper)) return;

      const nextGuessed = [...guessedLetters, upper];
      const nextEval = evaluateHangmanState(currentEntry.word, nextGuessed, cfg.hangmanMaxErrors);
      const isHit = currentEntry.word.includes(upper);

      setGuessedLetters(nextGuessed);
      if (hintLetter === upper) setHintLetter(null);

      if (isHit) {
        statsRef.current.totalCorrect += 1;
        statsRef.current.hitKeys[upper.toLowerCase()] =
          (statsRef.current.hitKeys[upper.toLowerCase()] || 0) + 1;
        soundEngine.playKeyHit(1.1);
        setFlash({ ids: getKeyIdsForChar(upper.toLowerCase()), status: 'correct', nonce: Date.now() });
      } else {
        statsRef.current.totalErrors += 1;
        statsRef.current.missedKeys[upper.toLowerCase()] =
          (statsRef.current.missedKeys[upper.toLowerCase()] || 0) + 1;
        soundEngine.playError();
        setFlash({ ids: getKeyIdsForChar(upper.toLowerCase()), status: 'error', nonce: Date.now() });
      }

      if (nextEval.isWon) {
        statsRef.current.wordsWon += 1;
        setWordsWon(statsRef.current.wordsWon);
        setRoundOutcome('word_won');
        soundEngine.playStep();
      } else if (nextEval.isLost) {
        setRoundOutcome('word_lost');
        soundEngine.playDefeat();
      }
    },
    [roundOutcome, currentEntry, guessedLetters, cfg.hangmanMaxErrors, hintLetter]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.ctrlKey || e.metaKey) return;
      if (phaseRef.current === 'ready' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        statsRef.current.startTime = performance.now();
        onStart();
        return;
      }
      if (phaseRef.current !== 'playing') return;
      if (roundOutcome !== 'playing' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        advanceToNextWord();
        return;
      }
      if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
        handleLetterGuess(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleLetterGuess, onStart, roundOutcome, advanceToNextWord]);

  const requestLetterClue = () => {
    if (!currentEntry || roundOutcome !== 'playing') return;
    const unguessed = currentEntry.word.split('').find((ch) => !guessedLetters.includes(ch));
    if (unguessed) {
      setHintLetter(unguessed);
    }
  };

  const errRatio = evalState.wrongCount / cfg.hangmanMaxErrors;
  const stageSteps = Math.round(errRatio * 7);

  return (
    <div className="flex-1 flex flex-col justify-between gap-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch flex-1">
        {/* Left: 1980s Neon SVG Computer Hangman Illustration */}
        <div
          data-testid="hangman-stage"
          className="lg:col-span-5 relative rounded-2xl bg-[#140B29] border border-purple-400/35 p-5 flex flex-col items-center justify-center min-h-[250px] shadow-[0_0_24px_rgba(192,132,252,0.14)]"
        >
          <svg
            viewBox="0 0 220 200"
            className="w-full max-w-[230px] h-auto"
            role="img"
            aria-label={`Dessin du pendu : ${evalState.wrongCount} erreur(s) sur ${cfg.hangmanMaxErrors}`}
          >
            {/* Base and Neon Gallows Frame */}
            <line x1="25" y1="185" x2="135" y2="185" stroke="#C084FC" strokeWidth="5" strokeLinecap="round" />
            <line x1="55" y1="185" x2="55" y2="25" stroke="#C084FC" strokeWidth="5" strokeLinecap="round" />
            <line x1="55" y1="25" x2="145" y2="25" stroke="#C084FC" strokeWidth="5" strokeLinecap="round" />
            <line x1="55" y1="55" x2="85" y2="25" stroke="#C084FC" strokeWidth="4" strokeLinecap="round" />

            {/* Step 1: Cable */}
            {stageSteps >= 1 && (
              <line x1="145" y1="25" x2="145" y2="48" stroke="#E879F9" strokeWidth="3.5" strokeLinecap="round" />
            )}
            {/* Step 2: Retro CRT Monitor Head */}
            {stageSteps >= 2 && (
              <g>
                <rect
                  x="126"
                  y="48"
                  width="38"
                  height="30"
                  rx="7"
                  fill="#0A081A"
                  stroke={evalState.isLost ? '#FF2A85' : '#00F0FF'}
                  strokeWidth="3"
                />
                <circle cx="138" cy="61" r="2.8" fill={evalState.isLost ? '#FF2A85' : '#00F0FF'} />
                <circle cx="152" cy="61" r="2.8" fill={evalState.isLost ? '#FF2A85' : '#00F0FF'} />
                <line
                  x1="138"
                  y1="70"
                  x2="152"
                  y2="70"
                  stroke={evalState.isLost ? '#FF2A85' : '#00F0FF'}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </g>
            )}
            {/* Step 3: Body */}
            {stageSteps >= 3 && (
              <rect
                x="133"
                y="78"
                width="24"
                height="44"
                rx="5"
                fill="#1D123B"
                stroke={evalState.isLost ? '#FF2A85' : '#00F0FF'}
                strokeWidth="3"
              />
            )}
            {/* Step 4: Left Arm */}
            {stageSteps >= 4 && (
              <line
                x1="133"
                y1="88"
                x2="110"
                y2="110"
                stroke={evalState.isLost ? '#FF2A85' : '#00F0FF'}
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            )}
            {/* Step 5: Right Arm */}
            {stageSteps >= 5 && (
              <line
                x1="157"
                y1="88"
                x2="180"
                y2="110"
                stroke={evalState.isLost ? '#FF2A85' : '#00F0FF'}
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            )}
            {/* Step 6: Left Leg */}
            {stageSteps >= 6 && (
              <line
                x1="139"
                y1="122"
                x2="122"
                y2="158"
                stroke={evalState.isLost ? '#FF2A85' : '#00F0FF'}
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            )}
            {/* Step 7: Right Leg */}
            {stageSteps >= 7 && (
              <line
                x1="151"
                y1="122"
                x2="168"
                y2="158"
                stroke={evalState.isLost ? '#FF2A85' : '#00F0FF'}
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            )}
          </svg>

          <div className="mt-2 text-xs text-purple-200 font-medium tabular-nums">
            Erreurs : <strong className="text-[#FF2A85]">{evalState.wrongCount}</strong> / {cfg.hangmanMaxErrors}
          </div>

          {phase === 'ready' && (
            <div className="absolute inset-0 bg-[#050410]/70 rounded-2xl flex items-center justify-center p-4">
              <div className="bg-[#120F29] rounded-2xl border border-purple-400/45 shadow-[0_0_32px_rgba(192,132,252,0.25)] max-w-sm w-full p-5 text-center">
                <h2 className="text-lg font-display font-bold text-white tracking-wide">
                  Pendu Informatique · <span className="text-[#C084FC]">{cfg.label}</span>
                </h2>
                <p className="mt-1.5 text-sm text-slate-300">
                  Lis l’indice sur le monde de l’informatique et tape les lettres au clavier pour
                  découvrir les {cfg.hangmanWordsPerSession} mots de la série.
                </p>
                <button
                  type="button"
                  data-start="true"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    statsRef.current.startTime = performance.now();
                    onStart();
                  }}
                  className="mt-4 px-5 py-2.5 rounded-xl bg-[#C084FC] hover:bg-purple-300 text-slate-950 font-bold text-sm shadow-[0_0_20px_rgba(192,132,252,0.45)] transition-all"
                >
                  Commencer la série
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Clue Card + Word Slots + Used Letters */}
        <div className="lg:col-span-7 neon-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          {/* Clue Box */}
          {currentEntry && (
            <div className="rounded-xl bg-[#1C1038] border border-fuchsia-500/35 p-4">
              <div className="flex items-center justify-between gap-2 text-xs text-[#E879F9] font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-[#FFB800]" aria-hidden="true" />
                  Indice · {currentEntry.category}
                </span>
                {assistMode !== 'expert' && roundOutcome === 'playing' && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      requestLetterClue();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#120F29] hover:border-amber-400 border border-purple-400/45 text-[#FFB800] text-xs font-semibold transition-colors"
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    Éclairer une lettre
                  </button>
                )}
              </div>
              <p
                data-testid="hangman-clue"
                className="mt-1.5 text-base sm:text-lg font-display font-bold text-white"
              >
                « {currentEntry.hint} »
              </p>
            </div>
          )}

          {/* Masked Word Slots */}
          <div className="py-3">
            <div
              data-testid="hangman-word-slots"
              data-word={currentEntry?.word || ''}
              className="flex flex-wrap items-center justify-center gap-2"
            >
              {evalState.maskedWord.map((ch, idx) => {
                const revealed = ch !== '_';
                const showMissedReveal = !revealed && roundOutcome === 'word_lost';
                return (
                  <span
                    key={idx}
                    className={`w-10 sm:w-11 h-12 rounded-xl border-2 font-mono font-extrabold text-xl sm:text-2xl flex items-center justify-center ${
                      revealed
                        ? 'bg-[#082B22] border-[#00FF9D] text-[#00FF9D] shadow-[0_0_12px_rgba(0,255,157,0.3)]'
                        : showMissedReveal
                          ? 'bg-[#360A21] border-[#FF2A85] text-[#FF2A85]'
                          : 'bg-[#0A081A] border-indigo-500/40 text-slate-600'
                    }`}
                  >
                    {revealed ? ch : showMissedReveal ? currentEntry?.word[idx] : ''}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Round feedback or wrong letters strip */}
          {roundOutcome !== 'playing' ? (
            <div className="rounded-xl bg-[#0A081A] border border-indigo-500/35 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm">
                {roundOutcome === 'word_won' ? (
                  <span className="font-semibold text-[#00FF9D]">
                    Bravo ! Tu as trouvé le mot « {currentEntry?.word} ».
                  </span>
                ) : (
                  <span className="font-semibold text-[#FF2A85]">
                    Dommage ! Le mot était « {currentEntry?.word} ».
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={advanceToNextWord}
                className="px-4 py-2 rounded-lg bg-[#C084FC] hover:bg-purple-300 text-slate-950 text-xs font-bold transition-colors"
              >
                {wordIdx + 1 >= entries.length ? 'Voir le bilan final' : 'Mot suivant (Entrée)'}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 border-t border-indigo-500/25 pt-3">
              <div>
                Lettres absentes :{' '}
                {evalState.wrongLetters.length === 0 ? (
                  <span className="text-slate-500">Aucune</span>
                ) : (
                  <span className="font-mono font-bold text-[#FF2A85] tracking-wider">
                    {evalState.wrongLetters.join(' · ')}
                  </span>
                )}
              </div>
              <span>Tape directement une lettre A–Z sur ton clavier</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom: Tactile AZERTY Keyboard */}
      <AzertyKeyboard
        assistMode={assistMode}
        targetChar={keyboardTargetChar}
        flash={flash}
        usedCorrectChars={evalState.correctLetters.map((c) => c.toLowerCase())}
        usedWrongChars={evalState.wrongLetters.map((c) => c.toLowerCase())}
        onVirtualKeyPress={handleLetterGuess}
        onChangeAssistMode={onChangeAssistMode}
      />
    </div>
  );
};
