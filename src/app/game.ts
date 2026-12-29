import { buildAtlas } from '../art/atlas';
import { playRaceEvent } from '../audio/race-sounds';
import { Sound } from '../audio/sound';
import { mod } from '../core/math';
import { deviceLabel, Input } from '../input/input';
import { autopilot } from '../race/autopilot';
import type { Controls } from '../race/controls';
import { createRace, STEP, stepRace } from '../race/race';
import type { Race } from '../race/types';
import { Renderer } from '../render/renderer';
import { confetti, raceEffects } from '../scene/effects';
import { Particles } from '../scene/particles';
import { drawWorld } from '../scene/world';
import { LEVELS } from '../track/levels';
import { drawHud } from '../ui/hud';
import { drawLobby } from '../ui/lobby';
import { drawPause } from '../ui/pause';
import { drawResults } from '../ui/results';
import { drawTrackPicker } from '../ui/track-picker';
import { loadLevel } from './level-store';
import { Lobby } from './lobby';
import { readTrackChoice } from './track-choice';

const DEMO_LANES = [-9, 9, -3, 4];
/** Longest frame that is simulated. After a hidden tab or a hitch, slow down instead of jumping ahead. */
const MAX_FRAME = 0.05;
const RESULTS_DELAY = 1.6;
const HARD_HIT = 35;

type Mode = 'lobby' | 'tracks' | 'race' | 'results';

/** The game loop: reads input, moves between the screens, steps the race and draws it. */
export class Game {
  mode: Mode = 'lobby';
  race!: Race;
  readonly lobby = new Lobby();
  private levelIndex = 0;
  private level = loadLevel(0);
  private paused = false;
  private pauseReason: string | null = null;
  private clock = 0;
  private lag = 0;
  private resultsIn = 0;
  private last = 0;
  private atlas = buildAtlas();
  private renderer: Renderer;
  private particles = new Particles();
  private input = new Input();
  private sound = new Sound();

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = this.createRenderer();
    this.demo('lobby');
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.mode === 'race') this.setPaused(true);
    });
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { this.renderer = this.createRenderer(); });
  }

  start(): void {
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  private createRenderer(): Renderer {
    return new Renderer(this.canvas, this.atlas, this.level.ground);
  }

  private get inMenu(): boolean {
    return this.mode === 'lobby' || this.mode === 'tracks';
  }

  // Changing screens

  private startRace(mode: Mode, race: Race): void {
    this.mode = mode;
    this.race = race;
    this.paused = false;
    this.particles.clear();
    this.renderer.clearSkids();
  }

  /** Carts drive themselves behind the menus. */
  private demo(mode: 'lobby' | 'tracks'): void {
    const race = createRace(this.level.track, [0, 1, 2, 3], 9999);
    race.time = 0;
    this.startRace(mode, race);
  }

  private newRace(): void {
    const { players, laps } = this.lobby;
    this.startRace('race', createRace(this.level.track, players.map((_, i) => i), laps));
  }

  private pickLevel(index: number): void {
    this.levelIndex = mod(index, LEVELS.length);
    this.level = loadLevel(this.levelIndex);
    this.renderer.setGround(this.level.ground);
    this.demo('tracks');
  }

  private setPaused(on: boolean, reason: string | null = null): void {
    this.paused = on;
    this.pauseReason = reason;
  }

  // One frame

  private frame = (now: number): void => {
    const dt = Math.min(MAX_FRAME, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.clock += dt;
    this.handleMenus();
    if (!this.paused) this.simulate(dt);
    this.sound.drive(this.mode === 'race' && !this.paused ? this.race.racers : []);
    this.draw();
    requestAnimationFrame(this.frame);
  };

  private handleMenus(): void {
    const m = this.input.menu();
    if (m.mute) this.sound.toggleMute();
    switch (this.mode) {
      case 'lobby':
        this.lobby.update(m, this.input, (count) => this.sound.beep(440 + count * 110));
        if (m.start && this.lobby.players.length > 0) this.mode = 'tracks';
        break;
      case 'tracks': {
        const choice = readTrackChoice(m, this.lobby.players);
        if (choice?.type === 'back') this.mode = 'lobby';
        if (choice?.type === 'race') this.newRace();
        if (choice?.type === 'move') this.pickLevel(this.levelIndex + choice.by);
        break;
      }
      case 'race': {
        const gone = this.lobby.players.find((p) => !this.input.connected(p));
        if (this.paused) {
          if (m.back) this.demo('lobby');
          else if (m.start && !gone) this.setPaused(false);
        } else if (gone) this.setPaused(true, `${deviceLabel(gone)} DISCONNECTED`);
        else if (m.start || m.back) this.setPaused(true);
        break;
      }
      case 'results':
        if (m.back) this.demo('tracks');
        else if (m.start) this.newRace();
        break;
    }
  }

  private controls(): Controls[] {
    return this.race.racers.map((r, i) => (this.inMenu
      ? autopilot(this.level.track, r.cart, DEMO_LANES[i], 0.92 - i * 0.03)
      : this.input.read(this.lobby.players[r.player])));
  }

  private simulate(dt: number): void {
    const { race } = this;
    this.lag += dt;
    // Keep the hardest hit of all steps in this frame, for the sparks and the sound.
    const hits = race.racers.map(() => 0);
    while (this.lag >= STEP) {
      this.lag -= STEP;
      stepRace(race, this.controls());
      race.racers.forEach((r, i) => { hits[i] = Math.max(hits[i], r.cart.hit); });
    }
    race.racers.forEach((r, i) => { r.cart.hit = hits[i]; });
    const hardest = Math.max(...hits);
    if (this.mode === 'race' && hardest > HARD_HIT) this.sound.bump(hardest);

    this.handleEvents();
    this.renderer.batch.clear();
    raceEffects(this.renderer.batch, this.particles, race, dt, this.clock);
    this.renderer.printSkids();
    this.particles.step(dt);

    if (this.mode === 'race' && race.over) {
      this.resultsIn -= dt;
      if (this.resultsIn <= 0) this.mode = 'results';
    }
  }

  private handleEvents(): void {
    for (const e of this.race.events) {
      if (this.inMenu) continue;
      playRaceEvent(this.sound, e);
      if (e.type === 'finish') confetti(this.particles, e.racer);
      if (e.type === 'over') this.resultsIn = RESULTS_DELAY;
    }
    this.race.events.length = 0;
  }

  private draw(): void {
    const { renderer, race, clock, lobby } = this;
    const { batch } = renderer;
    renderer.drawGround(clock);
    drawWorld(batch, this.particles, race, clock);
    if (this.mode === 'lobby') {
      const { players, laps } = lobby;
      drawLobby(batch, { players, laps, pads: this.input.padCount(), muted: this.sound.muted }, clock);
    } else if (this.mode === 'tracks') {
      drawTrackPicker(batch, this.levelIndex, lobby.laps, clock);
    } else {
      drawHud(batch, race, clock);
      if (this.mode === 'results') drawResults(batch, race, clock);
      if (this.paused) drawPause(batch, this.pauseReason);
    }
    renderer.present();
  }
}
