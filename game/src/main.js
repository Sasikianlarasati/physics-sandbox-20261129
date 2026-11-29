// TUMBLEFORGE entry point: the game loop (fixed timestep, slow-mo and
// pause), the toolbar wiring, the HUD, and the deterministic ?shot= mode
// used for the screenshots. The loop never steps the world in shot mode.
import { WORLD, TOOLS, BRIDGE_HOLD_SECONDS } from './config.js';
import { ForgeWorld } from './world.js';
import { createInput } from './input.js';
import { renderWorld } from './render.js';
import { stageShot } from './shots.js';
import { toolById } from './tools.js';
import { unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WORLD.width;
canvas.height = WORLD.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');
const shotMode = shotName !== null;

const world = new ForgeWorld(seed);
let currentTool = toolById('ball');
let paused = false;
let slowMo = false;
let showGrid = true;
let muted = false;
let banner = null;
let shotNote = '';

const $ = (id) => document.getElementById(id);
const scoreEl = $('score'), bestEl = $('best'), partsEl = $('parts');
const standingEl = $('standing'), collapseEl = $('collapseFill'), collapseText = $('collapseText');
const messageEl = $('message'), statusEl = $('status');

const input = createInput(canvas, world, {
  currentTool: () => currentTool,
  selectTool: (id) => selectTool(id),
  togglePause: () => togglePause(),
  clearWorld: () => clearWorld(),
  launchRocket: () => launchRocket(),
  toggleGrid: () => { showGrid = !showGrid; $('gridBtn').classList.toggle('active', showGrid); },
});

function selectTool(id) {
  currentTool = toolById(id);
  document.querySelectorAll('#tools button').forEach((button) => {
    button.classList.toggle('active', button.dataset.tool === id);
  });
  setMessage(`${currentTool.label} selected — click the canvas to place it.`);
}

function setMessage(text) { messageEl.textContent = text; }

function togglePause() {
  paused = !paused;
  $('pauseBtn').textContent = paused ? '▶ Resume' : '⏸ Pause';
  $('pauseBtn').classList.toggle('active', paused);
  setMessage(paused ? 'Paused. Press Space to resume.' : 'Playing.');
}

function clearWorld() {
  world.clear();
  banner = null;
  setMessage('Cleared. Pick a tool or a preset to start building.');
}

function launchRocket() {
  if (world.presetName !== 'rocket') {
    world.presetRocket();
    setMessage('Rocket on the pad. Press Launch again to fire it!');
    return;
  }
  if (world.launchRocket()) setMessage('🚀 Rocket launched! Guide it past the top star for +250.');
  else setMessage('Rocket already flying — watch it climb!');
}

function runPreset(name) {
  banner = null;
  if (name === 'tower') { world.presetTower(); setMessage('Tower built. Knock it down — a wrecking ball helps. Stars are worth 100 each.'); }
  if (name === 'bridge') { world.presetBridge(); setMessage('Bridge across the gap. Press “Bridge Test” to roll the load balls over it.'); }
  if (name === 'rocket') { world.presetRocket(); setMessage('Rocket on the pad. Press “Launch Rocket” to fire it.'); }
  if (name === 'dominoes') { world.presetDominoes(); setMessage('Domino run set — the steel ball is already rolling.'); }
  updateHud();
}

function bridgeTest() {
  if (world.startBridgeTest()) setMessage(`Bridge test: hold the load for ${BRIDGE_HOLD_SECONDS}s to earn +200.`);
  else setMessage('Build the Bridge preset first, then test it.');
}

function updateHud() {
  scoreEl.textContent = String(world.score);
  bestEl.textContent = String(world.best);
  partsEl.textContent = String(world.partsUsed);
  standingEl.textContent = String(world.standingCount());
  const collapse = Math.round(world.collapseMeter() * 100);
  collapseEl.style.width = `${collapse}%`;
  collapseText.textContent = `${collapse}% collapsed`;
  const starsTaken = world.stars.filter((s) => s.taken).length;
  statusEl.textContent = `Score ${world.score}, best ${world.best}, ${starsTaken} of 3 stars, ${world.partsUsed} parts.`;
}

// ---- toolbar wiring ---------------------------------------------------------

document.querySelectorAll('#tools button').forEach((button) => {
  button.addEventListener('click', () => { unlockAudio(); selectTool(button.dataset.tool); });
});
document.querySelectorAll('[data-preset]').forEach((button) => {
  button.addEventListener('click', () => { unlockAudio(); runPreset(button.dataset.preset); });
});
$('pauseBtn').addEventListener('click', togglePause);
$('slowBtn').addEventListener('click', () => {
  slowMo = !slowMo;
  $('slowBtn').classList.toggle('active', slowMo);
  setMessage(slowMo ? 'Slow motion on — watch every wobble.' : 'Full speed.');
});
$('clearBtn').addEventListener('click', clearWorld);
$('launchBtn').addEventListener('click', launchRocket);
$('bridgeBtn').addEventListener('click', bridgeTest);
$('gridBtn').addEventListener('click', () => { showGrid = !showGrid; $('gridBtn').classList.toggle('active', showGrid); });
$('muteBtn').addEventListener('click', () => {
  muted = !muted;
  world.muted = muted;
  $('muteBtn').textContent = muted ? '🔇 Muted' : '🔊 Sound';
});
$('gravity').addEventListener('input', (event) => {
  world.gravityScale = Number(event.target.value);
  $('gravityVal').textContent = `${world.gravityScale.toFixed(1)}×`;
});
$('wind').addEventListener('input', (event) => {
  world.wind = Number(event.target.value) * 420;
  $('windVal').textContent = world.wind > 0 ? `→ ${Math.round(world.wind)}` : world.wind < 0 ? `← ${Math.round(-world.wind)}` : 'calm';
});

// Build the tool buttons from the config so the bar always matches it.
const toolsBar = $('tools');
for (const tool of TOOLS) {
  const button = document.createElement('button');
  button.dataset.tool = tool.id;
  button.textContent = `${tool.label} ${tool.key}`;
  button.title = `${tool.label} (key ${tool.key})`;
  toolsBar.appendChild(button);
  button.addEventListener('click', () => { unlockAudio(); selectTool(tool.id); });
}
selectTool('ball');

// ---- start state --------------------------------------------------------------

if (shotMode) {
  const staged = stageShot(shotName, world);
  banner = staged?.banner || null;
  shotNote = staged?.note || '';
  paused = true; // one fixed frame, never stepped again
  setMessage(shotNote);
  updateHud();
  renderWorld(ctx, world, { ghost: null, showGrid: false, banner, jointStart: null, mouse: input.mouse });
} else {
  world.presetTower();
  setMessage('Welcome to TUMBLEFORGE! Build with the toolbar, knock the tower down, collect the stars.');
  updateHud();
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (paused) {
      renderWorld(ctx, world, { ghost: input.ghost, showGrid, banner, jointStart: input.jointStart, mouse: input.mouse });
      return;
    }
    if (slowMo) elapsed *= 0.35;
    input.springDragToPointer();
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= WORLD.step && steps < 12) {
      world.step(WORLD.step);
      accumulator -= WORLD.step;
      steps += 1;
    }
    if (steps === 12) accumulator = 0; // drop time rather than spiral
    if (world.rocketScored && !banner) banner = { title: 'ROCKET AWAY!', line: `+250 — the rocket cleared the top star. Score ${world.score}` };
    if (world.bridgeScored && !banner) banner = { title: 'BRIDGE HELD!', line: `+200 — the load crossed safely. Score ${world.score}` };
    updateHud();
    renderWorld(ctx, world, { ghost: input.ghost, showGrid, banner, jointStart: input.jointStart, mouse: input.mouse });
  }
  requestAnimationFrame(frame);
}
