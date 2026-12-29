import type { RGB } from '../art/palette';
import type { SpriteBatch } from '../render/sprite-batch';
import { PAPER } from '../ui/theme';

interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; color: RGB; sprite: 'puff' | 'drop'; size: number; alpha: number; drag: number;
}

const MAX_PARTICLES = 500;

export class Particles {
  private list: Particle[] = [];

  clear(): void {
    this.list = [];
  }

  spawn(p: Partial<Particle> & { x: number; y: number }): void {
    if (this.list.length > MAX_PARTICLES) return;
    const life = p.life ?? 0.5;
    this.list.push({ vx: 0, vy: 0, color: PAPER, sprite: 'puff', size: 1, alpha: 0.6, drag: 3, ...p, life, max: life });
  }

  step(dt: number): void {
    for (const p of this.list) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-p.drag * dt);
      p.vy *= Math.exp(-p.drag * dt);
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  draw(r: SpriteBatch): void {
    for (const p of this.list) {
      const age = p.life / p.max;
      r.sprite(p.sprite, Math.round(p.x) + 0.5, Math.round(p.y) + 0.5, 0, p.size * (p.sprite === 'puff' ? 1.4 - age * 0.7 : 1), p.color, p.alpha * Math.min(1, age * 2));
    }
  }
}
