// Game rules only: no drawing, sound or timers, so they can be tested on their own.
// Positions are pixels on a 1280x720 stage. Times named *Ms are milliseconds.

export const CAN = { width: 56, height: 78 };

export const DIFFICULTIES = {
  easy: {
    ring: 64, speed: 0.8,
    stacks: [{ x: 400, base: 560, rows: 2 }, { x: 880, base: 340, rows: 2 }],
    clowns: [],
  },
  medium: {
    ring: 50, speed: 1.15,
    stacks: [{ x: 300, base: 340, rows: 2 }, { x: 640, base: 560, rows: 2 }, { x: 980, base: 340, rows: 2 }],
    clowns: [{ x: 640, base: 300 }],
  },
  hard: {
    ring: 38, speed: 1.5,
    stacks: [{ x: 370, base: 560, rows: 3 }, { x: 910, base: 560, rows: 3 }],
    clowns: [{ x: 640, base: 560 }, { x: 640, base: 320 }],
  },
};

export const LABELS = [
  { text: 'FIZZ', bg: '#1f6f78', fg: '#f3e7cf' },
  { text: 'BEANS', bg: '#c2432e', fg: '#f3e7cf' },
  { text: 'PEAS', bg: '#f3e7cf', fg: '#1f6f78' },
  { text: 'CORN', bg: '#1f6f78', fg: '#f3e7cf' },
  { text: 'PEACH', bg: '#e8833a', fg: '#1b1208' },
  { text: 'SOUP', bg: '#f3e7cf', fg: '#c2432e' },
  { text: 'TOMATO', bg: '#c2432e', fg: '#f3e7cf' },
  { text: 'CHOWDER', bg: '#f3e7cf', fg: '#c2432e' },
];
const GOLD = { text: '★ GOLD ★', bg: '#e1b23c', fg: '#1b1208' };
const CLOWN = { text: '☺ CLOWN', bg: '#6b3fa0', fg: '#f3e7cf' };

export const PENALTY = { plain: 0, gold: -2, clown: 3 };

const MAX_STEP = 0.05;
const ROW_GAP = 78;
const CAN_GAP = 60;
const WOBBLE_S = 0.12;
const GRAVITY = 1500;
const GONE_Y = 800;
const CLEARED_HOLD_MS = 1500; // a stray shot can't hide the result before this

function makeCan(kind, label, x, y) {
  return {
    kind, label, x, y,
    angle: 0, vx: 0, vy: 0, spin: 0, tip: 0,
    restsOn: [],
    wobbleLeft: null, // seconds until a loose can falls
    down: false,
  };
}

function buildStack({ x, base, rows }, labelOffset) {
  const grid = [];
  for (let row = 0; row < rows; row++) {
    const count = rows - row;
    grid.push(Array.from({ length: count }, (_, i) => {
      const label = LABELS[labelOffset++ % LABELS.length];
      const can = makeCan('plain', label, x + (i - (count - 1) / 2) * CAN_GAP, base - CAN.height / 2 - row * ROW_GAP);
      if (row > 0) can.restsOn = [grid[row - 1][i], grid[row - 1][i + 1]];
      return can;
    }));
  }
  return grid.flat();
}

export function createGame({ difficulty = 'medium', rng = Math.random, reducedMotion = false } = {}) {
  const state = { difficulty, rng, reducedMotion };
  reset(state);
  return state;
}

function reset(state) {
  const level = DIFFICULTIES[state.difficulty];
  state.ringRadius = level.ring;
  state.tau = 0;
  state.phase = Array.from({ length: 4 }, () => state.rng() * Math.PI * 2);

  state.cans = [];
  state.planks = [];
  for (const stack of level.stacks) {
    state.planks.push({ x: stack.x, top: stack.base, width: stack.rows * 62 + 40 });
    state.cans.push(...buildStack(stack, state.cans.length));
  }
  const golden = state.cans[Math.floor(state.rng() * state.cans.length)];
  golden.kind = 'gold';
  golden.label = GOLD;
  for (const { x, base } of level.clowns) {
    state.planks.push({ x, top: base, width: 100 });
    state.cans.push(makeCan('clown', CLOWN, x, base - CAN.height / 2));
  }

  state.startMs = null;
  state.pausedMs = null;
  state.clearedMs = null;
  state.final = null;
  state.penalty = 0;
  state.shots = 0;
  state.hits = 0;
  state.misses = 0;
}

export const isRunning = (state) => state.startMs !== null && state.clearedMs === null;

// Each axis adds two sines whose frequencies never line up, so the acceleration
// keeps changing. The outer sine makes the ring linger near the edges.
export function ringPosition({ tau, phase }) {
  const u = 0.72 * Math.sin(0.53 * tau + phase[0]) + 0.28 * Math.sin(1.37 * tau + phase[1]);
  const v = 0.65 * Math.sin(0.71 * tau + phase[2]) + 0.35 * Math.sin(1.93 * tau + phase[3]);
  return { x: 640 + 450 * Math.sin(1.5 * u), y: 372 + 152 * Math.sin(1.5 * v) };
}

// The standing can nearest the middle of the ring, or null.
export function canInRing(state) {
  const ring = ringPosition(state);
  let best = null;
  let bestDistance = state.ringRadius;
  for (const can of state.cans) {
    if (can.down || can.wobbleLeft !== null) continue;
    const distance = Math.hypot(can.x - ring.x, can.y - ring.y);
    if (distance <= bestDistance) {
      best = can;
      bestDistance = distance;
    }
  }
  return best;
}

function knockDown(state, can, { vx, vy, spin }) {
  Object.assign(can, { down: true, vx, vy, spin });
  state.penalty += PENALTY[can.kind];
}

// Advance the game by dt seconds. Returns tumble and cleared events.
export function step(state, dt, nowMs) {
  if (state.pausedMs !== null) return [];
  dt = Math.min(MAX_STEP, dt);
  const events = [];

  if (state.clearedMs === null) {
    const { speed } = DIFFICULTIES[state.difficulty];
    state.tau += dt * speed * (state.startMs === null ? 0.5 : 1) * (state.reducedMotion ? 0.5 : 1);
  }

  for (const can of state.cans) {
    if (can.down) continue;
    if (can.wobbleLeft === null) {
      const gone = can.restsOn.filter((support) => support.down);
      if (gone.length === 0) continue;
      can.wobbleLeft = WOBBLE_S;
      can.tip = gone.length === 1 ? Math.sign(gone[0].x - can.x) : (state.rng() < 0.5 ? -1 : 1);
      continue;
    }
    can.wobbleLeft -= dt;
    can.angle = can.tip * 8 * Math.sin((WOBBLE_S - can.wobbleLeft) * 60);
    if (can.wobbleLeft <= 0) {
      knockDown(state, can, { vx: can.tip * (140 + state.rng() * 80), vy: -60, spin: can.tip * 420 });
      events.push({ type: 'tumble', can });
    }
  }

  for (const can of state.cans) {
    if (!can.down) continue;
    can.vy += GRAVITY * dt;
    can.x += can.vx * dt;
    can.y += can.vy * dt;
    can.angle += can.spin * dt;
  }

  if (isRunning(state) && state.cans.every((can) => can.down || can.kind === 'clown')) {
    state.final = elapsed(state, nowMs);
    state.clearedMs = nowMs;
    events.push({ type: 'cleared', final: state.final });
  }
  state.cans = state.cans.filter((can) => can.y <= GONE_Y);
  return events;
}

export function shoot(state, nowMs) {
  if (state.pausedMs !== null) return { type: 'ignored' };
  if (state.clearedMs !== null) {
    if (nowMs - state.clearedMs < CLEARED_HOLD_MS) return { type: 'ignored' };
    reset(state);
    return { type: 'restart' };
  }
  if (state.startMs === null) {
    state.startMs = nowMs;
    return { type: 'go' };
  }

  state.shots++;
  const can = canInRing(state);
  if (!can) {
    state.misses++;
    return { type: 'miss' };
  }
  state.hits++;
  knockDown(state, can, {
    vx: (state.rng() - 0.5) * 420,
    vy: -420,
    spin: (state.rng() < 0.5 ? -1 : 1) * 720,
  });
  return { type: 'hit', can };
}

export function pause(state, nowMs) {
  if (isRunning(state) && state.pausedMs === null) state.pausedMs = nowMs;
}

export function resume(state, nowMs) {
  if (state.pausedMs === null) return;
  state.startMs += nowMs - state.pausedMs;
  state.pausedMs = null;
}

// Stopwatch in seconds, including golden and clown can adjustments.
export function elapsed(state, nowMs) {
  if (state.final !== null) return state.final;
  if (state.startMs === null) return 0;
  return Math.max(0, ((state.pausedMs ?? nowMs) - state.startMs) / 1000 + state.penalty);
}

export function stats(state) {
  const total = DIFFICULTIES[state.difficulty].stacks.reduce((sum, { rows }) => sum + (rows * (rows + 1)) / 2, 0);
  const left = state.cans.filter((can) => !can.down && can.kind !== 'clown').length;
  return {
    left,
    total,
    shots: state.shots,
    misses: state.misses,
    accuracy: state.shots ? state.hits / state.shots : null,
  };
}
