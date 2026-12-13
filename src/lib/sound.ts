"use client";

const MUTE_STORAGE_KEY = "igatchaeats_sound_muted";

class GachaSoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    if (typeof window !== "undefined") {
      try {
        this.muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === "true";
      } catch {
        this.muted = false;
      }
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === "undefined" || this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, String(next));
      } catch {
        // ignore storage restrictions
      }
    }
  }

  public toggleMute(): boolean {
    const next = !this.muted;
    this.setMuted(next);
    if (!next) {
      this.playUiTap();
    }
    return next;
  }

  /** Soft tactile UI pill tap */
  public playUiTap(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /** Crisp metallic brass coin clinking into the gachapon slot */
  public playCoinClink(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Initial slot metal rim contact
    const rimOsc = ctx.createOscillator();
    const rimGain = ctx.createGain();
    rimOsc.type = "triangle";
    rimOsc.frequency.setValueAtTime(1450, now);
    rimOsc.frequency.exponentialRampToValueAtTime(920, now + 0.06);
    rimGain.gain.setValueAtTime(0.14, now);
    rimGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    rimOsc.connect(rimGain);
    rimGain.connect(ctx.destination);
    rimOsc.start(now);
    rimOsc.stop(now + 0.07);

    // Bright dual-harmonic coin ring inside coin box
    const partials = [
      { freq: 2380, delay: 0.075, dur: 0.24, vol: 0.15 },
      { freq: 3560, delay: 0.085, dur: 0.28, vol: 0.12 },
      { freq: 4720, delay: 0.14, dur: 0.18, vol: 0.07 },
    ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(p.freq, now + p.delay);
      gain.gain.setValueAtTime(p.vol, now + p.delay);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + p.delay + p.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + p.delay);
      osc.stop(now + p.delay + p.dur + 0.01);
    }
  }

  /** Mechanical ratchet gear click + subtle capsule rattle during crank rotation */
  public playCrankTick(stepIndex = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Ratchet gear tooth click
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    const baseFreq = 190 + (stepIndex % 4) * 22;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.032);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(680, now);
    filter.Q.setValueAtTime(2.2, now);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);

    // Secondary plastic capsule knock inside dome
    const knock = ctx.createOscillator();
    const knockGain = ctx.createGain();
    knock.type = "triangle";
    knock.frequency.setValueAtTime(820 + (stepIndex % 3) * 140, now + 0.012);
    knock.frequency.exponentialRampToValueAtTime(380, now + 0.045);
    knockGain.gain.setValueAtTime(0.06, now + 0.012);
    knockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    knock.connect(knockGain);
    knockGain.connect(ctx.destination);
    knock.start(now + 0.012);
    knock.stop(now + 0.055);
  }

  /** Hollow plastic capsule thud + mini bounce into the metal dispenser chute */
  public playCapsuleThud(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const hits = [
      { delay: 0, startFreq: 195, endFreq: 68, dur: 0.13, vol: 0.24 },
      { delay: 0.13, startFreq: 250, endFreq: 95, dur: 0.08, vol: 0.12 },
    ];

    for (const h of hits) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(h.startFreq, now + h.delay);
      osc.frequency.exponentialRampToValueAtTime(
        h.endFreq,
        now + h.delay + h.dur
      );
      gain.gain.setValueAtTime(h.vol, now + h.delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + h.delay + h.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + h.delay);
      osc.stop(now + h.delay + h.dur + 0.01);
    }
  }

  /** Celebratory plastic crack-open pop + pastel chime fanfare */
  public playCapsuleCrackPop(isRare = false): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp capsule pop
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = "sine";
    pop.frequency.setValueAtTime(320, now);
    pop.frequency.exponentialRampToValueAtTime(1180, now + 0.065);
    popGain.gain.setValueAtTime(0.2, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    pop.connect(popGain);
    popGain.connect(ctx.destination);
    pop.start(now);
    pop.stop(now + 0.08);

    // Sparkly rising chord notes
    const notes = isRare
      ? [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98] // C5 E5 G5 B5 D6 G6
      : [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6

    notes.forEach((freq, idx) => {
      const delay = 0.06 + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isRare ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.13, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + delay + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + 0.34);
    });
  }

  /** Cute synthesized community-cat "meow" when the avatar pets the void-deck cat */
  public playCatMeow(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Two-syllable pitch arc ("me-ow"): rise then fall for a friendly cat call.
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(880, now + 0.12);
    osc.frequency.linearRampToValueAtTime(430, now + 0.34);

    // Soft formant-ish band so it reads as a vocal "meow", not a buzzer.
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.linearRampToValueAtTime(760, now + 0.34);
    filter.Q.setValueAtTime(5, now);

    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.05);
    gain.gain.setValueAtTime(0.16, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);

    // Gentle shimmer harmonic on top for a cuter timbre.
    const shimmer = ctx.createOscillator();
    const shimmerGain = ctx.createGain();
    shimmer.type = "sine";
    shimmer.frequency.setValueAtTime(1040, now);
    shimmer.frequency.linearRampToValueAtTime(1760, now + 0.12);
    shimmer.frequency.linearRampToValueAtTime(860, now + 0.34);
    shimmerGain.gain.setValueAtTime(0.05, now + 0.03);
    shimmerGain.gain.exponentialRampToValueAtTime(0.001, now + 0.33);
    shimmer.connect(shimmerGain);
    shimmerGain.connect(ctx.destination);
    shimmer.start(now + 0.02);
    shimmer.stop(now + 0.35);
  }

  /** Cheerful 3-coin refill jingle */
  public playRefillChime(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [880, 1108.73, 1318.51].forEach((freq, idx) => {
      const delay = idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.12, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + 0.22);
    });
  }

  /** Realistic thermal receipt printer feed motor + crisp paper tear */
  public playReceiptPrint(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Rapid thermal stepper motor ticks
    for (let i = 0; i < 10; i++) {
      const t = now + i * 0.026;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(420 + (i % 2) * 60, t);
      gain.gain.setValueAtTime(0.035, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.018);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.02);
    }

    // Crisp filtered noise burst for paper tear at the end
    const bufferSize = Math.floor(ctx.sampleRate * 0.09);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const whiteNoise = ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(1800, now + 0.26);

    const tearGain = ctx.createGain();
    tearGain.gain.setValueAtTime(0.12, now + 0.26);
    tearGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    whiteNoise.connect(filter);
    filter.connect(tearGain);
    tearGain.connect(ctx.destination);
    whiteNoise.start(now + 0.26);
  }
}

export const soundEngine = new GachaSoundEngine();
