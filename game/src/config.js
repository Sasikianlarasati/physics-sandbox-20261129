// TUMBLEFORGE — configuration: every tunable number lives here so the
// physics, the presets and the screenshots all agree on one world.
export const WORLD = {
  width: 1280,
  height: 694,
  groundY: 646,
  gravity: 1400,          // px / s^2 at slider 1.0
  maxGravity: 2.0,
  windMax: 420,           // px / s^2 sideways at full slider
  step: 1 / 120,          // fixed timestep (seconds)
  substeps: 1,
  solverIterations: 10,
  maxBodies: 220,
  maxJoints: 120,
  sleepSpeed: 6,          // px/s below which a body may rest
  grid: 20,               // placement snap, px
};

export const MATERIALS = {
  wood:   { density: 0.9, restitution: 0.15, friction: 0.55, color: '#b07a3e', edge: '#7d5222', label: 'Wood' },
  metal:  { density: 2.2, restitution: 0.25, friction: 0.35, color: '#8fa3b5', edge: '#5d7183', label: 'Metal' },
  stone:  { density: 2.8, restitution: 0.05, friction: 0.8,  color: '#9a938a', edge: '#6d675f', label: 'Stone' },
  rubber: { density: 0.7, restitution: 0.85, friction: 0.9,  color: '#c94f5e', edge: '#8f2f3a', label: 'Rubber' },
  glass:  { density: 1.1, restitution: 0.3,  friction: 0.2,  color: '#9fd8e8', edge: '#5fa8bf', label: 'Glass' },
  balloon:{ density: 0.08, restitution: 0.4, friction: 0.3,  color: '#e86a8a', edge: '#b23a5c', label: 'Balloon' },
  bomb:   { density: 1.6, restitution: 0.1,  friction: 0.5,  color: '#2e2a33', edge: '#000000', label: 'Bomb' },
  rocket: { density: 1.4, restitution: 0.1,  friction: 0.4,  color: '#e8e4da', edge: '#c0392b', label: 'Rocket' },
};

// Toolbar tools in the order they appear on screen.
export const TOOLS = [
  { id: 'ball',    label: 'Ball',    key: '1', kind: 'circle', r: 22, material: 'rubber' },
  { id: 'box',     label: 'Box',     key: '2', kind: 'box', w: 52, h: 52, material: 'wood' },
  { id: 'plank',   label: 'Plank',   key: '3', kind: 'box', w: 120, h: 16, material: 'wood' },
  { id: 'wheel',   label: 'Wheel',   key: '4', kind: 'circle', r: 26, material: 'metal' },
  { id: 'balloon', label: 'Balloon', key: '5', kind: 'circle', r: 26, material: 'balloon' },
  { id: 'rope',    label: 'Rope',    key: '6', kind: 'joint-rope' },
  { id: 'spring',  label: 'Spring',  key: '7', kind: 'joint-spring' },
  { id: 'bomb',    label: 'Bomb',    key: '8', kind: 'circle', r: 20, material: 'bomb' },
  { id: 'pin',     label: 'Pin',     key: '9', kind: 'pin' },
  { id: 'eraser',  label: 'Eraser',  key: '0', kind: 'eraser' },
];

export const STAR_POINTS = 100;
export const ROCKET_POINTS = 250;
export const BRIDGE_HOLD_SECONDS = 5;
export const BRIDGE_POINTS = 200;
