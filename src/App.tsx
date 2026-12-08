import React, { useCallback, useEffect, useState } from 'react';
import { GRADE_CONFIGS } from './data/curriculum';
import { GameShell } from './components/GameShell';
import { HubScreen } from './components/HubScreen';
import { PerformanceReport } from './components/PerformanceReport';
import { AlphabetChronoGame } from './components/games/AlphabetChronoGame';
import { BubbleGame } from './components/games/BubbleGame';
import { CarRaceGame } from './components/games/CarRaceGame';
import { HangmanGame } from './components/games/HangmanGame';
import { MazeGame } from './components/games/MazeGame';
import type {
  AppView,
  AssistMode,
  GameId,
  GamePhase,
  GameRunResult,
  GradeLevel,
  SessionRecord,
} from './types';
import { soundEngine } from './utils/audio';
import {
  appendSession,
  clearAllSessions,
  loadPrefs,
  loadSessions,
  savePrefs,
} from './utils/storage';

const QUERY_GAME_MAP: Record<string, GameId> = {
  '1': 'bulles',
  bulles: 'bulles',
  '2': 'course',
  course: 'course',
  '3': 'labyrinthe',
  labyrinthe: 'labyrinthe',
  '4': 'pendu',
  pendu: 'pendu',
  '5': 'alphabet',
  alphabet: 'alphabet',
};

export default function App() {
  const [initialPrefs] = useState(() => loadPrefs());
  const [grade, setGrade] = useState<GradeLevel>(initialPrefs.grade);
  const [assistMode, setAssistMode] = useState<AssistMode>(initialPrefs.assistMode);
  const [muted, setMuted] = useState<boolean>(initialPrefs.muted);
  const [sessions, setSessions] = useState<SessionRecord[]>(() => loadSessions());

  const [view, setView] = useState<AppView>('hub');
  const [activeGame, setActiveGame] = useState<GameId>('bulles');
  const [phase, setPhase] = useState<GamePhase>('ready');
  const [runKey, setRunKey] = useState(1);
  const [runResult, setRunResult] = useState<GameRunResult | null>(null);
  const [hudSlot, setHudSlot] = useState<React.ReactNode>(null);

  // Sync mute state to audio engine
  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  // Persist user preferences
  useEffect(() => {
    savePrefs({ grade, assistMode, muted });
  }, [grade, assistMode, muted]);

  // Support ?autostart=1 and optional ?game=1..5 query parameters
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const gameParam = params.get('game');
    const autostart = params.get('autostart') === '1';

    if (gameParam && QUERY_GAME_MAP[gameParam]) {
      setActiveGame(QUERY_GAME_MAP[gameParam]);
      setView('game');
      setPhase(autostart ? 'playing' : 'ready');
    } else if (autostart) {
      setActiveGame('bulles');
      setView('game');
      setPhase('playing');
    }
  }, []);

  // Mirror state machine to document.body.dataset.state for deterministic inspection
  useEffect(() => {
    if (view === 'hub' || view === 'reports') {
      document.body.dataset.state = 'title';
      return;
    }
    if (phase === 'playing') document.body.dataset.state = 'playing';
    else if (phase === 'paused') document.body.dataset.state = 'paused';
    else if (phase === 'victory' || phase === 'gameover') document.body.dataset.state = 'gameover';
    else document.body.dataset.state = 'title';
  }, [view, phase]);

  // Global Escape key to pause/resume inside an active game
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (view !== 'game') return;
      if (e.key === 'Escape') {
        if (phase === 'playing') setPhase('paused');
        else if (phase === 'paused') setPhase('playing');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view, phase]);

  const handleSelectGrade = useCallback((nextGrade: GradeLevel) => {
    setGrade(nextGrade);
    // Automatically align default keyboard visibility to grade curriculum (user can still override freely)
    setAssistMode(GRADE_CONFIGS[nextGrade].defaultAssist);
  }, []);

  const handleLaunchGame = useCallback((gameId: GameId, overrideGrade?: GradeLevel) => {
    if (overrideGrade) {
      setGrade(overrideGrade);
    }
    setActiveGame(gameId);
    setRunResult(null);
    setHudSlot(null);
    setRunKey((k) => k + 1);
    setPhase('ready');
    setView('game');
  }, []);

  const handleStartPlay = useCallback(() => {
    setPhase('playing');
  }, []);

  const handleRestart = useCallback(() => {
    setRunResult(null);
    setRunKey((k) => k + 1);
    setPhase('playing');
  }, []);

  const handleTogglePause = useCallback(() => {
    setPhase((prev) => (prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev));
  }, []);

  const handleFinishRun = useCallback(
    (result: GameRunResult) => {
      setRunResult(result);
      setPhase(result.won ? 'victory' : 'gameover');

      const record: SessionRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        gameId: activeGame,
        grade,
        assistMode,
        timestamp: Date.now(),
        won: result.won,
        score: result.score,
        durationMs: result.durationMs,
        correctCount: result.correctCount,
        errorCount: result.errorCount,
        accuracy: result.accuracy,
        cpm: result.cpm,
        stars: result.stars,
        missedKeys: result.missedKeys,
        hitKeys: result.hitKeys,
        extra: result.extra,
      };
      setSessions(appendSession(record));
    },
    [activeGame, grade, assistMode]
  );

  const handleClearHistory = useCallback(() => {
    clearAllSessions();
    setSessions([]);
  }, []);

  if (view === 'reports') {
    return (
      <PerformanceReport
        sessions={sessions}
        initialGrade={grade}
        onBack={() => setView('hub')}
        onClearHistory={handleClearHistory}
        onLaunchGame={(gameId, g) => handleLaunchGame(gameId, g)}
      />
    );
  }

  if (view === 'hub') {
    return (
      <HubScreen
        grade={grade}
        assistMode={assistMode}
        muted={muted}
        sessions={sessions}
        onSelectGrade={handleSelectGrade}
        onSelectAssistMode={setAssistMode}
        onToggleMute={() => setMuted((m) => !m)}
        onLaunchGame={(id) => handleLaunchGame(id)}
        onOpenReports={() => setView('reports')}
      />
    );
  }

  return (
    <GameShell
      gameId={activeGame}
      grade={grade}
      assistMode={assistMode}
      phase={phase}
      muted={muted}
      hudSlot={hudSlot}
      result={runResult}
      onExitToHub={() => setView('hub')}
      onOpenReports={() => setView('reports')}
      onToggleMute={() => setMuted((m) => !m)}
      onTogglePause={handleTogglePause}
      onRestart={handleRestart}
      onChangeAssistMode={setAssistMode}
      onChangeGrade={handleSelectGrade}
    >
      {activeGame === 'bulles' && (
        <BubbleGame
          grade={grade}
          assistMode={assistMode}
          phase={phase}
          runKey={runKey}
          onStart={handleStartPlay}
          onFinish={handleFinishRun}
          onChangeAssistMode={setAssistMode}
          onHudUpdate={setHudSlot}
        />
      )}
      {activeGame === 'course' && (
        <CarRaceGame
          grade={grade}
          assistMode={assistMode}
          phase={phase}
          runKey={runKey}
          onStart={handleStartPlay}
          onFinish={handleFinishRun}
          onChangeAssistMode={setAssistMode}
          onHudUpdate={setHudSlot}
        />
      )}
      {activeGame === 'labyrinthe' && (
        <MazeGame
          grade={grade}
          assistMode={assistMode}
          phase={phase}
          runKey={runKey}
          onStart={handleStartPlay}
          onFinish={handleFinishRun}
          onChangeAssistMode={setAssistMode}
          onHudUpdate={setHudSlot}
        />
      )}
      {activeGame === 'pendu' && (
        <HangmanGame
          grade={grade}
          assistMode={assistMode}
          phase={phase}
          runKey={runKey}
          onStart={handleStartPlay}
          onFinish={handleFinishRun}
          onChangeAssistMode={setAssistMode}
          onHudUpdate={setHudSlot}
        />
      )}
      {activeGame === 'alphabet' && (
        <AlphabetChronoGame
          grade={grade}
          assistMode={assistMode}
          phase={phase}
          runKey={runKey}
          sessions={sessions}
          onStart={handleStartPlay}
          onFinish={handleFinishRun}
          onChangeAssistMode={setAssistMode}
          onHudUpdate={setHudSlot}
        />
      )}
    </GameShell>
  );
}
