// All drawing: volcanic sky-temple arena, bold vector sprites, bullets,
// shards, HUD and the title / pause / game-over screens. Pure canvas 2D,
// high contrast on purpose: cyan-gold player fire, magenta enemy fire.
import { dashFraction } from './player.js';

const FONT = '"Arial Black", Arial, sans-serif';

// Stable 0..1 hash for floor decoration: the same cracks and runes
// land in the same place every frame, no per-frame randomness.
function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function text(ctx, str, x, y, size, color, align) {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = align || 'center';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = '#12061f';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawBackground(ctx, W, H, bounds, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1b0f33');
  sky.addColorStop(0.55, '#2a1245');
  sky.addColorStop(1, '#3d1430');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Distant volcano silhouettes.
  ctx.fillStyle = '#24103d';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, 470);
  ctx.lineTo(180, 300);
  ctx.lineTo(300, 210);
  ctx.lineTo(430, 380);
  ctx.lineTo(560, 470);
  ctx.lineTo(760, 250);
  ctx.lineTo(900, 190);
  ctx.lineTo(1050, 360);
  ctx.lineTo(1280, 300);
  ctx.lineTo(1280, H);
  ctx.closePath();
  ctx.fill();
  // Lava glow on the big cone.
  const glow = ctx.createRadialGradient(900, 200, 8, 900, 200, 130);
  glow.addColorStop(0, 'rgba(255,150,50,0.55)');
  glow.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(760, 60, 280, 280);
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath();
  ctx.ellipse(900, 198, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Drifting ash.
  ctx.fillStyle = 'rgba(255,190,120,0.5)';
  for (let i = 0; i < 40; i++) {
    const x = ((i * 173 + time * (12 + (i % 5) * 4)) % (W + 40)) - 20;
    const y = ((i * 97 + Math.sin(time * 0.7 + i) * 14 + H) % H);
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  // Temple floor inside the arena.
  const floor = ctx.createLinearGradient(0, bounds.y, 0, bounds.y + bounds.h);
  floor.addColorStop(0, '#2e1a4d');
  floor.addColorStop(1, '#1d1033');
  ctx.fillStyle = floor;
  ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);

  // Worn tile patches: a deterministic scatter of warmer and cooler
  // slabs so the floor reads as old temple stone, not one flat fill.
  for (let col = 0; col * 64 < bounds.w; col++) {
    for (let row = 0; row * 64 < bounds.h; row++) {
      const h = hash01(col * 31 + row * 17 + 5);
      if (h > 0.74) {
        ctx.fillStyle = 'rgba(255,170,90,0.032)';
        ctx.fillRect(bounds.x + col * 64, bounds.y + row * 64, 64, 64);
      } else if (h < 0.16) {
        ctx.fillStyle = 'rgba(8,2,20,0.1)';
        ctx.fillRect(bounds.x + col * 64, bounds.y + row * 64, 64, 64);
      }
    }
  }

  // Stone tiles.
  ctx.strokeStyle = 'rgba(140,110,200,0.16)';
  ctx.lineWidth = 1;
  for (let x = bounds.x; x <= bounds.x + bounds.w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, bounds.y);
    ctx.lineTo(x, bounds.y + bounds.h);
    ctx.stroke();
  }
  for (let y = bounds.y; y <= bounds.y + bounds.h; y += 64) {
    ctx.beginPath();
    ctx.moveTo(bounds.x, y);
    ctx.lineTo(bounds.x + bounds.w, y);
    ctx.stroke();
  }

  // Lava cracks snaking through the stone. Each crack is a jagged
  // polyline grown from a fixed seed point: wide ember halo first,
  // then a molten mid-tone, then a thin bright core that breathes.
  const cracks = [
    { fx: 0.15, fy: 0.2, deg: 16, len: 200 },
    { fx: 0.8, fy: 0.16, deg: 162, len: 220 },
    { fx: 0.28, fy: 0.8, deg: -24, len: 240 },
    { fx: 0.68, fy: 0.84, deg: 196, len: 190 },
    { fx: 0.52, fy: 0.08, deg: 78, len: 130 },
    { fx: 0.07, fy: 0.56, deg: 6, len: 160 },
    { fx: 0.92, fy: 0.6, deg: 174, len: 170 },
    { fx: 0.42, fy: 0.92, deg: -140, len: 150 },
  ];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  cracks.forEach((crack, ci) => {
    const pts = [];
    let px = bounds.x + crack.fx * bounds.w;
    let py = bounds.y + crack.fy * bounds.h;
    let ang = (crack.deg * Math.PI) / 180;
    pts.push([px, py]);
    const steps = Math.floor(crack.len / 24);
    for (let s = 0; s < steps; s++) {
      ang += (hash01(ci * 41 + s * 7 + 3) - 0.5) * 0.85;
      px += Math.cos(ang) * 24;
      py += Math.sin(ang) * 24;
      px = Math.max(bounds.x + 10, Math.min(bounds.x + bounds.w - 10, px));
      py = Math.max(bounds.y + 10, Math.min(bounds.y + bounds.h - 10, py));
      pts.push([px, py]);
    }
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
      ctx.stroke();
    };
    const pulse = 0.78 + 0.22 * Math.sin(time * 2.1 + ci * 1.7);
    ctx.strokeStyle = 'rgba(255,80,25,0.18)';
    ctx.lineWidth = 8;
    trace();
    ctx.strokeStyle = `rgba(255,140,40,${0.45 * pulse})`;
    ctx.lineWidth = 3.6;
    trace();
    ctx.strokeStyle = `rgba(255,214,90,${0.85 * pulse})`;
    ctx.lineWidth = 1.5;
    trace();
    // One short branch splitting off the middle of the crack.
    const mid = pts[Math.floor(pts.length / 2)];
    const bAng = ang + (ci % 2 === 0 ? 0.9 : -0.9);
    ctx.strokeStyle = `rgba(255,150,50,${0.4 * pulse})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(mid[0], mid[1]);
    ctx.lineTo(
      Math.max(bounds.x + 8, Math.min(bounds.x + bounds.w - 8, mid[0] + Math.cos(bAng) * 46)),
      Math.max(bounds.y + 8, Math.min(bounds.y + bounds.h - 8, mid[1] + Math.sin(bAng) * 46)),
    );
    ctx.stroke();
  });

  // Ember speckles baked into the stone.
  for (let i = 0; i < 70; i++) {
    const sx = bounds.x + 14 + hash01(i * 13 + 1) * (bounds.w - 28);
    const sy = bounds.y + 14 + hash01(i * 13 + 2) * (bounds.h - 28);
    const tw = 0.5 + 0.5 * Math.sin(time * 1.6 + i * 2.3);
    ctx.fillStyle = `rgba(255,${150 + Math.floor(hash01(i + 9) * 60)},60,${0.1 + 0.16 * tw})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.4 + hash01(i * 7 + 4) * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Small carved runes scattered between the cracks, kept clear of
  // the central circle. Three glyph shapes rotate by index; each one
  // glows on its own slow cycle.
  const ccx = bounds.x + bounds.w / 2;
  const ccy = bounds.y + bounds.h / 2;
  for (let i = 0; i < 16; i++) {
    const rx = bounds.x + 56 + hash01(i * 19 + 6) * (bounds.w - 112);
    const ry = bounds.y + 44 + hash01(i * 19 + 11) * (bounds.h - 88);
    if (Math.hypot(rx - ccx, ry - ccy) < 155) continue;
    const glowA = 0.16 + 0.14 * (0.5 + 0.5 * Math.sin(time * 1.3 + i * 1.9));
    ctx.strokeStyle = i % 4 === 3 ? `rgba(46,230,255,${glowA})` : `rgba(255,190,90,${glowA + 0.06})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx, ry - 8);
    ctx.lineTo(rx, ry + 8);
    if (i % 3 === 0) {
      ctx.moveTo(rx, ry - 4);
      ctx.lineTo(rx + 6, ry - 8);
      ctx.moveTo(rx, ry + 2);
      ctx.lineTo(rx + 6, ry - 2);
    } else if (i % 3 === 1) {
      ctx.moveTo(rx - 5, ry - 5);
      ctx.lineTo(rx + 5, ry + 3);
      ctx.moveTo(rx + 5, ry - 5);
      ctx.lineTo(rx - 5, ry + 3);
    } else {
      ctx.moveTo(rx, ry - 8);
      ctx.lineTo(rx + 6, ry);
      ctx.lineTo(rx, ry + 8);
    }
    ctx.stroke();
  }

  // Glowing rune circle at the arena heart.
  const cx = bounds.x + bounds.w / 2;
  const cy = bounds.y + bounds.h / 2;
  ctx.strokeStyle = 'rgba(255,170,60,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 120, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,120,60,0.22)';
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + time * 0.12;
    ctx.fillStyle = 'rgba(255,190,80,0.55)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 103, cy + Math.sin(a) * 103, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Corner pillars.
  const pillar = (x, y) => {
    ctx.fillStyle = '#3a2560';
    ctx.fillRect(x - 14, y - 34, 28, 68);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(x, y - 42, 7, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(x, y - 42, 2, x, y - 42, 34);
    g.addColorStop(0, 'rgba(255,180,80,0.4)');
    g.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 34, y - 76, 68, 68);
  };
  pillar(bounds.x + 18, bounds.y + 40);
  pillar(bounds.x + bounds.w - 18, bounds.y + 40);
  pillar(bounds.x + 18, bounds.y + bounds.h - 14);
  pillar(bounds.x + bounds.w - 18, bounds.y + bounds.h - 14);

  // Arena border.
  ctx.strokeStyle = '#ff9f1c';
  ctx.lineWidth = 4;
  ctx.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);
  ctx.strokeStyle = 'rgba(255,220,130,0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bounds.x + 5, bounds.y + 5, bounds.w - 10, bounds.h - 10);
}

function drawPhoenix(ctx, p, time) {
  const blink = p.invuln > 0 && Math.floor(time * 14) % 2 === 0 && p.dashTimer <= 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.aim + Math.PI / 2);
  if (blink) ctx.globalAlpha = 0.35;

  const flap = Math.sin(p.wingPhase) * 0.5;
  // Tail flames.
  ctx.fillStyle = '#ff7b2f';
  ctx.beginPath();
  ctx.moveTo(-6, 12);
  ctx.lineTo(0, 30 + Math.sin(p.wingPhase * 1.4) * 5);
  ctx.lineTo(6, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(-3, 12);
  ctx.lineTo(0, 24 + Math.cos(p.wingPhase * 1.4) * 4);
  ctx.lineTo(3, 12);
  ctx.closePath();
  ctx.fill();

  // Wings.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.5 + flap * 0.45));
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(side * 30, 6);
    ctx.lineTo(side * 22, 16);
    ctx.lineTo(side * 6, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(side * 4, 2);
    ctx.lineTo(side * 22, 7);
    ctx.lineTo(side * 15, 13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Body.
  const bodyGrad = ctx.createLinearGradient(0, -18, 0, 16);
  bodyGrad.addColorStop(0, '#ffe66d');
  bodyGrad.addColorStop(1, '#ff7b2f');
  ctx.fillStyle = p.hurtFlash > 0.4 ? '#ffffff' : bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  // Crest + beak.
  ctx.fillStyle = '#ff3d5a';
  ctx.beginPath();
  ctx.moveTo(-4, -15);
  ctx.lineTo(0, -26);
  ctx.lineTo(4, -15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.moveTo(-3.5, -16);
  ctx.lineTo(0, -23);
  ctx.lineTo(3.5, -16);
  ctx.closePath();
  ctx.fill();
  // Eye.
  ctx.fillStyle = '#1a0b2e';
  ctx.beginPath();
  ctx.arc(0, -10, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Dash cooldown arc.
  if (p.dashTimer <= 0) {
    const frac = dashFraction(p);
    ctx.strokeStyle = frac >= 1 ? '#2ee6a8' : 'rgba(120,140,180,0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r + 7, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
}

function drawBat(ctx, e) {
  const flap = Math.sin(e.phase * 2.2) * 10;
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.flash > 0.3;
  // Bright violet with a pale rim: the old #7a5fb0 body sank into the
  // purple temple floor at thumbnail size.
  ctx.lineWidth = 2;
  ctx.strokeStyle = flash ? '#ffffff' : '#e9dcff';
  ctx.lineJoin = 'round';
  for (const side of [-1, 1]) {
    ctx.fillStyle = flash ? '#ffffff' : '#9a7fe0';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(side * 24, -6 - flap);
    ctx.lineTo(side * 17, 5 - flap * 0.4);
    ctx.lineTo(side * 8, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = flash ? '#ffffff' : '#c4a6ff';
  ctx.beginPath();
  ctx.ellipse(0, 1, 9, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Belly highlight so the silhouette still reads when shrunk.
  ctx.fillStyle = flash ? '#ffffff' : '#e3d3ff';
  ctx.beginPath();
  ctx.ellipse(0, 4, 4.5, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff4d6d';
  ctx.beginPath();
  ctx.arc(-3.5, -2, 2.4, 0, Math.PI * 2);
  ctx.arc(3.5, -2, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGolem(ctx, e, boss) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const s = boss ? 2.3 : 1;
  ctx.scale(s, s);
  const flash = e.flash > 0.3;
  // Sun-baked stone instead of the old muddy #6e5a4e, plus a warm rim
  // light on every block so the golem pops off the purple floor even
  // in a small cover thumbnail.
  const rock = flash ? '#f2e2c4' : '#b5906c';
  const dark = flash ? '#d9bd8f' : '#85644c';
  const rim = flash ? '#ffffff' : '#ffd9a0';
  ctx.lineWidth = 2;
  ctx.strokeStyle = rim;
  ctx.lineJoin = 'round';
  // Legs.
  ctx.fillStyle = dark;
  ctx.fillRect(-14, 12, 9, 12);
  ctx.strokeRect(-14, 12, 9, 12);
  ctx.fillRect(5, 12, 9, 12);
  ctx.strokeRect(5, 12, 9, 12);
  // Torso.
  ctx.fillStyle = rock;
  ctx.beginPath();
  ctx.moveTo(-16, -12);
  ctx.lineTo(16, -12);
  ctx.lineTo(13, 14);
  ctx.lineTo(-13, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Chest plate highlight: a lighter slab across the shoulders.
  ctx.fillStyle = flash ? '#ffffff' : '#d3ae82';
  ctx.fillRect(-13, -11, 26, 6);
  // Molten core.
  const pulse = 0.7 + Math.sin(e.phase * 1.5) * 0.3;
  ctx.fillStyle = '#ff7b2f';
  ctx.beginPath();
  ctx.arc(0, 1, 6 * pulse + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(0, 1, 3, 0, Math.PI * 2);
  ctx.fill();
  // Arms.
  ctx.fillStyle = dark;
  ctx.fillRect(-24, -8, 8, 18);
  ctx.strokeRect(-24, -8, 8, 18);
  ctx.fillRect(16, -8, 8, 18);
  ctx.strokeRect(16, -8, 8, 18);
  // Head + horns.
  ctx.fillStyle = rock;
  ctx.fillRect(-8, -24, 16, 13);
  ctx.strokeRect(-8, -24, 16, 13);
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(-8, -22);
  ctx.lineTo(-15, -30);
  ctx.lineTo(-4, -25);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, -22);
  ctx.lineTo(15, -30);
  ctx.lineTo(4, -25);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff2e88';
  ctx.beginPath();
  ctx.arc(-4, -17, 2, 0, Math.PI * 2);
  ctx.arc(4, -17, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSlime(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const squash = 1 + Math.sin(e.phase * 1.3) * 0.12;
  ctx.scale(2 - squash, squash);
  const flash = e.flash > 0.3;
  const grad = ctx.createLinearGradient(0, -e.r, 0, e.r);
  grad.addColorStop(0, flash ? '#ffffff' : '#ff9f1c');
  grad.addColorStop(1, flash ? '#ffd9a0' : '#e63b2e');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 2, e.r, e.r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,230,160,0.8)';
  ctx.beginPath();
  ctx.ellipse(-e.r * 0.3, -e.r * 0.3, e.r * 0.3, e.r * 0.18, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d0c02';
  ctx.beginPath();
  ctx.arc(-e.r * 0.3, 0, 2.4, 0, Math.PI * 2);
  ctx.arc(e.r * 0.3, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCharger(ctx, e) {
  if (e.state === 'telegraph') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,46,136,0.75)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + e.lockX * 360, e.y + e.lockY * 360);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(e.x, e.y);
  const angle = e.state === 'chase' ? Math.atan2(e.vy, e.vx) : Math.atan2(e.lockY, e.lockX);
  ctx.rotate(angle);
  const flash = e.flash > 0.3 || (e.state === 'telegraph' && Math.floor(e.phase * 4) % 2 === 0);
  ctx.fillStyle = flash ? '#ffffff' : '#c22e4a';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -13);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 13);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(8, -5);
  ctx.lineTo(8, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a0b2e';
  ctx.beginPath();
  ctx.arc(2, -4, 2.2, 0, Math.PI * 2);
  ctx.arc(2, 4, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShard(ctx, s, time) {
  const bob = Math.sin(time * 4 + s.phase) * 3;
  const blinkOut = s.life < 1.6 && Math.floor(time * 8) % 2 === 0;
  ctx.save();
  ctx.translate(s.x, s.y + bob);
  ctx.rotate(time * 2.4 + s.phase);
  ctx.globalAlpha = blinkOut ? 0.3 : 1;
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
  g.addColorStop(0, 'rgba(255,210,63,0.5)');
  g.addColorStop(1, 'rgba(255,210,63,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-16, -16, 32, 32);
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 0);
  ctx.lineTo(0, 9);
  ctx.lineTo(-6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(3, 0);
  ctx.lineTo(0, 5);
  ctx.lineTo(-3, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawWorld(ctx, game, time) {
  const { bounds, player, enemies, bullets, shards } = game;

  for (const s of shards) drawShard(ctx, s, time);

  for (const e of enemies) {
    ctx.save();
    const scale = 0.4 + 0.6 * e.spawnT;
    ctx.translate(e.x, e.y);
    ctx.scale(scale, scale);
    ctx.translate(-e.x, -e.y);
    if (e.kind === 'bat' || e.kind === 'mini') drawBat(ctx, e);
    else if (e.kind === 'golem') drawGolem(ctx, e, false);
    else if (e.kind === 'boss') drawGolem(ctx, e, true);
    else if (e.kind === 'slime') drawSlime(ctx, e);
    else if (e.kind === 'charger') drawCharger(ctx, e);
    ctx.restore();
    if (e.kind !== 'boss' && e.hp < e.maxHp && e.maxHp > 2) {
      const w = e.r * 1.7;
      ctx.fillStyle = 'rgba(10,4,20,0.75)';
      ctx.fillRect(e.x - w / 2, e.y - e.r - 13, w, 5);
      ctx.fillStyle = '#ff4d6d';
      ctx.fillRect(e.x - w / 2 + 1, e.y - e.r - 12, (w - 2) * (e.hp / e.maxHp), 3);
    }
  }

  for (const b of bullets) {
    if (b.friendly) {
      ctx.fillStyle = 'rgba(46,230,255,0.35)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2ee6ff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,46,136,0.4)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff2e88';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd7ec';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (player.alive) drawPhoenix(ctx, player, time);

  // Aim reticle.
  if (game.state === 'playing') {
    ctx.strokeStyle = 'rgba(46,230,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(game.aimX, game.aimY, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(game.aimX - 15, game.aimY);
    ctx.lineTo(game.aimX - 5, game.aimY);
    ctx.moveTo(game.aimX + 5, game.aimY);
    ctx.lineTo(game.aimX + 15, game.aimY);
    ctx.moveTo(game.aimX, game.aimY - 15);
    ctx.lineTo(game.aimX, game.aimY - 5);
    ctx.moveTo(game.aimX, game.aimY + 5);
    ctx.lineTo(game.aimX, game.aimY + 15);
    ctx.stroke();
  }
}

function drawHeart(ctx, x, y, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = filled ? '#ff3d5a' : 'rgba(120,100,140,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.bezierCurveTo(-14, -2, -9, -13, -4, -13);
  ctx.bezierCurveTo(-1, -13, 0, -10, 0, -8);
  ctx.bezierCurveTo(0, -10, 1, -13, 4, -13);
  ctx.bezierCurveTo(9, -13, 14, -2, 0, 10);
  ctx.fill();
  ctx.restore();
}

export function drawHud(ctx, W, game, muted) {
  const p = game.player;
  // Lives, top-left.
  for (let i = 0; i < Math.max(3, p.maxLives); i++) {
    if (i < p.maxLives) drawHeart(ctx, 42 + i * 34, 38, i < p.lives);
  }
  // Bombs under the hearts.
  for (let i = 0; i < p.bombs; i++) {
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(42 + i * 26, 72, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7b2f';
    ctx.beginPath();
    ctx.arc(42 + i * 26, 72, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, 'BOMB [E]', 42 + Math.max(0, p.bombs) * 26 + 8, 79, 13, '#ffe66d', 'left');

  // Score, top-center, with the multiplier right beside it.
  text(ctx, String(game.score).padStart(6, '0'), W / 2, 52, 44, '#ffffff');
  const multColor = game.multiplier >= 7 ? '#ff2e88' : game.multiplier >= 4 ? '#ffd23f' : '#2ee6a8';
  text(ctx, `x${game.multiplier}`, W / 2 + 130, 52, 34, multColor, 'left');
  // Multiplier decay bar.
  const bw = 180;
  ctx.fillStyle = 'rgba(10,4,20,0.7)';
  ctx.fillRect(W / 2 - bw / 2, 62, bw, 8);
  ctx.fillStyle = multColor;
  ctx.fillRect(W / 2 - bw / 2 + 1, 63, (bw - 2) * Math.max(0, Math.min(1, game.multTimer / game.multWindow)), 6);

  // Wave, top-right.
  text(ctx, `WAVE ${game.wave}`, W - 36, 48, 30, '#ffb347', 'right');
  text(ctx, `SHARDS ${game.shardsCollected}`, W - 36, 76, 15, '#ffd23f', 'right');
  if (muted) text(ctx, 'MUTED [M]', W - 36, 98, 13, '#9a8bb5', 'right');

  // Boss health bar.
  const boss = game.enemies.find((e) => e.kind === 'boss');
  if (boss) {
    const bw2 = 620;
    const x = W / 2 - bw2 / 2;
    text(ctx, 'MAGMA COLOSSUS', W / 2, 124, 17, '#ff8c42');
    ctx.fillStyle = 'rgba(10,4,20,0.8)';
    ctx.fillRect(x - 2, 132, bw2 + 4, 16);
    ctx.fillStyle = '#ff3d5a';
    ctx.fillRect(x, 134, bw2 * Math.max(0, boss.hp / boss.maxHp), 12);
  }

  // Wave banner.
  if (game.bannerTimer > 0) {
    const a = Math.min(1, game.bannerTimer / 0.4, (2.2 - game.bannerTimer) / 0.4 + 1);
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    text(ctx, `WAVE ${game.wave}`, W / 2, 330, 72, '#ffd23f');
    if (game.wave % 5 === 0) text(ctx, 'THE COLOSSUS STIRS', W / 2, 374, 24, '#ff8c42');
    ctx.globalAlpha = 1;
  }

  // Low-life vignette flash after a hit.
  if (p.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255,30,60,${p.hurtFlash * 0.22})`;
    ctx.fillRect(0, 0, W, 720);
  }
}

export function drawTitle(ctx, W, H, time, highScore) {
  ctx.fillStyle = 'rgba(10,4,22,0.55)';
  ctx.fillRect(0, 0, W, H);
  const bob = Math.sin(time * 2) * 6;
  text(ctx, 'EMBERWING', W / 2, 196 + bob, 96, '#ffd23f');
  text(ctx, 'GUARD THE SKY TEMPLE', W / 2, 238 + bob, 24, '#ff9f1c');
  const lines = [
    'Move  WASD / Arrows        Aim + Fire  Mouse (hold)',
    'Dash  Shift / Space        Bomb  E / Right-click',
    'Pause  P / Esc             Restart  R        Mute  M',
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 320 + i * 34, 21, '#e8dcff'));
  text(ctx, 'Grab ember shards to raise your multiplier. Getting hit resets it.', W / 2, 452, 19, '#2ee6a8');
  const blink = Math.floor(time * 1.6) % 2 === 0;
  if (blink) text(ctx, 'CLICK OR PRESS ENTER', W / 2, 540, 34, '#ffffff');
  if (highScore > 0) text(ctx, `BEST ${highScore}`, W / 2, 596, 20, '#ffb347');
}

export function drawPause(ctx, W, H) {
  ctx.fillStyle = 'rgba(10,4,22,0.6)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, 340, 64, '#ffffff');
  text(ctx, 'Press P or Esc to resume', W / 2, 392, 22, '#e8dcff');
}

export function drawGameOver(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(16,2,10,0.62)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'GAME OVER', W / 2, 190, 88, '#ff3d5a');
  text(ctx, String(game.score).padStart(6, '0'), W / 2, 292, 76, '#ffffff');
  text(ctx, `WAVE REACHED   ${game.wave}`, W / 2, 372, 26, '#ffb347');
  text(ctx, `BEST MULTIPLIER   x${game.bestMultiplier}`, W / 2, 414, 26, '#ffd23f');
  text(ctx, `SHARDS GATHERED   ${game.shardsCollected}`, W / 2, 456, 26, '#2ee6a8');
  if (game.score >= game.highScore && game.score > 0) {
    text(ctx, 'NEW BEST!', W / 2, 508, 28, '#ff2e88');
  }
  text(ctx, 'PRESS R TO PLAY AGAIN', W / 2, 580, 32, '#ffffff');
}
