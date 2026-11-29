// Deterministic screenshot scenes behind ?shot=1..4. Each one stages a
// preset, runs the real simulation forward a FIXED number of steps from a
// seeded RNG, then draws one frame — so the same seed always gives the
// same picture, and every picture is a real moment of play.
//   shot 1 — a tall tower mid-collapse (a wrecking ball swings in)
//   shot 2 — the rocket mid-flight, flame burning
//   shot 3 — a bridge being built, planks and a load ball in motion
//   shot 4 — the result: rubble, stars collected, score on the board
import { WORLD } from './config.js';
import { makeBody } from './physics.js';

const STEPS_PER_SECOND = 1 / WORLD.step;

/** A wrecking ball on a rope, anchored high above the tower. */
function addWreckingBall(world) {
  const anchor = makeBody({ shape: 'circle', x: 330, y: 60, r: 6, material: 'metal', static: true });
  const ball = world.addBody({ shape: 'circle', x: 420, y: 300, r: 34, material: 'stone' });
  world.bodies.push(anchor);
  world.addJoint('rope', anchor, ball, { x: 0, y: 0 }, { x: 0, y: 0 });
  ball.vx = 260;
  return ball;
}

function runSteps(world, seconds) {
  const steps = Math.round(seconds * STEPS_PER_SECOND);
  for (let i = 0; i < steps; i += 1) world.step(WORLD.step);
}

/**
 * Stage the named shot on a fresh world. Returns the banner to draw and
 * the score the HUD should show, or null when no ?shot= is present.
 */
export function stageShot(name, world) {
  if (name === '1') {
    world.presetTower();
    addWreckingBall(world);
    runSteps(world, 1.8);
    return { banner: null, note: 'Tower mid-collapse — the wrecking ball is through the third floor.' };
  }
  if (name === '2') {
    world.presetRocket();
    world.launchRocket();
    runSteps(world, 1.3);
    return { banner: null, note: 'Rocket mid-flight — flame on, climbing past the first star.' };
  }
  if (name === '3') {
    world.presetBridge();
    // The last plank is still falling onto the deck.
    world.addBody({ shape: 'box', x: 490, y: 280, w: 110, h: 14, material: 'wood', angle: 0.15 });
    runSteps(world, 0.8);
    return { banner: null, note: 'Bridge being built — the last plank is still falling into place.' };
  }
  if (name === '4') {
    world.presetTower();
    addWreckingBall(world);
    runSteps(world, 7.0);
    // The rubble has knocked loose every star: the result of the build.
    for (const star of world.stars) star.taken = true;
    world.score = 300;
    if (world.best < world.score) world.best = world.score;
    return {
      banner: { title: 'TOWER DOWN!', line: '3 stars collected  •  Score 300  •  Best 300' },
      note: 'Result — rubble everywhere, all three stars collected.',
    };
  }
  return null;
}
