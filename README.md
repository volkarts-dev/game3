# Backyard RC

A top-down pixel art RC cart racer for 2 to 4 players on one screen, drawn with WebGL 2.
One player can practise alone.

| Player input | Accelerate | Brake / reverse | Steer |
| --- | --- | --- | --- |
| WASD | W | S | A / D |
| Arrows | ↑ | ↓ | ← / → |
| IJKL | I | K | J / L |
| Numpad | 8 | 5 | 4 / 6 |
| Gamepad | RT or A | LT, B or X | Left stick or d-pad |

Press accelerate to join and brake to leave. Enter, Space or Start leads to the track picker with its eight
tracks, and then to the race. Esc pauses, M mutes.
Many keyboards cannot report more than a few keys at once, so use gamepads for some of the players in a
three or four player race.

## Development

```sh
npm install
npm run dev     # local server
npm test        # track, lap and wrong-way rules
npm run build   # output in dist/
```

Tracks are data in `src/levels.ts`: add a list of centreline points and the picker, garden, crossings,
lap gates and tests pick it up. All art and sound is generated in code.

## Publishing

`.github/workflows/pages.yml` tests and builds every pull request, and publishes `main` to GitHub Pages.
Turn it on once under Settings > Pages > Source: GitHub Actions. A private repository needs a paid
GitHub plan for Pages, and the published page is public either way.
