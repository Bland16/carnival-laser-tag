// Ties the rules, drawing, sound and receiver together, and runs the page.

import { createAudio, loadMusic } from './audio.js';
import { connect } from './link.js';
import * as logic from './logic.js';
import { createScene } from './scene.js';

const $ = (id) => document.getElementById(id);
const BESTS_KEY = 'blaster.best.v1';
const NO_BESTS = { easy: null, medium: null, hard: null };
const STAGE = { width: 1280, height: 720 };

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const scene = createScene($('scene'), { reducedMotion });
const audio = createAudio();
const musicList = loadMusic();

let game = logic.createGame({ reducedMotion });
let bests = loadBests();
let boothOpen = false;
let receiver = 'checking';
let receiverSeen = false;
let lastFrame = performance.now();

export const getGame = () => game; // handy in the browser console

// ---- best times ----

function loadBests() {
  try {
    const saved = JSON.parse(localStorage.getItem(BESTS_KEY)) ?? {};
    const clean = (key) => (Number.isFinite(saved[key]) ? saved[key] : null);
    return { easy: clean('easy'), medium: clean('medium'), hard: clean('hard') };
  } catch {
    return { ...NO_BESTS };
  }
}

function saveBests() {
  try {
    localStorage.setItem(BESTS_KEY, JSON.stringify(bests));
  } catch {
    // Storage is turned off; best times last until the page closes.
  }
}

// ---- text on the page ----

const seconds = (value) => (value === null ? '—' : `${value.toFixed(1)}s`);
const percent = (value) => (value === null ? '—' : `${Math.round(value * 100)}%`);

function setText(id, text) {
  const element = $(id);
  if (element.textContent !== text) element.textContent = text;
}

function updateScoreboard(now) {
  const { left, total, accuracy } = logic.stats(game);
  setText('time', seconds(logic.elapsed(game, now)));
  setText('left', `${left}/${total}`);
  setText('level', game.difficulty.toUpperCase());
  setText('accuracy', percent(accuracy));
  setText('best', seconds(bests[game.difficulty]));
  $('progress').style.setProperty('--done', `${((total - left) / total) * 100}%`);
}

function updateOverlays() {
  const ready = game.startMs === null;
  $('intro').hidden = !ready;
  $('reset').hidden = !ready;
  $('cleared').hidden = game.clearedMs === null;
  $('banner').hidden = !(receiver === 'down' && receiverSeen && logic.isRunning(game));
  $('fullscreen').hidden = document.fullscreenElement !== null;
  for (const button of document.querySelectorAll('[data-level]')) {
    button.setAttribute('aria-pressed', String(button.dataset.level === game.difficulty));
  }
}

function showReceiver(status) {
  receiver = status;
  if (status === 'up') receiverSeen = true;
  document.body.dataset.receiver = status;
  setText('pill-text', {
    checking: 'Checking for receiver…',
    up: 'Receiver connected',
    down: 'Demo mode · click to shoot',
  }[status]);
  updateOverlays();
}

function showResult(final) {
  const best = Math.min(final, bests[game.difficulty] ?? Infinity);
  bests[game.difficulty] = best;
  saveBests();
  const { accuracy, misses } = logic.stats(game);
  setText('result-time', seconds(final));
  setText('result-accuracy', percent(accuracy));
  setText('result-misses', String(misses));
  setText('result-best', seconds(best));
  setText('announce', `Cleared in ${final.toFixed(1)} seconds. Accuracy ${percent(accuracy)}. `
    + `Misses: ${misses}. Best time ${best.toFixed(1)} seconds.`);
}

// ---- playing ----

function showKnockedCan(can, tumbled) {
  const y = can.y - 70;
  if (can.kind === 'gold') scene.addPop('−2s', can.x, y, 46, '#ffd57a');
  else if (can.kind === 'clown') scene.addPop('+3s', can.x, y, 40, '#ff8a70');
  else if (tumbled) scene.addPop('CLANG!', can.x, y, 26, '#7ee0d4');
  else scene.addPop('POW!', can.x, y, 34, '#ffd57a');

  if (can.kind !== 'plain') audio.play(can.kind);
  else audio.play(tumbled ? 'tumble' : 'hit');
}

function shoot() {
  const dialogOpen = document.querySelector('dialog[open]') !== null;
  if (!boothOpen || dialogOpen || document.hidden) return;

  const ring = logic.ringPosition(game);
  const event = logic.shoot(game, performance.now());
  if (event.type === 'go') {
    scene.addPop('GO!', ring.x, ring.y - 87, 46, '#7ee0d4');
    audio.play('go');
  } else if (event.type === 'hit') {
    showKnockedCan(event.can, false);
  } else if (event.type === 'miss') {
    scene.addPop('miss', ring.x, ring.y - 15, 26, '#9fb3b8');
    audio.play('miss');
  } else if (event.type === 'restart') {
    setText('announce', '');
  }
  updateOverlays();
}

function frame() {
  const now = performance.now();
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  for (const event of logic.step(game, dt, now)) {
    if (event.type === 'tumble') {
      showKnockedCan(event.can, true);
    } else if (event.type === 'cleared') {
      showResult(event.final);
      audio.play('cleared');
      updateOverlays();
    }
  }
  scene.draw(game, dt);
  updateScoreboard(now);
  requestAnimationFrame(frame);
}

// ---- buttons and dialogs ----

const focusMain = () => (boothOpen ? $('shoot') : $('open')).focus();

function enterFullscreen() {
  document.documentElement.requestFullscreen?.().catch(() => {}); // the game works in a window too
}

$('open').addEventListener('click', () => {
  enterFullscreen();
  audio.unlock();
  musicList.then((list) => audio.playMusic(list));
  boothOpen = true;
  document.body.classList.add('open');
  $('booth').inert = true;
  $('play').inert = false;
  focusMain();
});

for (const button of document.querySelectorAll('[data-level]')) {
  button.addEventListener('click', () => {
    game = logic.createGame({ difficulty: button.dataset.level, reducedMotion });
    updateOverlays();
    focusMain();
  });
}

$('fullscreen').addEventListener('click', () => {
  enterFullscreen();
  focusMain();
});
document.addEventListener('fullscreenchange', updateOverlays);

$('reset').addEventListener('click', () => {
  $('reset-dialog').returnValue = '';
  $('reset-dialog').showModal();
});
$('reset-dialog').addEventListener('close', () => {
  if ($('reset-dialog').returnValue === 'reset') {
    bests = { ...NO_BESTS };
    saveBests();
  }
  focusMain();
});
for (const button of document.querySelectorAll('[data-credits]')) {
  button.addEventListener('click', () => $('credits-dialog').showModal());
}
$('credits-dialog').addEventListener('close', focusMain);

// ---- shooting without the gun ----

$('shoot').addEventListener('pointerdown', (event) => {
  if (event.button === 0) shoot();
});
$('shoot').addEventListener('click', (event) => {
  if (event.detail === 0) shoot(); // Enter or assistive tech; mouse shots fire above
});

window.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.code === 'KeyM' && !event.repeat) {
    $('muted').hidden = !audio.toggleMute();
  } else if (event.code === 'Space') {
    const button = event.target.closest?.('button');
    if (button && button !== $('shoot')) return; // Space presses the focused button
    event.preventDefault();
    if (!event.repeat) shoot();
  } else if (event.code === 'Enter' && event.repeat) {
    event.preventDefault(); // a held Enter would press the button again and again
  }
});
window.addEventListener('keyup', (event) => {
  if (event.code === 'Space' && event.target === $('shoot')) event.preventDefault();
});

// ---- window and tab ----

document.addEventListener('visibilitychange', () => {
  const now = performance.now();
  if (document.hidden) logic.pause(game, now);
  else logic.resume(game, now);
  lastFrame = now;
  $('paused').hidden = !document.hidden || !logic.isRunning(game);
});

function fitStage() {
  const scale = Math.min(innerWidth / STAGE.width, innerHeight / STAGE.height);
  document.documentElement.style.setProperty('--scale', scale);
  scene.resize(scale);
}
window.addEventListener('resize', fitStage);

function listSongs({ tracks, fallback }) {
  const lines = tracks.map(({ title, artist }) => (artist ? `${title} by ${artist}` : title));
  if (fallback) lines.push(`${fallback.credit} (CC BY 4.0)`);
  $('songs').replaceChildren(...lines.map((line) => {
    const item = document.createElement('li');
    item.textContent = line;
    return item;
  }));
}

// ---- start ----

musicList.then(listSongs);
showReceiver('checking');
connect({ onHit: shoot, onStatus: showReceiver });
focusMain();

// The cans are drawn on a canvas, so their fonts have to be ready first.
Promise.allSettled([document.fonts.load('700 11px Oswald'), document.fonts.load('34px Rye')]).then(() => {
  fitStage();
  requestAnimationFrame(frame);
});
