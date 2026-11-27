// Boot and the one loop: input is read every frame, the game advances in fixed
// 1/60 s steps, and the renderer paints what is there.
//
// ?seed=N fixes the archipelago. ?shot=cover|play|land|end|start (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?test=smoke runs a scripted flight
// (take off, fly a ring, land a delivery) and writes the result into the DOM.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './rng.js';
import { createAudio } from './audio.js';
import { createGame, restartGame, updateGame } from './game.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const test = params.get('test');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const silent = shot !== null || test !== null;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const audio = silent ? null : createAudio();
const game = createGame(seed, audio, random);
const { input, endFrame } = createInput(canvas);
const renderer = createRenderer(canvas);

const state = {
  world: game.world,
  plane: game.plane,
  game,
  particles: game.particles,
  camY: game.plane.y,
  camera: null,
  rects: {},
  time: 0,
};

function announce(text) {
  status.textContent = text;
}

function runShot(name) {
  stageShot(name, game);
  state.plane = game.plane;
  state.world = game.world;
  state.particles = game.particles;
  state.camY = game.plane.y;
  let painted = 0;
  function paint() {
    renderer.draw(state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** Scripted smoke test: take off, fly a ring, land the first delivery. */
function runSmokeTest() {
  const results = [];
  const check = (name, ok, detail = '') => results.push({ name, ok, detail });
  try {
    // Fresh game, parked on the first runway.
    const g = createGame(7, null, createRandom(7));
    const fakeInput = {
      pitchUp: false, pitchDown: false, throttleUp: false, throttleDown: false,
      mouseX: 0, mouseY: 0, mouseDown: false, clicked: false, confirm: false,
      pause: false, gear: false, mute: false, restart: false,
    };
    const rects = {};
    const step = (n, inputOverride = {}) => {
      Object.assign(fakeInput, {
        pitchUp: false, pitchDown: false, throttleUp: false, throttleDown: false,
      }, inputOverride);
      for (let i = 0; i < n; i += 1) updateGame(g, fakeInput, STEP, rects);
    };

    check('starts on title', g.screen === 'title');
    fakeInput.confirm = true;
    step(1);
    fakeInput.confirm = false;
    check('enter starts flying', g.screen === 'play');
    check('starts on runway', g.plane.onGround === true);

    // Full throttle and pitch up: the plane must leave the ground.
    step(60 * 6, { throttleUp: true, pitchUp: true });
    check('took off', g.plane.onGround === false, `y=${g.plane.y.toFixed(1)} vx=${g.plane.vx.toFixed(1)}`);
    check('fuel burns', g.plane.fuel < 100, `fuel=${g.plane.fuel.toFixed(1)}`);
    check('timer runs', g.timeLeft < 150, `time=${g.timeLeft.toFixed(1)}`);

    // Fly through the first ring by steering at it.
    const ring = g.world.rings.find((r) => !r.taken);
    const before = g.score;
    g.plane.x = ring.x - 120;
    g.plane.y = ring.y;
    g.plane.vy = 0;
    g.plane.vx = 60;
    g.plane.pitch = 0;
    step(60 * 2, { throttleUp: true });
    check('ring collected', g.score > before, `score=${g.score} rings=${g.world.ringsCollected}`);

    // Set up a landing on the destination runway and fly a glide slope in.
    // A proportional autopilot aims the pitch at the slope instead of
    // flipping it, so the approach stays smooth.
    const dest = g.world.runways[1];
    const destX = (dest.x0 + dest.x1) / 2;
    g.plane.x = destX - 700;
    g.plane.y = 40;
    g.plane.vy = -3;
    g.plane.vx = 40;
    g.plane.pitch = -4;
    g.plane.gear = true;
    g.plane.throttle = 0.25;
    const scoreBefore = g.score;
    let landed = false;
    for (let i = 0; i < 60 * 30; i += 1) {
      const dist = Math.max(0, destX - g.plane.x);
      const targetY = 5 + dist * 0.05;
      const desiredPitch = Math.max(-14, Math.min(6, (targetY - g.plane.y) * 0.8));
      fakeInput.pitchDown = g.plane.pitch > desiredPitch + 1;
      fakeInput.pitchUp = g.plane.pitch < desiredPitch - 1;
      fakeInput.throttleUp = false;
      fakeInput.throttleDown = false;
      updateGame(g, fakeInput, STEP, rects);
      if (g.screen !== 'play' || g.contractIndex === 1) {
        landed = true;
        break;
      }
    }
    check('landed and delivered', landed && g.contractIndex === 1, `contract=${g.contractIndex} screen=${g.screen} score=${g.score}`);
    check('delivery paid', g.score > scoreBefore, `score=${g.score}`);
    check('refuelled on delivery', g.plane.fuel === 100, `fuel=${g.plane.fuel}`);

    // Crash path: dive into the sea with the nose held down.
    restartGame(g);
    fakeInput.confirm = true;
    step(1);
    fakeInput.confirm = false;
    g.plane.x = 1500;
    g.plane.y = 120;
    g.plane.vy = -12;
    g.plane.vx = 50;
    g.plane.pitch = -25;
    g.plane.onGround = false;
    step(60 * 15, { pitchDown: true });
    check('sea crash ends run', g.screen === 'over', `screen=${g.screen}`);

    // No network requests were made by the page.
    const external = performance
      .getEntriesByType('resource')
      .filter((e) => !e.name.startsWith(window.location.origin) && !e.name.startsWith('data:'));
    check('no network requests', external.length === 0, `${external.length} external`);
  } catch (error) {
    results.push({ name: 'exception', ok: false, detail: String(error && error.message ? error.message : error) });
  }
  const passed = results.every((r) => r.ok);
  const text = results.map((r) => `${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`).join('\n');
  const pre = document.createElement('pre');
  pre.id = 'test-result';
  pre.textContent = `${passed ? 'SMOKE PASS' : 'SMOKE FAIL'}\n${text}`;
  document.body.appendChild(pre);
  document.title = passed ? 'SMOKE PASS' : 'SMOKE FAIL';
  window.__smokeDone = true;
}

if (test === 'smoke') {
  runSmokeTest();
} else if (shot) {
  runShot(shot);
} else {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      updateGame(game, input, STEP, state.rects);
      accumulator -= STEP;
    }
    state.time += elapsed;
    state.plane = game.plane;
    state.world = game.world;
    state.particles = game.particles;
    renderer.draw(state);
    if (game.screen === 'play') {
      announce(
        `Độ cao ${Math.round(game.plane.y)} m, tốc độ ${Math.round(game.plane.vx * 1.94)} hải lý/giờ, ` +
          `điểm ${game.score}, còn ${Math.round(game.timeLeft)} giây.`,
      );
    }
    endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

void BEST_KEY;
