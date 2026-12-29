import { buildAtlas } from '../art/atlas';
import { playRaceEvent } from '../audio/race-sounds';
import { Sound } from '../audio/sound';
import { deviceLabel, Input, type MenuInput } from '../input/input';
import { TOUCH } from '../input/touch';
import { NameEntry } from '../names/name-entry';
import { TouchNameEntry } from '../names/touch-name-entry';
import { AiDriver } from '../race/ai-driver';
import { IDLE, type Controls } from '../race/controls';
import { fillGrid } from '../race/difficulty';
import { createRace, STEP, stepRace } from '../race/race';
import { HeadingDriver } from '../race/steer-towards';
import type { Race, Racer } from '../race/types';
import { Renderer } from '../render/renderer';
import { confetti, raceEffects } from '../scene/effects';
import { Particles } from '../scene/particles';
import { drawTouchDrive } from '../scene/touch-view';
import { drawWorld } from '../scene/world';
import { StatsStore } from '../stats/stats-store';
import { racerName } from '../race/names';
import { addRace, NO_STATS, renameEntry, topTenRacers, type Milestone, type NewEntry } from '../stats/track-stats';
import { LEVELS } from '../track/levels';
import { AGAIN, drawButton, inside, PAUSE, PICKER_BACK, PICKER_DIFFICULTY, PICKER_LAPS, QUIT, RESUME, TRACKS, type Spot } from '../ui/buttons';
import { drawHud } from '../ui/hud';
import { drawLobby } from '../ui/lobby';
import { drawNameCards, type NameCard } from '../ui/name-cards';
import { drawPause } from '../ui/pause';
import { CARDS_TOP, drawResults } from '../ui/results';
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
  /** Statistics of the track from before the race. */
  private statsBefore = NO_STATS;
  private topTen = new Set<Racer>();
  private milestone: Milestone = null;
  /** Players who entered the top ten in the last race. */
  private entered: NewEntry[] = [];
  private nameEntry = new NameEntry(
    (device) => this.lobby.nameOf(device), () => this.sound.tick(), (device, name) => this.acceptName(device, name));
  private touchNameEntry = new TouchNameEntry(
    (device) => this.lobby.nameOf(device), () => this.sound.tick(), (device, name) => this.acceptName(device, name));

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

  /** Names last while people go on racing. From the join screen, someone else may take over. */
  private toLobby(): void {
    this.lobby.forgetNames();
    this.mode = 'lobby';
  }

  private quitRace(): void {
    this.demo('lobby');
    this.toLobby();
  }

  /** Players take the first places on the grid, computer drivers the rest. */
  private newRace(): void {
    const { players, laps } = this.lobby;
    const skills = [...players.map(() => null), ...fillGrid(GRID_SIZE - players.length, this.difficulty.value)];
    this.statsBefore = this.stats.get(this.level.track.level.name);
    this.topTen.clear();
    const names = players.map((device) => this.lobby.nameOf(device));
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

  private handleMenus(dt: number): void {
    const m = this.input.menu();
    if (m.mute) this.sound.toggleMute();
    switch (this.mode) {
      case 'lobby':
        this.lobby.update(m, this.input, (count) => this.sound.beep(440 + count * 110));
        if (m.start && this.lobby.players.length > 0) this.mode = 'tracks';
        break;
      case 'tracks': {
        const choice = readTrackChoice(m, this.lobby.players);
        if (choice?.type === 'back') this.toLobby();
        if (choice?.type === 'race') this.newRace();
        if (choice?.type === 'move') this.movePicker(choice.dx, choice.dy);
        break;
      }
      case 'race': {
        const gone = this.lobby.players.find((p) => !this.input.connected(p));
        if (this.paused) {
          if (m.back) this.quitRace();
          else if (m.start && !gone) this.setPaused(false);
        } else if (gone) this.setPaused(true, `${deviceLabel(gone)} DISCONNECTED`);
        else if (m.start || m.back) this.setPaused(true);
        break;
      }
      case 'results':
        if (this.enteringNames) this.handleNames(m, dt);
        else if (m.back) this.demo('tracks');
        else if (m.start) this.newRace();
        break;
    }
  }

  private handleTap(p: Spot): void {
    switch (this.mode) {
      case 'lobby':
        this.lobby.joinByTouch();
        this.mode = 'tracks';
        break;
      case 'tracks': {
        if (inside(PICKER_BACK, p)) this.toLobby();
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
          if (inside(QUIT, p)) this.quitRace();
        } else if (inside(PAUSE, p)) this.setPaused(true);
        break;
      case 'results':
        if (this.enteringNames) this.touchNameEntry.tap(p);
        else if (inside(AGAIN, p)) this.newRace();
        else if (inside(TRACKS, p)) this.demo('tracks');
        break;
    }
  }

  private controls(): Controls[] {
    return this.race.racers.map((r, i) => {
      const ai = this.aiDrivers[i];
      if (ai) return ai.controls(this.race, r, STEP);
      const device = this.lobby.players[r.player];
      if (device === TOUCH) {
        const { heading } = this.input.touch;
        // During the countdown only the moment of accelerating matters, and the cart is not stuck.
        if (this.race.time < 0) return { ...IDLE, throttle: heading?.power ?? 0 };
        return this.touchDriver.controls(r.cart, heading, STEP);
      }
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
      if (this.resultsIn <= 0) this.showResults();
    }
  }

  private handleEvents(): void {
    for (const e of this.race.events) {
      if (this.inMenu) continue;
      playRaceEvent(this.sound, e);
      if (e.type === 'lap' || e.type === 'finish') this.topTen = topTenRacers(this.statsBefore, this.race);
      if (e.type === 'finish' && !e.racer.skill) confetti(this.particles, e.racer);
      if (e.type === 'over') {
        this.resultsIn = RESULTS_DELAY;
        this.recordRace();
      }
    }
    this.race.events.length = 0;
  }

  private recordRace(): void {
    const { stats, milestone, entered } = addRace(this.statsBefore, this.race);
    this.stats.set(this.level.track.level.name, stats);
    this.milestone = milestone;
    this.entered = entered;
  }

  /** Everyone who entered the top ten gets to enter a name, all at the same time. */
  private showResults(): void {
    this.mode = 'results';
    const devices = this.entered.map((e) => this.lobby.players[e.player]);
    this.input.releaseKeys();
    this.nameEntry.open(devices.filter((d) => d !== TOUCH));
    if (devices.includes(TOUCH)) this.touchNameEntry.open();
  }

  private get enteringNames(): boolean {
    return this.nameEntry.active || this.touchNameEntry.editor !== null;
  }

  private handleNames(m: MenuInput, dt: number): void {
    const { nameEntry, touchNameEntry, input } = this;
    nameEntry.update(m, input, dt);
    nameEntry.keepOnly((device) => input.connected(device));
    const { longPress } = input.touch;
    touchNameEntry.hold(longPress && this.renderer.toWorld(longPress), dt);
  }

  /** The top ten already has the entry, under the name the player raced with. */
  private acceptName(device: string, name: string): void {
    const track = this.level.track.level.name;
    const player = this.lobby.players.indexOf(device);
    const entry = this.entered.find((e) => e.player === player);
    if (!entry) return;
    const racer = this.race.racers[player];
    racer.name = name;
    this.lobby.setName(device, name);
    this.stats.set(track, renameEntry(this.stats.get(track), entry.place, racerName(racer)));
  }

  private draw(): void {
    const { renderer, race, clock, lobby } = this;
    const { batch } = renderer;
    renderer.drawGround(clock);
    drawWorld(batch, this.particles, race, clock);
    if (this.mode === 'lobby' && this.touchLobby) drawTouchLobby(batch, clock);
    else if (this.mode === 'lobby') {
      const { players, laps } = lobby;
      drawLobby(batch, { players, laps, pads: this.input.padCount(), muted: this.sound.muted }, clock);
    } else if (this.mode === 'tracks') {
      drawTrackPicker(batch, {
        ...this.place, difficulty: this.difficulty.value, laps: lobby.laps,
        stats: this.stats.get(LEVELS[this.place.track].name), touch: lobby.hasTouch,
      }, clock);
    } else {
      if (this.mode === 'race' && lobby.hasTouch) this.drawTouch();
      drawHud(batch, race, this.topTen, lobby.hasTouch, clock);
      if (this.mode === 'race' && lobby.hasTouch && !this.paused) drawButton(batch, PAUSE);
      if (this.mode === 'results') this.drawEnd();
      if (this.paused) drawPause(batch, this.pauseReason, lobby.hasTouch);
    }
    renderer.present();
  }

  private drawEnd(): void {
    const { renderer: { batch }, race, clock, lobby, nameEntry, touchNameEntry } = this;
    const entered: NameCard[] = this.entered.map((e) => {
      const device = lobby.players[e.player];
      return { ...e, device, name: racerName(race.racers[e.player]), editor: nameEntry.editor(device), typing: nameEntry.typist === device };
    });
    if (touchNameEntry.editor) {
      const mine = entered.find((c) => c.device === TOUCH)!;
      drawTouchNameScreen(batch, touchNameEntry.editor, mine, entered.filter((c) => c !== mine), clock);
      return;
    }
    const waiting = this.enteringNames;
    // On a touch screen, the buttons need the room of the cards afterwards.
    const cards = entered.length > 0 && (waiting || !lobby.hasTouch);
    drawResults(batch, race, { milestone: this.milestone, touch: lobby.hasTouch, cards, waiting }, clock);
    if (cards) drawNameCards(batch, entered, CARDS_TOP, clock);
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
