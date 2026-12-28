import { buildAtlas, paintTrack } from './art';
import { Sound } from './audio';
import { autopilot } from './autopilot';
import type { Controls } from './cart';
import { deviceLabel, Input } from './input';
import { LEVELS } from './levels';
import { createRace, STEP, stepRace, type Race } from './race';
import { Renderer } from './renderer';
import { MAP_COLUMNS, Scene } from './scene';
import { buildTrack, type Track } from './track';

const LAP_CHOICES = [1, 3, 5, 10, 20];
const DEMO_LANES = [-9, 9, -3, 4];

type Mode = 'lobby' | 'tracks' | 'race' | 'results';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const atlas = buildAtlas();

const built = new Map<number, { track: Track; ground: HTMLCanvasElement }>();
function loadLevel(i: number) {
  let entry = built.get(i);
  if (!entry) {
    const track = buildTrack(LEVELS[i]);
    entry = { track, ground: paintTrack(track) };
    built.set(i, entry);
  }
  return entry;
}

function start(): void {
  let level = 0;
  let { track, ground } = loadLevel(level);
  const scene = new Scene(new Renderer(canvas, atlas, ground));
  const input = new Input();
  const sound = new Sound();

  let mode: Mode = 'lobby';
  let race: Race;
  let paused = false;
  let pauseReason: string | null = null;
  /** Input device per player slot. */
  let players: string[] = [];
  let laps = 2;
  let clock = 0;
  let lag = 0;
  let resultsIn = 0;

  /** Carts drive themselves behind the menus. */
  const demo = (menuMode: 'lobby' | 'tracks') => {
    mode = menuMode;
    paused = false;
    race = createRace(track, [0, 1, 2, 3], 9999);
    race.time = 0;
    scene.reset();
  };
  const pickLevel = (i: number) => {
    level = (i + LEVELS.length) % LEVELS.length;
    ({ track, ground } = loadLevel(level));
    scene.r.setGround(ground);
    demo('tracks');
  };
  const newRace = () => {
    mode = 'race';
    paused = false;
    race = createRace(track, players.map((_, i) => i), LAP_CHOICES[laps]);
    scene.reset();
  };
  const setPaused = (on: boolean, reason: string | null = null) => {
    paused = on;
    pauseReason = reason;
  };
  demo('lobby');

  const inMenu = () => mode === 'lobby' || mode === 'tracks';
  const controls = (): Controls[] => race.racers.map((r, i) => (inMenu()
    ? autopilot(track, r.cart, DEMO_LANES[i], 0.92 - i * 0.03)
    : input.read(players[r.player])));

  function menu(): void {
    const m = input.menu();
    if (m.mute) sound.toggleMute();
    if (mode === 'lobby') {
      for (const d of m.brake) {
        if (players.includes(d)) players = players.filter((p) => p !== d);
      }
      for (const d of m.accelerate) {
        if (players.includes(d) || players.length >= 4) continue;
        players.push(d);
        sound.beep(440 + players.length * 110);
      }
      // A pad that was unplugged gives its slot back.
      players = players.filter((p) => input.connected(p));
      if (m.left.includes(players[0])) laps = Math.max(0, laps - 1);
      if (m.right.includes(players[0])) laps = Math.min(LAP_CHOICES.length - 1, laps + 1);
      if (m.start && players.length > 0) mode = 'tracks';
    } else if (mode === 'tracks') {
      const joined = (list: string[]) => list.filter((d) => players.includes(d));
      const pad = (d: string) => d.startsWith('pad:');
      const accelerate = joined(m.accelerate);
      const brake = joined(m.brake);
      // On keys, accelerate and brake are up and down. On a pad they are the A and B buttons.
      const step = joined(m.right).length - joined(m.left).length
        + MAP_COLUMNS * (brake.filter((d) => !pad(d)).length - accelerate.filter((d) => !pad(d)).length);
      if (m.back || brake.some(pad)) mode = 'lobby';
      else if (m.start || accelerate.some(pad)) newRace();
      else if (step !== 0) pickLevel(level + step);
    } else if (mode === 'race') {
      const gone = players.find((p) => !input.connected(p));
      if (paused) {
        if (m.back) demo('lobby');
        else if (m.start && !gone) setPaused(false);
      } else if (gone) setPaused(true, `${deviceLabel(gone)} DISCONNECTED`);
      else if (m.start || m.back) setPaused(true);
    } else {
      if (m.back) demo('tracks');
      else if (m.start) newRace();
    }
  }

  function events(): void {
    for (const e of race.events) {
      if (inMenu()) continue;
      if (e.type === 'light') sound.beep(392, 0.18);
      if (e.type === 'go') sound.beep(784, 0.45);
      if (e.type === 'lap') sound.beep(e.final ? 988 : 659, 0.15);
      if (e.type === 'wrong-way') [0, 0.16].forEach((d) => sound.beep(170, 0.14, d, 0.22));
      if (e.type === 'rescue') sound.beep(330, 0.2);
      if (e.type === 'finish') {
        scene.confetti(e.racer);
        sound.fanfare();
      }
      if (e.type === 'over') resultsIn = 1.6;
    }
    race.events.length = 0;
  }

  let last = performance.now();
  function frame(now: number): void {
    // After a hidden tab or a hitch, slow down instead of jumping ahead.
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    clock += dt;
    menu();
    if (!paused) {
      lag += dt;
      const hits = race.racers.map(() => 0);
      while (lag >= STEP) {
        lag -= STEP;
        stepRace(race, controls());
        race.racers.forEach((r, i) => { hits[i] = Math.max(hits[i], r.cart.hit); });
      }
      race.racers.forEach((r, i) => { r.cart.hit = hits[i]; });
      const hardest = Math.max(...hits);
      if (mode === 'race' && hardest > 35) sound.bump(hardest);
      events();
      scene.effects(race, dt, clock);
      if (mode === 'race' && race.over) {
        resultsIn -= dt;
        if (resultsIn <= 0) mode = 'results';
      }
    }
    sound.drive(mode === 'race' && !paused ? race.racers : []);

    scene.world(race, clock);
    if (mode === 'lobby') scene.lobby(players, LAP_CHOICES[laps], input.padCount(), sound.muted, clock);
    else if (mode === 'tracks') scene.tracks(level, LAP_CHOICES[laps], clock);
    else {
      scene.hud(race, clock);
      if (mode === 'results') scene.results(race, clock);
      if (paused) scene.pause(pauseReason);
    }
    scene.r.end();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'race') setPaused(true);
  });
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    scene.r = new Renderer(canvas, atlas, ground);
  });

  if (import.meta.env.DEV) {
    Object.assign(window, { game: { get race() { return race; }, get mode() { return mode; }, get players() { return players; }, get track() { return track; }, autopilot } });
  }
}

try {
  start();
} catch (error) {
  console.error(error);
  document.querySelector<HTMLElement>('#error')!.hidden = false;
}
