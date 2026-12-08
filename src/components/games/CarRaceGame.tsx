import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gauge, Flag } from 'lucide-react';
import { GRADE_CONFIGS } from '../../data/curriculum';
import { getKeyIdsForChar } from '../../data/keyboardLayout';
import type { AssistMode, GamePhase, GameRunResult, GradeLevel } from '../../types';
import { soundEngine } from '../../utils/audio';
import {
  calculateAccuracy,
  calculateCPM,
  calculateStars,
  computeCarTargetSpeed,
  generateRacingSequence,
} from '../../utils/gameLogic';
import { AzertyKeyboard, type KeyFlashState } from '../AzertyKeyboard';

interface CarRaceGameProps {
  grade: GradeLevel;
  assistMode: AssistMode;
  phase: GamePhase;
  runKey: number;
  onStart: () => void;
  onFinish: (result: GameRunResult) => void;
  onChangeAssistMode: (mode: AssistMode) => void;
  onHudUpdate: (hud: React.ReactNode) => void;
}

export const CarRaceGame: React.FC<CarRaceGameProps> = ({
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [sequence, setSequence] = useState<string[]>(() => generateRacingSequence(grade, 140));
  const [seqIndex, setSeqIndex] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [distanceM, setDistanceM] = useState(0);
  const [accuracy, setAccuracy] = useState(100);
  const [streak, setStreak] = useState(0);
  const [flash, setFlash] = useState<KeyFlashState | null>(null);
  const [feedbackPulse, setFeedbackPulse] = useState<'none' | 'boost' | 'skid'>('none');

  const simRef = useRef({
    playerDist: 0,
    paceDist: 0,
    currentSpeed: 0,
    targetSpeed: 0,
    topSpeed: 0,
    boostEnergy: 0,
    skidTimer: 0,
    roadOffset: 0,
    correct: 0,
    errors: 0,
    streak: 0,
    startTime: 0,
    finished: false,
    missedKeys: {} as Record<string, number>,
    hitKeys: {} as Record<string, number>,
    width: 900,
    height: 260,
    lastHudSync: 0,
  });

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const seqRef = useRef(sequence);
  seqRef.current = sequence;
  const seqIdxRef = useRef(seqIndex);
  seqIdxRef.current = seqIndex;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  // Reset run
  useEffect(() => {
    const freshSeq = generateRacingSequence(grade, 160);
    setSequence(freshSeq);
    setSeqIndex(0);
    setSpeedKmh(0);
    setDistanceM(0);
    setAccuracy(100);
    setStreak(0);
    setFeedbackPulse('none');

    const sim = simRef.current;
    sim.playerDist = 0;
    sim.paceDist = 0;
    sim.currentSpeed = 0;
    sim.targetSpeed = 0;
    sim.topSpeed = 0;
    sim.boostEnergy = 0;
    sim.skidTimer = 0;
    sim.roadOffset = 0;
    sim.correct = 0;
    sim.errors = 0;
    sim.streak = 0;
    sim.startTime = performance.now();
    sim.finished = false;
    sim.missedKeys = {};
    sim.hitKeys = {};
    sim.lastHudSync = 0;
  }, [grade, runKey]);

  // HUD updates
  useEffect(() => {
    const progressPct = Math.min(100, Math.round((distanceM / cfg.raceDistance) * 100));
    onHudUpdate(
      <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm">
        <div className="flex items-center gap-1.5 font-mono tabular-nums">
          <Gauge className="w-4 h-4 text-[#FFB800]" aria-hidden="true" />
          <strong className="text-white">{speedKmh} km/h</strong>
        </div>
        <div className="font-mono tabular-nums">
          <span className="text-slate-400 font-sans mr-1">Précision</span>
          <strong className={accuracy >= 85 ? 'text-[#00FF9D]' : 'text-[#FF2A85]'}>
            {accuracy}%
          </strong>
        </div>
        <div className="flex items-center gap-1.5 font-mono tabular-nums">
          <Flag className="w-4 h-4 text-[#00F0FF]" aria-hidden="true" />
          <strong className="text-white">
            {Math.min(Math.round(distanceM), cfg.raceDistance)} / {cfg.raceDistance} m ({progressPct}%)
          </strong>
        </div>
      </div>
    );
  }, [speedKmh, accuracy, distanceM, cfg.raceDistance, onHudUpdate]);

  const finishRace = useCallback(
    (won: boolean) => {
      const sim = simRef.current;
      if (sim.finished) return;
      sim.finished = true;
      const durationMs = Math.max(500, performance.now() - sim.startTime);
      const finalAcc = calculateAccuracy(sim.correct, sim.errors);
      const cpm = calculateCPM(sim.correct, durationMs);
      const stars = calculateStars(finalAcc, cpm, grade, won);
      const score = Math.round(sim.correct * 25 + finalAcc * 5 + sim.topSpeed * 2);

      if (won) soundEngine.playVictory();
      else soundEngine.playDefeat();

      onFinishRef.current({
        won,
        score,
        durationMs,
        correctCount: sim.correct,
        errorCount: sim.errors,
        accuracy: finalAcc,
        cpm,
        stars,
        missedKeys: { ...sim.missedKeys },
        hitKeys: { ...sim.hitKeys },
        summaryHeadline: won ? 'Ligne d’arrivée franchie en tête !' : 'Course terminée !',
        summaryDetail: won
          ? `Vitesse de pointe : ${Math.round(sim.topSpeed)} km/h avec ${finalAcc}% de précision.`
          : `Tu as parcouru ${Math.round(sim.playerDist)} m avec ${finalAcc}% de précision. Améliore ta précision pour accélérer !`,
        extra: {
          distanceMeters: Math.round(sim.playerDist),
          topSpeedKmh: Math.round(sim.topSpeed),
        },
      });
    },
    [grade]
  );

  const handleCharInput = useCallback(
    (rawChar: string) => {
      if (phaseRef.current !== 'playing') return;
      const sim = simRef.current;
      if (sim.finished) return;

      const pressed = rawChar.toLowerCase();
      const expected = seqRef.current[seqIdxRef.current]?.toLowerCase();
      if (!expected) return;

      if (pressed === expected) {
        sim.correct += 1;
        sim.streak += 1;
        sim.boostEnergy = Math.min(1, sim.boostEnergy + 0.38);
        sim.hitKeys[pressed] = (sim.hitKeys[pressed] || 0) + 1;

        const acc = calculateAccuracy(sim.correct, sim.errors);
        sim.targetSpeed = computeCarTargetSpeed(acc, sim.streak, sim.boostEnergy, grade);
        sim.currentSpeed = Math.max(sim.currentSpeed + 18, sim.targetSpeed * 0.85);
        if (sim.currentSpeed > sim.topSpeed) sim.topSpeed = sim.currentSpeed;

        soundEngine.playKeyHit(0.95 + Math.min(sim.streak, 12) * 0.04);
        setFlash({ ids: getKeyIdsForChar(pressed), status: 'correct', nonce: Date.now() });
        setAccuracy(acc);
        setStreak(sim.streak);
        setFeedbackPulse('boost');

        // Advance to next single letter (extend sequence if needed)
        const nextIdx = seqIdxRef.current + 1;
        if (nextIdx >= seqRef.current.length - 10) {
          setSequence((prev) => [...prev, ...generateRacingSequence(grade, 40)]);
        }
        setSeqIndex(nextIdx);
      } else {
        sim.errors += 1;
        sim.streak = 0;
        sim.boostEnergy = Math.max(0, sim.boostEnergy - 0.55);
        sim.skidTimer = 0.35;
        sim.currentSpeed = Math.max(12, sim.currentSpeed * 0.45);
        sim.missedKeys[expected] = (sim.missedKeys[expected] || 0) + 1;

        const acc = calculateAccuracy(sim.correct, sim.errors);
        soundEngine.playError();
        setFlash({ ids: getKeyIdsForChar(pressed), status: 'error', nonce: Date.now() });
        setAccuracy(acc);
        setStreak(0);
        setFeedbackPulse('skid');
      }
    },
    [grade]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.ctrlKey || e.metaKey) return;
      if (phaseRef.current === 'ready' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        simRef.current.startTime = performance.now();
        onStart();
        return;
      }
      if (phaseRef.current !== 'playing') return;
      if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
        handleCharInput(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCharInput, onStart]);

  // Canvas 2D race track animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(200, Math.floor(rect.height));
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      simRef.current.width = w;
      simRef.current.height = h;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let lastTs = performance.now();

    const drawCar = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      bodyColor: string,
      accentColor: string,
      label: string,
      isSkidding: boolean,
      isBoosting: boolean
    ) => {
      ctx.save();
      ctx.translate(x, y);
      if (isSkidding) {
        ctx.rotate(Math.sin(performance.now() * 0.05) * 0.08);
      }

      // Turbo neon plasma flame
      if (isBoosting) {
        ctx.save();
        ctx.fillStyle = '#FF2A85';
        ctx.shadowColor = '#FF2A85';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(-36, -8);
        ctx.lineTo(-60 - Math.random() * 14, 0);
        ctx.lineTo(-36, 8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FFB800';
        ctx.beginPath();
        ctx.moveTo(-36, -4);
        ctx.lineTo(-48 - Math.random() * 8, 0);
        ctx.lineTo(-36, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Neon underglow
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowColor = bodyColor;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.roundRect(-34, -15, 72, 34, 10);
      ctx.fill();
      ctx.restore();

      // Wheels
      ctx.fillStyle = '#05040D';
      ctx.fillRect(-24, -20, 14, 6);
      ctx.fillRect(12, -20, 14, 6);
      ctx.fillRect(-24, 14, 14, 6);
      ctx.fillRect(12, 14, 14, 6);

      // Chassis
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(-34, -16, 68, 32, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Racing stripe
      ctx.fillStyle = accentColor;
      ctx.fillRect(-30, -3, 60, 6);

      // Windshield
      ctx.fillStyle = '#0B091D';
      ctx.beginPath();
      ctx.roundRect(-6, -11, 20, 22, 5);
      ctx.fill();
      ctx.strokeStyle = '#00F0FF';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Headlights + subtle glow beams
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(30, -11, 4, 6);
      ctx.fillRect(30, 5, 4, 6);

      // Label above car
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 10px "Orbitron", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, -24);
      ctx.restore();
    };

    const loop = (ts: number) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const sim = simRef.current;

      if (phaseRef.current === 'playing' && !sim.finished) {
        // Decay boost energy gently if not typing
        sim.boostEnergy = Math.max(0, sim.boostEnergy - dt * 0.28);
        if (sim.skidTimer > 0) sim.skidTimer = Math.max(0, sim.skidTimer - dt);

        const acc = calculateAccuracy(sim.correct, sim.errors);
        const computedTarget =
          sim.correct === 0
            ? 0
            : computeCarTargetSpeed(acc, sim.streak, sim.boostEnergy, grade);

        // Smooth acceleration/deceleration
        sim.currentSpeed += (computedTarget - sim.currentSpeed) * Math.min(1, dt * 4.2);
        if (sim.currentSpeed < 1) sim.currentSpeed = 0;

        // Convert km/h to track meters/sec (scaled for fun ~25-40s race)
        const metersPerSec = sim.currentSpeed * 0.32;
        sim.playerDist += metersPerSec * dt;
        sim.roadOffset = (sim.roadOffset + metersPerSec * 14 * dt) % 64;

        // Pace car starts gently once player types first letter or after 2.5s
        const elapsedSec = (ts - sim.startTime) / 1000;
        if (sim.correct > 0 || elapsedSec > 2.5) {
          const paceMps = cfg.racePaceSpeed * 0.25;
          sim.paceDist += paceMps * dt;
        }

        // Throttled HUD sync (~8 Hz)
        if (ts - sim.lastHudSync > 120) {
          sim.lastHudSync = ts;
          setSpeedKmh(Math.round(sim.currentSpeed));
          setDistanceM(sim.playerDist);
        }

        if (sim.playerDist >= cfg.raceDistance) {
          setDistanceM(cfg.raceDistance);
          finishRace(true);
        } else if (sim.paceDist >= cfg.raceDistance && sim.playerDist < cfg.raceDistance * 0.99) {
          finishRace(false);
        }
      }

      // Render 1980s Outrun Neon Highway
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const w = sim.width;
        const h = sim.height;

        // Deep violet synthwave shoulders
        ctx.fillStyle = '#140928';
        ctx.fillRect(0, 0, w, h);

        const trackTop = Math.round(h * 0.18);
        const trackHeight = Math.round(h * 0.64);
        const trackBottom = trackTop + trackHeight;

        // Scrolling magenta shoulder grid lines
        ctx.strokeStyle = 'rgba(255, 42, 133, 0.22)';
        ctx.lineWidth = 1;
        const gridStep = 40;
        const gridShift = sim.roadOffset % gridStep;
        for (let gx = -gridStep; gx < w + gridStep; gx += gridStep) {
          const x = gx - gridShift;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, trackTop - 8);
          ctx.moveTo(x, trackBottom + 8);
          ctx.lineTo(x, h);
          ctx.stroke();
        }

        // Neon Magenta & Cyan racing kerbs
        const kerbW = 28;
        const kerbShift = Math.floor(sim.roadOffset) % (kerbW * 2);
        for (let x = -kerbW * 2; x < w + kerbW * 2; x += kerbW) {
          const isPink = Math.floor((x + kerbShift) / kerbW) % 2 === 0;
          ctx.fillStyle = isPink ? '#FF2A85' : '#00F0FF';
          ctx.fillRect(x - (kerbShift % kerbW), trackTop - 7, kerbW, 7);
          ctx.fillRect(x - (kerbShift % kerbW), trackBottom, kerbW, 7);
        }

        // Dark midnight asphalt
        ctx.fillStyle = '#0D0B1F';
        ctx.fillRect(0, trackTop, w, trackHeight);

        // Glowing neon cyan center dashed lane divider
        const midY = trackTop + trackHeight / 2;
        ctx.save();
        ctx.strokeStyle = '#00F0FF';
        ctx.shadowColor = '#00F0FF';
        ctx.shadowBlur = 8;
        ctx.lineWidth = 3;
        ctx.setLineDash([28, 36]);
        ctx.lineDashOffset = sim.roadOffset;
        ctx.beginPath();
        ctx.moveTo(0, midY);
        ctx.lineTo(w, midY);
        ctx.stroke();
        ctx.restore();
        ctx.setLineDash([]);

        // Neon checkered finish line near right edge
        const finishX = w - 52;
        const sq = 10;
        for (let row = 0; row < Math.ceil(trackHeight / sq); row++) {
          for (let col = 0; col < 2; col++) {
            ctx.fillStyle = (row + col) % 2 === 0 ? '#FFFFFF' : '#FF2A85';
            ctx.fillRect(
              finishX + col * sq,
              trackTop + row * sq,
              sq,
              Math.min(sq, trackBottom - (trackTop + row * sq))
            );
          }
        }

        // Map distances to horizontal track positions
        const startX = 68;
        const usableW = Math.max(120, finishX - startX - 24);
        const playerX = startX + Math.min(1, sim.playerDist / cfg.raceDistance) * usableW;
        const paceX = startX + Math.min(1, sim.paceDist / cfg.raceDistance) * usableW;

        // Top lane: AI pace car (cyber violet)
        drawCar(
          ctx,
          paceX,
          trackTop + trackHeight * 0.27,
          '#6D28D9',
          '#C084FC',
          'VOITURE LIÈVRE',
          false,
          false
        );

        // Bottom lane: Player car (electric cyan + arcade gold)
        drawCar(
          ctx,
          playerX,
          trackTop + trackHeight * 0.74,
          '#00D4FF',
          '#FFB800',
          'TOI',
          sim.skidTimer > 0,
          sim.boostEnergy > 0.55 && sim.currentSpeed > 40
        );
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [cfg, grade, finishRace]);

  const currentLetter = sequence[seqIndex] || null;
  const upcomingLetters = sequence.slice(seqIndex + 1, seqIndex + 6);

  return (
    <div className="flex-1 flex flex-col justify-between gap-4">
      {/* Top: Single-letter queue strip (strictly isolated letters, NO words!) */}
      <div className="neon-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-[#FFB800]">
            Lettre isolée à frapper (aucun mot)
          </div>
          <div className="mt-0.5 text-xs text-slate-300">
            {feedbackPulse === 'skid'
              ? 'Dérapage ! Reprends calmement la précision pour réaccélérer.'
              : streak >= 5
                ? `Turbo activé · Série de ${streak} lettres sans faute !`
                : 'Chaque lettre juste augmente ta vitesse sur le circuit.'}
          </div>
        </div>

        {/* Distinct Keycap Queue */}
        <div className="flex items-center gap-3" aria-label="File des lettres à frapper">
          {currentLetter && (
            <div
              data-testid="race-target-letter"
              className="w-14 h-14 rounded-xl bg-[#FFB800] border-2 border-amber-300 shadow-[0_4px_0_#B45309,0_0_20px_rgba(255,184,0,0.5)] flex items-center justify-center font-mono font-extrabold text-2xl text-slate-950"
            >
              {currentLetter.toUpperCase()}
            </div>
          )}

          <div className="flex items-center gap-2 pl-2 border-l border-indigo-500/35">
            {upcomingLetters.map((letter, idx) => (
              <div
                key={`${seqIndex}-${idx}`}
                className="w-10 h-10 rounded-lg bg-[#13102B] border border-indigo-500/35 flex items-center justify-center font-mono font-bold text-base text-slate-300"
                style={{ opacity: 1 - idx * 0.14 }}
              >
                {letter.toUpperCase()}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Center: Canvas 2D Race Circuit */}
      <div
        ref={containerRef}
        data-testid="race-stage"
        className="relative flex-1 min-h-[210px] sm:min-h-[240px] max-h-[300px] rounded-2xl overflow-hidden border border-fuchsia-500/40 bg-[#140928] shadow-[0_0_28px_rgba(255,42,133,0.16)]"
      >
        <canvas ref={canvasRef} className="block w-full h-full" />

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#050410]/70 flex items-center justify-center p-4">
            <div className="bg-[#120F29] rounded-2xl border border-amber-400/45 shadow-[0_0_32px_rgba(255,184,0,0.2)] max-w-md w-full p-6 text-center">
              <h2 className="text-xl font-display font-bold text-white tracking-wide">
                Chrono Turbo · <span className="text-[#FFB800]">{cfg.label}</span>
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Frappe uniquement les lettres isolées affichées une par une. Plus ta précision est
                haute, plus ta voiture file vite vers l’arrivée !
              </p>
              <p className="mt-2 text-xs text-slate-400">
                Distance : {cfg.raceDistance} m · Voiture lièvre à battre
              </p>
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  simRef.current.startTime = performance.now();
                  onStart();
                }}
                className="mt-5 px-6 py-2.5 rounded-xl bg-[#FFB800] hover:bg-amber-300 text-slate-950 font-bold text-sm shadow-[0_0_20px_rgba(255,184,0,0.45)] transition-all"
              >
                Prendre le départ
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom: Tactile AZERTY Keyboard */}
      <AzertyKeyboard
        assistMode={assistMode}
        targetChar={phase === 'playing' ? currentLetter : null}
        flash={flash}
        onVirtualKeyPress={handleCharInput}
        onChangeAssistMode={onChangeAssistMode}
      />
    </div>
  );
};
