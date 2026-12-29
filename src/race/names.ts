import type { Racer } from './types';

/** P1 to P4 for people, the driver's three letters for the computer. */
export const racerName = (r: Racer) => r.skill?.driver ?? `P${r.player + 1}`;
