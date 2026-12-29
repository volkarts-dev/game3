import type { Input, MenuInput } from '../input/input';

const LAP_CHOICES = [1, 3, 5, 10, 20];
const MAX_PLAYERS = 4;

/** Who plays, on which device, and for how many laps. */
export class Lobby {
  /** Input device per player slot. */
  players: string[] = [];
  private lapChoice = 2;

  get laps(): number {
    return LAP_CHOICES[this.lapChoice];
  }

  update(m: MenuInput, input: Input, onJoin: (count: number) => void): void {
    this.players = this.players.filter((p) => !m.brake.includes(p));
    for (const device of m.accelerate) {
      if (this.players.includes(device) || this.players.length >= MAX_PLAYERS) continue;
      this.players.push(device);
      onJoin(this.players.length);
    }
    // A pad that was unplugged gives its slot back.
    this.players = this.players.filter((p) => input.connected(p));
    const [first] = this.players;
    if (m.left.includes(first)) this.lapChoice = Math.max(0, this.lapChoice - 1);
    if (m.right.includes(first)) this.lapChoice = Math.min(LAP_CHOICES.length - 1, this.lapChoice + 1);
  }
}
