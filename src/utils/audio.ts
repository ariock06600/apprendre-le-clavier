class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  setMuted(m: boolean) {
    this.muted = m;
    if (m && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore in headless environments
      }
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume: number = 0.08,
    endFreq?: number,
    delaySec: number = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Safe fallback
    }
  }

  playKeyHit(pitchFactor: number = 1) {
    const jitter = 0.96 + Math.random() * 0.08;
    this.playTone(520 * pitchFactor * jitter, 0.09, 'triangle', 0.07, 680 * pitchFactor);
  }

  playPop(combo: number = 1) {
    const base = 420 + Math.min(combo, 12) * 35;
    this.playTone(base, 0.11, 'sine', 0.09, base * 1.6);
  }

  playError() {
    this.playTone(190, 0.14, 'sawtooth', 0.06, 130);
  }

  playStep() {
    this.playTone(440, 0.08, 'triangle', 0.07, 587);
    this.playTone(587, 0.1, 'triangle', 0.07, 660, 0.07);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'triangle', 0.08, undefined, idx * 0.09);
    });
  }

  playDefeat() {
    this.playTone(330, 0.2, 'sawtooth', 0.06, 260, 0);
    this.playTone(260, 0.3, 'sawtooth', 0.06, 180, 0.18);
  }

  speakFrenchWord(word: string) {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(word);
      utter.lang = 'fr-FR';
      utter.rate = 0.88;
      utter.pitch = 1.0;
      const voices = window.speechSynthesis.getVoices();
      const frVoice = voices.find((v) => v.lang.toLowerCase().startsWith('fr'));
      if (frVoice) utter.voice = frVoice;
      window.speechSynthesis.speak(utter);
    } catch {
      // Safe fallback when speech synthesis is unavailable
    }
  }
}

export const soundEngine = new SoundEngine();
