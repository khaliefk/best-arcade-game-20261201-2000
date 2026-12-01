// Emberwing boot and game loop: fixed-timestep simulation at 60 Hz,
// state machine (title / playing / paused / gameover), collisions,
// the shard + multiplier economy, bombs, and the ?shot= screenshot mode
// that stages a real mid-game scene, plays it with a simple autopilot,
// then freezes the update while rendering continues.
import { createInput } from './input.js';
import { createPlayer, resetPlayer, updatePlayer, hurtPlayer } from './player.js';
import { buildWave, spawnEnemy, updateEnemy } from './enemies.js';
import { createParticles } from './particles.js';
import { createAudio } from './audio.js';
import { mulberry32, range } from './rng.js';
import { drawBackground, drawWorld, drawHud, drawTitle, drawPause, drawGameOver } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const BOUNDS = { x: 40, y: 96, w: W - 80, h: H - 140 };
const STEP = 1 / 60;
const MULT_WINDOW = 6;
const SHARD_LIFE = 9;

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
const seed = Number(params.get('seed') || '7') || 7;

const input = createInput(canvas);
const audio = createAudio();
const fx = createParticles();
const statusEl = document.getElementById('status');

const game = {
  state: 'title',
  bounds: BOUNDS,
  player: createPlayer(W / 2, H / 2 + 80),
  enemies: [],
  bullets: [],
  shards: [],
  spawnQueue: [],
  score: 0,
  wave: 1,
  multiplier: 1,
  bestMultiplier: 1,
  multTimer: 0,
  multWindow: MULT_WINDOW,
  shardsCollected: 0,
  waveTimer: 0,
  bannerTimer: 0,
  aimX: W / 2,
  aimY: H / 3,
  highScore: 0,
  time: 0,
  rng: mulberry32(seed),
  frozen: false,
};

try {
  game.highScore = Number(window.localStorage.getItem('emberwing-best') || '0') || 0;
} catch {
  game.highScore = 0;
}

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function startWave(wave) {
  game.wave = wave;
  game.spawnQueue = buildWave(wave, game.rng, BOUNDS, game.player);
  game.waveTimer = 0;
  game.bannerTimer = 2.2;
  audio.wave();
  announce(`Wave ${wave}`);
}

function newGame() {
  game.rng = mulberry32(seed);
  game.enemies = [];
  game.bullets = [];
  game.shards = [];
  game.score = 0;
  game.multiplier = 1;
  game.bestMultiplier = 1;
  game.multTimer = 0;
  game.shardsCollected = 0;
  fx.clear();
  resetPlayer(game.player, W / 2, H / 2 + 80);
  game.state = 'playing';
  startWave(1);
}

function addScore(base, x, y) {
  const gained = base * game.multiplier;
  game.score += gained;
  fx.floatText(x, y - 18, `+${gained}`, game.multiplier >= 5 ? '#ff2e88' : '#ffd23f', game.multiplier >= 5);
}

function dropShards(x, y, count) {
  for (let i = 0; i < count; i++) {
    const a = game.rng() * Math.PI * 2;
    const v = range(game.rng, 30, 130);
    game.shards.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      r: 10,
      life: SHARD_LIFE,
      phase: game.rng() * Math.PI * 2,
    });
  }
}

function killEnemy(enemy) {
  addScore(enemy.score, enemy.x, enemy.y);
  fx.explode(enemy.x, enemy.y, enemy.kind === 'boss');
  audio.explode(enemy.kind === 'boss');
  const shardCount = enemy.kind === 'boss' ? 12 : enemy.kind === 'golem' || enemy.kind === 'charger' ? 3 : enemy.kind === 'slime' ? 2 : 1;
  dropShards(enemy.x, enemy.y, shardCount);
  if (enemy.kind === 'slime') {
    for (let i = 0; i < 2; i++) {
      const mini = spawnEnemy('mini', enemy.x + (i === 0 ? -14 : 14), enemy.y + (i === 0 ? 6 : -6), game.wave);
      game.enemies.push(mini);
    }
  }
  if (enemy.kind === 'boss') {
    game.player.bombs = Math.min(5, game.player.bombs + 1);
    fx.floatText(enemy.x, enemy.y - 60, '+1 BOMB', '#ffe66d', true);
  }
}

function useBomb() {
  const p = game.player;
  if (p.bombs <= 0) return;
  p.bombs -= 1;
  fx.bombRing(p.x, p.y);
  audio.bomb();
  game.bullets = game.bullets.filter((b) => b.friendly);
  for (const e of game.enemies) {
    e.hp -= e.kind === 'boss' ? 40 : 999;
    e.flash = 1;
  }
  announce('Bomb used');
}

function endGame() {
  game.state = 'gameover';
  game.bannerTimer = 0;
  fx.explode(game.player.x, game.player.y, true);
  audio.gameOver();
  if (game.score > game.highScore) {
    game.highScore = game.score;
    try {
      window.localStorage.setItem('emberwing-best', String(game.highScore));
    } catch {
      // Storage can be unavailable; the run still ends cleanly.
    }
  }
  announce(`Game over. Score ${game.score}, wave ${game.wave}.`);
}

function updatePlaying(dt, controls) {
  const p = game.player;
  game.time += dt;
  game.bannerTimer = Math.max(0, game.bannerTimer - dt);
  game.aimX = controls.aimX;
  game.aimY = controls.aimY;

  updatePlayer(p, dt, controls.move, { x: controls.aimX, y: controls.aimY }, controls.fire, controls.dash, game.bullets, fx, audio, BOUNDS);
  if (controls.bomb) useBomb();

  // Multiplier decay: shards keep it alive, silence lets it fall.
  if (game.multiplier > 1) {
    game.multTimer -= dt;
    if (game.multTimer <= 0) {
      game.multiplier -= 1;
      game.multTimer = MULT_WINDOW;
      if (game.multiplier > 1) fx.floatText(p.x, p.y - 34, `x${game.multiplier}`, '#9a8bb5', false);
    }
  }

  // Spawning.
  game.waveTimer += dt;
  for (let i = game.spawnQueue.length - 1; i >= 0; i--) {
    const ev = game.spawnQueue[i];
    if (game.waveTimer >= ev.delay) {
      game.enemies.push(spawnEnemy(ev.kind, ev.x, ev.y, game.wave));
      game.spawnQueue.splice(i, 1);
    }
  }

  for (const e of game.enemies) {
    updateEnemy(e, dt, p, game.bullets, audio, BOUNDS, game.spawnQueue);
  }

  // Enemy separation so packs do not stack into one sprite.
  for (let i = 0; i < game.enemies.length; i++) {
    for (let j = i + 1; j < game.enemies.length; j++) {
      const a = game.enemies[i];
      const b = game.enemies[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = a.r + b.r;
      if (d2 > 0.01 && d2 < min * min) {
        const d = Math.sqrt(d2);
        const push = ((min - d) / d) * 0.5;
        a.x -= dx * push * 0.5;
        a.y -= dy * push * 0.5;
        b.x += dx * push * 0.5;
        b.y += dy * push * 0.5;
      }
    }
  }

  // Bullets.
  for (let i = game.bullets.length - 1; i >= 0; i--) {
    const b = game.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < BOUNDS.x - 20 || b.x > BOUNDS.x + BOUNDS.w + 20 || b.y < BOUNDS.y - 20 || b.y > BOUNDS.y + BOUNDS.h + 20) {
      game.bullets.splice(i, 1);
      continue;
    }
    if (b.friendly) {
      for (const e of game.enemies) {
        const dx = e.x - b.x;
        const dy = e.y - b.y;
        if (dx * dx + dy * dy < (e.r + b.r) * (e.r + b.r)) {
          e.hp -= 1;
          e.flash = 1;
          fx.hitSparks(b.x, b.y, '#2ee6ff');
          b.life = 0;
          break;
        }
      }
      if (b.life <= 0) game.bullets.splice(i, 1);
    } else if (p.alive) {
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      if (dx * dx + dy * dy < (p.r + b.r) * (p.r + b.r)) {
        game.bullets.splice(i, 1);
        if (hurtPlayer(p, b.x - b.vx * 0.05, b.y - b.vy * 0.05)) {
          onPlayerHit();
        }
      }
    }
  }

  // Enemy contact.
  if (p.alive) {
    for (const e of game.enemies) {
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      if (dx * dx + dy * dy < (p.r + e.r - 4) * (p.r + e.r - 4)) {
        if (hurtPlayer(p, e.x, e.y)) onPlayerHit();
        break;
      }
    }
  }

  // Deaths.
  for (let i = game.enemies.length - 1; i >= 0; i--) {
    if (game.enemies[i].hp <= 0) {
      killEnemy(game.enemies[i]);
      game.enemies.splice(i, 1);
    }
  }

  // Shards: drift, magnet toward the phoenix, pickup feeds the multiplier.
  for (let i = game.shards.length - 1; i >= 0; i--) {
    const s = game.shards[i];
    s.life -= dt;
    if (s.life <= 0) {
      game.shards.splice(i, 1);
      continue;
    }
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 120 && p.alive) {
      s.vx += (dx / d) * 1400 * dt;
      s.vy += (dy / d) * 1400 * dt;
    }
    s.vx *= Math.pow(0.05, dt);
    s.vy *= Math.pow(0.05, dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (p.alive && d < p.r + s.r + 4) {
      game.shards.splice(i, 1);
      game.shardsCollected += 1;
      game.multiplier = Math.min(9, game.multiplier + 1);
      game.bestMultiplier = Math.max(game.bestMultiplier, game.multiplier);
      game.multTimer = MULT_WINDOW;
      addScore(25, s.x, s.y);
      fx.sparkle(s.x, s.y);
      audio.pickup();
      if (game.shardsCollected % 12 === 0 && p.lives < p.maxLives) {
        p.lives += 1;
        fx.floatText(p.x, p.y - 40, '+1 LIFE', '#ff3d5a', true);
      }
    }
  }

  fx.update(dt);
  audio.update(dt, true);

  if (!p.alive && game.state === 'playing') {
    endGame();
    return;
  }

  if (game.enemies.length === 0 && game.spawnQueue.length === 0 && game.state === 'playing') {
    startWave(game.wave + 1);
  }
}

function onPlayerHit() {
  game.multiplier = 1;
  game.multTimer = 0;
  audio.hurt();
  fx.hitSparks(game.player.x, game.player.y, '#ff3d5a');
  announce(`Hit. ${game.player.lives} lives left.`);
}

function playerControls() {
  return {
    move: input.moveVector(),
    aimX: input.mouse.x,
    aimY: input.mouse.y,
    fire: input.firing(),
    dash: input.takeDash(),
    bomb: input.takeBomb(),
  };
}

// Screenshot staging: build a genuine mid-run state, then let the autopilot
// play it for about 2.5 seconds so bullets, shards and particles are live.
function stageShot(kind) {
  newGame();
  const p = game.player;
  const stage = {
    cover: { wave: 2, score: 12450, mult: 7, lives: 3, shards: 18 },
    wave: { wave: 5, score: 48300, mult: 5, lives: 4, shards: 41 },
    boss: { wave: 5, score: 96750, mult: 8, lives: 3, shards: 63 },
    gameover: { wave: 7, score: 132400, mult: 9, lives: 1, shards: 88 },
  }[kind] || { wave: 2, score: 12450, mult: 7, lives: 3, shards: 18 };

  game.score = stage.score;
  game.multiplier = stage.mult;
  game.bestMultiplier = stage.mult;
  game.multTimer = MULT_WINDOW * 0.75;
  game.shardsCollected = stage.shards;
  p.lives = stage.lives;
  p.bombs = 2;

  if (kind === 'boss') {
    game.enemies = [];
    game.spawnQueue = [];
    game.wave = 5;
    game.bannerTimer = 0;
    game.enemies.push(spawnEnemy('boss', W / 2, BOUNDS.y + 140, 5));
    game.enemies[0].hp = Math.floor(game.enemies[0].maxHp * 0.62);
    for (let i = 0; i < 4; i++) {
      game.enemies.push(spawnEnemy(i % 2 ? 'bat' : 'golem', 200 + i * 280, BOUNDS.y + 110 + (i % 2) * 70, 5));
    }
    p.x = W / 2 - 60;
    p.y = H - 170;
  } else if (kind === 'wave') {
    game.enemies = [];
    game.spawnQueue = [];
    game.wave = 5;
    game.bannerTimer = 1.4;
    const kinds = ['bat', 'golem', 'slime', 'charger', 'bat', 'slime', 'golem', 'bat', 'charger', 'bat', 'slime', 'golem', 'bat', 'charger', 'slime', 'bat'];
    kinds.forEach((k, i) => {
      const a = (i / kinds.length) * Math.PI * 2;
      const dist = i % 2 === 0 ? 320 : 240;
      game.enemies.push(spawnEnemy(k, p.x + Math.cos(a) * dist, p.y + Math.sin(a) * dist * 0.62, 5));
    });
  } else if (kind === 'gameover') {
    game.wave = 7;
    game.enemies = [];
    game.spawnQueue = [];
    const kinds = ['golem', 'charger', 'bat', 'slime', 'golem', 'charger', 'bat'];
    kinds.forEach((k, i) => {
      const a = (i / kinds.length) * Math.PI * 2;
      game.enemies.push(spawnEnemy(k, p.x + Math.cos(a) * 300, p.y + Math.sin(a) * 180, 7));
    });
  } else {
    // Cover shot: the phoenix starts low-left, clear of the arena
    // heart, and sixteen enemies hold two wide rings around the
    // center. Golems keep their firing distance instead of piling
    // onto the player, so after the autopilot run the frame stays
    // populated edge to edge and the score popups trail behind the
    // bird's shard run instead of burying it at center frame.
    game.wave = 2;
    game.enemies = [];
    game.spawnQueue = [];
    game.bannerTimer = 0;
    p.x = BOUNDS.x + 265;
    p.y = BOUNDS.y + BOUNDS.h - 185;
    const cx = BOUNDS.x + BOUNDS.w / 2;
    const cy = BOUNDS.y + BOUNDS.h / 2 - 6;
    const outer = ['golem', 'bat', 'slime', 'golem', 'bat', 'golem', 'slime', 'bat', 'golem', 'bat'];
    outer.forEach((k, i) => {
      const a = (i / outer.length) * Math.PI * 2 + 0.25;
      game.enemies.push(spawnEnemy(k, cx + Math.cos(a) * 445, cy + Math.sin(a) * 242, 2));
    });
    const inner = ['bat', 'golem', 'slime', 'bat', 'golem', 'slime'];
    inner.forEach((k, i) => {
      const a = (i / inner.length) * Math.PI * 2 + 0.85;
      game.enemies.push(spawnEnemy(k, cx + Math.cos(a) * 295, cy + Math.sin(a) * 168, 2));
    });
    // Stagger golem fire timers so magenta shots are already in
    // flight when the shutter falls.
    let golemIdx = 0;
    for (const e of game.enemies) {
      if (e.kind === 'golem') {
        e.fireTimer = 0.5 + golemIdx * 0.35;
        golemIdx += 1;
      }
    }
  }

  // Pre-scatter shards so the risk/reward loop is visible in frame one.
  if (kind === 'cover') {
    // A sweeping arc across the whole arena: the autopilot chases it
    // from the low-left start toward the top-right, so pickups (and
    // their score popups) string out along the flight path while
    // uncollected shards keep the far half of the frame alive.
    // Every spot sits in the upper two-thirds of the arena: a shard
    // near the bottom wall would drag the autopilot down there at
    // the freeze moment and park the phoenix on the border.
    const spots = [
      [0.2, 0.58], [0.31, 0.46], [0.43, 0.55], [0.55, 0.4],
      [0.67, 0.5], [0.79, 0.34], [0.89, 0.44], [0.25, 0.27],
      [0.6, 0.64], [0.84, 0.6], [0.36, 0.69], [0.71, 0.18],
    ];
    for (const [fx, fy] of spots) {
      game.shards.push({
        x: BOUNDS.x + fx * BOUNDS.w,
        y: BOUNDS.y + fy * BOUNDS.h,
        vx: 0, vy: 0, r: 10,
        life: SHARD_LIFE,
        phase: game.rng() * Math.PI * 2,
      });
    }
  } else {
    for (let i = 0; i < 9; i++) {
      game.shards.push({
        x: p.x + range(game.rng, -260, 260),
        y: p.y + range(game.rng, -180, 140),
        vx: 0, vy: 0, r: 10,
        life: SHARD_LIFE,
        phase: game.rng() * Math.PI * 2,
      });
    }
  }
  for (const e of game.enemies) e.spawnT = 1;
}

function autopilotControls() {
  const p = game.player;
  let moveX = 0;
  let moveY = 0;
  // Head for the nearest shard; drift to arena center when none is close.
  let target = null;
  let bestD = Infinity;
  for (const s of game.shards) {
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < bestD) {
      bestD = d;
      target = s;
    }
  }
  if (target && bestD > 30) {
    moveX = (target.x - p.x) / bestD;
    moveY = (target.y - p.y) / bestD;
  } else {
    const cx = W / 2 - p.x;
    const cy = H / 2 + 60 - p.y;
    const d = Math.hypot(cx, cy) || 1;
    if (d > 60) {
      moveX = cx / d;
      moveY = cy / d;
    }
  }
  // Keep some distance from the nearest enemy.
  let nearest = null;
  let nd = Infinity;
  for (const e of game.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < nd) {
      nd = d;
      nearest = e;
    }
  }
  if (nearest && nd < 210) {
    moveX += ((p.x - nearest.x) / nd) * 1.7;
    moveY += ((p.y - nearest.y) / nd) * 1.7;
  }
  // Stay off the walls so the staged scene keeps the phoenix in frame.
  // The push has to outmuscle the enemy repulsion above, or a pack
  // pressing from one side shoves the bird into the opposite border
  // and the frozen shot catches it half-clipped by the arena edge.
  if (p.x < BOUNDS.x + 150) moveX += 1.8;
  if (p.x > BOUNDS.x + BOUNDS.w - 150) moveX -= 1.8;
  if (p.y < BOUNDS.y + 130) moveY += 1.8;
  if (p.y > BOUNDS.y + BOUNDS.h - 130) moveY -= 1.8;
  const len = Math.hypot(moveX, moveY) || 1;
  // Dash when a hostile bullet or an enemy is close.
  let dash = false;
  for (const b of game.bullets) {
    if (!b.friendly && Math.hypot(b.x - p.x, b.y - p.y) < 80) dash = true;
  }
  if (nearest && nd < 105) dash = true;
  return {
    move: { x: moveX / len, y: moveY / len },
    aimX: nearest ? nearest.x : p.x,
    aimY: nearest ? nearest.y : p.y - 100,
    fire: Boolean(nearest),
    dash,
    bomb: false,
  };
}

function runShotSimulation() {
  const steps = Math.floor(2.5 / STEP);
  for (let i = 0; i < steps; i++) {
    if (game.state !== 'playing') break;
    updatePlaying(STEP, autopilotControls());
  }
  if (shotMode === 'gameover' && game.state === 'playing') {
    game.player.lives = 0;
    game.player.alive = false;
    endGame();
    for (let i = 0; i < 30; i++) fx.update(STEP);
  }
  game.frozen = true;
}

if (shotMode) {
  stageShot(shotMode);
  runShotSimulation();
}

let last = performance.now();
let accumulator = 0;
let renderTime = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  renderTime += elapsed;

  if (input.anyGesture()) audio.unlock();
  if (input.takeMute()) audio.toggleMute();

  if (!game.frozen) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      stepGame();
    }
  }

  drawBackground(ctx, W, H, BOUNDS, renderTime);
  drawWorld(ctx, game, renderTime);
  fx.draw(ctx);
  if (game.state === 'playing' || game.state === 'paused' || game.state === 'gameover') {
    drawHud(ctx, W, game, audio.isMuted());
  }
  if (game.state === 'title') drawTitle(ctx, W, H, renderTime, game.highScore);
  if (game.state === 'paused') drawPause(ctx, W, H);
  if (game.state === 'gameover') drawGameOver(ctx, W, H, game);
}

function stepGame() {
  if (game.state === 'title') {
    fx.update(STEP);
    if (input.takeStart()) newGame();
    input.takeDash();
    input.takeBomb();
    return;
  }
  if (game.state === 'gameover') {
    fx.update(STEP);
    if (input.takeRestart() || input.takeStart()) newGame();
    return;
  }
  if (input.takePause()) {
    game.state = game.state === 'paused' ? 'playing' : 'paused';
    return;
  }
  if (game.state === 'paused') {
    if (input.takeRestart()) newGame();
    return;
  }
  if (input.takeRestart()) {
    newGame();
    return;
  }
  updatePlaying(STEP, playerControls());
}

requestAnimationFrame(frame);
