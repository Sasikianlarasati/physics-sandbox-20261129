// TUMBLEFORGE physics engine — a small custom rigid-body engine, no library.
// Circles + rotating boxes, SAT collision, impulse with friction and
// restitution, distance (rope) + spring joints, gravity, wind and balloon
// buoyancy. Fixed timestep, velocity iterations, positional correction.
import { WORLD, MATERIALS } from './config.js';

let nextBodyId = 1;
let nextJointId = 1;

export function makeBody(options) {
  const material = MATERIALS[options.material || 'wood'];
  const body = {
    id: nextBodyId++,
    shape: options.shape,                 // 'circle' | 'box'
    x: options.x, y: options.y,
    vx: 0, vy: 0,
    angle: options.angle || 0, angVel: 0,
    r: options.r || 0,                    // circle radius
    w: options.w || 0, h: options.h || 0, // box half-extents are w/2, h/2
    material: options.material || 'wood',
    color: material.color, edge: material.edge,
    restitution: material.restitution, friction: material.friction,
    static: !!options.static,
    pinned: !!options.pinned,             // pinned to the world (never moves)
    balloon: material === 'balloon' || !!options.balloon,
    bomb: material === 'bomb',
    rocket: !!options.rocket,
    wheel: !!options.wheel,
    startX: options.x, startY: options.y, // for the collapse meter
    sleep: 0,
    dead: false,
    thrust: 0,                            // rocket thrust seconds remaining
  };
  if (body.shape === 'circle') {
    body.mass = material.density * Math.PI * body.r * body.r / 1000;
    body.inertia = 0.5 * body.mass * body.r * body.r;
  } else {
    body.mass = material.density * body.w * body.h / 1000;
    body.inertia = body.mass * (body.w * body.w + body.h * body.h) / 12;
  }
  if (body.static || body.pinned) { body.mass = 0; body.inertia = 0; }
  body.invMass = body.mass > 0 ? 1 / body.mass : 0;
  body.invInertia = body.inertia > 0 ? 1 / body.inertia : 0;
  return body;
}

export function makeJoint(kind, bodyA, bodyB, anchorA, anchorB) {
  const dx = (bodyB.x + (anchorB?.x || 0)) - (bodyA.x + (anchorA?.x || 0));
  const dy = (bodyB.y + (anchorB?.y || 0)) - (bodyA.y + (anchorA?.y || 0));
  return {
    id: nextJointId++,
    kind, // 'rope' (max distance) | 'spring' | 'beam' (fixed distance, both ways)
    a: bodyA, b: bodyB,
    ax: anchorA?.x || 0, ay: anchorA?.y || 0,
    bx: anchorB?.x || 0, by: anchorB?.y || 0,
    rest: Math.hypot(dx, dy),
    stiffness: kind === 'spring' ? 0.12 : 0,
    dead: false,
  };
}

// ---- geometry helpers -------------------------------------------------------

function boxCorners(body) {
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  const hw = body.w / 2, hh = body.h / 2;
  return [
    { x: body.x + (-hw * c - -hh * s), y: body.y + (-hw * s + -hh * c) },
    { x: body.x + (hw * c - -hh * s), y: body.y + (hw * s + -hh * c) },
    { x: body.x + (hw * c - hh * s), y: body.y + (hw * s + hh * c) },
    { x: body.x + (-hw * c - hh * s), y: body.y + (-hw * s + hh * c) },
  ];
}

function projectOnto(points, ax, ay) {
  let min = Infinity, max = -Infinity;
  for (const p of points) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

// ---- collision detection (returns {nx, ny, depth, px, py} or null) ----------

function collideCircleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy), min = a.r + b.r;
  if (dist >= min || dist === 0) return null;
  return { nx: dx / dist, ny: dy / dist, depth: min - dist, px: a.x + dx * 0.5, py: a.y + dy * 0.5 };
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const lx = (circle.x - box.x) * c - (circle.y - box.y) * s;
  const ly = (circle.x - box.x) * s + (circle.y - box.y) * c;
  const hw = box.w / 2, hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  let dx = lx - cx, dy = ly - cy;
  let dist = Math.hypot(dx, dy);
  let nx, ny, depth, px, py;
  if (dist > circle.r) return null;
  if (dist === 0) {
    // Centre inside the box: push out along the smallest penetration axis.
    const ox = hw - Math.abs(lx), oy = hh - Math.abs(ly);
    if (ox < oy) { nx = lx > 0 ? 1 : -1; ny = 0; depth = ox + circle.r; }
    else { nx = 0; ny = ly > 0 ? 1 : -1; depth = oy + circle.r; }
    px = box.x; py = box.y;
  } else {
    nx = dx / dist; ny = dy / dist; depth = circle.r - dist;
    px = box.x + cx * Math.cos(box.angle) - cy * Math.sin(box.angle);
    py = box.y + cx * Math.sin(box.angle) + cy * Math.cos(box.angle);
  }
  // Rotate the normal back into world space.
  const wc = Math.cos(box.angle), ws = Math.sin(box.angle);
  const wnx = nx * wc - ny * ws, wny = nx * ws + ny * wc;
  return { nx: wnx, ny: wny, depth, px, py };
}

function collideBoxBox(a, b) {
  const ca = boxCorners(a), cb = boxCorners(b);
  const axes = [];
  for (const [c, s] of [[Math.cos(a.angle), Math.sin(a.angle)], [Math.cos(b.angle), Math.sin(b.angle)]]) {
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  let bestDepth = Infinity, bestAxis = null;
  for (const axis of axes) {
    const pa = projectOnto(ca, axis.x, axis.y);
    const pb = projectOnto(cb, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestDepth) { bestDepth = overlap; bestAxis = axis; }
  }
  // Normal must point from a to b.
  let nx = bestAxis.x, ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
  // Contact point: average of b's corners deepest inside a (and vice versa).
  let px = 0, py = 0, count = 0;
  for (const p of [...cb, ...ca]) {
    const inside = p.x >= a.x - a.w && p.x <= a.x + a.w && p.y >= a.y - a.h && p.y <= a.y + a.h;
    if (inside || count === 0) { px += p.x; py += p.y; count += 1; }
  }
  px = count ? px / count : (a.x + b.x) / 2;
  py = count ? py / count : (a.y + b.y) / 2;
  return { nx, ny, depth: bestDepth, px, py };
}

export function detectCollision(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') {
    const hit = collideCircleBox(a, b);
    return hit ? { ...hit, nx: -hit.nx, ny: -hit.ny } : null;
  }
  if (a.shape === 'box' && b.shape === 'circle') return collideCircleBox(b, a);
  return collideBoxBox(a, b);
}

// ---- impulse solver ---------------------------------------------------------

function applyImpulse(body, ix, iy, px, py) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x, ry = py - body.y;
  body.angVel += body.invInertia * (rx * iy - ry * ix);
}

function resolveContact(a, b, hit, events) {
  const { nx, ny, depth, px, py } = hit;
  const rxA = px - a.x, ryA = py - a.y;
  const rxB = px - b.x, ryB = py - b.y;
  const velAx = a.vx - a.angVel * ryA, velAy = a.vy + a.angVel * rxA;
  const velBx = b.vx - b.angVel * ryB, velBy = b.vy + b.angVel * rxB;
  const relX = velBx - velAx, relY = velBy - velAy;
  const vn = relX * nx + relY * ny;
  const rnA = rxA * ny - ryA * nx, rnB = rxB * ny - ryB * nx;
  const massSum = a.invMass + b.invMass + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  if (massSum === 0) return;
  if (vn < 0) {
    const restitution = Math.min(a.restitution, b.restitution);
    const jn = -(1 + restitution) * vn / massSum;
    applyImpulse(a, -jn * nx, -jn * ny, px, py);
    applyImpulse(b, jn * nx, jn * ny, px, py);
    // Friction along the tangent.
    const tx = -ny, ty = nx;
    const vt = relX * tx + relY * ty;
    const mu = Math.sqrt(a.friction * b.friction);
    let jt = -vt / massSum;
    jt = Math.max(-mu * jn, Math.min(mu * jn, jt));
    applyImpulse(a, -jt * tx, -jt * ty, px, py);
    applyImpulse(b, jt * tx, jt * ty, px, py);
    if (events && -vn > 140) events.push({ type: 'impact', x: px, y: py, speed: -vn, a, b });
  }
  // Positional correction (split by inverse mass, slop 0.5 px).
  const correction = Math.max(depth - 0.5, 0) * 0.8 / (a.invMass + b.invMass || 1);
  if (a.invMass > 0) { a.x -= nx * correction * a.invMass; a.y -= ny * correction * a.invMass; }
  if (b.invMass > 0) { b.x += nx * correction * b.invMass; b.y += ny * correction * b.invMass; }
}

// ---- joints -----------------------------------------------------------------

function worldAnchor(body, lx, ly) {
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

function solveJoint(joint) {
  const pa = worldAnchor(joint.a, joint.ax, joint.ay);
  const pb = worldAnchor(joint.b, joint.bx, joint.by);
  let dx = pb.x - pa.x, dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  dx /= dist; dy /= dist;
  if (joint.kind === 'rope') {
    if (dist <= joint.rest) return; // ropes only pull, never push
    const diff = dist - joint.rest;
    const total = joint.a.invMass + joint.b.invMass;
    if (total === 0) return;
    const pull = diff * 0.5;
    joint.a.x += dx * pull * (joint.a.invMass / total) * 2 * 0.5;
    joint.a.y += dy * pull * (joint.a.invMass / total) * 2 * 0.5;
    joint.b.x -= dx * pull * (joint.b.invMass / total) * 2 * 0.5;
    joint.b.y -= dy * pull * (joint.b.invMass / total) * 2 * 0.5;
    // Kill separating velocity along the rope.
    const relVx = joint.b.vx - joint.a.vx, relVy = joint.b.vy - joint.a.vy;
    const vn = relVx * dx + relVy * dy;
    if (vn > 0) {
      const impulse = vn / total;
      joint.a.vx += dx * impulse * joint.a.invMass;
      joint.a.vy += dy * impulse * joint.a.invMass;
      joint.b.vx -= dx * impulse * joint.b.invMass;
      joint.b.vy -= dy * impulse * joint.b.invMass;
    }
  } else if (joint.kind === 'beam') {
    // A beam holds its rest length both ways: it pulls when stretched
    // and pushes when compressed, so a chain of beams reads as one
    // stiff deck instead of a sagging rope.
    const diff = dist - joint.rest;
    const total = joint.a.invMass + joint.b.invMass;
    if (total === 0) return;
    const corr = diff * 0.5;
    joint.a.x += dx * corr * (joint.a.invMass / total);
    joint.a.y += dy * corr * (joint.a.invMass / total);
    joint.b.x -= dx * corr * (joint.b.invMass / total);
    joint.b.y -= dy * corr * (joint.b.invMass / total);
    // Damp any relative velocity along the beam so it settles level.
    const relVx = joint.b.vx - joint.a.vx, relVy = joint.b.vy - joint.a.vy;
    const vn = relVx * dx + relVy * dy;
    if (vn !== 0) {
      const impulse = vn / total;
      joint.a.vx += dx * impulse * joint.a.invMass;
      joint.a.vy += dy * impulse * joint.a.invMass;
      joint.b.vx -= dx * impulse * joint.b.invMass;
      joint.b.vy -= dy * impulse * joint.b.invMass;
    }
    // A beam also welds the two bodies' angles: distance alone leaves
    // each seam a hinge, and the deck folds plank by plank under its own
    // weight. Ease the relative angle toward zero each solver pass and
    // bleed off relative spin, so the weld settles instead of oscillating.
    const totalI = joint.a.invInertia + joint.b.invInertia;
    if (totalI > 0) {
      const dAng = Math.atan2(Math.sin(joint.b.angle - joint.a.angle), Math.cos(joint.b.angle - joint.a.angle));
      const wA = joint.a.invInertia / totalI, wB = joint.b.invInertia / totalI;
      joint.a.angle += dAng * 0.05 * wA;
      joint.b.angle -= dAng * 0.05 * wB;
      const relSpin = joint.b.angVel - joint.a.angVel;
      joint.a.angVel += relSpin * 0.1 * wA;
      joint.b.angVel -= relSpin * 0.1 * wB;
    }
  } else {
    // Spring: Hooke force toward the rest length, applied as velocity change.
    const stretch = dist - joint.rest;
    const force = -joint.stiffness * stretch * 60;
    const total = joint.a.invMass + joint.b.invMass;
    if (total === 0) return;
    joint.a.vx -= dx * force * joint.a.invMass * 0.016;
    joint.a.vy -= dy * force * joint.a.invMass * 0.016;
    joint.b.vx += dx * force * joint.b.invMass * 0.016;
    joint.b.vy += dy * force * joint.b.invMass * 0.016;
  }
}

// ---- one fixed step -----------------------------------------------------------

export function stepPhysics(bodies, joints, gravity, wind, dt, events) {
  for (const body of bodies) {
    if (body.dead || body.invMass === 0) continue;
    const g = body.balloon ? -gravity * 0.55 : gravity;
    body.vy += g * dt;
    body.vx += wind * dt;
    if (body.thrust > 0) {
      body.thrust -= dt;
      body.vy -= 1900 * dt; // rocket burn pushes up (net of gravity: climbs)
      body.vx += Math.sin(body.angle) * 400 * dt;
      // Thrust-vectoring: while burning, the rocket steers itself back
      // toward upright, so a launch climbs straight instead of veering
      // sideways off the pad the moment it picks up a little tilt.
      body.angVel += -body.angle * 6 * dt;
      body.angVel *= 0.99;
      if (events) events.push({ type: 'flame', x: body.x, y: body.y + 30, speed: 0 });
    }
    // Gentle air drag so nothing accelerates forever.
    body.vx *= 0.9995;
    body.vy *= 0.9995;
    body.angVel *= 0.999;
  }
  for (const body of bodies) {
    if (body.dead || body.invMass === 0) continue;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.angVel * dt;
    // Ground + walls.
    const ground = WORLD.groundY;
    if (body.shape === 'circle') {
      if (body.y + body.r > ground) {
        body.y = ground - body.r;
        if (body.vy > 0) { if (events && body.vy > 140) events.push({ type: 'impact', x: body.x, y: ground, speed: body.vy, a: body, b: null }); body.vy = -body.vy * body.restitution; body.vx *= (1 - body.friction * 0.2); body.angVel *= 0.9; }
      }
      if (body.x - body.r < 0) { body.x = body.r; body.vx = Math.abs(body.vx) * body.restitution; }
      if (body.x + body.r > WORLD.width) { body.x = WORLD.width - body.r; body.vx = -Math.abs(body.vx) * body.restitution; }
      if (body.y - body.r < 0) { body.y = body.r; body.vy = Math.abs(body.vy) * body.restitution; }
    } else {
      const hw = body.w / 2, hh = body.h / 2;
      const reach = Math.hypot(hw, hh);
      if (body.y + reach > ground) {
        // Cheap ground contact for a box: clamp its lowest corner.
        const corners = boxCorners(body);
        let lowest = -Infinity;
        for (const c of corners) lowest = Math.max(lowest, c.y);
        if (lowest > ground) {
          body.y -= lowest - ground;
          if (body.vy > 0) { if (events && body.vy > 140) events.push({ type: 'impact', x: body.x, y: ground, speed: body.vy, a: body, b: null }); body.vy = -body.vy * body.restitution; body.vx *= (1 - body.friction * 0.2); body.angVel *= 0.85; }
        }
      }
      if (body.x - reach < 0) { body.x = reach; body.vx = Math.abs(body.vx) * body.restitution; }
      if (body.x + reach > WORLD.width) { body.x = WORLD.width - reach; body.vx = -Math.abs(body.vx) * body.restitution; }
    }
  }
  // Narrow phase, iterated for stability.
  for (let iter = 0; iter < WORLD.solverIterations; iter += 1) {
    for (let i = 0; i < bodies.length; i += 1) {
      const a = bodies[i];
      if (a.dead) continue;
      for (let j = i + 1; j < bodies.length; j += 1) {
        const b = bodies[j];
        if (b.dead || (a.invMass === 0 && b.invMass === 0)) continue;
        // Broad phase: bounding circles.
        const ra = a.shape === 'circle' ? a.r : Math.hypot(a.w, a.h) / 2;
        const rb = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
        if (Math.abs(a.x - b.x) > ra + rb || Math.abs(a.y - b.y) > ra + rb) continue;
        const hit = detectCollision(a, b);
        if (hit) resolveContact(a, b, hit, iter === 0 ? events : null);
      }
    }
    for (const joint of joints) {
      if (!joint.dead) solveJoint(joint);
    }
  }
  // Rest: bodies barely moving settle down so towers stop jittering.
  for (const body of bodies) {
    if (body.dead || body.invMass === 0) continue;
    const speed = Math.hypot(body.vx, body.vy) + Math.abs(body.angVel) * 20;
    if (speed < WORLD.sleepSpeed) {
      body.sleep += 1;
      if (body.sleep > 30) { body.vx = 0; body.vy = 0; body.angVel = 0; }
    } else body.sleep = 0;
  }
}
