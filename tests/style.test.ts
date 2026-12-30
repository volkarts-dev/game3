import { describe, expect, it } from 'vitest';
import { textWidth } from '../src/art/font';
import { styleFrom, trackName } from '../src/style';
import { BACKYARD } from '../src/style/backyard';
import { POLICE } from '../src/style/police';
import { LEVELS } from '../src/track/levels';

describe('style', () => {
  it('comes from the address', () => {
    expect(styleFrom('?style=police')).toBe(POLICE);
    expect(styleFrom('?a=1&style=Police')).toBe(POLICE);
    expect(styleFrom('?style=backyard')).toBe(BACKYARD);
  });

  it('is the backyard without a known name', () => {
    for (const query of ['', '?style=', '?style=pirate', '?police']) expect(styleFrom(query)).toBe(BACKYARD);
  });

  it('only renames tracks that exist, with names that fit on the cards', () => {
    const names = LEVELS.map((level) => level.name);
    for (const name of Object.keys(POLICE.trackNames)) expect(names).toContain(name);
    const shown = LEVELS.map((level) => trackName(level, POLICE));
    expect(new Set(shown).size).toBe(LEVELS.length);
    for (const name of shown) expect(textWidth(name)).toBeLessThan(104);
  });
});
