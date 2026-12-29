import { TOP_SPEED } from '../race/cart';
import type { Racer } from '../race/types';

/** What makes one cart's motor sound different from the next. */
interface Voice {
  wave: OscillatorType;
  whineWave: OscillatorType;
  /** Pitch when standing still, and how much is added at top speed, in Hz. */
  idle: number;
  range: number;
  /** Pitch of the gear whine as a multiple of the motor. */
  gear: number;
  /** Low-pass filter in Hz: lower is duller. */
  tone: number;
  /** Uneven running: how fast (Hz) and how much (share of the pitch). */
  flutter: number;
  flutterDepth: number;
  volume: number;
}

/** One per grid place. */
const VOICES: Voice[] = [
  { wave: 'sawtooth', whineWave: 'triangle', idle: 90, range: 330, gear: 3.02, tone: 1500, flutter: 5, flutterDepth: 0.004, volume: 1 },
  { wave: 'sawtooth', whineWave: 'sine', idle: 132, range: 520, gear: 4.03, tone: 2400, flutter: 9, flutterDepth: 0.003, volume: 0.8 },
  { wave: 'square', whineWave: 'triangle', idle: 58, range: 215, gear: 2.01, tone: 900, flutter: 7, flutterDepth: 0.01, volume: 0.85 },
  { wave: 'triangle', whineWave: 'square', idle: 76, range: 250, gear: 1.49, tone: 1200, flutter: 13, flutterDepth: 0.035, volume: 1.1 },
];

interface Motor {
  voice: Voice;
  osc: OscillatorNode;
  whine: OscillatorNode;
  gain: GainNode;
  skid: GainNode;
}

/** Small synthesised sound set: electric motors, tyre noise, beeps and bumps. */
export class Sound {
  muted = false;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private motors: Motor[] = [];

  constructor() {
    const unlock = () => {
      if (!this.ctx) this.init();
      void this.ctx?.resume();
    };
    window.addEventListener('keydown', unlock);
    // Touch screens only allow sound once the finger is lifted.
    window.addEventListener('pointerup', unlock);
  }

  private init(): void {
    if (!('AudioContext' in window)) return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  toggleMute(): void {
    this.muted = !this.muted;
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  private motor(voice: Voice): Motor {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = voice.tone;
    const osc = ctx.createOscillator();
    osc.type = voice.wave;
    const whine = ctx.createOscillator();
    whine.type = voice.whineWave;
    osc.connect(filter);
    whine.connect(filter);
    filter.connect(gain).connect(this.master);
    // Detune is in cents, so the flutter keeps its share of the pitch at any speed.
    const flutter = ctx.createOscillator();
    flutter.frequency.value = voice.flutter;
    const depth = ctx.createGain();
    depth.gain.value = voice.flutterDepth * 1731;
    flutter.connect(depth);
    depth.connect(osc.detune);
    depth.connect(whine.detune);
    osc.start();
    whine.start();
    flutter.start();
    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noise;
    hiss.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1900;
    band.Q.value = 2;
    const skid = ctx.createGain();
    skid.gain.value = 0;
    hiss.connect(band).connect(skid).connect(this.master);
    hiss.start();
    return { voice, osc, whine, gain, skid };
  }

  /** Follow the carts; an empty list silences all motors. */
  drive(racers: Racer[]): void {
    if (!this.ctx) return;
    while (this.motors.length < racers.length) this.motors.push(this.motor(VOICES[this.motors.length % VOICES.length]));
    const t = this.ctx.currentTime;
    this.motors.forEach((m, i) => {
      const r = racers[i];
      const speed = r ? Math.abs(r.cart.forward) / TOP_SPEED : 0;
      const { voice } = m;
      const pitch = voice.idle + speed * voice.range;
      m.osc.frequency.setTargetAtTime(pitch, t, 0.03);
      m.whine.frequency.setTargetAtTime(pitch * voice.gear, t, 0.03);
      m.gain.gain.setTargetAtTime(r ? (0.015 + speed * 0.05) * voice.volume * (r.skill ? 0.55 : 1) : 0, t, 0.05);
      m.skid.gain.setTargetAtTime(r && !r.cart.grass && r.cart.slip > 40 ? Math.min(0.12, r.cart.slip / 900) : 0, t, 0.04);
    });
  }

  beep(frequency: number, length = 0.12, delay = 0, volume = 0.16): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = frequency;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + length);
  }

  /** A motor racing up. */
  kick(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(1100, t + 0.35);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  /** A step in a menu. */
  tick(): void {
    this.beep(620, 0.04, 0, 0.08);
  }

  bump(strength: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.7, strength / 200), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t);
    source.stop(t + 0.13);
  }

  fanfare(): void {
    [523, 659, 784, 1047].forEach((f, i) => this.beep(f, 0.2, i * 0.11));
  }
}
