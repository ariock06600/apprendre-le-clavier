import React from 'react';
import {
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  Keyboard,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  GAMES_META,
  GRADE_CONFIGS,
  GRADE_ORDER,
  getAllInvariableWordsCount,
} from '../data/curriculum';
import type { AssistMode, GameId, GradeLevel, SessionRecord } from '../types';
import { formatDurationMs } from '../utils/gameLogic';
import { getBestAlphabetTimeMs, getBestScoreForGame } from '../utils/storage';

interface HubScreenProps {
  grade: GradeLevel;
  assistMode: AssistMode;
  muted: boolean;
  sessions: SessionRecord[];
  onSelectGrade: (grade: GradeLevel) => void;
  onSelectAssistMode: (mode: AssistMode) => void;
  onToggleMute: () => void;
  onLaunchGame: (gameId: GameId) => void;
  onOpenReports: () => void;
}

const GameIllustration: React.FC<{ gameId: GameId; surfaceTint: string; accentHex: string }> = ({
  gameId,
  surfaceTint,
  accentHex,
}) => {
  const svgContent = (() => {
    switch (gameId) {
      case 'bulles':
        return (
          <svg viewBox="0 0 180 68" className="h-[68px] w-auto max-w-full" aria-hidden="true">
            <line x1="6" y1="11" x2="174" y2="11" stroke="#FF2A85" strokeWidth="1.6" strokeDasharray="5 4" />
            <circle cx="42" cy="43" r="16" fill="#0B1F3A" stroke="#00F0FF" strokeWidth="2.2" />
            <text x="42" y="48" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="14" fill="#E0F2FE">E</text>
            <circle cx="92" cy="31" r="18" fill="#2A1A05" stroke="#FFB800" strokeWidth="2.6" />
            <text x="92" y="36" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="15" fill="#FEF08A">A</text>
            <circle cx="142" cy="46" r="14" fill="#1F0B2E" stroke="#E879F9" strokeWidth="2.1" />
            <text x="142" y="51" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="13" fill="#FAE8FF">R</text>
          </svg>
        );
      case 'course':
        return (
          <svg viewBox="0 0 220 68" className="h-[68px] w-auto max-w-full" aria-hidden="true">
            <rect x="0" y="10" width="220" height="48" rx="6" fill="#120E29" stroke="#FF2A85" strokeWidth="1.2" />
            <line x1="8" y1="34" x2="212" y2="34" stroke="#00F0FF" strokeWidth="2" strokeDasharray="10 10" opacity="0.65" />
            <rect x="192" y="10" width="10" height="48" fill="#F8FAFC" />
            <rect x="192" y="10" width="5" height="12" fill="#090718" />
            <rect x="197" y="22" width="5" height="12" fill="#090718" />
            <rect x="192" y="34" width="5" height="12" fill="#090718" />
            <rect x="197" y="46" width="5" height="12" fill="#090718" />
            <rect x="54" y="15" width="34" height="14" rx="5" fill="#6366F1" stroke="#A5B4FC" strokeWidth="1" />
            <polygon points="94,43 76,47 94,51" fill="#FF2A85" />
            <rect x="94" y="40" width="38" height="15" rx="5" fill="#00F0FF" />
            <rect x="98" y="46" width="30" height="3" fill="#FFB800" />
          </svg>
        );
      case 'labyrinthe':
        return (
          <svg viewBox="0 0 180 68" className="h-[68px] w-auto max-w-full" aria-hidden="true">
            <rect x="16" y="7" width="148" height="54" rx="6" fill="#061513" stroke="#00FF9D" strokeWidth="2.2" />
            <path d="M53 7 V43 M90 25 V61 M127 7 V41 M53 43 H90" stroke="#00FF9D" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            <circle cx="35" cy="24" r="8" fill="#00F0FF" stroke="#FFFFFF" strokeWidth="1.2" />
            <circle cx="32.5" cy="22.5" r="1.4" fill="#070614" />
            <circle cx="37.5" cy="22.5" r="1.4" fill="#070614" />
            <path d="M141 53 V33 L154 38 L141 43" fill="#FFB800" stroke="#FEF08A" strokeWidth="1.4" />
          </svg>
        );
      case 'pendu':
        return (
          <svg viewBox="0 0 220 68" className="h-[68px] w-auto max-w-full" aria-hidden="true">
            <path d="M22 58 H66 M36 58 V12 H76 V21" stroke="#C084FC" strokeWidth="3" strokeLinecap="round" fill="none" />
            <rect x="64" y="21" width="24" height="18" rx="4" fill="#170E2E" stroke="#E879F9" strokeWidth="2.2" />
            <circle cx="72" cy="29" r="1.8" fill="#00F0FF" />
            <circle cx="80" cy="29" r="1.8" fill="#00F0FF" />
            <rect x="108" y="24" width="18" height="22" rx="4" fill="#170E2E" stroke="#00FF9D" strokeWidth="1.8" />
            <text x="117" y="39" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="12" fill="#00FF9D">C</text>
            <rect x="131" y="24" width="18" height="22" rx="4" fill="#170E2E" stroke="#00FF9D" strokeWidth="1.8" />
            <text x="140" y="39" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="12" fill="#00FF9D">L</text>
            <rect x="154" y="24" width="18" height="22" rx="4" fill="#120B24" stroke="#6D28D9" strokeWidth="1.6" />
            <rect x="177" y="24" width="18" height="22" rx="4" fill="#120B24" stroke="#6D28D9" strokeWidth="1.6" />
          </svg>
        );
      case 'alphabet':
        return (
          <svg viewBox="0 0 220 68" className="h-[68px] w-auto max-w-full" aria-hidden="true">
            <rect x="34" y="9" width="152" height="23" rx="6" fill="#090616" stroke="#FF2A85" strokeWidth="1.4" />
            <text x="110" y="25" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="13" fill="#FF2A85">08.412 s</text>
            {['A', 'B', 'C', 'D', 'E', 'F'].map((l, i) => (
              <g key={l} transform={`translate(${26 + i * 28}, 40)`}>
                <rect
                  width="23"
                  height="21"
                  rx="4"
                  fill={i < 2 ? '#052E23' : i === 2 ? '#FFB800' : '#171230'}
                  stroke={i < 2 ? '#00FF9D' : i === 2 ? '#FEF08A' : '#6366F1'}
                  strokeWidth="1.5"
                />
                <text
                  x="11.5"
                  y="14.5"
                  textAnchor="middle"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                  fontSize="11"
                  fill={i === 2 ? '#090616' : i < 2 ? '#00FF9D' : '#E2E8F0'}
                >
                  {l}
                </text>
              </g>
            ))}
          </svg>
        );
    }
  })();

  return (
    <div
      className="w-full h-[76px] rounded-xl flex items-center justify-center px-3 overflow-hidden border"
      style={{
        backgroundColor: surfaceTint,
        borderColor: `${accentHex}38`,
        boxShadow: `inset 0 0 24px ${accentHex}18`,
      }}
    >
      {svgContent}
    </div>
  );
};

export const HubScreen: React.FC<HubScreenProps> = ({
  grade,
  assistMode,
  muted,
  sessions,
  onSelectGrade,
  onSelectAssistMode,
  onToggleMute,
  onLaunchGame,
  onOpenReports,
}) => {
  const gradeCfg = GRADE_CONFIGS[grade];
  const gradeSessions = sessions.filter((s) => s.grade === grade);
  const totalInvariables = getAllInvariableWordsCount();

  return (
    <div className="min-h-screen retro-grid-bg text-slate-100 flex flex-col">
      {/* 1980s Synthwave Top Bar */}
      <header className="bg-[#0B091D]/95 border-b border-fuchsia-500/30 shadow-[0_4px_24px_rgba(255,42,133,0.12)] px-4 sm:px-8 py-3.5">
        <div className="max-w-[1160px] mx-auto flex items-center justify-between gap-6">
          {/* Neon Synthwave Keycap Emblem */}
          <div className="flex items-center gap-3 shrink-0">
            <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="neon80Key" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FF2A85" />
                  <stop offset="100%" stopColor="#00F0FF" />
                </linearGradient>
              </defs>
              <rect x="2" y="3" width="32" height="30" rx="8" fill="#4C1D95" />
              <rect x="2" y="1" width="32" height="28" rx="8" fill="#120E2B" stroke="url(#neon80Key)" strokeWidth="2" />
              <text
                x="18"
                y="19.5"
                textAnchor="middle"
                fontFamily="Orbitron, monospace"
                fontWeight="800"
                fontSize="12"
                fill="#00F0FF"
              >
                AZ
              </text>
            </svg>
            <span className="font-display font-extrabold text-lg tracking-wider text-white whitespace-nowrap drop-shadow-[0_0_10px_rgba(0,240,255,0.45)]">
              Clavi<span className="text-[#FF2A85]">École</span>
            </span>
          </div>

          {/* Quiet center metadata */}
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 whitespace-nowrap">
            <span className="text-cyan-300/90">Clavier AZERTY</span>
            <span aria-hidden="true" className="text-fuchsia-500/60">·</span>
            <span>Du CE1 à la 6ème</span>
            <span aria-hidden="true" className="text-fuchsia-500/60">·</span>
            <span>{totalInvariables} mots invariables</span>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Activer le son' : 'Couper le son'}
              className="w-9 h-9 inline-flex items-center justify-center rounded-xl border border-indigo-500/40 bg-[#14112C] hover:border-cyan-400/60 text-slate-300 hover:text-cyan-300 transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onOpenReports}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FF2A85] hover:bg-pink-500 text-white text-xs sm:text-sm font-bold transition-colors shadow-[0_0_18px_rgba(255,42,133,0.45)] whitespace-nowrap shrink-0"
            >
              <BarChart3 className="w-4 h-4" aria-hidden="true" />
              <span>Rapports</span>
              {sessions.length > 0 && (
                <span className="font-mono text-pink-100 tabular-nums">({sessions.length})</span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-8 py-5 flex flex-col gap-5">
        {/* Hero & Level / Keyboard Difficulty Selector */}
        <section className="neon-card rounded-2xl p-4 sm:p-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5">
              <h1 className="text-2xl sm:text-[26px] font-display font-extrabold tracking-tight text-white leading-tight">
                Apprendre le clavier <span className="neon-text-cyan">AZERTY</span> pas à pas
              </h1>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                {gradeCfg.summary}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
                <span className="text-cyan-300">Classe : {gradeCfg.label} ({gradeCfg.ageRange})</span>
                <span aria-hidden="true" className="text-fuchsia-500/60">·</span>
                <span>Cible : {gradeCfg.targetCPM} frappes/min</span>
                <span aria-hidden="true" className="text-fuchsia-500/60">·</span>
                <span>Précision : {gradeCfg.targetAccuracy}%</span>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col gap-4">
              {/* Grade Level Selector (CE1 -> 6ème) */}
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">
                  Niveau scolaire (progression CE1 à 6ème)
                </div>
                <div
                  role="group"
                  aria-label="Choisir le niveau scolaire"
                  className="grid grid-cols-5 gap-1.5 p-1 bg-[#0A081A] rounded-xl border border-indigo-500/35"
                >
                  {GRADE_ORDER.map((g) => {
                    const active = grade === g;
                    const cfg = GRADE_CONFIGS[g];
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => onSelectGrade(g)}
                        aria-pressed={active}
                        className={`py-2 px-2 rounded-lg text-xs sm:text-sm font-display font-bold transition-all whitespace-nowrap ${
                          active
                            ? 'bg-[#00F0FF] text-slate-950 shadow-[0_0_16px_rgba(0,240,255,0.55)]'
                            : 'text-slate-400 hover:text-white hover:bg-[#191538]'
                        }`}
                      >
                        {cfg.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Keyboard Visibility / Assist Mode Selector */}
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">
                  Affichage du clavier virtuel
                </div>
                <div
                  role="group"
                  aria-label="Mode d'assistance clavier"
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                >
                  {(
                    [
                      {
                        id: 'facile',
                        label: 'Facile · Clavier guidé',
                        desc: 'Touches illuminées',
                        Icon: Keyboard,
                      },
                      {
                        id: 'intermediaire',
                        label: 'Intermédiaire',
                        desc: 'Indice visuel après 4 s',
                        Icon: Eye,
                      },
                      {
                        id: 'expert',
                        label: 'Expert · À l’aveugle',
                        desc: 'Clavier masqué',
                        Icon: EyeOff,
                      },
                    ] as const
                  ).map(({ id, label, desc, Icon }) => {
                    const active = assistMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectAssistMode(id)}
                        aria-pressed={active}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-[#251A09] border-[#FFB800] text-white shadow-[0_0_16px_rgba(255,184,0,0.28)]'
                            : 'bg-[#0C0A1E] border-indigo-500/30 text-slate-400 hover:bg-[#161333] hover:border-fuchsia-500/40'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? 'text-[#FFB800]' : 'text-slate-500'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{label}</div>
                          <div className="text-[11px] text-slate-400 truncate">{desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5 Games Arcade Grid (3 + 2 balanced layout) */}
        <section aria-label="Les 5 jeux d'apprentissage du clavier">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-base sm:text-lg font-display font-bold text-white">
              Choisis ton exercice · <span className="neon-text-pink">{gradeCfg.label}</span>
            </h2>
            <span className="text-xs text-slate-400 tabular-nums">
              {gradeSessions.length} partie(s) jouée(s) en {gradeCfg.label}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
            {GAMES_META.map((game, idx) => {
              const best = getBestScoreForGame(sessions, game.id, grade);
              const bestAlphaMs =
                game.id === 'alphabet' ? getBestAlphabetTimeMs(sessions, grade, 'az') : null;
              const colSpan = idx < 3 ? 'md:col-span-2' : 'md:col-span-3';
              const darkBtnText = game.id === 'bulles' || game.id === 'course' || game.id === 'labyrinthe';

              return (
                <article
                  key={game.id}
                  className={`${colSpan} neon-card rounded-2xl p-4 flex flex-col justify-between gap-3 hover:border-cyan-400/50 transition-all`}
                >
                  <div className="flex flex-col gap-2.5">
                    <GameIllustration
                      gameId={game.id}
                      surfaceTint={game.surfaceTint}
                      accentHex={game.accentHex}
                    />

                    <div>
                      <div className="text-xs font-semibold text-slate-400">
                        {game.number}. {game.subtitle}
                      </div>
                      <h3
                        className="mt-0.5 text-base sm:text-lg font-display font-bold"
                        style={{ color: game.accentHex, textShadow: `0 0 10px ${game.accentHex}44` }}
                      >
                        {game.title}
                      </h3>
                      <p className="mt-0.5 text-xs sm:text-sm text-slate-300 leading-snug">
                        {game.objective}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-indigo-500/20 flex items-center justify-between gap-3">
                    <div className="text-xs text-slate-400 tabular-nums">
                      {game.id === 'alphabet' ? (
                        bestAlphaMs !== null ? (
                          <span>
                            Record : <strong className="font-mono text-[#00FF9D]">{formatDurationMs(bestAlphaMs)}</strong>
                          </span>
                        ) : (
                          <span>Aucun chrono en {gradeCfg.label}</span>
                        )
                      ) : best ? (
                        <span>
                          Meilleur : <strong className="font-mono text-white">{best.score} pts</strong> · {best.accuracy}%
                        </span>
                      ) : (
                        <span>Prêt à lancer · {gradeCfg.label}</span>
                      )}
                    </div>

                    <button
                      type="button"
                      data-start={idx === 0 ? 'true' : undefined}
                      data-launch-game={game.id}
                      aria-label={`Jouer à ${game.title}`}
                      onClick={() => onLaunchGame(game.id)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-transform active:scale-95 whitespace-nowrap shrink-0 ${
                        darkBtnText ? 'text-slate-950' : 'text-white'
                      }`}
                      style={{
                        backgroundColor: game.accentHex,
                        boxShadow: `0 0 16px ${game.accentHex}66`,
                      }}
                    >
                      <span>Jouer</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
