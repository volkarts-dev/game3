import { buildAtlas } from '../art/atlas';
import { playRaceEvent } from '../audio/race-sounds';
import { Sound } from '../audio/sound';
import { deviceLabel, Input, type MenuInput } from '../input/input';
import { TOUCH } from '../input/touch';
import { NameEntry } from '../names/name-entry';
import { NameStore } from '../names/name-store';
import { TouchNameEntry } from '../names/touch-name-entry';
import { AiDriver } from '../race/ai-driver';
import { IDLE, type Controls } from '../race/controls';
import { fillGrid } from '../race/difficulty';
import { createRace, STEP, stepRace } from '../race/race';
import { HeadingDriver } from '../race/steer-towards';
import type { Race } from '../race/types';
import { Renderer } from '../render/renderer';
import { confetti, raceEffects } from '../scene/effects';
import { Particles } from '../scene/particles';
import { drawTouchDrive } from '../scene/touch-view';
import { drawWorld } from '../scene/world';
import { StatsStore } from '../stats/stats-store';
import { addRace, type Milestone } from '../stats/track-stats';
import { LEVELS } from '../track/levels';
import { AGAIN, drawButton, inside, NAME, PAUSE, PICKER_BACK, PICKER_DIFFICULTY, PICKER_LAPS, QUIT, RESUME, TRACKS, type Spot } from '../ui/buttons';
import { drawHud } from '../ui/hud';
import { drawLobby } from '../ui/lobby';
import { drawPause } from '../ui/pause';
import { drawResults } from '../ui/results';
import { drawTouchLobby } from '../ui/touch-lobby';
import { drawTouchNameScreen } from '../ui/touch-name-screen';
import { drawTrackPicker, trackAt } from '../ui/track-picker';
import { DifficultyChoice } from './difficulty-choice';
import { goFullscreenOnTouch } from './fullscreen';
import { loadLevel } from './level-store';
import { Lobby } from './lobby';
import { movePlace, readTrackChoice, type PickerPlace } from './track-choice';

const GRID_SIZE = 4;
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
  private place: PickerPlace = { track: 0, onDifficulty: false };
  private difficulty = new DifficultyChoice();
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
  private input: Input;
  /** One per racer; null where a player drives. */
  private aiDrivers: (AiDriver | null)[] = [];
  private touchDriver = new HeadingDriver();
  private sound = new Sound();
  private stats = new StatsStore();
  private milestone: Milestone = null;
  private names = new NameStore();
  private nameEntry = new NameEntry(this.names, () => this.sound.tick());
  private touchNameEntry = new TouchNameEntry(this.names, () => this.sound.tick());

  constructor(private canvas: HTMLCanvasElement) {
    this.input = new Input(canvas);
    this.renderer = this.createRenderer();
    this.demo('lobby');
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.mode === 'race') this.setPaused(true);
    });
    goFullscreenOnTouch(canvas, () => {
      if (this.mode === 'race') this.setPaused(true);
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
    this.aiDrivers = race.racers.map((r) => r.skill && new AiDriver(r.skill, Math.floor(Math.random() * 1e9)));
    this.paused = false;
    this.touchDriver.reset();
    this.particles.clear();
    this.renderer.clearSkids();
  }

  /** Carts drive themselves behind the menus. */
  private demo(mode: 'lobby' | 'tracks'): void {
    const race = createRace(this.level.track, [0, 1, 2, 3], 9999, fillGrid(GRID_SIZE, this.difficulty.value));
    race.time = 0;
    this.startRace(mode, race);
  }

  /** Players take the first places on the grid, computer drivers the rest. */
  private newRace(): void {
    const { players, laps } = this.lobby;
    const skills = [...players.map(() => null), ...fillGrid(GRID_SIZE - players.length, this.difficulty.value)];
    const names = players.map((device) => this.names.get(device));
    this.startRace('race', createRace(this.level.track, [0, 1, 2, 3], laps, skills, names));
  }

  private movePicker(dx: number, dy: number): void {
    if (this.place.onDifficulty && dy === 0) {
      this.difficulty.change(dx);
      this.sound.tick();
    } else this.goTo(movePlace(this.place, dx, dy));
  }

  private goTo(place: PickerPlace): void {
    const { track } = this.place;
    this.place = place;
    if (place.track === track) return;
    this.level = loadLevel(place.track);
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
    this.handleMenus(dt);
    for (const tap of this.input.touch.takeTaps()) this.handleTap(this.renderer.toWorld(tap));
    this.input.setTyping(this.nameEntry.typist !== undefined);
    if (!this.paused) this.simulate(dt);
    this.sound.drive(this.mode === 'race' && !this.paused ? this.race.racers : []);
    this.draw();
    requestAnimationFrame(this.frame);
  };

  /** On a phone with nobody else playing, the lobby is a simple title screen. */
  private get touchLobby(): boolean {
    return this.input.touch.preferred && this.lobby.players.every((p) => p === TOUCH);
  }

  private handleLobby(m: MenuInput, dt: number): void {
    const { lobby, nameEntry, input } = this;
    if (m.back) nameEntry.cancelAll();
    const rest = nameEntry.update(m, input, dt);
    // Players who joined earlier open their name boxes with the same button.
    for (const device of rest.accelerate) if (lobby.players.includes(device)) nameEntry.open(device);
    lobby.update(rest, input, (count) => this.sound.beep(440 + count * 110));
    nameEntry.keepOnly(lobby.players);
    if (!this.touchLobby) this.touchNameEntry.close();
    const { longPress } = input.touch;
    this.touchNameEntry.hold(longPress && this.renderer.toWorld(longPress), dt);
    // The first start keeps names that were just entered, so nobody is cut off; the next one goes on.
    if (m.start && !nameEntry.finishAll() && lobby.players.length > 0) this.mode = 'tracks';
  }

  private handleMenus(dt: number): void {
    const m = this.input.menu();
    if (m.mute) this.sound.toggleMute();
    switch (this.mode) {
      case 'lobby':
        this.handleLobby(m, dt);
        break;
      case 'tracks': {
        const choice = readTrackChoice(m, this.lobby.players);
        if (choice?.type === 'back') this.mode = 'lobby';
        if (choice?.type === 'race') this.newRace();
        if (choice?.type === 'move') this.movePicker(choice.dx, choice.dy);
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

  private handleTap(p: Spot): void {
    switch (this.mode) {
      case 'lobby':
        if (this.touchNameEntry.editor) this.touchNameEntry.tap(p);
        else if (this.touchLobby && inside(NAME, p)) this.touchNameEntry.open();
        else {
          this.nameEntry.finishAll();
          this.lobby.joinByTouch();
          this.mode = 'tracks';
        }
        break;
      case 'tracks': {
        if (inside(PICKER_BACK, p)) this.mode = 'lobby';
        if (inside(PICKER_LAPS, p)) this.lobby.nextLapChoice();
        if (inside(PICKER_DIFFICULTY, p)) this.difficulty.next();
        const track = trackAt(p);
        if (track === this.place.track) this.newRace();
        else if (track >= 0) this.goTo({ track, onDifficulty: false });
        break;
      }
      case 'race':
        if (this.paused) {
          if (inside(RESUME, p)) this.setPaused(false);
          if (inside(QUIT, p)) this.demo('lobby');
        } else if (inside(PAUSE, p)) this.setPaused(true);
        break;
      case 'results':
        if (inside(AGAIN, p)) this.newRace();
        if (inside(TRACKS, p)) this.demo('tracks');
        break;
    }
  }

  private controls(): Controls[] {
    // Holding a pedal or the thumb during the countdown must not count as being stuck.
    if (this.race.time < 0) return this.race.racers.map(() => IDLE);
    return this.race.racers.map((r, i) => {
      const ai = this.aiDrivers[i];
      if (ai) return ai.controls(this.race, r, STEP);
      const device = this.lobby.players[r.player];
      if (device === TOUCH) return this.touchDriver.controls(r.cart, this.input.touch.heading, STEP);
      return this.input.read(device);
    });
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
    const hardest = Math.max(...hits.filter((_, i) => !race.racers[i].skill));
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
      if (e.type === 'finish' && !e.racer.skill) confetti(this.particles, e.racer);
      if (e.type === 'over') {
        this.resultsIn = RESULTS_DELAY;
        this.recordRace();
      }
    }
    this.race.events.length = 0;
  }

  private recordRace(): void {
    const { name } = this.level.track.level;
    const { stats, milestone } = addRace(this.stats.get(name), this.race);
    this.stats.set(name, stats);
    this.milestone = milestone;
  }

  private draw(): void {
    const { renderer, race, clock, lobby } = this;
    const { batch } = renderer;
    renderer.drawGround(clock);
    drawWorld(batch, this.particles, race, clock);
    if (this.mode === 'lobby' && this.touchNameEntry.editor) drawTouchNameScreen(batch, this.touchNameEntry.editor);
    else if (this.mode === 'lobby' && this.touchLobby) drawTouchLobby(batch, this.names.get(TOUCH), clock);
    else if (this.mode === 'lobby') {
      const { laps } = lobby;
      const { names, nameEntry } = this;
      const players = lobby.players.map((device) => (
        { device, name: names.get(device), editor: nameEntry.editor(device), typing: nameEntry.typist === device }));
      drawLobby(batch, { players, laps, pads: this.input.padCount(), muted: this.sound.muted }, clock);
    } else if (this.mode === 'tracks') {
      drawTrackPicker(batch, {
        ...this.place, difficulty: this.difficulty.value, laps: lobby.laps,
        stats: this.stats.get(LEVELS[this.place.track].name), touch: lobby.hasTouch,
      }, clock);
    } else {
      if (this.mode === 'race' && lobby.hasTouch) this.drawTouch();
      drawHud(batch, race, lobby.hasTouch, clock);
      if (this.mode === 'race' && lobby.hasTouch && !this.paused) drawButton(batch, PAUSE);
      if (this.mode === 'results') drawResults(batch, race, this.milestone, lobby.hasTouch, clock);
      if (this.paused) drawPause(batch, this.pauseReason, lobby.hasTouch);
    }
    renderer.present();
  }

  private drawTouch(): void {
    const { renderer, input: { touch } } = this;
    const racer = this.race.racers[this.lobby.players.indexOf(TOUCH)];
    if (!touch.stick || racer.finishTime !== null) return;
    const anchor = renderer.toWorld(touch.stick.anchor);
    const thumb = renderer.toWorld(touch.stick.now);
    drawTouchDrive(renderer.batch, racer.cart, racer.player, touch.heading, anchor, thumb);
  }
}
