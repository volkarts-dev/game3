import { CART_LAYERS, PLAYER_COLORS, type RGB } from './art';
import type { Cart } from './cart';
import { textWidth } from './font';
import { deviceLabel, KEY_LAYOUTS } from './input';
import { currentLap, nextGate, RESCUE_AFTER, standings, timeLeft, type Race, type Racer } from './race';
import type { Renderer } from './renderer';
import { LEVELS } from './levels';
import { BOUNDS, buildCentreline, WORLD_H, WORLD_W } from './track';

const INK: RGB = [18, 20, 28];
const PANEL: RGB = [30, 33, 46];
const PAPER: RGB = [244, 242, 228];
const DIM: RGB = [150, 156, 172];
const ALERT: RGB = [255, 60, 52];
const GOLD: RGB = [255, 210, 74];

const ANGLE_STEPS = 32;
const PLACES = ['1ST', '2ND', '3RD', '4TH'];

interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; color: RGB; sprite: 'puff' | 'drop'; size: number; alpha: number; drag: number;
}

export const formatTime = (t: number) => {
  const minutes = Math.floor(t / 60);
  const seconds = (t % 60).toFixed(2);
  return minutes ? `${minutes}:${seconds.padStart(5, '0')}` : seconds;
};

/** On for the first part of every period; slow enough to be safe to look at. */
const blink = (time: number, period = 0.45) => time % period < period * 0.6;

const MAP_SCALE = 0.2;
export const MAP_COLUMNS = 4;

/** Dots for the small track maps, relative to the map's corner. */
const MAPS = LEVELS.map((level) => {
  const { samples, step } = buildCentreline(level);
  const every = Math.max(1, Math.round(11 / step));
  return samples.filter((_, i) => i % every === 0)
    .map((p) => [Math.round(p.x * MAP_SCALE), Math.round((p.y - BOUNDS.y0) * MAP_SCALE)]);
});

export class Scene {
  private particles: Particle[] = [];

  constructor(public r: Renderer) {}

  reset(): void {
    this.particles = [];
    this.r.clearSkids();
  }

  private spawn(p: Partial<Particle> & { x: number; y: number }): void {
    if (this.particles.length > 500) return;
    const life = p.life ?? 0.5;
    this.particles.push({ vx: 0, vy: 0, color: PAPER, sprite: 'puff', size: 1, alpha: 0.6, drag: 3, ...p, life, max: life });
  }

  /** Skid marks, smoke, dust, sparks and water. */
  effects(race: Race, dt: number, time: number): void {
    const r = this.r;
    const jitter = (n: number) => (Math.random() - 0.5) * n;
    r.beginSkids();
    for (const { cart } of race.racers) {
      const c = Math.cos(cart.angle);
      const s = Math.sin(cart.angle);
      const speed = Math.hypot(cart.vx, cart.vy);
      const sliding = cart.slip > 42;
      if (speed > 25 && (sliding || cart.grass)) {
        for (const side of [-5, 5]) {
          const x = cart.x - c * 6 - s * side;
          const y = cart.y - s * 6 + c * side;
          r.rect(Math.round(x) - 1, Math.round(y) - 1, 2, 2, cart.grass ? [92, 72, 44] : [22, 22, 28], cart.grass ? 0.12 : 0.3);
          if (Math.random() < dt * (sliding ? 26 : 14)) {
            this.spawn({
              x, y, vx: jitter(24) - cart.vx * 0.1, vy: jitter(24) - cart.vy * 0.1,
              color: cart.grass ? [150, 118, 72] : [214, 216, 224], alpha: 0.45, life: 0.35 + Math.random() * 0.3, size: 0.8,
            });
          }
        }
      }
      if (cart.hit > 35) {
        for (let i = 0; i < Math.min(12, cart.hit / 12); i++) {
          this.spawn({ x: cart.x + jitter(10), y: cart.y + jitter(10), vx: jitter(180), vy: jitter(180), color: [255, 226, 120], sprite: 'drop', size: 0.67, alpha: 1, life: 0.3 });
        }
      }
    }
    r.endSkids();

    for (const o of race.track.obstacles) {
      if (o.kind !== 'sprinkler') continue;
      for (const arm of [0, Math.PI]) {
        if (Math.random() > dt * 70) continue;
        const a = time * 1.6 + arm;
        const reach = 45 + Math.random() * 35;
        this.spawn({ x: o.x, y: o.y - 3, vx: Math.cos(a) * reach, vy: Math.sin(a) * reach, color: [190, 232, 255], sprite: 'drop', size: 0.67, alpha: 0.8, life: 0.7, drag: 0.6 });
      }
    }
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-p.drag * dt);
      p.vy *= Math.exp(-p.drag * dt);
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  confetti(racer: Racer): void {
    const c = PLAYER_COLORS[racer.player];
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 40 + Math.random() * 130;
      this.spawn({ x: racer.cart.x, y: racer.cart.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: [c.main, c.light, PAPER, GOLD][i % 4], sprite: 'drop', size: 1, alpha: 1, life: 0.8 + Math.random() * 0.7, drag: 2 });
    }
  }

  /** A cart is a stack of flat slices, each one pixel higher than the last. */
  private stack(player: number, x: number, y: number, angle: number, scale: number): void {
    const a = Math.round((angle / (Math.PI * 2)) * ANGLE_STEPS) * ((Math.PI * 2) / ANGLE_STEPS);
    for (let l = 0; l < CART_LAYERS; l++) {
      for (let k = 0; k < scale; k++) this.r.sprite(`cart:${player}:${l}`, x, y - l * scale - k, a, scale);
    }
  }

  private cart(cart: Cart, player: number): void {
    const x = Math.round(cart.x);
    const y = Math.round(cart.y);
    this.stack(player, x, y, cart.angle, 1);
    // The antenna bends against the direction of travel.
    const ax = x - Math.cos(cart.angle) * 7;
    const ay = y - Math.sin(cart.angle) * 7 - CART_LAYERS;
    for (let i = 0; i < 9; i++) {
      const bend = (i / 9) ** 2;
      this.r.rect(Math.round(ax - cart.vx * 0.022 * bend), Math.round(ay - i - cart.vy * 0.01 * bend), 1, 1, i > 6 ? PLAYER_COLORS[player].light : INK);
    }
  }

  world(race: Race, time: number): void {
    const { r } = this;
    r.begin(time);
    for (const { cart } of race.racers) {
      r.sprite('shadow', Math.round(cart.x) + 2, Math.round(cart.y) + 2, cart.angle, 1, [0, 0, 0], 0.35);
    }
    for (const racer of race.racers) if (racer.guidance !== 'ok') this.guideArrows(race, racer, time);
    for (const racer of [...race.racers].sort((a, b) => a.cart.y - b.cart.y)) {
      if (racer.ghost > 0 && !blink(racer.ghost, 0.2)) continue;
      this.cart(racer.cart, racer.player);
    }
    for (const p of this.particles) {
      const age = p.life / p.max;
      r.sprite(p.sprite, Math.round(p.x) + 0.5, Math.round(p.y) + 0.5, 0, p.size * (p.sprite === 'puff' ? 1.4 - age * 0.7 : 1), p.color, p.alpha * Math.min(1, age * 2));
    }
  }

  /** Chevrons running along the track in the right direction, starting at the lost cart. */
  private guideArrows(race: Race, racer: Racer, time: number): void {
    if (racer.guidance !== 'wrong-way') return;
    const { samples, step } = race.track;
    const flow = (time * 45) % 18;
    for (let k = 0; k < 6; k++) {
      const s = 12 + k * 18 + flow;
      const p = samples[(racer.cart.sample + Math.round(s / step)) % samples.length];
      const angle = Math.atan2(p.ty, p.tx);
      const alpha = Math.min(1, (120 - s) / 50);
      this.r.sprite('chevron', Math.round(p.x) + 1, Math.round(p.y) + 1, angle, 1.6, INK, alpha);
      this.r.sprite('chevron', Math.round(p.x), Math.round(p.y), angle, 1.6, k % 2 ? PAPER : ALERT, alpha);
    }
  }

  /** Speech bubble over a cart that is lost. */
  private bubble(race: Race, racer: Racer, time: number): void {
    const { cart } = racer;
    const wrong = racer.guidance === 'wrong-way';
    const text = wrong ? 'WRONG WAY!' : `MISSED PART ${Math.max(1, Math.ceil(RESCUE_AFTER - racer.missedFor))}`;
    const w = textWidth(text) + 24;
    const x = Math.round(Math.max(BOUNDS.x0 + w / 2, Math.min(BOUNDS.x1 - w / 2, cart.x)));
    const y = Math.round(cart.y) - 36 < BOUNDS.y0 + 2 ? Math.round(cart.y) + 18 : Math.round(cart.y) - 36;
    const on = blink(time);
    const back = on ? ALERT : PAPER;
    const ink = on ? PAPER : ALERT;
    this.r.rect(x - w / 2 - 1, y - 1, w + 2, 15, INK);
    this.r.rect(x - w / 2, y, w, 13, back);
    this.r.text(text, x - w / 2 + 4, y + 3, ink);
    // Small compass that points where to go.
    const n = race.track.samples.length;
    const p = race.track.samples[(cart.sample + 12) % n];
    const gate = nextGate(race, racer);
    const angle = wrong ? Math.atan2(p.ty, p.tx) : Math.atan2(gate.y - cart.y, gate.x - cart.x);
    this.r.sprite('chevron', x + w / 2 - 9, y + 6.5, angle, 0.8, ink);
  }

  hud(race: Race, time: number): void {
    const { r } = this;
    r.rect(0, 0, WORLD_W, 28, INK);
    const w = WORLD_W / 4;
    for (const racer of race.racers) {
      const i = race.racers.indexOf(racer);
      const x = Math.round((WORLD_W - w * race.racers.length) / 2 + i * w);
      const color = PLAYER_COLORS[racer.player];
      const lost = racer.guidance !== 'ok';
      const flash = lost && blink(time);
      r.rect(x + 2, 2, w - 4, 24, flash ? ALERT : PANEL);
      r.rect(x + 2, 2, 22, 24, color.main);
      r.rect(x + 2, 24, 22, 2, color.dark);
      r.text(`P${racer.player + 1}`, x + 8, 10, INK);
      if (lost) {
        r.text(racer.guidance === 'wrong-way' ? 'WRONG WAY!' : 'BACK TO TRACK', x + 30, 10, PAPER);
        continue;
      }
      r.text(PLACES[racer.place - 1], x + 30, 5, racer.place === 1 ? GOLD : PAPER);
      if (racer.finishTime !== null) {
        r.text(`FINISH ${formatTime(racer.finishTime)}`, x + 56, 5, PAPER);
      } else {
        r.text(`LAP ${currentLap(race, racer)}/${race.laps}`, x + 56, 5, PAPER);
      }
      const last = racer.lastLap === null ? '--' : formatTime(racer.lastLap);
      const best = racer.bestLap === null ? '--' : formatTime(racer.bestLap);
      r.text(`${last}`, x + 30, 16, DIM);
      r.text(`BEST ${best}`, x + 74, 16, DIM);
    }
    for (const racer of race.racers) if (racer.guidance !== 'ok') this.bubble(race, racer, time);

    if (race.time < 0) {
      for (const racer of race.racers) {
        r.text(`P${racer.player + 1}`, racer.cart.x, racer.cart.y - 30, PLAYER_COLORS[racer.player].light, 1, 'center', INK);
      }
      r.text(race.track.level.name, WORLD_W / 2, 150, GOLD, 2, 'center', INK);
      const left = Math.ceil(-race.time);
      r.rect(WORLD_W / 2 - 42, 172, 84, 32, INK);
      for (let i = 0; i < 3; i++) r.rect(WORLD_W / 2 - 34 + i * 25, 179, 18, 18, i < 4 - left ? ALERT : [70, 30, 36]);
    } else if (race.time < 1) {
      r.text('GO!', WORLD_W / 2, 170, [120, 240, 110], 5, 'center', INK);
    }
    const closing = timeLeft(race);
    if (closing !== null && !race.over) r.text(`${Math.ceil(closing)}`, WORLD_W / 2, 326, GOLD, 3, 'center', INK);
  }

  lobby(players: string[], laps: number, pads: number, muted: boolean, time: number): void {
    const { r } = this;
    r.rect(0, 0, WORLD_W, WORLD_H, INK, 0.62);
    r.text('BACKYARD RC', WORLD_W / 2, 26 + Math.round(Math.sin(time * 2) * 2), GOLD, 6, 'center', [120, 40, 40]);

    const w = 140;
    const left = (WORLD_W - w * 4 - 30) / 2;
    for (let i = 0; i < 4; i++) {
      const x = left + i * (w + 10);
      const device = players[i];
      const color = PLAYER_COLORS[i];
      r.rect(x - 1, 99, w + 2, 106, device ? color.main : INK);
      r.rect(x, 100, w, 104, PANEL);
      r.text(`P${i + 1}`, x + 6, 106, device ? color.light : DIM);
      if (device) {
        this.stack(i, x + w / 2, 152, time * 1.2 + i, 3);
        r.text(deviceLabel(device), x + w / 2, 190, PAPER, 1, 'center');
      } else if (i === players.length && blink(time, 1.2)) {
        r.text('PRESS', x + w / 2, 138, PAPER, 1, 'center');
        r.text('ACCELERATE', x + w / 2, 150, PAPER, 1, 'center');
        r.text('TO JOIN', x + w / 2, 162, PAPER, 1, 'center');
      }
    }

    const cell = 124;
    const row = (WORLD_W - cell * 5) / 2;
    KEY_LAYOUTS.forEach((k, i) => {
      const slot = players.indexOf(k.id);
      const color = slot >= 0 ? PLAYER_COLORS[slot].main : DIM;
      const x = row + cell * i + cell / 2;
      const cap = (label: string, dx: number, dy: number) => {
        r.rect(x + dx - 7, 220 + dy, 14, 14, INK);
        r.rect(x + dx - 6, 221 + dy, 12, 10, color);
        r.text(label, x + dx, 222 + dy, INK, 1, 'center');
      };
      cap(k.caps[0], 0, 0);
      cap(k.caps[1], -15, 15);
      cap(k.caps[2], 0, 15);
      cap(k.caps[3], 15, 15);
      r.text(k.label, x, 256, slot >= 0 ? PAPER : DIM, 1, 'center');
    });
    const px = row + cell * 4 + cell / 2;
    r.rect(px - 24, 222, 48, 18, pads ? PAPER : DIM);
    r.rect(px - 24, 238, 12, 8, pads ? PAPER : DIM);
    r.rect(px + 12, 238, 12, 8, pads ? PAPER : DIM);
    r.rect(px - 17, 226, 3, 9, INK);
    r.rect(px - 20, 229, 9, 3, INK);
    r.rect(px + 12, 230, 4, 4, INK);
    r.rect(px + 17, 226, 4, 4, INK);
    r.text(pads ? `${pads} GAMEPAD${pads > 1 ? 'S' : ''}` : 'GAMEPAD: PRESS A', px, 256, pads ? PAPER : DIM, 1, 'center');

    r.text(`P1 STEERS LAPS  ← ${laps} →`, WORLD_W / 2, 280, players.length ? PAPER : DIM, 1, 'center');
    if (players.length === 0) r.text('2-4 PLAYERS ON ONE SCREEN', WORLD_W / 2, 300, GOLD, 2, 'center', INK);
    else if (blink(time, 1)) {
      r.text(players.length === 1 ? 'ENTER / START: PRACTICE' : 'ENTER / START: TRACKS', WORLD_W / 2, 300, GOLD, 2, 'center', INK);
    }
    r.text(`BRAKE: LEAVE   ESC: PAUSE   M: SOUND ${muted ? 'OFF' : 'ON'}`, WORLD_W / 2, 334, DIM, 1, 'center');
  }

  tracks(selected: number, laps: number, time: number): void {
    const { r } = this;
    r.rect(0, 0, WORLD_W, WORLD_H, INK, 0.55);
    r.text('PICK A TRACK', WORLD_W / 2, 22, GOLD, 4, 'center', [120, 40, 40]);
    const w = 140;
    const h = 100;
    const left = (WORLD_W - w * MAP_COLUMNS - 10 * (MAP_COLUMNS - 1)) / 2;
    MAPS.forEach((dots, i) => {
      const x = left + (i % MAP_COLUMNS) * (w + 10);
      const y = 76 + Math.floor(i / MAP_COLUMNS) * (h + 14);
      const on = i === selected;
      r.rect(x - 2, y - 2, w + 4, h + 4, on ? (blink(time, 0.9) ? GOLD : PAPER) : INK);
      r.rect(x, y, w, h, on ? [52, 96, 52] : PANEL);
      const ox = x + 6;
      const oy = y + 10;
      const thick = Math.round(LEVELS[i].halfWidth * 2 * MAP_SCALE) - 2;
      for (const [dx, dy] of dots) r.rect(ox + dx - thick / 2 - 1, oy + dy - thick / 2 - 1, thick + 2, thick + 2, INK);
      for (const [dx, dy] of dots) r.rect(ox + dx - thick / 2, oy + dy - thick / 2, thick, thick, on ? PAPER : DIM);
      const lead = dots[Math.floor((time * 12) % dots.length)];
      r.rect(ox + dots[0][0] - 1, oy + dots[0][1] - thick / 2 - 1, 2, thick + 2, ALERT);
      if (on) r.rect(ox + lead[0] - 3, oy + lead[1] - 3, 6, 6, ALERT);
      r.text(LEVELS[i].name, x + w / 2, y + h - 12, on ? GOLD : PAPER, 1, 'center');
    });
    r.text(`${laps} LAP${laps > 1 ? 'S' : ''}`, WORLD_W / 2, 304, PAPER, 1, 'center');
    r.text('STEER: CHOOSE   ENTER / START / PAD A: RACE!   ESC / PAD B: BACK', WORLD_W / 2, 322, GOLD, 1, 'center', INK);
  }

  results(race: Race, time: number): void {
    const { r } = this;
    const list = standings(race);
    const h = 78 + list.length * 24;
    const y = Math.round((WORLD_H - h) / 2) + 10;
    r.rect(130, y - 2, 380, h + 4, GOLD);
    r.rect(132, y, 376, h, INK);
    const winner = list[0];
    r.text(list.length > 1 ? `P${winner.player + 1} ${PLAYER_COLORS[winner.player].name} WINS!` : 'FINISHED!', WORLD_W / 2, y + 12, PLAYER_COLORS[winner.player].light, 3, 'center');
    const best = Math.min(...list.map((x) => x.bestLap ?? Infinity));
    list.forEach((racer, i) => {
      const top = y + 46 + i * 24;
      r.rect(140, top, 360, 20, PANEL);
      r.rect(140, top, 4, 20, PLAYER_COLORS[racer.player].main);
      r.text(PLACES[i], 152, top + 7, i === 0 ? GOLD : PAPER);
      this.stack(racer.player, 196, top + 13, 0, 1);
      r.text(`P${racer.player + 1}`, 216, top + 7, PAPER);
      r.text(racer.finishTime === null ? 'NOT FINISHED' : formatTime(racer.finishTime), 244, top + 7, PAPER);
      if (racer.bestLap !== null) {
        r.text(`BEST LAP ${formatTime(racer.bestLap)}`, 492, top + 7, racer.bestLap === best ? GOLD : DIM, 1, 'right');
      }
    });
    if (blink(time, 1)) r.text('ENTER / START: AGAIN    ESC: TRACKS', WORLD_W / 2, y + h - 18, PAPER, 1, 'center');
  }

  pause(reason: string | null): void {
    const { r } = this;
    r.rect(0, 28, WORLD_W, WORLD_H - 28, INK, 0.6);
    r.text(reason ?? 'PAUSED', WORLD_W / 2, 150, GOLD, reason ? 2 : 5, 'center', INK);
    r.text('ENTER / START: GO ON    ESC: MENU', WORLD_W / 2, 206, PAPER, 1, 'center', INK);
  }
}
