import React from 'react';
import {
  ArrowLeft,
  BarChart3,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  ArrowRight,
} from 'lucide-react';
import { GRADE_CONFIGS, GRADE_ORDER, getGameMeta } from '../data/curriculum';
import { formatDurationMs } from '../utils/gameLogic';
import type { AssistMode, GameId, GamePhase, GameRunResult, GradeLevel } from '../types';

interface GameShellProps {
  gameId: GameId;
  grade: GradeLevel;
  assistMode: AssistMode;
  phase: GamePhase;
  muted: boolean;
  hudSlot: React.ReactNode;
  result: GameRunResult | null;
  onExitToHub: () => void;
  onOpenReports: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onChangeAssistMode: (mode: AssistMode) => void;
  onChangeGrade: (grade: GradeLevel) => void;
  children: React.ReactNode;
}

const ASSIST_OPTIONS: Array<{ id: AssistMode; label: string; title: string }> = [
  { id: 'facile', label: 'Facile', title: 'Clavier affiché avec touches illuminées' },
  { id: 'intermediaire', label: 'Interm.', title: 'Clavier affiché, indice après 4s' },
  { id: 'expert', label: 'Expert', title: 'Clavier masqué (vitesse et précision)' },
];

export const GameShell: React.FC<GameShellProps> = ({
  gameId,
  grade,
  assistMode,
  phase,
  muted,
  hudSlot,
  result,
  onExitToHub,
  onOpenReports,
  onToggleMute,
  onTogglePause,
  onRestart,
  onChangeAssistMode,
  onChangeGrade,
  children,
}) => {
  const meta = getGameMeta(gameId);
  const gradeIdx = GRADE_ORDER.indexOf(grade);
  const nextGrade = gradeIdx >= 0 && gradeIdx < GRADE_ORDER.length - 1 ? GRADE_ORDER[gradeIdx + 1] : null;

  const topMissedKeys = result
    ? Object.entries(result.missedKeys)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
    : [];

  return (
    <div className="min-h-screen flex flex-col retro-grid-bg text-slate-100">
      {/* Compact single-row 80s Neon Game Shell HUD Bar */}
      <div className="sticky top-0 z-30 bg-[#0B091D]/95 border-b border-fuchsia-500/30 shadow-[0_4px_24px_rgba(255,42,133,0.12)] px-3 sm:px-6 py-2.5">
        <div className="max-w-[1160px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Left: Return + Active Game & Grade */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onExitToHub();
              }}
              aria-label="Retour à l'accueil"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 bg-[#171336] hover:bg-[#231D4E] border border-cyan-400/30 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Accueil</span>
            </button>

            <div className="flex items-baseline gap-2 min-w-0">
              <span
                className="font-display font-bold text-sm sm:text-base truncate"
                style={{ color: meta.accentHex, textShadow: `0 0 12px ${meta.accentHex}66` }}
              >
                {meta.title}
              </span>
              <span className="text-fuchsia-500/60" aria-hidden="true">
                ·
              </span>
              <span className="text-xs font-semibold text-slate-300 whitespace-nowrap shrink-0">
                {GRADE_CONFIGS[grade].label}
              </span>
            </div>
          </div>

          {/* Center: Live Game-specific HUD */}
          <div className="flex items-center gap-4 sm:gap-6 order-3 lg:order-2 w-full lg:w-auto justify-center border-t border-indigo-500/20 pt-2 lg:border-0 lg:pt-0">
            {hudSlot}
          </div>

          {/* Right: Assist Mode Segmented Toggle + Utility Controls */}
          <div className="flex items-center gap-2 order-2 lg:order-3 shrink-0">
            <div
              role="group"
              aria-label="Mode d'assistance clavier"
              className="flex items-center bg-[#14112C] p-0.5 rounded-lg border border-indigo-500/35"
            >
              {ASSIST_OPTIONS.map((opt) => {
                const active = assistMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    tabIndex={-1}
                    title={opt.title}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onChangeAssistMode(opt.id);
                    }}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#00F0FF] text-slate-950 shadow-[0_0_12px_rgba(0,240,255,0.5)]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Activer le son' : 'Couper le son'}
              title={muted ? 'Activer le son' : 'Couper le son'}
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-indigo-500/35 bg-[#14112C] text-slate-300 hover:text-cyan-300 hover:border-cyan-400/50 transition-colors shrink-0"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              disabled={phase === 'victory' || phase === 'gameover'}
              aria-label={phase === 'paused' ? 'Reprendre la partie' : 'Mettre en pause'}
              title={phase === 'paused' ? 'Reprendre' : 'Pause (Échap)'}
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-indigo-500/35 bg-[#14112C] text-slate-300 hover:text-cyan-300 hover:border-cyan-400/50 disabled:opacity-40 transition-colors shrink-0"
            >
              {phase === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              aria-label="Recommencer la partie"
              title="Recommencer"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-indigo-500/35 bg-[#14112C] text-slate-300 hover:text-fuchsia-300 hover:border-fuchsia-400/50 transition-colors shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Playfield + Docked AZERTY Keyboard */}
      <main className="flex-1 flex flex-col justify-between max-w-[1160px] w-full mx-auto px-3 sm:px-6 py-4 gap-4">
        {children}
      </main>

      {/* Pause Modal */}
      {phase === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
          className="fixed inset-0 z-50 bg-[#050410]/80 flex items-center justify-center p-4"
        >
          <div className="bg-[#120F29] rounded-2xl border border-cyan-400/45 shadow-[0_0_40px_rgba(0,240,255,0.2)] max-w-md w-full p-6 text-center">
            <h2 id="pause-title" className="text-2xl font-display font-bold neon-text-cyan">
              Partie en pause
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              {meta.title} · Niveau {GRADE_CONFIGS[grade].label}
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full py-2.5 px-4 rounded-xl bg-[#00F0FF] hover:bg-cyan-300 text-slate-950 font-bold text-sm transition-colors shadow-[0_0_16px_rgba(0,240,255,0.45)]"
              >
                Reprendre la partie
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1C1740] hover:bg-[#272057] border border-fuchsia-500/35 text-slate-100 font-semibold text-sm transition-colors"
              >
                Recommencer
              </button>
              <button
                type="button"
                onClick={onExitToHub}
                className="w-full py-2 px-4 rounded-xl text-slate-400 hover:text-white font-medium text-sm transition-colors"
              >
                Retour au choix des jeux
              </button>
            </div>
          </div>
        </div>
      )}

      {/* End-of-Run Performance Report Modal (Victory or Game Over) */}
      {(phase === 'victory' || phase === 'gameover') && result && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="result-title"
          data-testid="run-result-modal"
          className="fixed inset-0 z-50 bg-[#050410]/85 flex items-center justify-center p-4"
        >
          <div className="bg-[#120F29] rounded-2xl border border-fuchsia-500/45 shadow-[0_0_48px_rgba(255,42,133,0.25)] max-w-lg w-full p-6 sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-cyan-300">
                  Bilan de performance · {meta.title} · {GRADE_CONFIGS[grade].label}
                </p>
                <h2
                  id="result-title"
                  className={`mt-1 text-2xl font-display font-extrabold ${
                    result.won ? 'neon-text-emerald' : 'neon-text-pink'
                  }`}
                >
                  {result.summaryHeadline}
                </h2>
                <p className="mt-1 text-sm text-slate-300">{result.summaryDetail}</p>
              </div>

              {/* 3-Star Mastery Rating */}
              <div className="flex items-center gap-1 shrink-0" aria-label={`${result.stars} étoiles sur 3`}>
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`w-6 h-6 ${
                      n <= result.stars
                        ? 'fill-[#FFB800] text-[#FFB800] drop-shadow-[0_0_8px_rgba(255,184,0,0.8)]'
                        : 'fill-slate-800 text-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>

            {result.extra?.isNewRecord && (
              <div className="mt-3 px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-400/50 text-xs font-semibold text-amber-200">
                Nouveau record personnel enregistré pour le niveau {GRADE_CONFIGS[grade].label} !
              </div>
            )}

            {/* 4 Key Performance Tiles */}
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#0A081A] border border-indigo-500/30 p-3">
                <div className="text-xs text-slate-400">Précision</div>
                <div className="mt-0.5 text-xl font-mono font-bold text-[#00FF9D] tabular-nums">
                  {result.accuracy}%
                </div>
              </div>
              <div className="rounded-xl bg-[#0A081A] border border-indigo-500/30 p-3">
                <div className="text-xs text-slate-400">Vitesse</div>
                <div className="mt-0.5 text-xl font-mono font-bold text-[#00F0FF] tabular-nums">
                  {result.cpm} <span className="text-xs font-sans font-normal text-slate-400">f/min</span>
                </div>
              </div>
              <div className="rounded-xl bg-[#0A081A] border border-indigo-500/30 p-3">
                <div className="text-xs text-slate-400">Chrono</div>
                <div className="mt-0.5 text-lg font-mono font-bold text-white tabular-nums">
                  {formatDurationMs(result.durationMs)}
                </div>
              </div>
              <div className="rounded-xl bg-[#0A081A] border border-indigo-500/30 p-3">
                <div className="text-xs text-slate-400">Erreurs</div>
                <div
                  className={`mt-0.5 text-xl font-mono font-bold tabular-nums ${
                    result.errorCount === 0 ? 'text-[#00FF9D]' : 'text-[#FF2A85]'
                  }`}
                >
                  {result.errorCount}
                </div>
              </div>
            </div>

            {/* Keys to Practice Breakdown */}
            <div className="mt-4 pt-4 border-t border-indigo-500/20">
              <div className="text-xs font-semibold text-slate-300 mb-2">
                Analyse des touches
              </div>
              {topMissedKeys.length === 0 ? (
                <p className="text-sm text-[#00FF9D] font-medium">
                  Frappe exemplaire : aucune touche manquée sur cette partie.
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                  <span className="text-slate-400">Touches à travailler :</span>
                  {topMissedKeys.map(([char, count]) => (
                    <span
                      key={char}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-fuchsia-500/20 border border-pink-400/50 font-mono font-bold text-pink-200"
                    >
                      <span>{char === ' ' ? 'Espace' : char.toUpperCase()}</span>
                      <span className="text-[11px] font-normal text-pink-300 tabular-nums">
                        ×{count}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onExitToHub}
                  className="px-3.5 py-2 rounded-xl border border-indigo-500/35 bg-[#171336] hover:bg-[#221C4D] text-slate-200 text-sm font-medium transition-colors"
                >
                  Accueil
                </button>
                <button
                  type="button"
                  onClick={onOpenReports}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-cyan-400/35 bg-[#171336] hover:bg-[#221C4D] text-cyan-200 text-sm font-medium transition-colors"
                >
                  <BarChart3 className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                  Rapport complet
                </button>
              </div>

              <div className="flex items-center gap-2">
                {result.won && nextGrade && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeGrade(nextGrade);
                      onRestart();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00FF9D] hover:bg-emerald-300 text-slate-950 text-sm font-bold transition-colors shadow-[0_0_16px_rgba(0,255,157,0.4)]"
                  >
                    <span>Passer en {GRADE_CONFIGS[nextGrade].label}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  data-start="true"
                  onClick={onRestart}
                  className="px-4 py-2 rounded-xl bg-[#FF2A85] hover:bg-pink-500 text-white text-sm font-bold transition-colors shadow-[0_0_18px_rgba(255,42,133,0.45)]"
                >
                  Rejouer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
