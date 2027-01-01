# Backyard RC

A top-down pixel art RC cart racer for 1 to 4 players on one screen, drawn with WebGL 2.
Every race has four carts: computer drivers with different skills (Zoe the pro, Max from the club, Bob the rookie) take the free places.
There are five difficulties, from beginner to expert, where Zoe makes no mistakes. The gaps between the three stay the same.

| Player input | Accelerate | Brake / reverse | Steer |
| --- | --- | --- | --- |
| WASD | W | S | A / D |
| Arrows | ↑ | ↓ | ← / → |
| IJKL | I | K | J / L |
| Numpad | 8 | 5 | 4 / 6 |
| Gamepad | RT or A | LT, B or X | Left stick or d-pad |

The track picker shows statistics for the selected track: length, best player lap, races, wins and the ten best laps by
players. Computer drivers do not count for any of them. During a race, a player's best lap that is a top ten time is
highlighted.
They are stored in the browser, so every device has its own.

Players who enter the top ten put in a three-letter name on the end screen, all at the same time. Up and down change
the letter, left and right move between the boxes. On a gamepad use the d-pad or stick, A for the next box and B to
go back. On OK, A or up accepts the name, and B or down cancels. A player who has the keyboard alone can just type
the name and press Enter. A name lasts while the players go on to the next race, and is forgotten on the join screen.

Accelerate exactly on GO for a kick start. The first press after the last red light counts, so hammering does not help.
Computer drivers try it too: the better the driver and the higher the difficulty, the more often it works.

Add `?style=police` to the address for the police style: patrol cars with flashing roof lights, city streets
with road blocks, and menus to match. Driving, track shapes, menus and best laps are the same in both styles.

On a phone, tap to play and drag your thumb in the direction the cart should go: the further, the faster.
Lift it to roll out. The cart backs up by itself when you drag behind it or when it is stuck.

Press accelerate to join and brake to leave.
Enter, Space or Start leads to the track picker with its eight
tracks, and then to the race. The difficulty is above the tracks: go up to it and steer to change it.
Esc or Select pauses, M mutes.
Many keyboards cannot report more than a few keys at once, so use gamepads for some of the players in a
three or four player race.

## Development

```sh
npm install
npm run dev     # local server
npm test        # track, lap and wrong-way rules
npm run build   # output in dist/
```

Tracks are data in `src/track/levels.ts`: add a list of centreline points and the picker, garden, crossings,
lap gates and tests pick it up. All art and sound is generated in code.

### Source layout

| Folder | What is in it |
| --- | --- |
| `src/app` | The game loop, the lobby state and moving between screens |
| `src/race` | Cart physics, laps, wrong-way guidance and standings. No drawing |
| `src/track` | Level data, and the centreline, crossings and obstacles built from it |
| `src/input` | Keyboard layouts and gamepads |
| `src/art` | Pixel art made in code: carts, font, lawn and asphalt |
| `src/style` | The styles that `?style=` can choose: colours, ground, obstacles and carts |
| `src/render` | WebGL: shaders, sprite batch and the scaled frame |
| `src/scene` | Carts, particles and guide arrows on the track |
| `src/ui` | HUD and menu screens |
| `src/names` | Three-letter name entry for keys, gamepads and touch |
| `src/stats` | Best laps, races and wins per track, kept in the browser |
| `src/audio` | Synthesised sound |
| `src/core` | World size, small maths helpers and the seeded random generator |

## Publishing

`.github/workflows/pages.yml` tests and builds every pull request, and publishes `main` to GitHub Pages.
Turn it on once under Settings > Pages > Source: GitHub Actions. A private repository needs a paid
GitHub plan for Pages, and the published page is public either way.
