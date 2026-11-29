// Toolbar logic: what each tool does when the player clicks, drags or
// drops it on the canvas. Tools spawn bodies, pin them, link them with a
// joint, or erase them — nothing here touches the physics step itself.
import { WORLD, TOOLS } from './config.js';

export function toolById(id) {
  return TOOLS.find((t) => t.id === id) || TOOLS[0];
}

export function toolByKey(key) {
  return TOOLS.find((t) => t.key === key) || null;
}

export function snapToGrid(value) {
  return Math.round(value / WORLD.grid) * WORLD.grid;
}

/** Spawn the body a spawn tool makes at (x, y). Returns the new body or null. */
export function spawnForTool(world, tool, x, y) {
  const gx = snapToGrid(x), gy = snapToGrid(y);
  switch (tool.kind) {
    case 'circle':
      return world.addBody({ shape: 'circle', x: gx, y: gy, r: tool.r, material: tool.material, wheel: tool.id === 'wheel' });
    case 'box':
      return world.addBody({ shape: 'box', x: gx, y: gy, w: tool.w, h: tool.h, material: tool.material });
    default:
      return null;
  }
}

/** Pin (anchor) the body under the cursor so it never moves. */
export function pinBodyAt(world, x, y) {
  const body = bodyAt(world, x, y);
  if (!body || body.invMass === 0) return null;
  body.pinned = true;
  body.static = true;
  body.invMass = 0;
  body.invInertia = 0;
  body.vx = 0; body.vy = 0; body.angVel = 0;
  return body;
}

/** Erase the body (and its joints) under the cursor. */
export function eraseAt(world, x, y) {
  const body = bodyAt(world, x, y);
  if (!body || body.invMass === 0) return false;
  world.removeBody(body);
  return true;
}

/** The topmost non-static body whose shape contains (x, y), or null. */
export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
    const body = world.bodies[i];
    if (body.dead) continue;
    if (body.shape === 'circle') {
      if (Math.hypot(x - body.x, y - body.y) <= body.r + 4) return body;
    } else {
      const c = Math.cos(-body.angle), s = Math.sin(-body.angle);
      const lx = (x - body.x) * c - (y - body.y) * s;
      const ly = (x - body.x) * s + (y - body.y) * c;
      if (Math.abs(lx) <= body.w / 2 + 4 && Math.abs(ly) <= body.h / 2 + 4) return body;
    }
  }
  return null;
}

/** Ghost outline for the tool preview: the shape the click would place. */
export function ghostShape(tool) {
  if (tool.kind === 'circle') return { shape: 'circle', r: tool.r };
  if (tool.kind === 'box') return { shape: 'box', w: tool.w, h: tool.h };
  return null;
}
