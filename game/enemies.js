// Enemies and wave spawning. Four kinds plus a mini-boss every fifth wave:
//   bat     fast chaser, wobbles as it closes in
//   golem   slow shooter, keeps its distance, aimed magenta shots
//   slime   magma splitter, bursts into two minis when destroyed
//   charger telegraphs a line, then lunges
//   boss    giant golem: radial rings, aimed fans, summons bats
import { range } from './rng.js';

export const KIND = {
  bat: { hp: 2, r: 15, speed: 165, score: 100 },
  golem: { hp: 6, r: 22, speed: 62, score: 250 },
  slime: { hp: 4, r: 19, speed: 95, score: 180 },
  mini: { hp: 1, r: 11, speed: 210, score: 60 },
  charger: { hp: 5, r: 18, speed: 105, score: 300 },
  boss: { hp: 260, r: 52, speed: 42, score: 5000 },
};

let nextId = 1;

export function spawnEnemy(kind, x, y, wave) {
  const base = KIND[kind];
  const hpBonus = kind === 'boss' ? Math.floor(wave / 5 - 1) * 90 : Math.floor(wave / 4);
  return {
    id: nextId++,
    kind,
    x, y,
    vx: 0, vy: 0,
    r: base.r,
    hp: base.hp + hpBonus,
    maxHp: base.hp + hpBonus,
    speed: base.speed * (1 + Math.min(0.35, wave * 0.012)),
    score: base.score,
    flash: 0,
    phase: Math.random() * Math.PI * 2,
    fireTimer: range(Math.random, 1.2, 2.4),
    state: 'chase',
    stateTimer: 0,
    lockX: 0,
    lockY: 0,
    attackTimer: 2.2,
    ringTimer: 3.4,
    summonTimer: 6,
    spawnT: 0,
  };
}

function edgePoint(rng, bounds, side) {
  const m = 30;
  if (side === 0) return { x: bounds.x + rng() * bounds.w, y: bounds.y + m };
  if (side === 1) return { x: bounds.x + rng() * bounds.w, y: bounds.y + bounds.h - m };
  if (side === 2) return { x: bounds.x + m, y: bounds.y + rng() * bounds.h };
  return { x: bounds.x + bounds.w - m, y: bounds.y + rng() * bounds.h };
}

function kindFor(rng, wave) {
  const roll = rng();
  if (wave >= 4 && roll < 0.16) return 'charger';
  if (wave >= 3 && roll < 0.36) return 'slime';
  if (wave >= 2 && roll < 0.58) return 'golem';
  return 'bat';
}

// Builds the spawn queue for a wave: a list of {delay, kind, x, y} events.
// Patterns rotate so each wave reads differently at a glance.
export function buildWave(wave, rng, bounds, player) {
  const events = [];
  const cx = bounds.x + bounds.w / 2;
  const cy = bounds.y + bounds.h / 2;
  const count = 6 + wave * 3;

  if (wave % 5 === 0) {
    events.push({ delay: 0.4, kind: 'boss', x: cx, y: bounds.y + 130 });
    const escorts = 4 + wave;
    for (let i = 0; i < escorts; i++) {
      const p = edgePoint(rng, bounds, i % 4);
      events.push({ delay: 2 + i * 1.4, kind: kindFor(rng, wave), x: p.x, y: p.y });
    }
    return events;
  }

  const pattern = wave % 4;
  for (let i = 0; i < count; i++) {
    const delay = i * Math.max(0.28, 0.85 - wave * 0.04);
    let x;
    let y;
    if (pattern === 1) {
      // Ring around the player.
      const a = (i / count) * Math.PI * 2 + rng() * 0.3;
      const dist = 330 + rng() * 60;
      x = player.x + Math.cos(a) * dist;
      y = player.y + Math.sin(a) * dist;
    } else if (pattern === 2) {
      // Wall sweeping in from one side.
      const side = Math.floor(rng() * 2);
      x = side === 0 ? bounds.x + 40 : bounds.x + bounds.w - 40;
      y = bounds.y + 60 + (i / Math.max(1, count - 1)) * (bounds.h - 120);
    } else if (pattern === 3) {
      // Spiral out from the arena heart.
      const a = i * 0.85;
      const dist = 120 + i * 16;
      x = cx + Math.cos(a) * dist;
      y = cy + Math.sin(a) * dist * 0.6;
    } else {
      // Pincer: two streams from opposite corners.
      const corner = i % 2 === 0 ? { x: bounds.x + 50, y: bounds.y + 50 } : { x: bounds.x + bounds.w - 50, y: bounds.y + bounds.h - 50 };
      x = corner.x + (rng() - 0.5) * 90;
      y = corner.y + (rng() - 0.5) * 90;
    }
    x = Math.max(bounds.x + 26, Math.min(bounds.x + bounds.w - 26, x));
    y = Math.max(bounds.y + 26, Math.min(bounds.y + bounds.h - 26, y));
    events.push({ delay, kind: kindFor(rng, wave), x, y });
  }
  return events;
}

function fireAt(enemy, tx, ty, bullets, speed, spread) {
  const base = Math.atan2(ty - enemy.y, tx - enemy.x) + (spread || 0);
  bullets.push({
    x: enemy.x + Math.cos(base) * (enemy.r + 4),
    y: enemy.y + Math.sin(base) * (enemy.r + 4),
    vx: Math.cos(base) * speed,
    vy: Math.sin(base) * speed,
    r: 6,
    life: 4.5,
    friendly: false,
  });
}

export function updateEnemy(enemy, dt, player, bullets, audio, bounds, spawnQueue) {
  enemy.flash = Math.max(0, enemy.flash - dt * 6);
  enemy.spawnT = Math.min(1, enemy.spawnT + dt * 3);
  enemy.phase += dt * 6;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;

  if (enemy.kind === 'bat' || enemy.kind === 'mini') {
    const wobble = Math.sin(enemy.phase * 1.7) * 0.55;
    const px = -uy * wobble;
    const py = ux * wobble;
    enemy.vx = (ux + px) * enemy.speed;
    enemy.vy = (uy + py) * enemy.speed;
  } else if (enemy.kind === 'golem') {
    const want = 300;
    const dir = dist > want + 30 ? 1 : dist < want - 30 ? -0.7 : 0;
    enemy.vx = ux * enemy.speed * dir + -uy * enemy.speed * 0.3;
    enemy.vy = uy * enemy.speed * dir + ux * enemy.speed * 0.3;
    enemy.fireTimer -= dt;
    if (enemy.fireTimer <= 0 && dist < 560) {
      enemy.fireTimer = range(Math.random, 1.7, 2.6);
      fireAt(enemy, player.x, player.y, bullets, 235, 0);
      audio.enemyShoot();
    }
  } else if (enemy.kind === 'slime') {
    const pulse = 0.75 + Math.sin(enemy.phase * 1.3) * 0.35;
    enemy.vx = ux * enemy.speed * pulse;
    enemy.vy = uy * enemy.speed * pulse;
  } else if (enemy.kind === 'charger') {
    enemy.stateTimer -= dt;
    if (enemy.state === 'chase') {
      enemy.vx = ux * enemy.speed;
      enemy.vy = uy * enemy.speed;
      if (dist < 340 && enemy.stateTimer <= 0) {
        enemy.state = 'telegraph';
        enemy.stateTimer = 0.65;
        enemy.lockX = ux;
        enemy.lockY = uy;
      }
    } else if (enemy.state === 'telegraph') {
      enemy.vx *= 0.85;
      enemy.vy *= 0.85;
      enemy.lockX = ux;
      enemy.lockY = uy;
      if (enemy.stateTimer <= 0) {
        enemy.state = 'lunge';
        enemy.stateTimer = 0.42;
        enemy.vx = enemy.lockX * 560;
        enemy.vy = enemy.lockY * 560;
      }
    } else if (enemy.state === 'lunge') {
      if (enemy.stateTimer <= 0) {
        enemy.state = 'chase';
        enemy.stateTimer = 1.6;
      }
    }
  } else if (enemy.kind === 'boss') {
    enemy.vx = ux * enemy.speed;
    enemy.vy = uy * enemy.speed * 0.7;
    enemy.attackTimer -= dt;
    enemy.ringTimer -= dt;
    enemy.summonTimer -= dt;
    if (enemy.attackTimer <= 0) {
      enemy.attackTimer = 1.5;
      for (let i = -2; i <= 2; i++) fireAt(enemy, player.x, player.y, bullets, 250, i * 0.16);
      audio.enemyShoot();
    }
    if (enemy.ringTimer <= 0) {
      enemy.ringTimer = 4.2;
      const n = 26;
      const offset = enemy.phase;
      for (let i = 0; i < n; i++) {
        const a = offset + (i / n) * Math.PI * 2;
        bullets.push({
          x: enemy.x + Math.cos(a) * (enemy.r + 6),
          y: enemy.y + Math.sin(a) * (enemy.r + 6),
          vx: Math.cos(a) * 175,
          vy: Math.sin(a) * 175,
          r: 6,
          life: 5,
          friendly: false,
        });
      }
      audio.enemyShoot();
    }
    if (enemy.summonTimer <= 0) {
      enemy.summonTimer = 7;
      for (let i = 0; i < 3; i++) {
        const p = edgePoint(Math.random, bounds, i % 4);
        spawnQueue.push({ delay: 0, kind: 'bat', x: p.x, y: p.y });
      }
    }
  }

  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  enemy.x = Math.max(bounds.x + enemy.r, Math.min(bounds.x + bounds.w - enemy.r, enemy.x));
  enemy.y = Math.max(bounds.y + enemy.r, Math.min(bounds.y + bounds.h - enemy.r, enemy.y));
}
