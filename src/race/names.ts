import type { Racer } from './types';

/** Three letters for computer drivers and for people who entered a name, otherwise P1 to P4. */
export const racerName = (r: Racer) => r.skill?.driver ?? (r.name || `P${r.player + 1}`);
