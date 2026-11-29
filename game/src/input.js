// Mouse + keyboard input: placement with a ghost preview, dragging bodies
// with a spring to the pointer, drawing rope/spring joints between two
// bodies, and the keyboard shortcuts. Coordinates are canvas pixels.
import { spawnForTool, pinBodyAt, eraseAt, bodyAt, toolByKey } from './tools.js';
import { unlockAudio } from './audio.js';

export function createInput(canvas, world, hooks) {
  const input = {
    mouse: { x: 0, y: 0, down: false },
    dragBody: null,
    jointStart: null,
    ghost: null,
    placing: false,
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
  }

  function springDragToPointer() {
    if (!input.dragBody) return;
    const body = input.dragBody;
    const dx = input.mouse.x - body.x, dy = input.mouse.y - body.y;
    body.vx += dx * 0.9;
    body.vy += dy * 0.9;
    body.vx *= 0.86;
    body.vy *= 0.86;
    body.angVel *= 0.9;
  }
  input.springDragToPointer = springDragToPointer;

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    unlockAudio();
    const point = canvasPoint(event);
    input.mouse = { ...point, down: true };
    const tool = hooks.currentTool();
    if (tool.kind === 'eraser') { eraseAt(world, point.x, point.y); return; }
    if (tool.kind === 'pin') { pinBodyAt(world, point.x, point.y); return; }
    if (tool.kind === 'joint-rope' || tool.kind === 'joint-spring') {
      const body = bodyAt(world, point.x, point.y);
      if (body) input.jointStart = { body, x: point.x, y: point.y, kind: tool.kind };
      return;
    }
    if (tool.kind === 'circle' || tool.kind === 'box') {
      const body = spawnForTool(world, tool, point.x, point.y);
      if (body) { input.dragBody = body; input.placing = true; }
      return;
    }
    // Empty-handed click: grab a body and drag it.
    const body = bodyAt(world, point.x, point.y);
    if (body && body.invMass > 0) input.dragBody = body;
  });

  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(event);
    input.mouse = { ...point, down: input.mouse.down };
    const tool = hooks.currentTool();
    if (tool.kind === 'circle' || tool.kind === 'box') {
      input.ghost = { tool, x: point.x, y: point.y };
    } else {
      input.ghost = null;
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    const point = canvasPoint(event);
    input.mouse = { ...point, down: false };
    if (input.jointStart) {
      const end = bodyAt(world, point.x, point.y);
      if (end && end !== input.jointStart.body) {
        const kind = input.jointStart.kind === 'joint-rope' ? 'rope' : 'spring';
        world.addJoint(kind, input.jointStart.body, end, { x: 0, y: 0 }, { x: 0, y: 0 });
      }
      input.jointStart = null;
    }
    input.dragBody = null;
    input.placing = false;
  });

  canvas.addEventListener('pointerleave', () => {
    input.mouse.down = false;
    input.ghost = null;
    input.dragBody = null;
    input.jointStart = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT')) return;
    const tool = toolByKey(event.key);
    if (tool) { hooks.selectTool(tool.id); return; }
    if (event.key === ' ') { event.preventDefault(); hooks.togglePause(); }
    if (event.key === 'c' || event.key === 'C') hooks.clearWorld();
    if (event.key === 'r' || event.key === 'R') hooks.launchRocket();
    if (event.key === 'g' || event.key === 'G') hooks.toggleGrid();
  });

  return input;
}
