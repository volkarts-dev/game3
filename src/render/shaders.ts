import { WORLD_H, WORLD_W } from '../core/world';

export const QUAD_VERT = `#version 300 es
in vec2 pos;
out vec2 uv;
uniform float flip;
void main() {
  uv = pos;
  vec2 p = pos * 2.0 - 1.0;
  gl_Position = vec4(p.x, p.y * flip, 0.0, 1.0);
}`;

export const WORLD_FRAG = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D ground;
uniform sampler2D skids;
uniform float time;
uniform float searchlight;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec4 s = texture(skids, uv);
  vec3 c = texture(ground, uv).rgb;
  c = mix(c, s.rgb / max(s.a, 0.001), s.a * 0.55);
  // Cloud shadows drift over the lawn, with a hard dithered edge to stay in the pixel look.
  vec2 px = floor(uv * vec2(${WORLD_W}.0, ${WORLD_H}.0));
  vec2 q = px / 95.0 + vec2(time * 0.09, time * 0.03);
  float n = noise(q) * 0.65 + noise(q * 2.3) * 0.35 + (mod(px.x + px.y, 2.0) - 0.5) * 0.02;
  c *= n > 0.6 ? 0.86 : 1.0;
  // A police helicopter circles over the track, with the same hard edge.
  vec2 spot = vec2(320.0 + sin(time * 0.31) * 250.0, 194.0 + sin(time * 0.47 + 1.0) * 120.0);
  float d = distance(px, spot) + mod(px.x + px.y, 2.0) * 3.0;
  color = vec4(c * (1.0 + searchlight * (d < 34.0 ? 0.3 : d < 44.0 ? 0.15 : 0.0)), 1.0);
}`;

// Scales the low-res frame to any window size: hard pixels, with one smoothed screen pixel between them.
export const SCREEN_FRAG = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D frame;
uniform float scale;
void main() {
  vec2 size = vec2(textureSize(frame, 0));
  vec2 p = uv * size;
  vec2 edge = floor(p + 0.5);
  p = edge + clamp((p - edge) * max(scale, 1.0), -0.5, 0.5);
  color = vec4(texture(frame, p / size).rgb, 1.0);
}`;

export const SPRITE_VERT = `#version 300 es
in vec2 pos;
in vec2 tex;
in vec4 tint;
out vec2 uv;
out vec4 tone;
void main() {
  uv = tex;
  tone = tint;
  gl_Position = vec4(pos / vec2(${WORLD_W / 2}.0, ${WORLD_H / 2}.0) - 1.0, 0.0, 1.0);
}`;

export const SPRITE_FRAG = `#version 300 es
precision mediump float;
in vec2 uv;
in vec4 tone;
out vec4 color;
uniform sampler2D atlas;
void main() {
  vec4 c = texture(atlas, uv);
  if (c.a < 0.5) discard;
  color = vec4(c.rgb * tone.rgb * tone.a, tone.a);
}`;
