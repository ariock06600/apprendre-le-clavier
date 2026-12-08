import React, { useMemo, useState } from 'react';
import { ArrowLeft, Download, Star, Trash2 } from 'lucide-react';
import { GAMES_META, GRADE_CONFIGS, GRADE_ORDER, getGameMeta } from '../data/curriculum';
import type { GameId, GradeLevel, SessionRecord } from '../types';
import {
  aggregatePerformanceReport,
  formatDurationMs,
  formatDurationShort,
} from '../utils/gameLogic';
import { exportSessionsToCSV } from '../utils/storage';
import { AzertyKeyboard } from './AzertyKeyboard';

interface PerformanceReportProps {
  sessions: SessionRecord[];
  initialGrade: GradeLevel;
  onBack: () => void;
  onClearHistory: () => void;
  onLaunchGame: (gameId: GameId, grade: GradeLevel) => void;
}

export const PerformanceReport: React.FC<PerformanceReportProps> = ({
  sessions,
  initialGrade,
  onBack,
  onClearHistory,
  onLaunchGame,
}) => {
  const [gradeFilter, setGradeFilter] = useState<GradeLevel | 'ALL'>('ALL');
  const [gameFilter, setGameFilter] = useState<GameId | 'ALL'>('ALL');
  const [confirmClear, setConfirmClear] = useState(false);

  const report = useMemo(
    () => aggregatePerformanceReport(sessions, gradeFilter, gameFilter),
    [sessions, gradeFilter, gameFilter]
  );

  const filteredSessions = useMemo(() => {
    return sessions
      .filter((s) => (gradeFilter === 'ALL' ? true : s.grade === gradeFilter))
      .filter((s) => (gameFilter === 'ALL' ? true : s.gameId === gameFilter))
      .slice()
      .reverse();
  }, [sessions, gradeFilter, gameFilter]);

  const handleExportCSV = () => {
    const csv = exportSessionsToCSV(filteredSessions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rapport-claviecole-${gradeFilter.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen retro-grid-bg text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="bg-[#0B091D]/95 border-b border-fuchsia-500/30 shadow-[0_4px_24px_rgba(255,42,133,0.12)] px-4 sm:px-8 py-3.5">
        <div className="max-w-[1160px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171336] hover:bg-[#231D4E] border border-cyan-400/30 text-cyan-200 text-xs font-semibold transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retour aux jeux</span>
            </button>
            <h1 className="font-display font-bold text-lg neon-text-cyan">
              Rapports de performance
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {filteredSessions.length > 0 && (
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-cyan-400/40 bg-[#14112C] hover:bg-[#1E1A42] text-cyan-200 text-xs font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Exporter CSV
              </button>
            )}

            {sessions.length > 0 && (
              confirmClear ? (
                <div className="flex items-center gap-1.5 bg-fuchsia-950/80 border border-pink-500/50 rounded-xl px-2.5 py-1">
                  <span className="text-xs text-pink-200 font-medium">Effacer tout ?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearHistory();
                      setConfirmClear(false);
                    }}
                    className="px-2 py-1 rounded-md bg-[#FF2A85] text-white text-xs font-semibold hover:bg-pink-500"
                  >
                    Confirmer
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-2 py-1 rounded-md text-slate-300 text-xs font-medium hover:text-white"
                  >
                    Annuler
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-500/35 bg-[#14112C] hover:bg-fuchsia-950/60 hover:text-pink-300 hover:border-pink-500/40 text-slate-300 text-xs font-medium transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Réinitialiser
                </button>
              )
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-8 py-6 flex flex-col gap-6">
        {/* Filters Bar */}
        <section className="neon-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-400 mr-1">Niveau :</span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0A081A] rounded-lg border border-indigo-500/30">
              <button
                type="button"
                onClick={() => setGradeFilter('ALL')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                  gradeFilter === 'ALL'
                    ? 'bg-[#00F0FF] text-slate-950 shadow-[0_0_10px_rgba(0,240,255,0.45)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Tous
              </button>
              {GRADE_ORDER.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGradeFilter(g)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    gradeFilter === g
                      ? 'bg-[#00F0FF] text-slate-950 shadow-[0_0_10px_rgba(0,240,255,0.45)]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {GRADE_CONFIGS[g].label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-400 mr-1">Jeu :</span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0A081A] rounded-lg border border-indigo-500/30">
              <button
                type="button"
                onClick={() => setGameFilter('ALL')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                  gameFilter === 'ALL'
                    ? 'bg-[#FF2A85] text-white shadow-[0_0_10px_rgba(255,42,133,0.45)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Tous
              </button>
              {GAMES_META.map((gm) => (
                <button
                  key={gm.id}
                  type="button"
                  onClick={() => setGameFilter(gm.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    gameFilter === gm.id
                      ? 'bg-[#FF2A85] text-white shadow-[0_0_10px_rgba(255,42,133,0.45)]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {gm.title}
                </button>
              ))}
            </div>
          </div>
        </section>

        {report.totalSessions === 0 ? (
          <section className="neon-card rounded-2xl p-10 text-center">
            <h2 className="text-xl font-display font-bold text-white">
              Aucune partie enregistrée pour cette sélection
            </h2>
            <p className="mt-2 text-sm text-slate-300 max-w-md mx-auto">
              Termine une première partie dans l’un des 5 jeux pour suivre ta vitesse de frappe, ta
              précision par touche AZERTY et tes records personnels.
            </p>
            <button
              type="button"
              onClick={() => onLaunchGame('alphabet', initialGrade)}
              className="mt-5 px-5 py-2.5 rounded-xl bg-[#FF2A85] hover:bg-pink-500 text-white text-sm font-bold transition-colors shadow-[0_0_18px_rgba(255,42,133,0.45)]"
            >
              Lancer un premier chrono ({GRADE_CONFIGS[initialGrade].label})
            </button>
          </section>
        ) : (
          <>
            {/* 4-Column KPI Summary Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="neon-card rounded-2xl p-4">
                <div className="text-xs font-medium text-slate-400">Parties terminées</div>
                <div className="mt-1 text-2xl font-mono font-bold text-white tabular-nums">
                  {report.totalSessions}
                </div>
                <div className="mt-1 text-xs text-slate-400 tabular-nums">
                  Réussite : {report.winRate}% · Temps : {formatDurationShort(report.totalDurationMs)}
                </div>
              </div>

              <div className="neon-card rounded-2xl p-4">
                <div className="text-xs font-medium text-slate-400">Précision moyenne</div>
                <div className="mt-1 text-2xl font-mono font-bold neon-text-emerald tabular-nums">
                  {report.avgAccuracy}%
                </div>
                <div className="mt-1 text-xs text-slate-400 tabular-nums">
                  {report.totalKeystrokes} frappes · {report.totalErrors} erreur(s)
                </div>
              </div>

              <div className="neon-card rounded-2xl p-4">
                <div className="text-xs font-medium text-slate-400">Vitesse moyenne / pointe</div>
                <div className="mt-1 text-2xl font-mono font-bold neon-text-cyan tabular-nums">
                  {report.avgCPM}{' '}
                  <span className="text-xs font-sans font-normal text-slate-400">f/min</span>
                </div>
                <div className="mt-1 text-xs text-slate-400 tabular-nums">
                  Record : {report.bestCPM} frappes/min
                </div>
              </div>

              <div className="neon-card rounded-2xl p-4">
                <div className="text-xs font-medium text-slate-400">Record Alphabet A → Z</div>
                <div className="mt-1 text-2xl font-mono font-bold neon-text-pink tabular-nums">
                  {report.bestAlphabetMs !== null ? formatDurationMs(report.bestAlphabetMs) : '--'}
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  Chrono en millisecondes
                </div>
              </div>
            </section>

            {/* Progression Chart + Weakest Keys */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* SVG Progression Chart */}
              <div className="lg:col-span-8 neon-card rounded-2xl p-5">
                <div className="flex items-baseline justify-between mb-3">
                  <h2 className="text-base font-display font-bold text-white">
                    Courbe de précision (dernières parties)
                  </h2>
                  <span className="text-xs text-slate-400">Précision (%) par session</span>
                </div>

                <svg viewBox="0 0 560 175" className="w-full h-44" role="img" aria-label="Courbe de progression de précision">
                  {/* Horizontal gridlines */}
                  {[0, 25, 50, 75, 100].map((val) => {
                    const y = 145 - (val / 100) * 120;
                    return (
                      <g key={val}>
                        <line x1="36" y1={y} x2="544" y2={y} stroke="#2E2659" strokeWidth="1" />
                        <text x="30" y={y + 4} textAnchor="end" fontSize="10" fill="#94A3B8" fontFamily="JetBrains Mono, monospace">
                          {val}%
                        </text>
                      </g>
                    );
                  })}

                  {report.trend.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#00F0FF"
                      strokeWidth="2.8"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={report.trend
                        .map((pt, i) => {
                          const x =
                            48 + (i / Math.max(1, report.trend.length - 1)) * (532 - 48);
                          const y = 145 - (pt.accuracy / 100) * 120;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    />
                  )}

                  {report.trend.map((pt, i) => {
                    const x =
                      report.trend.length === 1
                        ? 290
                        : 48 + (i / Math.max(1, report.trend.length - 1)) * (532 - 48);
                    const y = 145 - (pt.accuracy / 100) * 120;
                    return (
                      <g key={pt.index}>
                        <circle cx={x} cy={y} r="5" fill="#0B091D" stroke="#FF2A85" strokeWidth="2.5" />
                        <text
                          x={x}
                          y="165"
                          textAnchor="middle"
                          fontSize="10"
                          fill="#94A3B8"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {pt.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Weakest Keys Summary */}
              <div className="lg:col-span-4 neon-card rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <h2 className="text-base font-display font-bold text-white">
                    Touches à consolider
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Touches les plus souvent manquées sur cette sélection.
                  </p>

                  {report.weakestKeys.length === 0 ? (
                    <p className="mt-6 text-sm text-[#00FF9D] font-medium">
                      Aucune erreur enregistrée : toutes les touches frappées sont maîtrisées !
                    </p>
                  ) : (
                    <ul className="mt-4 flex flex-col gap-2">
                      {report.weakestKeys.map((wk) => (
                        <li
                          key={wk.keyId}
                          className="flex items-center justify-between text-sm py-1.5 border-b border-indigo-500/20 last:border-0"
                        >
                          <span className="font-mono font-bold text-white">
                            Touche {wk.keyLabel}
                          </span>
                          <span className="font-mono text-xs text-[#FF2A85] tabular-nums">
                            {wk.misses} erreur(s) · {wk.errorRate}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>

            {/* AZERTY Key Accuracy Heatmap */}
            <section className="neon-card rounded-2xl p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-display font-bold text-white">
                    Carte de maîtrise du clavier AZERTY
                  </h2>
                  <p className="text-xs text-slate-400">
                    Vert néon : sans erreur · Or : quelques hésitations · Rose néon : touche à retravailler
                  </p>
                </div>
              </div>
              <AzertyKeyboard
                assistMode="facile"
                heatmap={report.keyHeatmap}
                compact
                forceVisible
              />
            </section>

            {/* Detailed Session History Table */}
            <section className="neon-card rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-indigo-500/20 flex items-baseline justify-between">
                <h2 className="text-base font-display font-bold text-white">
                  Historique détaillé des sessions
                </h2>
                <span className="text-xs text-slate-400 tabular-nums">
                  {filteredSessions.length} session(s)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-indigo-500/25 bg-[#0A081A] text-xs font-semibold text-cyan-300">
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Jeu</th>
                      <th className="py-2.5 px-4">Niveau</th>
                      <th className="py-2.5 px-4">Clavier</th>
                      <th className="py-2.5 px-4 text-right">Précision</th>
                      <th className="py-2.5 px-4 text-right">Vitesse</th>
                      <th className="py-2.5 px-4 text-right">Chrono</th>
                      <th className="py-2.5 px-4 text-right">Étoiles</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-indigo-500/15">
                    {filteredSessions.slice(0, 30).map((s) => {
                      const gm = getGameMeta(s.gameId);
                      return (
                        <tr key={s.id} className="hover:bg-[#1A163A]/60">
                          <td className="py-2.5 px-4 text-xs text-slate-400 whitespace-nowrap tabular-nums">
                            {new Date(s.timestamp).toLocaleDateString('fr-FR', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td
                            className="py-2.5 px-4 font-semibold whitespace-nowrap"
                            style={{ color: gm.accentHex }}
                          >
                            {gm.title}
                          </td>
                          <td className="py-2.5 px-4 text-xs font-semibold text-slate-200">
                            {GRADE_CONFIGS[s.grade].label}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-300 capitalize">
                            {s.assistMode}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#00FF9D]">
                            {s.accuracy}%
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-cyan-200">
                            {s.cpm} f/m
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-200">
                            {formatDurationMs(s.durationMs)}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="flex items-center justify-end gap-0.5">
                              {[1, 2, 3].map((n) => (
                                <Star
                                  key={n}
                                  className={`w-3.5 h-3.5 ${
                                    n <= s.stars
                                      ? 'fill-[#FFB800] text-[#FFB800]'
                                      : 'fill-slate-800 text-slate-700'
                                  }`}
                                />
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
};
