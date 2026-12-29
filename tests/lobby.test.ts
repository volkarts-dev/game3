import { describe, expect, it } from 'vitest';
import { Lobby } from '../src/app/lobby';

describe('names of the players', () => {
  it('last until they are forgotten together', () => {
    const lobby = new Lobby();
    expect(lobby.nameOf('wasd')).toBe('');
    lobby.setName('wasd', 'DAN');
    lobby.setName('pad:0', 'MIW');
    expect([lobby.nameOf('wasd'), lobby.nameOf('pad:0')]).toEqual(['DAN', 'MIW']);
    lobby.forgetNames();
    expect([lobby.nameOf('wasd'), lobby.nameOf('pad:0')]).toEqual(['', '']);
  });
});
