import type { Atlas } from '../art/atlas';
import { WORLD_H, WORLD_W } from '../core/world';
import { STYLE } from '../style';
import { createProgram, createTarget, createTexture, type Target } from './gl';
import { QUAD_VERT, SCREEN_FRAG, WORLD_FRAG } from './shaders';
import { SpriteBatch } from './sprite-batch';

/** Draws everything into a 640x360 frame in WebGL, then scales that frame to the window. */
export class Renderer {
  readonly batch: SpriteBatch;
  private gl: WebGL2RenderingContext;
  private world: WebGLProgram;
  private screen: WebGLProgram;
  private quad: WebGLVertexArrayObject;
  private ground: WebGLTexture;
  private frame: Target;
  private skids: Target;
  private uniforms = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();

  constructor(private canvas: HTMLCanvasElement, atlas: Atlas, ground: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
    if (!gl) throw new Error('WebGL 2 is not available');
    this.gl = gl;
    this.world = createProgram(gl, QUAD_VERT, WORLD_FRAG);
    this.screen = createProgram(gl, QUAD_VERT, SCREEN_FRAG);
    this.batch = new SpriteBatch(gl, atlas);

    this.quad = gl.createVertexArray()!;
    gl.bindVertexArray(this.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.ground = createTexture(gl, ground, gl.NEAREST);
    this.frame = createTarget(gl, gl.LINEAR);
    this.skids = createTarget(gl, gl.NEAREST);
    this.clearSkids();
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private uniform(program: WebGLProgram, name: string): WebGLUniformLocation | null {
    let known = this.uniforms.get(program);
    if (!known) this.uniforms.set(program, known = new Map());
    if (!known.has(name)) known.set(name, this.gl.getUniformLocation(program, name));
    return known.get(name)!;
  }

  /** Size and place of the frame inside a window of w x h. */
  private fit(w: number, h: number) {
    const scale = Math.min(w / WORLD_W, h / WORLD_H);
    const vw = Math.round(WORLD_W * scale);
    const vh = Math.round(WORLD_H * scale);
    return { scale, vw, vh, x: Math.floor((w - vw) / 2), y: Math.floor((h - vh) / 2) };
  }

  /** World position under a point of the window. */
  toWorld(p: { x: number; y: number }) {
    const box = this.canvas.getBoundingClientRect();
    const { scale, x, y } = this.fit(box.width, box.height);
    return { x: (p.x - box.left - x) / scale, y: (p.y - box.top - y) / scale };
  }

  private bind(unit: number, texture: WebGLTexture): void {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
  }

  setGround(ground: HTMLCanvasElement): void {
    this.gl.deleteTexture(this.ground);
    this.gl.activeTexture(this.gl.TEXTURE0);
    this.ground = createTexture(this.gl, ground, this.gl.NEAREST);
  }

  clearSkids(): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.skids.buffer);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  /** Print what is in the batch onto the ground, where it stays for the whole race. */
  printSkids(): void {
    this.batch.flush(this.skids);
  }

  /** Start a frame with the track. Everything put in the batch after this is drawn on top. */
  drawGround(time: number): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame.buffer);
    gl.viewport(0, 0, WORLD_W, WORLD_H);
    gl.disable(gl.BLEND);
    const p = this.world;
    gl.useProgram(p);
    gl.uniform1i(this.uniform(p, 'ground'), 0);
    gl.uniform1i(this.uniform(p, 'skids'), 1);
    gl.uniform1f(this.uniform(p, 'time'), time);
    gl.uniform1f(this.uniform(p, 'searchlight'), STYLE.police ? 1 : 0);
    gl.uniform1f(this.uniform(p, 'flip'), 1);
    this.bind(1, this.skids.texture);
    this.bind(0, this.ground);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.batch.clear();
  }

  /** Draw the batch and show the finished frame in the window. */
  present(): void {
    this.batch.flush(this.frame);
    const { gl, canvas } = this;
    const ratio = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const { scale, vw, vh, x, y } = this.fit(w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, w, h);
    const [red, green, blue] = STYLE.background;
    gl.clearColor(red / 255, green / 255, blue / 255, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.viewport(x, y, vw, vh);
    const p = this.screen;
    gl.useProgram(p);
    gl.uniform1i(this.uniform(p, 'frame'), 0);
    gl.uniform1f(this.uniform(p, 'scale'), scale);
    gl.uniform1f(this.uniform(p, 'flip'), -1);
    this.bind(0, this.frame.texture);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
