import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as logic from '../game/js/logic.js';

const DT = 0.016;

function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const newGame = (difficulty, seed = 1, extra = {}) => logic.createGame({ difficulty, rng: seeded(seed), ...extra });

// Put a can exactly under the ring so the next shot hits it.
function aimAt(state, can) {
  const ring = logic.ringPosition(state);
  can.x = ring.x;
  can.y = ring.y;
}

function knockOver(state, can) {
  Object.assign(can, { down: true, y: 700 });
}

function run(state, seconds, startMs = 0) {
  const events = [];
  for (let t = 0; t < seconds; t += DT) events.push(...logic.step(state, DT, startMs + t * 1000));
  return events;
}

test('each difficulty has the right cans, one golden can and correct supports', () => {
  for (const [difficulty, cans, clowns] of [['easy', 6, 0], ['medium', 9, 1], ['hard', 12, 2]]) {
    const state = newGame(difficulty);
    const count = (kind) => state.cans.filter((can) => can.kind === kind).length;
    assert.equal(count('plain') + count('gold'), cans);
    assert.equal(count('gold'), 1);
    assert.equal(count('clown'), clowns);
    assert.equal(logic.stats(state).total, cans);
    for (const can of state.cans) {
      for (const support of can.restsOn) {
        assert.equal(support.y - can.y, 78);
        assert.equal(Math.abs(support.x - can.x), 30);
      }
    }
  }
});

test('the ring stays on the stage and every can is within its reach', () => {
  const state = newGame('hard');
  logic.shoot(state, 0);
  for (let i = 0; i < 1e5; i++) {
    state.tau += 0.05;
    const { x, y } = logic.ringPosition(state);
    assert.ok(x >= 190 && x <= 1090 && y >= 220 && y <= 524, `${x},${y}`);
  }
  for (const difficulty of ['easy', 'medium', 'hard']) {
    for (const { x, y } of newGame(difficulty).cans) assert.ok(x >= 190 && x <= 1090 && y >= 220 && y <= 524);
  }
});

test('the ring path repeats for the same seed and differs for another', () => {
  const [a, b, c] = [newGame('easy', 7), newGame('easy', 7), newGame('easy', 8)];
  for (const state of [a, b, c]) run(state, 3);
  assert.deepEqual(logic.ringPosition(a), logic.ringPosition(b));
  assert.notDeepEqual(logic.ringPosition(a), logic.ringPosition(c));
});

test('the ring runs at half speed before GO, and at half speed again with reduced motion', () => {
  for (const [reducedMotion, factor] of [[false, 1], [true, 0.5]]) {
    const state = newGame('medium', 1, { reducedMotion });
    logic.step(state, 0.04, 0);
    assert.ok(Math.abs(state.tau - 0.04 * 1.15 * 0.5 * factor) < 1e-12);
    const before = state.tau;
    logic.shoot(state, 40);
    logic.step(state, 0.04, 80);
    assert.ok(Math.abs(state.tau - before - 0.04 * 1.15 * factor) < 1e-12);
  }
});

test('a long frame counts as one short step', () => {
  const [long, short] = [newGame('easy', 3), newGame('easy', 3)];
  logic.step(long, 5, 0);
  logic.step(short, 0.05, 0);
  assert.equal(long.tau, short.tau);
});

test('the first shot only starts the stopwatch; then shots hit or miss', () => {
  const state = newGame('easy');
  assert.equal(logic.elapsed(state, 500), 0);
  assert.equal(logic.shoot(state, 1000).type, 'go');
  assert.deepEqual(logic.stats(state), { left: 6, total: 6, shots: 0, misses: 0, accuracy: null });
  assert.equal(logic.elapsed(state, 3500), 2.5);

  for (const can of state.cans) can.x = -500;
  assert.equal(logic.shoot(state, 2000).type, 'miss');
  const target = state.cans.find((can) => can.kind === 'plain');
  aimAt(state, target);
  const shot = logic.shoot(state, 2100);
  assert.equal(shot.type, 'hit');
  assert.equal(shot.can, target);
  assert.equal(logic.stats(state).accuracy, 0.5);
  assert.equal(logic.stats(state).left, 5);
});

test('the can nearest the middle of the ring is hit, and only inside the ring', () => {
  const state = newGame('easy');
  logic.shoot(state, 0);
  for (const can of state.cans) can.x = -500;
  const ring = logic.ringPosition(state);
  const [far, near] = state.cans;
  Object.assign(far, { x: ring.x + 40, y: ring.y });
  Object.assign(near, { x: ring.x - 20, y: ring.y });
  assert.equal(logic.shoot(state, 10).can, near);
  far.x = ring.x + 64.5;
  assert.equal(logic.shoot(state, 20).type, 'miss');
});

test('a can falls toward the missing support after a short wobble', () => {
  const state = newGame('easy');
  logic.shoot(state, 0);
  const [bottomLeft, , top] = state.cans;
  knockOver(state, bottomLeft);
  let time = 0;
  let events = logic.step(state, DT, 0); // notices the gap
  while (events.length === 0) {
    events = logic.step(state, DT, 0);
    time += DT;
  }
  assert.ok(Math.abs(time - 0.12) <= DT + 1e-9, `fell after ${time}`);
  assert.equal(events[0].type, 'tumble');
  assert.equal(events[0].can, top);
  assert.ok(top.vx < 0);
  assert.equal(logic.stats(state).shots, 0);
});

test('a falling can brings down the cans resting on it', () => {
  const state = newGame('hard');
  logic.shoot(state, 0);
  const pyramid = state.cans.slice(0, 6); // bottom three, middle two, top one
  knockOver(state, pyramid[0]);
  const fallen = run(state, 1).filter((event) => event.type === 'tumble').map((event) => event.can);
  assert.deepEqual(fallen, [pyramid[3], pyramid[5]]);
  assert.ok(!pyramid[4].down);
});

test('golden cans take 2 s off and clowns add 3 s, shot or tumbled', () => {
  const state = newGame('medium');
  logic.shoot(state, 0);
  aimAt(state, state.cans.find((can) => can.kind === 'clown'));
  assert.equal(logic.shoot(state, 100).type, 'hit');
  assert.equal(logic.elapsed(state, 10000), 13);

  const top = state.cans.find((can) => can.restsOn.length > 0);
  top.kind = 'gold';
  for (const can of state.cans) if (can !== top && can.kind === 'gold') can.kind = 'plain';
  knockOver(state, top.restsOn[0]);
  run(state, 0.3);
  assert.ok(top.down);
  assert.equal(logic.elapsed(state, 10000), 11);
});

test('the round clears with clowns still standing, then holds the result for 1.5 s', () => {
  const state = newGame('medium');
  logic.shoot(state, 0);
  for (const can of state.cans) if (can.kind !== 'clown') knockOver(state, can);
  const events = logic.step(state, DT, 8000);
  assert.deepEqual(events, [{ type: 'cleared', final: 8 }]);
  assert.equal(logic.elapsed(state, 99000), 8);
  const tau = state.tau;
  logic.step(state, DT, 8016);
  assert.equal(state.tau, tau, 'the ring stops');

  assert.equal(logic.shoot(state, 9400).type, 'ignored');
  assert.equal(logic.shoot(state, 9600).type, 'restart');
  assert.equal(state.difficulty, 'medium');
  assert.equal(state.startMs, null);
  assert.equal(state.cans.length, 10);
});

test('the time never goes below zero', () => {
  const state = newGame('easy');
  logic.shoot(state, 0);
  state.penalty = -2;
  assert.equal(logic.elapsed(state, 500), 0);
});

test('pausing stops everything and is left out of the time', () => {
  const state = newGame('easy');
  logic.pause(state, 0);
  assert.equal(state.pausedMs, null, 'nothing to pause before GO');

  logic.shoot(state, 1000);
  logic.pause(state, 3000);
  const tau = state.tau;
  logic.step(state, DT, 5000);
  assert.equal(state.tau, tau);
  assert.equal(logic.shoot(state, 5000).type, 'ignored');
  assert.equal(logic.elapsed(state, 60000), 2);
  logic.resume(state, 61000);
  assert.equal(logic.elapsed(state, 62000), 3);

  for (const can of state.cans) knockOver(state, can);
  logic.step(state, DT, 62000);
  logic.pause(state, 63000);
  assert.equal(state.pausedMs, null, 'nothing to pause after Cleared');
});

test('a perfect player can clear every difficulty in reasonable time', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    for (let seed = 1; seed <= 50; seed++) {
      const state = newGame(difficulty, seed);
      logic.shoot(state, 0);
      let now = 0;
      let nextShot = 500; // the gun fires at most about twice a second
      while (state.clearedMs === null) {
        now += DT * 1000;
        logic.step(state, DT, now);
        const can = logic.canInRing(state);
        if (now >= nextShot && can && can.kind !== 'clown') {
          logic.shoot(state, now);
          nextShot = now + 500;
        }
        assert.ok(now < 200000, `${difficulty} seed ${seed} took too long`);
      }
    }
  }
});
