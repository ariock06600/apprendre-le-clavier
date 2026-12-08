import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Heart } from 'lucide-react';
import { GRADE_CONFIGS } from '../../data/curriculum';
import { getKeyIdsForChar } from '../../data/keyboardLayout';
import type { AssistMode, GamePhase, GameRunResult, GradeLevel } from '../../types';
import { soundEngine } from '../../utils/audio';
import { calculateAccuracy, calculateCPM, calculateStars } from '../../utils/gameLogic';
import { AzertyKeyboard, type KeyFlashState } from '../AzertyKeyboard';

interface Bubble {
  id: number;
  char: string;
  x: number; // 0..1 normalized
  y: number; // canvas px from top
  radius: number;
  speed: number;
  wobblePhase: number;
  hue: string;
}

interface PopParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface BubbleGameProps {
  grade: GradeLevel;
  assistMode: AssistMode;
  phase: GamePhase;
  runKey: number;
  onStart: () => void;
  onFinish: (result: GameRunResult) => void;
  onChangeAssistMode: (mode: AssistMode) => void;
  onHudUpdate: (hud: React.ReactNode) => void;
}

const BUBBLE_COLORS = ['#00F0FF', '#FF2A85', '#C084FC', '#00FF9D', '#38BDF8'];

export const BubbleGame: React.FC<BubbleGameProps> = ({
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

  const [poppedCount, setPoppedCount] = useState(0);
  const [lives, setLives] = useState(cfg.bubbleLives);
  const [combo, setCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [priorityChar, setPriorityChar] = useState<string | null>(null);
  const [flash, setFlash] = useState<KeyFlashState | null>(null);

  // Mutable simulation refs so RAF never triggers 60Hz React re-renders
  const simRef = useRef({
    bubbles: [] as Bubble[],
    particles: Array.from({ length: 120 }, (): PopParticle => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.4,
      size: 4,
      color: '#0284C7',
    })),
    particleCursor: 0,
    nextId: 1,
    spawnTimer: 0,
    popped: 0,
    lives: cfg.bubbleLives,
    combo: 0,
    score: 0,
    errors: 0,
    startTime: 0,
    finished: false,
    missedKeys: {} as Record<string, number>,
    hitKeys: {} as Record<string, number>,
    lastPriorityChar: null as string | null,
    width: 900,
    height: 360,
  });

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const assistModeRef = useRef(assistMode);
  assistModeRef.current = assistMode;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const spawnBubble = useCallback(() => {
    const sim = simRef.current;
    const pool = GRADE_CONFIGS[grade].bubbleLetters;
    // Avoid duplicating letters already on screen so each key press is unambiguous
    const activeChars = new Set(sim.bubbles.map((b) => b.char));
    const available = pool.filter((c) => !activeChars.has(c));
    const chosenPool = available.length > 0 ? available : pool;
    const char = chosenPool[Math.floor(Math.random() * chosenPool.length)];
    const radius = 30;
    const x = 0.08 + Math.random() * 0.84;
    const speed =
      GRADE_CONFIGS[grade].bubbleSpeedBase * (0.9 + Math.random() * 0.25) +
      Math.min(28, sim.popped * 1.1);
    const hue = BUBBLE_COLORS[sim.nextId % BUBBLE_COLORS.length];

    sim.bubbles.push({
      id: sim.nextId++,
      char,
      x,
      y: sim.height + radius + 6,
      radius,
      speed,
      wobblePhase: Math.random() * Math.PI * 2,
      hue,
    });
  }, [grade]);

  const emitBurst = (x: number, y: number, color: string) => {
    const sim = simRef.current;
    for (let i = 0; i < 14; i++) {
      const p = sim.particles[sim.particleCursor];
      sim.particleCursor = (sim.particleCursor + 1) % sim.particles.length;
      const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.25;
      const spd = 75 + Math.random() * 140;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd;
      p.life = 0;
      p.maxLife = 0.32 + Math.random() * 0.18;
      p.size = 3 + Math.random() * 4;
      p.color = color;
    }
  };

  // Reset on runKey or grade change
  useEffect(() => {
    const c = GRADE_CONFIGS[grade];
    const sim = simRef.current;
    sim.bubbles = [];
    sim.particles.forEach((p) => {
      p.active = false;
    });
    sim.spawnTimer = 0;
    sim.popped = 0;
    sim.lives = c.bubbleLives;
    sim.combo = 0;
    sim.score = 0;
    sim.errors = 0;
    sim.startTime = performance.now();
    sim.finished = false;
    sim.missedKeys = {};
    sim.hitKeys = {};
    sim.lastPriorityChar = null;

    setPoppedCount(0);
    setLives(c.bubbleLives);
    setCombo(0);
    setScore(0);
    setErrorCount(0);
    setPriorityChar(null);

    // Pre-spawn two gentle starter bubbles so screen is immediately alive
    spawnBubble();
    if (sim.bubbles[0]) {
      sim.bubbles[0].y = sim.height * 0.72;
      sim.lastPriorityChar = sim.bubbles[0].char;
      setPriorityChar(sim.bubbles[0].char);
    }
  }, [grade, runKey, spawnBubble]);

  // Update GameShell HUD bar
  useEffect(() => {
    onHudUpdate(
      <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm">
        <div className="flex items-center gap-1.5" aria-label={`Vies : ${lives} sur ${cfg.bubbleLives}`}>
          {Array.from({ length: cfg.bubbleLives }).map((_, i) => (
            <Heart
              key={i}
              className={`w-4 h-4 ${
                i < lives
                  ? 'fill-[#FF2A85] text-[#FF2A85] drop-shadow-[0_0_6px_rgba(255,42,133,0.75)]'
                  : 'fill-slate-800 text-slate-700'
              }`}
            />
          ))}
        </div>
        <div className="font-mono tabular-nums">
          <span className="text-slate-400 font-sans mr-1">Bulles</span>
          <strong className="text-white">
            {poppedCount}/{cfg.bubbleTargetCount}
          </strong>
        </div>
        <div className="font-mono tabular-nums">
          <span className="text-slate-400 font-sans mr-1">Score</span>
          <strong className="text-[#00F0FF]">{score}</strong>
        </div>
        {combo >= 2 && (
          <div className="font-mono font-bold text-[#FFB800] tabular-nums">×{combo}</div>
        )}
      </div>
    );
  }, [lives, cfg.bubbleLives, cfg.bubbleTargetCount, poppedCount, score, combo, onHudUpdate]);

  const finishGame = useCallback(
    (won: boolean) => {
      const sim = simRef.current;
      if (sim.finished) return;
      sim.finished = true;
      const durationMs = Math.max(500, performance.now() - sim.startTime);
      const accuracy = calculateAccuracy(sim.popped, sim.errors);
      const cpm = calculateCPM(sim.popped, durationMs);
      const stars = calculateStars(accuracy, cpm, grade, won);
      if (won) soundEngine.playVictory();
      else soundEngine.playDefeat();

      onFinishRef.current({
        won,
        score: sim.score,
        durationMs,
        correctCount: sim.popped,
        errorCount: sim.errors,
        accuracy,
        cpm,
        stars,
        missedKeys: { ...sim.missedKeys },
        hitKeys: { ...sim.hitKeys },
        summaryHeadline: won ? 'Vague de bulles maîtrisée !' : 'Des bulles se sont échappées',
        summaryDetail: won
          ? `Tu as éclaté les ${cfg.bubbleTargetCount} bulles avec ${accuracy}% de précision.`
          : `Tu as éclaté ${sim.popped} bulles sur ${cfg.bubbleTargetCount}. Recommence pour battre ton score !`,
      });
    },
    [grade, cfg.bubbleTargetCount]
  );

  // Key press handler (physical + virtual keyboard)
  const handleCharInput = useCallback(
    (rawChar: string) => {
      if (phaseRef.current !== 'playing') return;
      const sim = simRef.current;
      if (sim.finished) return;

      const pressed = rawChar.toLowerCase();
      // Find the highest (most urgent) matching bubble on screen
      let bestIdx = -1;
      let minY = Infinity;
      for (let i = 0; i < sim.bubbles.length; i++) {
        if (sim.bubbles[i].char.toLowerCase() === pressed && sim.bubbles[i].y < minY) {
          minY = sim.bubbles[i].y;
          bestIdx = i;
        }
      }

      if (bestIdx >= 0) {
        const b = sim.bubbles[bestIdx];
        const bx = b.x * sim.width;
        emitBurst(bx, b.y, b.hue);
        sim.bubbles.splice(bestIdx, 1);

        sim.popped += 1;
        sim.combo += 1;
        sim.score += 100 + Math.min(100, sim.combo * 15);
        sim.hitKeys[pressed] = (sim.hitKeys[pressed] || 0) + 1;

        soundEngine.playPop(sim.combo);
        setFlash({ ids: getKeyIdsForChar(pressed), status: 'correct', nonce: Date.now() });
        setPoppedCount(sim.popped);
        setCombo(sim.combo);
        setScore(sim.score);

        // Immediately spawn a fresh bubble if screen became empty and game continues
        if (sim.popped < cfg.bubbleTargetCount && sim.bubbles.length === 0) {
          spawnBubble();
        }

        if (sim.popped >= cfg.bubbleTargetCount) {
          finishGame(true);
        }
      } else {
        sim.errors += 1;
        sim.combo = 0;
        const expected = sim.lastPriorityChar || pressed;
        sim.missedKeys[expected] = (sim.missedKeys[expected] || 0) + 1;
        soundEngine.playError();
        setFlash({ ids: getKeyIdsForChar(pressed), status: 'error', nonce: Date.now() });
        setCombo(0);
        setErrorCount(sim.errors);
      }
    },
    [cfg.bubbleTargetCount, finishGame, spawnBubble]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.ctrlKey || e.metaKey) return;
      if (['Tab', 'Backspace', "'", '/'].includes(e.key)) {
        if (phaseRef.current === 'playing') e.preventDefault();
      }
      if (phaseRef.current === 'ready' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        simRef.current.startTime = performance.now();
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

  // Canvas 2D simulation & rendering loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));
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

    const loop = (ts: number) => {
      const rawDt = (ts - lastTs) / 1000;
      lastTs = ts;
      const dt = Math.min(rawDt, 0.05);
      const sim = simRef.current;
      const currentPhase = phaseRef.current;

      if (currentPhase === 'playing' && !sim.finished) {
        const remainingToSpawn = cfg.bubbleTargetCount - sim.popped - sim.bubbles.length;
        sim.spawnTimer += dt * 1000;
        const maxOnScreen = grade === 'CE1' ? 3 : grade === 'CE2' ? 4 : 5;
        if (
          remainingToSpawn > 0 &&
          sim.bubbles.length < maxOnScreen &&
          (sim.spawnTimer >= cfg.bubbleSpawnMs || sim.bubbles.length === 0)
        ) {
          sim.spawnTimer = 0;
          spawnBubble();
        }

        // Advance bubbles upward
        for (let i = sim.bubbles.length - 1; i >= 0; i--) {
          const b = sim.bubbles[i];
          b.y -= b.speed * dt;
          b.wobblePhase += dt * 2.4;

          if (b.y + b.radius < 8) {
            sim.bubbles.splice(i, 1);
            sim.lives = Math.max(0, sim.lives - 1);
            sim.errors += 1;
            sim.combo = 0;
            sim.missedKeys[b.char] = (sim.missedKeys[b.char] || 0) + 1;
            soundEngine.playError();
            setLives(sim.lives);
            setCombo(0);
            setErrorCount(sim.errors);
            if (sim.lives <= 0) {
              finishGame(false);
            }
          }
        }

        // Identify the topmost (priority) bubble for keyboard guide
        let topBubble: Bubble | null = null;
        for (const b of sim.bubbles) {
          if (!topBubble || b.y < topBubble.y) topBubble = b;
        }
        const nextPriority = topBubble ? topBubble.char : null;
        if (nextPriority !== sim.lastPriorityChar) {
          sim.lastPriorityChar = nextPriority;
          setPriorityChar(nextPriority);
        }
      }

      // Update pooled particles
      for (const p of sim.particles) {
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
      }

      // Draw 1980s Synthwave midnight neon stage
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const w = sim.width;
        const h = sim.height;

        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#09071C');
        grad.addColorStop(0.55, '#150C34');
        grad.addColorStop(1, '#091633');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Subtle retro horizon synthwave grid lines
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.09)';
        ctx.lineWidth = 1;
        for (let gy = 56; gy < h; gy += 44) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }
        for (let gx = 40; gx < w; gx += 68) {
          ctx.beginPath();
          ctx.moveTo(gx, 26);
          ctx.lineTo(gx, h);
          ctx.stroke();
        }

        // Neon laser danger line at top
        ctx.save();
        ctx.strokeStyle = '#FF2A85';
        ctx.shadowColor = '#FF2A85';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(0, 26);
        ctx.lineTo(w, 26);
        ctx.stroke();
        ctx.restore();
        ctx.setLineDash([]);

        // Soft glowing synth waves
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.16)';
        ctx.lineWidth = 1.5;
        for (let row = 1; row <= 3; row++) {
          ctx.beginPath();
          const baseY = (h / 4) * row;
          for (let x = 0; x <= w; x += 28) {
            const wy = baseY + Math.sin(x * 0.015 + ts * 0.0014 + row) * 6;
            if (x === 0) ctx.moveTo(x, wy);
            else ctx.lineTo(x, wy);
          }
          ctx.stroke();
        }

        // Draw neon bubbles
        let topId = -1;
        let minY = Infinity;
        for (const b of sim.bubbles) {
          if (b.y < minY) {
            minY = b.y;
            topId = b.id;
          }
        }

        for (const b of sim.bubbles) {
          const cx = b.x * w + Math.sin(b.wobblePhase) * 10;
          const cy = b.y;
          const isPriority = b.id === topId;
          const rimColor = isPriority ? '#FFB800' : b.hue;

          // Priority pulsing halo in Easy mode
          if (isPriority && assistModeRef.current === 'facile') {
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, b.radius + 7, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 184, 0, 0.85)';
            ctx.shadowColor = '#FFB800';
            ctx.shadowBlur = 14;
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.restore();
          }

          // Luminous dark-core neon orb
          const bGrad = ctx.createRadialGradient(
            cx - b.radius * 0.25,
            cy - b.radius * 0.3,
            3,
            cx,
            cy,
            b.radius
          );
          bGrad.addColorStop(0, isPriority ? '#452809' : '#1E1A4A');
          bGrad.addColorStop(0.7, isPriority ? '#291707' : '#0E0B26');
          bGrad.addColorStop(1, rimColor);

          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, b.radius, 0, Math.PI * 2);
          ctx.fillStyle = bGrad;
          ctx.shadowColor = rimColor;
          ctx.shadowBlur = isPriority ? 18 : 12;
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = rimColor;
          ctx.stroke();
          ctx.restore();

          // Gloss highlight
          ctx.beginPath();
          ctx.ellipse(
            cx - b.radius * 0.32,
            cy - b.radius * 0.32,
            b.radius * 0.22,
            b.radius * 0.1,
            -Math.PI / 4,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.fill();

          // Crisp neon letter inside bubble
          ctx.fillStyle = isPriority ? '#FEF08A' : '#FFFFFF';
          ctx.font = '700 24px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(b.char.toUpperCase(), cx, cy + 1);
        }

        // Draw glowing pop burst particles
        for (const p of sim.particles) {
          if (!p.active) continue;
          const alpha = 1 - p.life / p.maxLife;
          ctx.save();
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [cfg, grade, spawnBubble, finishGame]);

  return (
    <div className="flex-1 flex flex-col justify-between gap-4">
      {/* Interactive Bubble Stage */}
      <div
        ref={containerRef}
        data-testid="bubble-stage"
        className="relative flex-1 min-h-[280px] sm:min-h-[340px] max-h-[440px] rounded-2xl overflow-hidden border border-cyan-400/35 bg-[#09071C] shadow-[0_0_28px_rgba(0,240,255,0.12)]"
      >
        <canvas ref={canvasRef} className="block w-full h-full" />

        {/* Live accessible target indicator in corner */}
        {phase === 'playing' && priorityChar && (
          <div className="pointer-events-none absolute top-3 left-3 bg-[#100D26]/95 border border-cyan-400/40 rounded-xl px-3 py-1.5 flex items-center gap-2 shadow-[0_0_12px_rgba(0,240,255,0.2)]">
            <span className="text-xs font-medium text-slate-300">Bulle prioritaire</span>
            <span
              data-testid="bubble-priority-char"
              className="font-mono font-bold text-base text-[#FFB800]"
            >
              {priorityChar.toUpperCase()}
            </span>
          </div>
        )}

        {phase === 'playing' && (
          <div className="pointer-events-none absolute top-3 right-3 bg-[#100D26]/95 border border-fuchsia-500/35 rounded-xl px-3 py-1.5 text-xs text-slate-300 tabular-nums">
            Erreurs : <strong className="text-[#FF2A85]">{errorCount}</strong>
          </div>
        )}

        {/* Ready overlay before launch */}
        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#050410]/70 flex items-center justify-center p-4">
            <div className="bg-[#120F29] rounded-2xl border border-cyan-400/45 shadow-[0_0_32px_rgba(0,240,255,0.2)] max-w-md w-full p-6 text-center">
              <h2 className="text-xl font-display font-bold text-white tracking-wide">
                Éclate-Bulles · <span className="text-[#00F0FF]">{cfg.label}</span>
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Des bulles montent depuis le bas de l’écran. Tape la touche correspondante sur ton
                clavier avant qu’elles ne dépassent la ligne laser.
              </p>
              <p className="mt-2 text-xs text-slate-400">
                Objectif : {cfg.bubbleTargetCount} bulles · {cfg.bubbleLives} vies
              </p>
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  simRef.current.startTime = performance.now();
                  onStart();
                }}
                className="mt-5 px-6 py-2.5 rounded-xl bg-[#00F0FF] hover:bg-cyan-300 text-slate-950 font-bold text-sm shadow-[0_0_20px_rgba(0,240,255,0.45)] transition-all"
              >
                Démarrer la vague
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tactile AZERTY Keyboard */}
      <AzertyKeyboard
        assistMode={assistMode}
        targetChar={phase === 'playing' ? priorityChar : null}
        flash={flash}
        onVirtualKeyPress={handleCharInput}
        onChangeAssistMode={onChangeAssistMode}
      />
    </div>
  );
};
