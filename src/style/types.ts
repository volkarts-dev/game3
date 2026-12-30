import type { Ctx } from '../art/canvas';
import type { RGB } from '../art/palette';
import type { Obstacle, Track } from '../track/types';

export interface UiColors {
  ink: RGB;
  panel: RGB;
  paper: RGB;
  dim: RGB;
  alert: RGB;
  gold: RGB;
  /** Behind the highlighted track or difficulty. */
  selected: RGB;
  title: RGB;
  titleEdge: RGB;
}

export interface GroundStyle {
  /** From the worn middle of the track to its clean edge. */
  asphalt: [RGB, RGB, RGB];
  /** Single pixels scattered over the asphalt. */
  fleck: RGB;
  line: RGB;
  /** Hatching where the track crosses itself. */
  crossing: RGB;
  /** The two kerb colours in bends, each lit and in shade. */
  kerbs: [Shaded, Shaded];
  /** The edge of the track on straights. */
  edge: Shaded;
  /**
   * Colour of a pixel beside the track. `out` is the distance to the track edge in pixels, made uneven.
   * `patch` and `wobble` are coarse and fine noise, and `dither` is the threshold of this pixel, all 0 to 1.
   */
  offTrack: (x: number, y: number, out: number, patch: number, wobble: number, dither: number) => RGB;
  /** Flat decoration beside the track. Nothing here can be hit. */
  decorate: (g: Ctx, track: Track, rand: () => number) => void;
  /** Around the playfield, at BOUNDS. */
  border: (g: Ctx) => void;
  obstacle: (g: Ctx, o: Obstacle) => void;
  /** Marks that carts leave beside the track, and what they throw up. */
  mark: RGB;
  dust: RGB;
}

export interface Shaded { lit: RGB; shade: RGB }

/** How the game looks. Styles never change the driving, the track shapes or the order of the menus. */
export interface Style {
  title: string;
  /** Around the frame, when the window has another shape. */
  background: RGB;
  ui: UiColors;
  /** Names to show instead of the ones in the level data. Statistics keep using the level's own name. */
  trackNames: Record<string, string>;
  ground: GroundStyle;
  /** One horizontal slice of a cart, see `cart-layers.ts`. */
  cartLayer: (g: Ctx, x: number, y: number, layer: number, player: number) => void;
  /** Police extras: flashing roof lights, a searchlight, and checks and badges in the menus. */
  police: boolean;
}
