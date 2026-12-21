/**
 * Zero-dependency Web Audio API Winter Chime & Wheel Sound Synthesizer
 */

class WinterAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.playChime(784, 0.14, 0.08);
    }
    return this.enabled;
  }

  playChime(freq = 880, duration = 0.22, gainPeak = 0.09, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);

    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const subGain = ctx.createGain();
    subGain.gain.value = 0.25;

    osc.connect(gain);
    osc2.connect(subGain);
    subGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.02);
    osc2.stop(now + duration + 0.02);
  }

  playTick(slowness = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deeper, crisper peg click as the wheel slows down for maximum suspense
    const clamped = Math.max(0, Math.min(1, slowness));
    const startFreq = 1280 - clamped * 440;
    const endFreq = 460 - clamped * 190;
    const dur = 0.032 + clamped * 0.028;
    const peak = 0.068 + clamped * 0.042;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.01);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.015);
  }

  playUnwrap() {
    // Sparkly ascending winter arpeggio (C5 - E5 - G5 - C6)
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => this.playChime(n, 0.28, 0.08, idx * 0.065));
  }

  playBoxPop() {
    this.playChime(587.33, 0.18, 0.09, 0);
    this.playChime(880, 0.25, 0.1, 0.08);
  }

  playWinFanfare() {
    // Festive glockenspiel Christmas chime chord
    const melody = [
      { f: 523.25, d: 0.26, t: 0.0 },
      { f: 659.25, d: 0.26, t: 0.09 },
      { f: 783.99, d: 0.28, t: 0.18 },
      { f: 1046.5, d: 0.55, t: 0.28 },
      { f: 1318.5, d: 0.65, t: 0.42 },
      { f: 1567.98, d: 0.85, t: 0.56 },
    ];
    melody.forEach((m) => this.playChime(m.f, m.d, 0.095, m.t));
  }
}

export const winterAudio = new WinterAudio();
