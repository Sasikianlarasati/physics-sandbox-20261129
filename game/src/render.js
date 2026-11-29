// Canvas drawing: sky, ground and clouds, textured materials, joints,
// stars, particles, force arrows, the ghost preview and the result banner.
// Nothing here changes the simulation — it only draws the world as it is.
import { WORLD } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, width, height, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#7ec3ee');
  sky.addColorStop(0.55, '#bfe3f7');
  sky.addColorStop(1, '#f7e8c8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // Sun.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(width - 130, 90, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 77, 0.35)';
  ctx.beginPath(); ctx.arc(width - 130, 90, 62, 0, Math.PI * 2); ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + time * 12) % (width + 260)) - 130;
    const cy = 70 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40, cy + 6, 44, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGround(ctx, width) {
  ctx.fillStyle = '#8a6f4d';
  ctx.fillRect(0, WORLD.groundY, width, 48);
  ctx.fillStyle = '#6fbf5a';
  ctx.fillRect(0, WORLD.groundY, width, 12);
  ctx.fillStyle = '#5da34b';
  for (let x = 0; x < width; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, WORLD.groundY + 12);
    ctx.lineTo(x + 8, WORLD.groundY + 2);
    ctx.lineTo(x + 16, WORLD.groundY + 12);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, WORLD.groundY + 44, width, 4);
}

function drawStar(ctx, x, y, radius, taken, time) {
  if (taken) return;
  const pulse = 1 + Math.sin(time * 3 + x) * 0.08;
  const r = radius * pulse;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#ffd94d';
  ctx.strokeStyle = '#c98f1b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = Math.cos(angle) * rad, py = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBody(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, body.r, 0, Math.PI * 2);
    ctx.fillStyle = body.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = body.edge;
    ctx.stroke();
    if (body.balloon) {
      // Balloon shine + knot + string.
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.ellipse(-body.r * 0.35, -body.r * 0.4, body.r * 0.3, body.r * 0.18, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = body.edge;
      ctx.beginPath(); ctx.moveTo(-6, body.r - 2); ctx.lineTo(6, body.r - 2); ctx.lineTo(0, body.r + 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(60,60,60,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, body.r + 8); ctx.quadraticCurveTo(8, body.r + 26, -4, body.r + 44); ctx.stroke();
    } else if (body.wheel) {
      ctx.fillStyle = body.edge;
      ctx.beginPath(); ctx.arc(0, 0, body.r * 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * body.r * 0.9, Math.sin(a) * body.r * 0.9); ctx.stroke();
      }
    } else if (body.bomb) {
      ctx.fillStyle = '#ff5a3d';
      ctx.beginPath(); ctx.arc(-body.r * 0.3, -body.r * 0.3, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a8a8a';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -body.r); ctx.quadraticCurveTo(10, -body.r - 12, 16, -body.r - 8); ctx.stroke();
    } else {
      // A highlight so balls read as round, heavy things.
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(-body.r * 0.3, -body.r * 0.35, body.r * 0.35, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    const w = body.w, h = body.h;
    roundRect(ctx, -w / 2, -h / 2, w, h, 4);
    ctx.fillStyle = body.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = body.edge;
    ctx.stroke();
    if (body.material === 'wood') {
      ctx.strokeStyle = 'rgba(90, 55, 15, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-w / 2 + 6, -h / 4); ctx.lineTo(w / 2 - 6, -h / 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-w / 2 + 6, h / 4); ctx.lineTo(w / 2 - 6, h / 4); ctx.stroke();
    }
    if (body.material === 'metal') {
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath(); ctx.arc(-w / 2 + 10, -h / 2 + 8, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w / 2 - 10, -h / 2 + 8, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-w / 2 + 10, h / 2 - 8, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w / 2 - 10, h / 2 - 8, 3, 0, Math.PI * 2); ctx.fill();
    }
    if (body.material === 'stone') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.arc(-w / 4, -h / 6, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w / 5, h / 5, 5, 0, Math.PI * 2); ctx.fill();
    }
    if (body.rocket) {
      // Fins + window so the rocket reads as a rocket.
      ctx.fillStyle = '#c0392b';
      ctx.beginPath(); ctx.moveTo(-w / 2, h / 2 - 6); ctx.lineTo(-w / 2 - 16, h / 2 + 16); ctx.lineTo(-w / 2, h / 2 + 16); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w / 2, h / 2 - 6); ctx.lineTo(w / 2 + 16, h / 2 + 16); ctx.lineTo(w / 2, h / 2 + 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7ec3ee';
      ctx.beginPath(); ctx.arc(0, -h / 4, 11, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#2c3e50'; ctx.stroke();
      if (body.thrust > 0) {
        ctx.fillStyle = '#ff9a3d';
        ctx.beginPath(); ctx.moveTo(-12, h / 2); ctx.lineTo(0, h / 2 + 46); ctx.lineTo(12, h / 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath(); ctx.moveTo(-7, h / 2); ctx.lineTo(0, h / 2 + 30); ctx.lineTo(7, h / 2); ctx.closePath(); ctx.fill();
      }
    }
    if (body.pinned) {
      ctx.fillStyle = '#2c3e50';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawJoint(ctx, joint) {
  const a = joint.a, b = joint.b;
  const ca = Math.cos(a.angle), sa = Math.sin(a.angle);
  const cb = Math.cos(b.angle), sb = Math.sin(b.angle);
  const ax = a.x + joint.ax * ca - joint.ay * sa;
  const ay = a.y + joint.ax * sa + joint.ay * ca;
  const bx = b.x + joint.bx * cb - joint.by * sb;
  const by = b.y + joint.bx * sb + joint.by * cb;
  if (joint.kind === 'rope') {
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  } else {
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const segments = 8;
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t + (i % 2 === 0 ? 0 : 7) * (i > 0 && i < segments ? 1 : 0);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#2c3e50';
  ctx.beginPath(); ctx.arc(ax, ay, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(bx, by, 3.5, 0, Math.PI * 2); ctx.fill();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawWindArrows(ctx, wind, width, time) {
  if (Math.abs(wind) < 20) return;
  const dir = Math.sign(wind);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const x = ((time * 60 * dir + i * 420) % (width + 200) + width + 200) % (width + 200) - 100;
    const y = 200 + i * 90;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 56 * dir, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 56 * dir, y);
    ctx.lineTo(x + 44 * dir, y - 7);
    ctx.lineTo(x + 44 * dir, y + 7);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGhost(ctx, ghost) {
  if (!ghost) return;
  const { tool, x, y } = ghost;
  const gx = Math.round(x / 20) * 20, gy = Math.round(y / 20) * 20;
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = '#2c3e50';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (tool.kind === 'circle') {
    ctx.beginPath(); ctx.arc(gx, gy, tool.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (tool.kind === 'box') {
    ctx.strokeRect(gx - tool.w / 2, gy - tool.h / 2, tool.w, tool.h);
    ctx.fillRect(gx - tool.w / 2, gy - tool.h / 2, tool.w, tool.h);
  }
  ctx.restore();
  // Grid crosshair at the snapped point.
  ctx.strokeStyle = 'rgba(44,62,80,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(gx - 12, gy); ctx.lineTo(gx + 12, gy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(gx, gy - 12); ctx.lineTo(gx, gy + 12); ctx.stroke();
}

function drawGrid(ctx, width, height) {
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
  for (let y = 0; y <= height; y += 40) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
  ctx.stroke();
}

/** Draw one frame of the world. `view` carries the ghost, grid and banner flags. */
export function renderWorld(ctx, world, view) {
  const width = ctx.canvas.width, height = ctx.canvas.height;
  ctx.save();
  if (world.shake > 0.5) {
    // Deterministic shake from the world clock (no Math.random: the same
    // seed must always draw the same frame).
    const t = world.time * 47;
    ctx.translate(Math.sin(t * 1.7) * world.shake * 0.5, Math.cos(t * 2.3) * world.shake * 0.5);
  }
  drawSky(ctx, width, height, world.time);
  if (view.showGrid) drawGrid(ctx, width, height);
  drawGround(ctx, width);
  for (const star of world.stars) drawStar(ctx, star.x, star.y, 26, star.taken, world.time);
  for (const joint of world.joints) if (!joint.dead) drawJoint(ctx, joint);
  for (const body of world.bodies) if (!body.dead) drawBody(ctx, body);
  drawParticles(ctx, world.particles);
  drawWindArrows(ctx, world.wind, width, world.time);
  if (view.jointStart) {
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(view.jointStart.x, view.jointStart.y); ctx.lineTo(view.mouse.x, view.mouse.y); ctx.stroke();
    ctx.setLineDash([]);
  }
  drawGhost(ctx, view.ghost);
  ctx.restore();
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255, 240, 200, ${world.flash * 0.9})`;
    ctx.fillRect(0, 0, width, height);
  }
  if (view.banner) {
    ctx.fillStyle = 'rgba(20, 30, 44, 0.78)';
    roundRect(ctx, width / 2 - 300, 250, 600, 130, 16);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(view.banner.title, width / 2, 305);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(view.banner.line, width / 2, 345);
  }
}
