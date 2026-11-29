// The world: every body, joint, star and particle, the four presets, the
// score and the collapse meter. One step() advances the real simulation.
import { WORLD, MATERIALS, STAR_POINTS, ROCKET_POINTS, BRIDGE_POINTS, BRIDGE_HOLD_SECONDS } from './config.js';
import { makeBody, makeJoint, stepPhysics } from './physics.js';
import { createRng } from './rng.js';
import { playThud, playPop, playStar, playLaunch } from './audio.js';

export const STAR_SPOTS = [
  { x: 1120, y: 150 },
  { x: 160, y: 120 },
  { x: 640, y: 90 },
];

export class ForgeWorld {
  constructor(seed = 1) {
    this.rng = createRng(seed);
    this.seed = seed;
    this.bodies = [];
    this.joints = [];
    this.particles = [];
    this.stars = STAR_SPOTS.map((spot) => ({ ...spot, taken: false }));
    this.score = 0;
    this.best = 0;
    this.partsUsed = 0;
    this.time = 0;
    this.rocketLaunched = false;
    this.rocketScored = false;
    this.bridgeTest = null;   // { startedAt, loadBalls, held }
    this.bridgeScored = false;
    this.presetName = 'sandbox';
    this.presetBodies = [];   // bodies placed by the preset (collapse meter watches these)
    this.shake = 0;
    this.flash = 0;
    this.gravityScale = 1;
    this.wind = 0;
    this.events = [];
    this.muted = false;
    this.addGroundAnchors();
  }

  addGroundAnchors() {
    // Two static platforms the bridge preset spans, and a launch pad.
    const left = makeBody({ shape: 'box', x: 150, y: WORLD.groundY + 30, w: 300, h: 60, material: 'stone', static: true });
    const right = makeBody({ shape: 'box', x: 1130, y: WORLD.groundY + 30, w: 300, h: 60, material: 'stone', static: true });
    left.color = '#7c6a52'; right.color = '#7c6a52';
    this.groundLeft = left; this.groundRight = right;
    this.bodies.push(left, right);
  }

  addBody(options) {
    if (this.bodies.length >= WORLD.maxBodies) return null;
    const body = makeBody(options);
    this.bodies.push(body);
    this.partsUsed += 1;
    return body;
  }

  addJoint(kind, a, b, anchorA, anchorB) {
    if (this.joints.length >= WORLD.maxJoints) return null;
    const joint = makeJoint(kind, a, b, anchorA, anchorB);
    this.joints.push(joint);
    return joint;
  }

  removeBody(body) {
    body.dead = true;
    for (const joint of this.joints) if (joint.a === body || joint.b === body) joint.dead = true;
    this.bodies = this.bodies.filter((b) => b !== body);
    this.joints = this.joints.filter((j) => !j.dead);
  }

  clear() {
    const keep = [this.groundLeft, this.groundRight];
    this.bodies = keep;
    this.joints = [];
    this.particles = [];
    this.stars = STAR_SPOTS.map((spot) => ({ ...spot, taken: false }));
    this.score = 0;
    this.partsUsed = 0;
    this.presetName = 'sandbox';
    this.presetBodies = [];
    this.rocketLaunched = false;
    this.rocketScored = false;
    this.bridgeTest = null;
    this.bridgeScored = false;
    this.time = 0;
  }

  reset(seed = 1) {
    this.rng = createRng(seed);
    this.seed = seed;
    this.bodies = [];
    this.joints = [];
    this.particles = [];
    this.addGroundAnchors();
    this.clear();
  }

  // ---- presets --------------------------------------------------------------

  presetTower() {
    this.clear();
    this.presetName = 'tower';
    const cx = 640;
    let y = WORLD.groundY;
    for (let level = 0; level < 6; level += 1) {
      const wide = level % 2 === 0;
      const w = wide ? 150 : 110;
      y -= 26;
      const b = this.addBody({ shape: 'box', x: cx + this.rng.range(-4, 4), y, w, h: 24, material: level < 2 ? 'stone' : 'wood', angle: this.rng.range(-0.02, 0.02) });
      if (b) this.presetBodies.push(b);
      y -= 2;
      const plank = this.addBody({ shape: 'box', x: cx, y: y - 14, w: 190, h: 14, material: 'wood' });
      if (plank) this.presetBodies.push(plank);
      y -= 14;
    }
    // A flag on top and a ball ready to swing.
    const flag = this.addBody({ shape: 'box', x: cx, y: y - 30, w: 12, h: 60, material: 'metal' });
    if (flag) this.presetBodies.push(flag);
    return this.presetBodies.length;
  }

  presetBridge() {
    this.clear();
    this.presetName = 'bridge';
    // Three stone towers rise from the ground; the plank deck rests on
    // their tops, tied end to end with stiff beam joints — a beam bridge
    // over a real drop, so a weak build visibly falls. The planks tile
    // edge to edge (74 wide on a 75 spacing) so neighbours never overlap
    // and the collision solver never pries the deck apart.
    const deckY = 466;
    const towers = [];
    for (const px of [340, 640, 940]) {
      const tower = this.addBody({ shape: 'box', x: px, y: deckY + 90, w: 30, h: 180, material: 'stone', static: true });
      if (tower) { tower.color = '#8a7a63'; towers.push(tower); }
    }
    let prev = null;
    const firstX = 340, spacing = 75, count = 9, plankW = 74;
    for (let i = 0; i < count; i += 1) {
      const x = firstX + i * spacing;
      const plank = this.addBody({ shape: 'box', x, y: deckY - 7, w: plankW, h: 14, material: 'wood' });
      if (!plank) break;
      this.presetBodies.push(plank);
      if (prev) {
        // Tie each plank to the next at TWO points — top corners and
        // bottom corners — so the seam cannot hinge: one beam alone is
        // still a hinge chain and the deck folds, two beams 14 px apart
        // make it a rigid truss that holds its line.
        this.addJoint('beam', prev, plank, { x: plankW / 2, y: -7 }, { x: -plankW / 2, y: -7 });
        this.addJoint('beam', prev, plank, { x: plankW / 2, y: 7 }, { x: -plankW / 2, y: 7 });
      }
      prev = plank;
    }
    // Pin the deck's outer ends to the two end towers: held at both ends
    // and resting on the middle tower, a proper beam bridge.
    const first = this.presetBodies[0];
    const last = this.presetBodies[this.presetBodies.length - 1];
    if (first && towers[0]) this.addJoint('beam', first, towers[0], { x: -plankW / 2, y: 0 }, { x: 0, y: -90 });
    if (last && towers[2]) this.addJoint('beam', last, towers[2], { x: plankW / 2, y: 0 }, { x: 0, y: -90 });
    return this.presetBodies.length;
  }

  presetRocket() {
    this.clear();
    this.presetName = 'rocket';
    const cx = 640;
    // Launch pad tower + the rocket itself (a tall box with fins).
    const pad = this.addBody({ shape: 'box', x: cx - 90, y: WORLD.groundY - 60, w: 16, h: 120, material: 'metal' });
    const pad2 = this.addBody({ shape: 'box', x: cx + 90, y: WORLD.groundY - 60, w: 16, h: 120, material: 'metal' });
    const rocket = this.addBody({ shape: 'box', x: cx, y: WORLD.groundY - 110, w: 54, h: 130, material: 'rocket', rocket: true });
    const nose = this.addBody({ shape: 'circle', x: cx, y: WORLD.groundY - 185, r: 27, material: 'rocket', rocket: true });
    const wheelL = this.addBody({ shape: 'circle', x: cx - 70, y: WORLD.groundY - 26, r: 26, material: 'metal', wheel: true });
    const wheelR = this.addBody({ shape: 'circle', x: cx + 70, y: WORLD.groundY - 26, r: 26, material: 'metal', wheel: true });
    if (rocket && wheelL) this.addJoint('spring', rocket, wheelL, { x: -20, y: 40 }, { x: 0, y: 0 });
    if (rocket && wheelR) this.addJoint('spring', rocket, wheelR, { x: 20, y: 40 }, { x: 0, y: 0 });
    for (const b of [pad, pad2, rocket, nose, wheelL, wheelR]) if (b) this.presetBodies.push(b);
    this.rocket = rocket;
    return this.presetBodies.length;
  }

  presetDominoes() {
    this.clear();
    this.presetName = 'dominoes';
    let x = 220;
    for (let i = 0; i < 14; i += 1) {
      const domino = this.addBody({ shape: 'box', x, y: WORLD.groundY - 34, w: 14, h: 68, material: i % 3 === 0 ? 'rubber' : 'wood', angle: this.rng.range(-0.01, 0.01) });
      if (domino) this.presetBodies.push(domino);
      x += 62;
      if (i === 6) x += 90; // a gap the chain must jump
    }
    // The pusher ball that starts the run.
    const ball = this.addBody({ shape: 'circle', x: 120, y: WORLD.groundY - 60, r: 24, material: 'metal' });
    if (ball) { ball.vx = 320; this.presetBodies.push(ball); }
    return this.presetBodies.length;
  }

  // ---- challenges -------------------------------------------------------------

  launchRocket() {
    const rocket = this.bodies.find((b) => b.rocket && b.shape === 'box');
    if (!rocket || this.rocketLaunched) return false;
    this.rocketLaunched = true;
    // Cut the springs to the wheels: the rocket flies free, the cart stays.
    this.joints = this.joints.filter((j) => j.a !== rocket && j.b !== rocket);
    // Burn on every rocket part (body + nose cone) so the whole stack climbs.
    for (const part of this.bodies) if (part.rocket) part.thrust = 2.4;
    if (!this.muted) playLaunch();
    return true;
  }

  startBridgeTest() {
    if (this.presetName !== 'bridge' || this.bridgeTest) return false;
    this.bridgeTest = { startedAt: this.time, loadBalls: [], held: false };
    for (let i = 0; i < 3; i += 1) {
      const ball = this.addBody({ shape: 'circle', x: 520 + i * 120, y: 220, r: 22, material: 'stone' });
      if (ball) this.bridgeTest.loadBalls.push(ball);
    }
    return true;
  }

  // ---- scoring ---------------------------------------------------------------

  collectStars() {
    for (const star of this.stars) {
      if (star.taken) continue;
      for (const body of this.bodies) {
        if (body.dead || body.invMass === 0) continue;
        const dx = body.x - star.x, dy = body.y - star.y;
        const reach = (body.shape === 'circle' ? body.r : Math.hypot(body.w, body.h) / 2) + 26;
        if (dx * dx + dy * dy < reach * reach) {
          star.taken = true;
          this.score += STAR_POINTS;
          this.spawnBurst(star.x, star.y, '#ffd94d', 18);
          if (!this.muted) playStar();
          break;
        }
      }
    }
  }

  standingCount() {
    let standing = 0;
    for (const body of this.presetBodies) {
      if (body.dead) continue;
      const speed = Math.hypot(body.vx, body.vy);
      if (body.y < WORLD.groundY - 10 && speed < 60) standing += 1;
    }
    return standing;
  }

  /** Fraction of preset bodies knocked far from where they started (0–1). */
  collapseMeter() {
    if (this.presetBodies.length === 0) return 0;
    let fallen = 0;
    for (const body of this.presetBodies) {
      if (body.dead) { fallen += 1; continue; }
      const moved = Math.hypot(body.x - body.startX, body.y - body.startY);
      if (moved > 70 || Math.abs(body.angle) > 0.9) fallen += 1;
    }
    return fallen / this.presetBodies.length;
  }

  spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const a = this.rng.range(0, Math.PI * 2);
      const speed = this.rng.range(60, 320);
      this.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 60, life: this.rng.range(0.4, 0.9), max: 0.9, color, size: this.rng.range(2, 5) });
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }

  explode(bomb) {
    const radius = 190, power = 1500;
    this.spawnBurst(bomb.x, bomb.y, '#ff9a3d', 34);
    this.spawnBurst(bomb.x, bomb.y, '#5a5a5a', 16);
    this.shake = Math.min(26, this.shake + 18);
    this.flash = 0.25;
    for (const body of this.bodies) {
      if (body === bomb || body.dead || body.invMass === 0) continue;
      const dx = body.x - bomb.x, dy = body.y - bomb.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > radius) continue;
      const force = power * (1 - dist / radius);
      body.vx += (dx / dist) * force * body.invMass * 0.4;
      body.vy += (dy / dist) * force * body.invMass * 0.4 - 120 * body.invMass;
      body.angVel += this.rng.range(-3, 3);
    }
    if (!this.muted) playPop();
    this.removeBody(bomb);
  }

  // ---- the step ---------------------------------------------------------------

  step(dt) {
    this.time += dt;
    this.events = [];
    const gravity = WORLD.gravity * this.gravityScale;
    stepPhysics(this.bodies, this.joints, gravity, this.wind, dt, this.events);
    for (const event of this.events) {
      if (event.type === 'impact') {
        if (!this.muted) playThud(event.speed);
        this.shake = Math.min(14, this.shake + event.speed / 160);
        this.spawnBurst(event.x, event.y, '#d8c9a8', Math.min(8, Math.floor(event.speed / 120)));
      }
    }
    // Bombs detonate on a hard hit.
    for (const body of [...this.bodies]) {
      if (body.bomb && !body.dead && Math.hypot(body.vx, body.vy) > 0) {
        const hard = this.events.some((e) => e.type === 'impact' && e.a === body && e.speed > 420);
        if (hard) this.explode(body);
      }
    }
    // Balloons drift up and pop at the ceiling.
    for (const body of [...this.bodies]) {
      if (body.balloon && !body.dead && body.y < 60) {
        this.spawnBurst(body.x, body.y, '#e86a8a', 10);
        if (!this.muted) playPop();
        this.removeBody(body);
      }
    }
    this.collectStars();
    // Rocket challenge: score when the rocket climbs past the top star line.
    if (this.rocketLaunched && !this.rocketScored) {
      const rocket = this.bodies.find((b) => b.rocket && b.shape === 'box');
      if (rocket && rocket.y < 130) {
        this.rocketScored = true;
        this.score += ROCKET_POINTS;
        this.spawnBurst(rocket.x, rocket.y, '#ffd94d', 26);
        if (!this.muted) playStar();
      }
    }
    // Bridge challenge: hold the load for BRIDGE_HOLD_SECONDS.
    if (this.bridgeTest && !this.bridgeScored) {
      const alive = this.bridgeTest.loadBalls.filter((b) => !b.dead && b.y < WORLD.groundY + 40);
      const planksDown = this.presetBodies.filter((b) => !b.dead && b.y > WORLD.groundY - 4).length;
      if (planksDown >= 2) this.bridgeTest = { ...this.bridgeTest, held: false };
      else if (alive.length === this.bridgeTest.loadBalls.length && this.time - this.bridgeTest.startedAt > BRIDGE_HOLD_SECONDS) {
        this.bridgeScored = true;
        this.score += BRIDGE_POINTS;
        if (!this.muted) playStar();
      }
    }
    // Particles fade.
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.shake = Math.max(0, this.shake - dt * 30);
    this.flash = Math.max(0, this.flash - dt);
    if (this.score > this.best) this.best = this.score;
  }
}
