import Phaser from 'phaser';

// The moving water of a story shot: a layer holding a painting's own water (cut by
// tools/story-layers.mjs) is drawn through this shader, which ripples it and runs soft glints of
// light over it, both flowing downstream. The ripples are worked out in the painting's own pixels,
// so they stay on the water as the camera moves, and they only shift the water's own pixels a
// little: where they pull at its edge, the same painted water shows from the layer behind.

// How far the water's pixels sway, in painting pixels: along the flow, and across it.
const WOBBLE_ALONG = 1.6;
const WOBBLE_ACROSS = 0.8;
// The ripples: how long (painting pixels) and how fast (radians a second) they are, along the flow
// and across it.
const RIPPLE_LENGTH = 0.06;
const RIPPLE_SPEED = 2.2;
const CROSS_LENGTH = 0.11;
const CROSS_SPEED = 1.3;
// The glints: how long, how fast they run downstream, how thin (a higher power, thinner lines), and
// how bright at their brightest (0-1 added to the water's colour).
const GLINT_LENGTH = 0.045;
const GLINT_SPEED = 1.7;
const GLINT_SHARPNESS = 18;
const GLINT_BRIGHTNESS = 0.35;

// The clock starts again after this many seconds (a tiny jump in the ripples, once in a while).
const TIME_WRAP = 600;
// A number written as a GLSL float (a bare 2 would be an integer, which GLSL won't mix with floats).
const f = (v) => v.toFixed(3);

const FRAG = `
#define SHADER_NAME STORY_WATER_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uOrigin;
uniform float uScale;
uniform vec2 uFlow;
uniform float uOn;
varying vec2 outTexCoord;
void main() {
  // This pixel's spot in the painting, and how far along and across the flow it is.
  vec2 screen = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  vec2 p = (screen - uOrigin) / uScale;
  vec2 across = vec2(-uFlow.y, uFlow.x);
  float a = dot(p, uFlow);
  float b = dot(p, across);
  float along = sin(a * ${f(RIPPLE_LENGTH)} - uTime * ${f(RIPPLE_SPEED)} + sin(b * 0.09) * 1.5);
  float sideways = sin(b * ${f(CROSS_LENGTH)} + uTime * ${f(CROSS_SPEED)} + a * 0.02);
  vec2 shift = (uFlow * along * ${f(WOBBLE_ALONG)} + across * sideways * ${f(WOBBLE_ACROSS)})
    * uScale * uOn / uResolution;
  shift.y = -shift.y;
  vec4 colour = texture2D(uMainSampler, outTexCoord + shift);
  float g = sin(a * ${f(GLINT_LENGTH)} - uTime * ${f(GLINT_SPEED)} + sin(b * 0.13 + uTime * 0.6) * 2.0);
  colour.rgb += pow(max(g, 0.0), ${f(GLINT_SHARPNESS)}) * ${f(GLINT_BRIGHTNESS)} * colour.a * uOn;
  gl_FragColor = colour;
}
`;

/**
 * The shader, one for each water layer. Set each frame: `time` (seconds), `origin` (the screen spot
 * of the painting's corner for this layer) and `scale` (screen pixels a painting pixel), `flow` (the
 * way the water runs in the painting, any length) and `on` (false shows the water still).
 */
export class StoryWaterFX extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  constructor(game) {
    super({ game, name: 'StoryWaterFX', fragShader: FRAG });
    this.time = 0;
    this.origin = [0, 0];
    this.scale = 1;
    this.flow = [1, 0];
    this.on = true;
  }

  onPreRender() {
    const [fx, fy] = this.flow;
    const length = Math.hypot(fx, fy) || 1;
    this.set2f('uResolution', this.renderer.width, this.renderer.height);
    // Kept small, so the ripples stay smooth at the shader's precision however long the game runs.
    this.set1f('uTime', this.time % TIME_WRAP);
    this.set2f('uOrigin', this.origin[0], this.origin[1]);
    this.set1f('uScale', this.scale);
    this.set2f('uFlow', fx / length, fy / length);
    this.set1f('uOn', this.on ? 1 : 0);
  }
}
