// The phoenix: movement, dash with i-frames and cooldown, twin ember
// cannons, lives and knockback. Bullets live in the shared world arrays
// owned by main.js; this module only moves the bird and spawns shots.
export const PLAYER_R = 16;
const SPEED = 300;
const DASH_SPEED = 880;
const DASH_TIME = 0.16;
const DASH_COOLDOWN = 1.1;
const FIRE_INTERVAL = 0.13;
const BULLET_SPEED = 640;

export function createPlayer(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    r: PLAYER_R,
    aim: -Math.PI / 2,
    lives: 3,
    maxLives: 5,
    bombs: 2,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 1,
    dashDirY: 0,
    invuln: 0,
    hurtFlash: 0,
    wingPhase: 0,
    alive: true,
  };
}

export function resetPlayer(player, x, y) {
  const fresh = createPlayer(x, y);
  Object.assign(player, fresh);
}

export function updatePlayer(player, dt, move, aimPoint, wantFire, wantDash, bullets, fx, audio, bounds) {
  player.wingPhase += dt * 14;
  player.invuln = Math.max(0, player.invuln - dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt * 3);
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.fireTimer -= dt;

  player.aim = Math.atan2(aimPoint.y - player.y, aimPoint.x - player.x);

  if (wantDash && player.dashCooldown <= 0 && player.dashTimer <= 0) {
    player.dashTimer = DASH_TIME;
    player.dashCooldown = DASH_COOLDOWN;
    if (move.x !== 0 || move.y !== 0) {
      player.dashDirX = move.x;
      player.dashDirY = move.y;
    } else {
      player.dashDirX = Math.cos(player.aim);
      player.dashDirY = Math.sin(player.aim);
    }
    audio.dash();
  }

  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    player.vx = player.dashDirX * DASH_SPEED;
    player.vy = player.dashDirY * DASH_SPEED;
    fx.trail(player.x, player.y, '#ff9f1c');
    fx.trail(player.x, player.y, '#ffd23f');
  } else {
    const accel = 2400;
    player.vx += (move.x * SPEED - player.vx) * Math.min(1, (accel * dt) / SPEED);
    player.vy += (move.y * SPEED - player.vy) * Math.min(1, (accel * dt) / SPEED);
    if (move.x === 0 && move.y === 0) {
      player.vx *= Math.pow(0.0001, dt);
      player.vy *= Math.pow(0.0001, dt);
    }
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.max(bounds.x + player.r, Math.min(bounds.x + bounds.w - player.r, player.x));
  player.y = Math.max(bounds.y + player.r, Math.min(bounds.y + bounds.h - player.r, player.y));

  if (wantFire && player.fireTimer <= 0 && player.dashTimer <= 0) {
    player.fireTimer = FIRE_INTERVAL;
    const spread = (Math.random() - 0.5) * 0.05;
    const a = player.aim + spread;
    const nx = player.x + Math.cos(player.aim) * 22;
    const ny = player.y + Math.sin(player.aim) * 22;
    bullets.push({
      x: nx, y: ny,
      vx: Math.cos(a) * BULLET_SPEED,
      vy: Math.sin(a) * BULLET_SPEED,
      r: 5,
      life: 1.1,
      friendly: true,
    });
    fx.muzzle(nx, ny, player.aim);
    audio.shoot();
  }
}

export function hurtPlayer(player, fromX, fromY) {
  if (player.invuln > 0 || player.dashTimer > 0 || !player.alive) return false;
  player.lives -= 1;
  player.invuln = 1.4;
  player.hurtFlash = 1;
  const dx = player.x - fromX;
  const dy = player.y - fromY;
  const len = Math.hypot(dx, dy) || 1;
  player.vx += (dx / len) * 420;
  player.vy += (dy / len) * 420;
  if (player.lives <= 0) player.alive = false;
  return true;
}

export function dashReady(player) {
  return player.dashCooldown <= 0;
}

export function dashFraction(player) {
  return 1 - player.dashCooldown / DASH_COOLDOWN;
}
