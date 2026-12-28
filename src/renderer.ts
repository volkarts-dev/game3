import type { Atlas, RGB, Sprite } from './art';
import { GLYPH_W, textWidth } from './font';
import { WORLD_H, WORLD_W } from './track';

const QUAD_VERT = `#version 300 es
in vec2 pos;
out vec2 uv;
uniform float flip;
void main() {
  uv = pos;
  vec2 p = pos * 2.0 - 1.0;
  gl_Position = vec4(p.x, p.y * flip, 0.0, 1.0);
}`;

const WORLD_FRAG = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D ground;
uniform sampler2D skids;
uniform float time;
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
  color = vec4(c * (n > 0.6 ? 0.86 : 1.0), 1.0);
}`;

// Scales the low-res frame to any window size: hard pixels, with one smoothed screen pixel between them.
const SCREEN_FRAG = `#version 300 es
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

const SPRITE_VERT = `#version 300 es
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

const SPRITE_FRAG = `#version 300 es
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

const MAX_QUADS = 6000;
const VERTEX_BYTES = 20;
const WHITE: RGB = [255, 255, 255];

interface Target { texture: WebGLTexture; buffer: WebGLFramebuffer }

/** Draws everything into a 640x360 frame in WebGL, then scales that frame to the window. */
export class Renderer {
  private gl: WebGL2RenderingContext;
  private sprites: Map<string, Sprite>;
  private atlasSize: number;
  private programs: { world: WebGLProgram; screen: WebGLProgram; sprite: WebGLProgram };
  private quad: WebGLVertexArrayObject;
  private batch: WebGLVertexArrayObject;
  private batchBuffer: WebGLBuffer;
  private data = new ArrayBuffer(MAX_QUADS * 4 * VERTEX_BYTES);
  private floats = new Float32Array(this.data);
  private bytes = new Uint8Array(this.data);
  private count = 0;
  private atlas: WebGLTexture;
  private ground: WebGLTexture;
  private frame: Target;
  private skids: Target;
  private uniforms = new Map<string, WebGLUniformLocation | null>();

  constructor(private canvas: HTMLCanvasElement, atlas: Atlas, ground: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
    if (!gl) throw new Error('WebGL 2 is not available');
    this.gl = gl;
    this.sprites = atlas.sprites;
    this.atlasSize = atlas.image.width;
    this.programs = {
      world: this.program(QUAD_VERT, WORLD_FRAG),
      screen: this.program(QUAD_VERT, SCREEN_FRAG),
      sprite: this.program(SPRITE_VERT, SPRITE_FRAG),
    };

    this.quad = gl.createVertexArray()!;
    gl.bindVertexArray(this.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.batch = gl.createVertexArray()!;
    gl.bindVertexArray(this.batch);
    this.batchBuffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.batchBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, VERTEX_BYTES, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, VERTEX_BYTES, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, VERTEX_BYTES, 16);
    const indices = new Uint16Array(MAX_QUADS * 6);
    for (let i = 0; i < MAX_QUADS; i++) indices.set([0, 1, 2, 2, 1, 3].map((v) => v + i * 4), i * 6);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    this.atlas = this.texture(atlas.image, gl.NEAREST);
    this.ground = this.texture(ground, gl.NEAREST);
    this.frame = this.target(gl.LINEAR);
    this.skids = this.target(gl.NEAREST);
    this.clearSkids();
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private program(vert: string, frag: string): WebGLProgram {
    const { gl } = this;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    ['pos', 'tex', 'tint'].forEach((name, i) => gl.bindAttribLocation(program, i, name));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      const logs = gl.getAttachedShaders(program)!.map((s) => gl.getShaderInfoLog(s)).join('\n');
      throw new Error(`Shader failed: ${gl.getProgramInfoLog(program)}\n${logs}`);
    }
    return program;
  }

  private texture(image: HTMLCanvasElement | null, filter: number): WebGLTexture {
    const { gl } = this;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, WORLD_W, WORLD_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  private target(filter: number): Target {
    const { gl } = this;
    const texture = this.texture(null, filter);
    const buffer = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, buffer };
  }

  private uniform(program: WebGLProgram, key: keyof Renderer['programs'], name: string) {
    const id = `${key}.${name}`;
    if (!this.uniforms.has(id)) this.uniforms.set(id, this.gl.getUniformLocation(program, name));
    return this.uniforms.get(id)!;
  }

  private bind(unit: number, texture: WebGLTexture): void {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
  }

  setGround(ground: HTMLCanvasElement): void {
    this.gl.deleteTexture(this.ground);
    this.gl.activeTexture(this.gl.TEXTURE0);
    this.ground = this.texture(ground, this.gl.NEAREST);
  }

  clearSkids(): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.skids.buffer);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  /** Everything drawn between this and endSkids() stays on the ground for the whole race. */
  beginSkids(): void {
    this.count = 0;
  }

  endSkids(): void {
    this.flush(this.skids);
  }

  begin(time: number): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame.buffer);
    gl.viewport(0, 0, WORLD_W, WORLD_H);
    gl.disable(gl.BLEND);
    const p = this.programs.world;
    gl.useProgram(p);
    gl.uniform1i(this.uniform(p, 'world', 'ground'), 0);
    gl.uniform1i(this.uniform(p, 'world', 'skids'), 1);
    gl.uniform1f(this.uniform(p, 'world', 'time'), time);
    gl.uniform1f(this.uniform(p, 'world', 'flip'), 1);
    this.bind(1, this.skids.texture);
    this.bind(0, this.ground);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.count = 0;
  }

  end(): void {
    this.flush(this.frame);
    const { gl, canvas } = this;
    const ratio = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const scale = Math.min(w / WORLD_W, h / WORLD_H);
    const vw = Math.round(WORLD_W * scale);
    const vh = Math.round(WORLD_H * scale);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0.08, 0.094, 0.06, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.viewport(Math.floor((w - vw) / 2), Math.floor((h - vh) / 2), vw, vh);
    const p = this.programs.screen;
    gl.useProgram(p);
    gl.uniform1i(this.uniform(p, 'screen', 'frame'), 0);
    gl.uniform1f(this.uniform(p, 'screen', 'scale'), scale);
    gl.uniform1f(this.uniform(p, 'screen', 'flip'), -1);
    this.bind(0, this.frame.texture);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private flush(target: Target): void {
    if (this.count === 0) return;
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer);
    gl.viewport(0, 0, WORLD_W, WORLD_H);
    gl.enable(gl.BLEND);
    const p = this.programs.sprite;
    gl.useProgram(p);
    gl.uniform1i(this.uniform(p, 'sprite', 'atlas'), 0);
    this.bind(0, this.atlas);
    gl.bindVertexArray(this.batch);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.batchBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.bytes, 0, this.count * 4 * VERTEX_BYTES);
    gl.drawElements(gl.TRIANGLES, this.count * 6, gl.UNSIGNED_SHORT, 0);
    this.count = 0;
  }

  private vertex(i: number, x: number, y: number, u: number, v: number, c: RGB, alpha: number): void {
    const f = (this.count * 4 + i) * 5;
    this.floats[f] = x;
    this.floats[f + 1] = y;
    this.floats[f + 2] = u / this.atlasSize;
    this.floats[f + 3] = v / this.atlasSize;
    this.bytes.set([c[0], c[1], c[2], alpha * 255], f * 4 + 16);
  }

  /** Draw a sprite centred on x, y. */
  sprite(name: string, x: number, y: number, angle = 0, scale = 1, color: RGB = WHITE, alpha = 1): void {
    const s = this.sprites.get(name);
    if (!s || this.count >= MAX_QUADS) return;
    const c = Math.cos(angle) * scale;
    const n = Math.sin(angle) * scale;
    for (let i = 0; i < 4; i++) {
      const right = i & 1;
      const down = i >> 1;
      const ox = (right - 0.5) * s.w;
      const oy = (down - 0.5) * s.h;
      this.vertex(i, x + ox * c - oy * n, y + ox * n + oy * c, s.x + right * s.w, s.y + down * s.h, color, alpha);
    }
    this.count++;
  }

  rect(x: number, y: number, w: number, h: number, color: RGB, alpha = 1): void {
    const s = this.sprites.get('white')!;
    if (this.count >= MAX_QUADS) return;
    for (let i = 0; i < 4; i++) {
      this.vertex(i, x + (i & 1) * w, y + (i >> 1) * h, s.x + 2, s.y + 2, color, alpha);
    }
    this.count++;
  }

  text(text: string, x: number, y: number, color: RGB = WHITE, scale = 1, align: 'left' | 'center' | 'right' = 'left', outline: RGB | null = null): void {
    const w = textWidth(text, scale);
    const left = Math.round(align === 'left' ? x : align === 'center' ? x - w / 2 : x - w);
    const pass = (dx: number, dy: number, c: RGB) => {
      let cx = left + dx;
      for (const ch of text) {
        const s = this.sprites.get(`glyph:${ch}`);
        if (s && ch !== ' ') this.sprite(`glyph:${ch}`, cx + (s.w * scale) / 2, y + dy + (s.h * scale) / 2, 0, scale, c);
        cx += (GLYPH_W + 1) * scale;
      }
    };
    if (outline) {
      const o = Math.max(1, Math.floor(scale / 2));
      for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, -o], [-o, o], [o, o], [0, o * 2], [o, o * 2], [-o, o * 2]]) {
        pass(dx, dy, outline);
      }
    }
    pass(0, 0, color);
  }
}
