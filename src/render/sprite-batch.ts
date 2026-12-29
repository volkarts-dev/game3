import type { Atlas, Sprite } from '../art/atlas';
import { GLYPH_W, textWidth } from '../art/font';
import type { RGB } from '../art/palette';
import { WORLD_H, WORLD_W } from '../core/world';
import { createProgram, createTexture, type Target } from './gl';
import { SPRITE_FRAG, SPRITE_VERT } from './shaders';

const MAX_QUADS = 6000;
const VERTEX_BYTES = 20;
const WHITE: RGB = [255, 255, 255];

/** Collects sprites, rectangles and text, and draws them in one call. */
export class SpriteBatch {
  private sprites: Map<string, Sprite>;
  private atlasSize: number;
  private program: WebGLProgram;
  private atlas: WebGLTexture;
  private batch: WebGLVertexArrayObject;
  private batchBuffer: WebGLBuffer;
  private data = new ArrayBuffer(MAX_QUADS * 4 * VERTEX_BYTES);
  private floats = new Float32Array(this.data);
  private bytes = new Uint8Array(this.data);
  private count = 0;

  constructor(private gl: WebGL2RenderingContext, atlas: Atlas) {
    this.sprites = atlas.sprites;
    this.atlasSize = atlas.image.width;
    this.program = createProgram(gl, SPRITE_VERT, SPRITE_FRAG);
    this.atlas = createTexture(gl, atlas.image, gl.NEAREST);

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
  }

  clear(): void {
    this.count = 0;
  }

  /** Draw everything collected so far into a target, and start over. */
  flush(target: Target): void {
    if (this.count === 0) return;
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer);
    gl.viewport(0, 0, WORLD_W, WORLD_H);
    gl.enable(gl.BLEND);
    // The atlas sampler keeps its default, texture unit 0.
    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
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
