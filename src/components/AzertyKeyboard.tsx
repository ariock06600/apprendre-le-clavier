import React, { useEffect, useMemo, useState } from 'react';
import { AZERTY_LAYOUT, CODE_TO_KEY_IDS, getKeyIdsForChar } from '../data/keyboardLayout';
import type { AssistMode } from '../types';
import { Eye, EyeOff } from 'lucide-react';

export interface KeyFlashState {
  ids: string[];
  status: 'correct' | 'error';
  nonce: number;
}

interface AzertyKeyboardProps {
  assistMode: AssistMode;
  targetChar?: string | null;
  flash?: KeyFlashState | null;
  usedCorrectChars?: string[];
  usedWrongChars?: string[];
  onVirtualKeyPress?: (char: string) => void;
  onChangeAssistMode?: (mode: AssistMode) => void;
  heatmap?: Record<string, { hits: number; misses: number; errorRate: number }>;
  compact?: boolean;
  forceVisible?: boolean;
}

export const AzertyKeyboard: React.FC<AzertyKeyboardProps> = ({
  assistMode,
  targetChar,
  flash,
  usedCorrectChars = [],
  usedWrongChars = [],
  onVirtualKeyPress,
  onChangeAssistMode,
  heatmap,
  compact = false,
  forceVisible = false,
}) => {
  const [heldModifierIds, setHeldModifierIds] = useState<Set<string>>(new Set());
  const [activeFlash, setActiveFlash] = useState<{ ids: Set<string>; status: 'correct' | 'error' } | null>(null);
  const [delayedHintVisible, setDelayedHintVisible] = useState(false);

  // Track modifier keys held on physical keyboard
  useEffect(() => {
    if (heatmap) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const ids = CODE_TO_KEY_IDS[e.code];
      if (!ids) return;
      setHeldModifierIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.add(id));
        return next;
      });
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const ids = CODE_TO_KEY_IDS[e.code];
      if (!ids) return;
      setHeldModifierIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
    };
    const onBlur = () => setHeldModifierIds(new Set());
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [heatmap]);

  // Brief correct/error flash animation
  useEffect(() => {
    if (!flash || flash.ids.length === 0) return;
    setActiveFlash({ ids: new Set(flash.ids), status: flash.status });
    const t = window.setTimeout(() => setActiveFlash(null), 170);
    return () => window.clearTimeout(t);
  }, [flash]);

  // Intermediate mode: reveal hint after 4 seconds of hesitation on the same character
  useEffect(() => {
    setDelayedHintVisible(false);
    if (assistMode !== 'intermediaire' || !targetChar) return;
    const t = window.setTimeout(() => setDelayedHintVisible(true), 4000);
    return () => window.clearTimeout(t);
  }, [assistMode, targetChar]);

  const targetKeyIds = useMemo(() => {
    if (!targetChar || heatmap) return new Set<string>();
    if (assistMode === 'facile' || (assistMode === 'intermediaire' && delayedHintVisible)) {
      return new Set(getKeyIdsForChar(targetChar));
    }
    return new Set<string>();
  }, [targetChar, assistMode, delayedHintVisible, heatmap]);

  const usedCorrectIds = useMemo(() => {
    const s = new Set<string>();
    usedCorrectChars.forEach((c) => getKeyIdsForChar(c).forEach((id) => s.add(id)));
    return s;
  }, [usedCorrectChars]);

  const usedWrongIds = useMemo(() => {
    const s = new Set<string>();
    usedWrongChars.forEach((c) => getKeyIdsForChar(c).forEach((id) => s.add(id)));
    return s;
  }, [usedWrongChars]);

  // Helper caption for special modifier combos in Easy mode (must run before any early return)
  const comboHint = useMemo(() => {
    if (!targetChar || heatmap || targetKeyIds.size <= 1) return null;
    const parts: string[] = [];
    if (targetKeyIds.has('k-altgr')) parts.push('Alt Gr');
    if (targetKeyIds.has('k-maj-l') || targetKeyIds.has('k-maj-r')) parts.push('Maj');
    if (targetKeyIds.has('k-caret')) parts.push('^');
    return parts.length > 0 ? `Combinaison : ${parts.join(' + ')} puis la touche illuminée` : null;
  }, [targetChar, heatmap, targetKeyIds]);

  // Expert mode hides the virtual keyboard to train touch-typing speed & precision
  if (!forceVisible && !heatmap && assistMode === 'expert') {
    return (
      <div
        data-testid="azerty-keyboard-hidden"
        className="w-full max-w-[920px] mx-auto rounded-xl border border-fuchsia-500/35 bg-[#110E26] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_0_20px_rgba(255,42,133,0.12)]"
      >
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <EyeOff className="w-4 h-4 text-fuchsia-400 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-white">Mode Expert actif</strong> — Le clavier
            visuel est masqué pour développer la vitesse et la frappe à l’aveugle.
          </span>
        </div>
        {onChangeAssistMode && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onChangeAssistMode('facile');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            Réafficher le clavier guidé
          </button>
        )}
      </div>
    );
  }

  const keyHeight = compact ? 'h-9 sm:h-10' : 'h-11 sm:h-12';

  return (
    <div
      data-testid="azerty-keyboard"
      data-assist={assistMode}
      className="w-full max-w-[940px] mx-auto select-none"
    >
      {!heatmap && (
        <div className="flex items-center justify-between px-1 mb-1.5 text-xs text-slate-400">
          <span>
            {assistMode === 'facile'
              ? 'Clavier AZERTY guidé · La touche à frapper s’illumine en or néon'
              : delayedHintVisible
                ? 'Indice visuel activé · Touche cible illuminée'
                : 'Clavier AZERTY libre · Indice lumineux après 4 s d’hésitation'}
          </span>
          {comboHint && <span className="font-semibold text-amber-300">{comboHint}</span>}
        </div>
      )}

      <div className="rounded-2xl bg-[#0B091B] p-2.5 sm:p-3 border border-fuchsia-500/30 shadow-[0_0_32px_rgba(168,85,247,0.18),inset_0_2px_10px_rgba(0,0,0,0.8)]">
        <div className="flex flex-col gap-1.5">
          {AZERTY_LAYOUT.map((row, rowIdx) => (
            <div key={rowIdx} className="flex w-full gap-1 sm:gap-1.5">
              {row.map((k) => {
                const isTarget = targetKeyIds.has(k.id);
                const isHeld = heldModifierIds.has(k.id);
                const isCorrectFlash =
                  activeFlash?.status === 'correct' && activeFlash.ids.has(k.id);
                const isErrorFlash = activeFlash?.status === 'error' && activeFlash.ids.has(k.id);
                const isUsedCorrect = usedCorrectIds.has(k.id);
                const isUsedWrong = usedWrongIds.has(k.id);
                const heat = heatmap?.[k.id];

                let keyClasses =
                  'bg-[#171433] text-slate-100 border-indigo-400/35 shadow-[0_3px_0_#070512] hover:bg-[#211C48] hover:border-cyan-400/50';

                if (k.spec) {
                  keyClasses =
                    'bg-[#100D24] text-slate-400 border-indigo-500/25 shadow-[0_3px_0_#05040E]';
                }

                if (heatmap && heat) {
                  if (heat.misses === 0 && heat.hits > 0) {
                    keyClasses =
                      'bg-emerald-500/20 text-emerald-200 border-emerald-400/70 shadow-[0_3px_0_#064E3B,0_0_10px_rgba(0,255,157,0.2)]';
                  } else if (heat.errorRate >= 35 || heat.misses >= 4) {
                    keyClasses =
                      'bg-fuchsia-600/25 text-pink-200 border-pink-400/80 shadow-[0_3px_0_#831843,0_0_12px_rgba(255,42,133,0.3)]';
                  } else if (heat.misses > 0) {
                    keyClasses =
                      'bg-amber-500/20 text-amber-200 border-amber-400/75 shadow-[0_3px_0_#78350F,0_0_10px_rgba(255,184,0,0.25)]';
                  }
                } else {
                  if (isUsedCorrect) {
                    keyClasses =
                      'bg-emerald-500/20 text-emerald-200 border-emerald-400/70 shadow-[0_2px_0_#064E3B]';
                  } else if (isUsedWrong) {
                    keyClasses =
                      'bg-[#0D0B1D] text-slate-600 border-slate-800 shadow-[0_1px_0_#05040E] opacity-55';
                  }

                  if (isTarget) {
                    keyClasses =
                      'bg-[#FFB800] text-slate-950 border-amber-200 shadow-[0_3px_0_#B45309] keycap-target z-10';
                  }
                  if (isHeld) {
                    keyClasses =
                      'bg-[#00F0FF] text-slate-950 border-cyan-100 shadow-[0_1px_0_#0E7490,0_0_18px_rgba(0,240,255,0.7)] translate-y-[2px] z-10';
                  }
                  if (isCorrectFlash) {
                    keyClasses =
                      'bg-[#00FF9D] text-slate-950 border-emerald-200 shadow-[0_1px_0_#047857,0_0_20px_rgba(0,255,157,0.85)] translate-y-[2px] z-20';
                  }
                  if (isErrorFlash) {
                    keyClasses =
                      'bg-[#FF2A85] text-white border-pink-200 shadow-[0_1px_0_#9D174D,0_0_20px_rgba(255,42,133,0.85)] translate-y-[2px] z-20';
                  }
                }

                const clickableChar = !k.spec ? (k.isLetter ? k.m.toLowerCase() : k.m) : k.id === 'k-space' ? ' ' : null;
                const canClick = Boolean(onVirtualKeyPress && clickableChar && !heatmap);

                return (
                  <button
                    key={k.id}
                    type="button"
                    tabIndex={-1}
                    disabled={!canClick}
                    data-key-id={k.id}
                    data-target={isTarget ? 'true' : undefined}
                    aria-label={k.spec ? `Touche ${k.m}` : `Touche ${k.m}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      if (canClick && clickableChar && onVirtualKeyPress) {
                        onVirtualKeyPress(clickableChar);
                      }
                    }}
                    style={{ flex: k.w }}
                    className={`keycap relative ${keyHeight} rounded-lg border flex items-center justify-center font-mono select-none ${keyClasses} ${
                      canClick ? 'cursor-pointer active:translate-y-[2px]' : 'cursor-default'
                    }`}
                  >
                    {k.spec ? (
                      <span className="text-[10px] sm:text-[11px] font-sans font-semibold tracking-tight px-1 truncate">
                        {k.m}
                      </span>
                    ) : k.isLetter ? (
                      <>
                        <span className="text-sm sm:text-base font-bold leading-none">{k.m}</span>
                        {k.a && (
                          <span
                            className={`absolute bottom-0.5 right-1 text-[9px] sm:text-[10px] font-semibold ${
                              isTarget || isCorrectFlash || isErrorFlash || isHeld
                                ? 'text-current opacity-90'
                                : 'text-cyan-400'
                            }`}
                          >
                            {k.a}
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        {k.s && (
                          <span
                            className={`absolute top-0.5 left-1.5 text-[9px] sm:text-[10px] leading-none ${
                              isTarget || isCorrectFlash || isErrorFlash || isHeld
                                ? 'text-current opacity-85'
                                : 'text-slate-400'
                            }`}
                          >
                            {k.s}
                          </span>
                        )}
                        <span className="absolute bottom-1 left-1.5 text-xs sm:text-sm font-bold leading-none">
                          {k.m}
                        </span>
                        {k.a && (
                          <span
                            className={`absolute bottom-1 right-1 text-[9px] sm:text-[10px] font-semibold leading-none ${
                              isTarget || isCorrectFlash || isErrorFlash || isHeld
                                ? 'text-current opacity-90'
                                : 'text-cyan-400'
                            }`}
                          >
                            {k.a}
                          </span>
                        )}
                      </>
                    )}
                    {heatmap && heat && heat.misses > 0 && (
                      <span
                        title={`${heat.misses} erreur(s) / ${heat.hits + heat.misses} frappes`}
                        className="absolute top-0.5 right-1 text-[9px] font-bold text-pink-300 tabular-nums"
                      >
                        {heat.misses}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
