import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Timer, Trophy } from 'lucide-react';
import { GRADE_CONFIGS } from '../../data/curriculum';
import { getKeyIdsForChar, SPECIAL_CHARS_SEQUENCE } from '../../data/keyboardLayout';
import type { AssistMode, GamePhase, GameRunResult, GradeLevel, SessionRecord } from '../../types';
import { soundEngine } from '../../utils/audio';
import {
  calculateAccuracy,
  calculateCPM,
  calculateStars,
  formatDurationMs,
} from '../../utils/gameLogic';
import { getBestAlphabetTimeMs } from '../../utils/storage';
import { AzertyKeyboard, type KeyFlashState } from '../AzertyKeyboard';

type ChronoVariant = 'az' | 'za' | 'speciaux';

interface AlphabetChronoGameProps {
  grade: GradeLevel;
  assistMode: AssistMode;
  phase: GamePhase;
  runKey: number;
  sessions: SessionRecord[];
  onStart: () => void;
  onFinish: (result: GameRunResult) => void;
  onChangeAssistMode: (mode: AssistMode) => void;
  onHudUpdate: (hud: React.ReactNode) => void;
}

const ALPHABET_AZ = 'abcdefghijklmnopqrstuvwxyz'.split('');
const ALPHABET_ZA = [...ALPHABET_AZ].reverse();

export const AlphabetChronoGame: React.FC<AlphabetChronoGameProps> = ({
  grade,
  assistMode,
  phase,
  runKey,
  sessions,
  onStart,
  onFinish,
  onChangeAssistMode,
  onHudUpdate,
}) => {
  const cfg = GRADE_CONFIGS[grade];
  const [variant, setVariant] = useState<ChronoVariant>('az');
  const [index, setIndex] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [flash, setFlash] = useState<KeyFlashState | null>(null);
  const [running, setRunning] = useState(false);

  const timerDisplayRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef({
    startTime: 0,
    elapsedMs: 0,
    index: 0,
    errors: 0,
    running: false,
    finished: false,
    missedKeys: {} as Record<string, number>,
    hitKeys: {} as Record<string, number>,
  });

  const sequence = useMemo(() => {
    if (variant === 'za') return ALPHABET_ZA;
    if (variant === 'speciaux') return SPECIAL_CHARS_SEQUENCE;
    return ALPHABET_AZ;
  }, [variant]);

  const personalBestMs = useMemo(
    () => getBestAlphabetTimeMs(sessions, grade, variant),
    [sessions, grade, variant]
  );

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const seqRef = useRef(sequence);
  seqRef.current = sequence;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const resetRun = useCallback(() => {
    simRef.current = {
      startTime: 0,
      elapsedMs: 0,
      index: 0,
      errors: 0,
      running: false,
      finished: false,
      missedKeys: {},
      hitKeys: {},
    };
    setIndex(0);
    setErrorCount(0);
    setRunning(false);
    if (timerDisplayRef.current) {
      timerDisplayRef.current.textContent = '0.000 s';
    }
  }, []);

  useEffect(() => {
    resetRun();
  }, [grade, runKey, variant, resetRun]);

  // High-precision millisecond stopwatch via direct DOM ref update (zero React 60Hz re-renders)
  useEffect(() => {
    let rafId = 0;
    const tick = (now: number) => {
      const sim = simRef.current;
      if (sim.running && !sim.finished && phaseRef.current === 'playing') {
        sim.elapsedMs = now - sim.startTime;
        if (timerDisplayRef.current) {
          timerDisplayRef.current.textContent = formatDurationMs(sim.elapsedMs);
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Update GameShell HUD
  useEffect(() => {
    const remaining = Math.max(0, sequence.length - index);
    onHudUpdate(
      <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm">
        <div className="flex items-center gap-1.5 font-mono tabular-nums">
          <Trophy className="w-4 h-4 text-[#FFB800]" aria-hidden="true" />
          <span className="text-slate-400 font-sans">Record</span>
          <strong className="text-[#00FF9D]">
            {personalBestMs !== null ? formatDurationMs(personalBestMs) : '--'}
          </strong>
        </div>
        <div className="font-mono tabular-nums">
          <span className="text-slate-400 font-sans mr-1">Restantes</span>
          <strong className="text-[#00F0FF]">{remaining}</strong>
        </div>
        <div className="font-mono tabular-nums">
          <span className="text-slate-400 font-sans mr-1">Erreurs</span>
          <strong className="text-[#FF2A85]">{errorCount}</strong>
        </div>
      </div>
    );
  }, [sequence.length, index, personalBestMs, errorCount, onHudUpdate]);

  const finishChrono = useCallback(
    (finalDurationMs: number) => {
      const sim = simRef.current;
      if (sim.finished) return;
      sim.finished = true;
      sim.running = false;
      setRunning(false);

      if (timerDisplayRef.current) {
        timerDisplayRef.current.textContent = formatDurationMs(finalDurationMs);
      }

      const correctCount = seqRef.current.length;
      const accuracy = calculateAccuracy(correctCount, sim.errors);
      const cpm = calculateCPM(correctCount, finalDurationMs);
      const isNewRecord = personalBestMs === null || finalDurationMs < personalBestMs;
      const stars = calculateStars(accuracy, cpm, grade, true);
      const score = Math.max(
        200,
        Math.round(30000 / Math.max(2, finalDurationMs / 1000) + accuracy * 5 - sim.errors * 25)
      );

      soundEngine.playVictory();

      const deltaText =
        personalBestMs !== null
          ? finalDurationMs < personalBestMs
            ? `Record battu de ${formatDurationMs(personalBestMs - finalDurationMs)} !`
            : `À ${formatDurationMs(finalDurationMs - personalBestMs)} de ton meilleur chrono.`
          : `Premier chrono de référence établi en ${formatDurationMs(finalDurationMs)} !`;

      onFinishRef.current({
        won: true,
        score,
        durationMs: finalDurationMs,
        correctCount,
        errorCount: sim.errors,
        accuracy,
        cpm,
        stars,
        missedKeys: { ...sim.missedKeys },
        hitKeys: { ...sim.hitKeys },
        summaryHeadline: isNewRecord ? 'Nouveau record au chrono !' : 'Alphabet complété !',
        summaryDetail: deltaText,
        extra: {
          alphabetVariant: variant,
          isNewRecord,
        },
      });
    },
    [grade, personalBestMs, variant]
  );

  const handleCharInput = useCallback(
    (rawChar: string) => {
      const sim = simRef.current;
      if (sim.finished) return;

      // Allow instant auto-start when typing the very first expected letter
      if (phaseRef.current === 'ready') {
        const firstExpected = seqRef.current[0];
        if (
          rawChar === firstExpected ||
          rawChar.toLowerCase() === firstExpected.toLowerCase()
        ) {
          onStart();
        } else {
          return;
        }
      } else if (phaseRef.current !== 'playing') {
        return;
      }

      const expected = seqRef.current[sim.index];
      if (!expected) return;

      const matches =
        variant === 'speciaux'
          ? rawChar === expected
          : rawChar.toLowerCase() === expected.toLowerCase();

      if (matches) {
        if (!sim.running) {
          sim.running = true;
          sim.startTime = performance.now();
          setRunning(true);
        }
        sim.hitKeys[expected] = (sim.hitKeys[expected] || 0) + 1;
        sim.index += 1;
        setIndex(sim.index);
        soundEngine.playKeyHit(0.85 + (sim.index / seqRef.current.length) * 0.45);
        setFlash({ ids: getKeyIdsForChar(expected), status: 'correct', nonce: Date.now() });

        if (sim.index >= seqRef.current.length) {
          const finalMs = Math.max(50, performance.now() - sim.startTime);
          finishChrono(finalMs);
        }
      } else {
        // Only count errors once the run has started or after pressing Start
        if (phaseRef.current === 'playing') {
          sim.errors += 1;
          sim.missedKeys[expected] = (sim.missedKeys[expected] || 0) + 1;
          setErrorCount(sim.errors);
          soundEngine.playError();
          setFlash({ ids: getKeyIdsForChar(rawChar), status: 'error', nonce: Date.now() });
        }
      }
    },
    [variant, onStart, finishChrono]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Anti-repeat protection inherited directly from base HTML
      if (e.repeat) return;
      if (e.ctrlKey || e.metaKey) return;
      if (['Tab', 'Backspace', "'", '/'].includes(e.key)) {
        if (phaseRef.current === 'playing') e.preventDefault();
      }
      if (e.key.length === 1) {
        handleCharInput(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCharInput]);

  const targetChar = index < sequence.length ? sequence[index] : null;

  return (
    <div className="flex-1 flex flex-col justify-between gap-4">
      <div className="neon-card rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
        {/* Top Row: Variant Tabs + Live Millisecond Chronometer */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-1 p-1 bg-[#0A081A] rounded-lg border border-indigo-500/35 w-fit">
              {(
                [
                  { id: 'az', label: 'Alphabet A → Z' },
                  { id: 'za', label: 'Inversé Z → A' },
                  { id: 'speciaux', label: 'Caractères spéciaux' },
                ] as Array<{ id: ChronoVariant; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setVariant(tab.id);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap ${
                    variant === tab.id
                      ? 'bg-[#FF2A85] text-white shadow-[0_0_12px_rgba(255,42,133,0.45)]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-300">
              {running
                ? 'Chrono en cours · Frappe sans relâche avec précision !'
                : phase === 'ready'
                  ? `Clique sur Démarrer ou tape directement « ${sequence[0].toUpperCase()} » pour lancer le chrono.`
                  : `Tape « ${sequence[0].toUpperCase()} » pour déclencher le compteur de millisecondes.`}
            </p>
          </div>

          {/* High-Precision 1980s Arcade Millisecond Stopwatch */}
          <div className="flex items-center gap-3 bg-[#060412] border border-[#FF2A85]/60 shadow-[0_0_24px_rgba(255,42,133,0.25)] rounded-2xl px-5 py-3">
            <Timer className="w-5 h-5 text-[#FF2A85] shrink-0" aria-hidden="true" />
            <div>
              <div className="text-[11px] font-medium text-slate-400">
                Chronomètre · Objectif {cfg.label} : {cfg.alphabetTargetSeconds}.000 s
              </div>
              <div
                ref={timerDisplayRef}
                data-testid="alphabet-timer"
                className="font-mono font-bold text-2xl sm:text-3xl tracking-tight neon-text-pink tabular-nums leading-tight"
              >
                0.000 s
              </div>
            </div>
          </div>
        </div>

        {/* Full Sequence Ribbon */}
        <div
          data-testid="alphabet-ribbon"
          className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 py-3 px-3 rounded-xl bg-[#0A081A] border border-indigo-500/30"
        >
          {sequence.map((ch, idx) => {
            const done = idx < index;
            const current = idx === index;
            return (
              <div
                key={`${variant}-${idx}`}
                data-current={current ? 'true' : undefined}
                className={`w-9 h-10 sm:w-10 sm:h-11 rounded-lg border-2 font-mono font-bold text-base sm:text-lg flex items-center justify-center transition-all ${
                  done
                    ? 'bg-[#082B22] border-[#00FF9D] text-[#00FF9D] scale-95'
                    : current
                      ? 'bg-[#FFB800] border-amber-300 text-slate-950 shadow-[0_3px_0_#B45309,0_0_16px_rgba(255,184,0,0.5)] scale-105'
                      : 'bg-[#13102B] border-indigo-500/35 text-slate-400'
                }`}
              >
                {variant === 'speciaux' ? ch : ch.toUpperCase()}
              </div>
            );
          })}
        </div>

        {phase === 'ready' && (
          <div className="flex items-center justify-center">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="px-6 py-2.5 rounded-xl bg-[#FF2A85] hover:bg-pink-500 text-white font-bold text-sm shadow-[0_0_20px_rgba(255,42,133,0.45)] transition-all"
            >
              Démarrer le chrono
            </button>
          </div>
        )}
      </div>

      {/* Tactile AZERTY Keyboard */}
      <AzertyKeyboard
        assistMode={assistMode}
        targetChar={targetChar}
        flash={flash}
        onVirtualKeyPress={handleCharInput}
        onChangeAssistMode={onChangeAssistMode}
      />
    </div>
  );
};
