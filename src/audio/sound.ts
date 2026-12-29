import { TOP_SPEED } from '../race/cart';
import type { Racer } from '../race/types';

interface Motor { osc: OscillatorNode; whine: OscillatorNode; gain: GainNode; skid: GainNode }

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

  private motor(): Motor {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1500;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const whine = ctx.createOscillator();
    whine.type = 'triangle';
    osc.connect(filter);
    whine.connect(filter);
    filter.connect(gain).connect(this.master);
    osc.start();
    whine.start();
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
    return { osc, whine, gain, skid };
  }

  /** Follow the carts; an empty list silences all motors. */
  drive(racers: Racer[]): void {
    if (!this.ctx) return;
    while (this.motors.length < racers.length) this.motors.push(this.motor());
    const t = this.ctx.currentTime;
    this.motors.forEach((m, i) => {
      const r = racers[i];
      const speed = r ? Math.abs(r.cart.forward) / TOP_SPEED : 0;
      const pitch = 90 + speed * 330 + (r?.player ?? 0) * 7;
      m.osc.frequency.setTargetAtTime(pitch, t, 0.03);
      m.whine.frequency.setTargetAtTime(pitch * 3.02, t, 0.03);
      m.gain.gain.setTargetAtTime(r ? (0.015 + speed * 0.05) * (r.skill ? 0.4 : 1) : 0, t, 0.05);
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
