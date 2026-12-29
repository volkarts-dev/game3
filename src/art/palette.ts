/** All art is drawn in code, so there are no image files to load. */

export type RGB = [number, number, number];

export const PLAYER_COLORS: { main: RGB; dark: RGB; light: RGB; name: string }[] = [
  { name: 'RED', main: [232, 67, 63], dark: [150, 34, 50], light: [255, 138, 112] },
  { name: 'BLUE', main: [58, 134, 240], dark: [34, 72, 160], light: [130, 196, 255] },
  { name: 'YELLOW', main: [250, 196, 50], dark: [190, 116, 30], light: [255, 236, 140] },
  { name: 'PURPLE', main: [182, 92, 226], dark: [104, 46, 150], light: [226, 164, 255] },
];

export const css = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;
