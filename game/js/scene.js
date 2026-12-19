// Draws the booth on a canvas: backdrop, planks, cans, ring and floating words.

import { CAN, canInRing, ringPosition } from './logic.js';

const WIDTH = 1280;
const HEIGHT = 720;
const POP_SECONDS = 0.9;
const SPRITE_MARGIN = 34; // room around a can for its shadow and glow

// x, y, glow colour, bulb colour
const LIGHTS = [
  [76, 84, '#ffd57a', '#ffe9b0'], [196, 98, '#ff7a5c', '#ffc1b0'], [316, 90, '#7ee0d4', '#c9fff8'],
  [966, 90, '#ffd57a', '#ffe9b0'], [1086, 98, '#ff7a5c', '#ffc1b0'], [1206, 84, '#7ee0d4', '#c9fff8'],
];

function gradient(ctx, [x0, y0, x1, y1], stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

function drawSky(ctx) {
  // A wide ellipse centred just below the stage, like a glow from the ground.
  ctx.save();
  ctx.translate(640, 792);
  ctx.scale(905 / 1120, 1);
  const sky = ctx.createRadialGradient(0, 0, 0, 0, 0, 1120);
  sky.addColorStop(0, '#1f5059');
  sky.addColorStop(0.48, '#0d2530');
  sky.addColorStop(0.85, '#06121a');
  ctx.fillStyle = sky;
  ctx.fillRect(-900, -900, 1800, 1000);
  ctx.restore();
}

function drawFairground(ctx) {
  // Ferris wheel
  ctx.save();
  ctx.translate(950, 230);
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = '#7ee0d4';
  ctx.fillStyle = '#7ee0d4';
  ctx.lineWidth = 3;
  ctx.stroke(new Path2D('M30 150a120 120 0 1 0 240 0a120 120 0 1 0-240 0'));
  ctx.fill(new Path2D('M136 150a14 14 0 1 0 28 0a14 14 0 1 0-28 0'));
  ctx.lineWidth = 2;
  ctx.stroke(new Path2D('M150 30v240M30 150h240M65 65l170 170M235 65 65 235'));
  ctx.lineWidth = 4;
  ctx.stroke(new Path2D('M150 150 95 300M150 150l55 150'));
  ctx.restore();

  // Tent
  ctx.save();
  ctx.translate(20, 380);
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = '#ffd57a';
  ctx.fill(new Path2D('M0 200 130 40l130 160z'));
  ctx.fill(new Path2D('M130 40v-30l26 10-26 10'));
  ctx.restore();
}

function drawValance(ctx) {
  ctx.save();
  ctx.globalAlpha = 0.85;
  for (let x = 0, i = 0; x < WIDTH; x += 64, i++) {
    ctx.fillStyle = i % 2 ? '#c9b994' : '#6e1a15';
    ctx.fillRect(x, 0, 64, 40);
    ctx.beginPath();
    ctx.arc(x + 32, 40, 21.5, 0, Math.PI);
    ctx.fill();
  }
  ctx.restore();
}

function drawLights(ctx) {
  for (const [x, y, glow, bulb] of LIGHTS) {
    const halo = ctx.createRadialGradient(x, y, 5, x, y, 26);
    halo.addColorStop(0, glow);
    halo.addColorStop(0.35, `${glow}88`);
    halo.addColorStop(1, `${glow}00`);
    ctx.fillStyle = halo;
    ctx.fillRect(x - 26, y - 26, 52, 52);
    ctx.fillStyle = bulb;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCan(ctx, label, glow, scale) {
  const { width: w, height: h } = CAN;
  const body = new Path2D();
  body.roundRect(0, 0, w, h, { x: 7, y: 5 });

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)';
  ctx.shadowBlur = 16 * scale;
  ctx.shadowOffsetY = 10 * scale;
  ctx.fill(body);
  if (glow) {
    ctx.shadowColor = glow.color;
    ctx.shadowBlur = glow.blur * scale;
    ctx.shadowOffsetY = 0;
    ctx.fill(body);
  }
  ctx.restore();

  ctx.fillStyle = gradient(ctx, [0, 0, w, 0], [[0, '#3c4148'], [0.32, '#d3d9de'], [0.58, '#8c939a'], [1, '#2f343a']]);
  ctx.fill(body);

  ctx.fillStyle = label.bg;
  ctx.fillRect(0, 18, w, 38);
  ctx.fillStyle = gradient(ctx, [0, 0, w, 0], [
    [0, 'rgba(0,0,0,.35)'], [0.3, 'rgba(0,0,0,0)'], [0.66, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.45)'],
  ]);
  ctx.fillRect(0, 18, w, 38);

  ctx.fillStyle = label.fg;
  ctx.font = '700 11px Oswald, sans-serif';
  ctx.letterSpacing = '0.8px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.text, w / 2 + 0.4, 37.5);

  ctx.fillStyle = gradient(ctx, [0, -5, 0, 5], [[0, '#eef2f5'], [1, '#6f767d']]);
  ctx.beginPath();
  ctx.ellipse(w / 2, 0, w / 2, 5, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function createScene(canvas, { reducedMotion = false } = {}) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let backdrop;
  let sprites = new Map();
  let pops = [];

  function layer(width, height, paint) {
    const surface = document.createElement('canvas');
    surface.width = Math.ceil(width * scale);
    surface.height = Math.ceil(height * scale);
    const surfaceCtx = surface.getContext('2d');
    surfaceCtx.scale(scale, scale);
    paint(surfaceCtx);
    return surface;
  }

  // stageScale is how much the page enlarges the 1280x720 stage.
  function resize(stageScale) {
    scale = stageScale * (window.devicePixelRatio || 1);
    canvas.width = Math.round(WIDTH * scale);
    canvas.height = Math.round(HEIGHT * scale);
    sprites = new Map();
    backdrop = layer(WIDTH, HEIGHT, (c) => {
      drawSky(c);
      drawFairground(c);
      drawValance(c);
      drawLights(c);
    });
  }

  function canSprite(can, targeted) {
    const key = `${can.label.text}|${targeted}`;
    if (!sprites.has(key)) {
      const color = can.kind === 'clown' ? 'rgba(255,120,110,.7)' : 'rgba(255,213,122,.7)';
      const blur = targeted ? 18 : can.kind === 'gold' ? 12 : 0;
      sprites.set(key, layer(CAN.width + SPRITE_MARGIN * 2, CAN.height + SPRITE_MARGIN * 2, (c) => {
        c.translate(SPRITE_MARGIN, SPRITE_MARGIN);
        drawCan(c, can.label, blur && { color, blur }, scale);
      }));
    }
    return sprites.get(key);
  }

  function drawPlank({ x, top, width }) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 16 * scale;
    ctx.shadowOffsetY = 10 * scale;
    ctx.fillStyle = gradient(ctx, [0, top, 0, top + 14], [[0, '#d9a441'], [1, '#8a6218']]);
    ctx.beginPath();
    ctx.roundRect(x - width / 2, top, width, 14, 7);
    ctx.fill();
    ctx.restore();
  }

  function drawSpotlight({ x, y }) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, 178);
    light.addColorStop(0, 'rgba(255,233,176,.30)');
    light.addColorStop(0.64, 'rgba(255,233,176,.08)');
    light.addColorStop(1, 'rgba(255,233,176,0)');
    ctx.fillStyle = light;
    ctx.fillRect(x - 180, y - 180, 360, 360);
  }

  function drawRing({ x, y }, radius, hot) {
    const color = hot ? '#ffd57a' : 'rgba(255,213,122,.6)';
    const r = radius - 1.5;
    const dashes = Math.round((Math.PI * 2 * r) / 12);
    const dash = (Math.PI * r) / dashes;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = (hot ? 22 : 6) * scale;
    ctx.lineWidth = 3;
    ctx.setLineDash([dash, dash]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawPop({ text, x, y, size, color, age }) {
    const top = reducedMotion ? y : y - 50 * age;
    ctx.save();
    ctx.globalAlpha = 1 - age / POP_SECONDS;
    ctx.font = `${size}px Rye, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#3b1a0e';
    ctx.fillText(text, x, top + 3);
    ctx.shadowColor = 'rgba(255,190,80,.7)';
    ctx.shadowBlur = 14 * scale;
    ctx.fillStyle = color;
    ctx.fillText(text, x, top);
    ctx.restore();
  }

  function addPop(text, x, y, size, color) {
    const behindSign = x > 360 && x < 920;
    if (behindSign) y = Math.max(y, 250);
    pops.push({ text, x, y, size, color, age: 0 });
  }

  function draw(state, dt) {
    const ring = ringPosition(state);
    const target = canInRing(state);
    for (const pop of pops) pop.age += dt;
    pops = pops.filter((pop) => pop.age < POP_SECONDS);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(backdrop, 0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawSpotlight(ring);
    state.planks.forEach(drawPlank);
    for (const can of state.cans) {
      const sprite = canSprite(can, can === target);
      ctx.save();
      ctx.translate(can.x, can.y);
      ctx.rotate((can.angle * Math.PI) / 180);
      ctx.drawImage(sprite, -CAN.width / 2 - SPRITE_MARGIN, -CAN.height / 2 - SPRITE_MARGIN,
        sprite.width / scale, sprite.height / scale);
      ctx.restore();
    }
    drawRing(ring, state.ringRadius, target !== null);
    pops.forEach(drawPop);
  }

  return { resize, draw, addPop };
}
