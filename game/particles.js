// Particle pool: explosion sparks, dash trails, muzzle flashes, bomb rings,
// shard sparkles and floating score text. Fixed-size arrays, swap-remove.
export function createParticles() {
  const sparks = [];
  const texts = [];
  const rings = [];

  function burst(x, y, count, colors, speed, life, size) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      sparks.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: life * (0.5 + Math.random() * 0.8),
        maxLife: life,
        size: size * (0.6 + Math.random() * 0.9),
        color: colors[Math.floor(Math.random() * colors.length)],
        drag: 0.92,
      });
    }
  }

  return {
    explode(x, y, big) {
      burst(x, y, big ? 46 : 20, ['#ffd23f', '#ff7b2f', '#ff3d5a', '#fff3b0'], big ? 320 : 220, big ? 0.8 : 0.5, big ? 5 : 4);
      rings.push({ x, y, r: 6, vr: big ? 420 : 260, life: 0.35, maxLife: 0.35, color: '#ffb347', width: big ? 6 : 4 });
    },
    hitSparks(x, y, color) {
      burst(x, y, 6, [color, '#ffffff'], 180, 0.25, 3);
    },
    trail(x, y, color) {
      sparks.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 30,
        vy: (Math.random() - 0.5) * 30 + 20,
        life: 0.35,
        maxLife: 0.35,
        size: 5,
        color,
        drag: 0.9,
      });
    },
    muzzle(x, y, angle) {
      for (let i = 0; i < 3; i++) {
        const a = angle + (Math.random() - 0.5) * 0.5;
        sparks.push({
          x, y,
          vx: Math.cos(a) * 160,
          vy: Math.sin(a) * 160,
          life: 0.09,
          maxLife: 0.09,
          size: 4,
          color: '#ffe66d',
          drag: 0.85,
        });
      }
    },
    sparkle(x, y) {
      burst(x, y, 8, ['#ffd23f', '#fff3b0', '#ffffff'], 90, 0.4, 3);
    },
    bombRing(x, y) {
      rings.push({ x, y, r: 20, vr: 1500, life: 0.55, maxLife: 0.55, color: '#ffe66d', width: 10 });
      rings.push({ x, y, r: 8, vr: 1000, life: 0.7, maxLife: 0.7, color: '#ff7b2f', width: 6 });
      burst(x, y, 60, ['#ffd23f', '#ff7b2f', '#ffffff'], 520, 0.9, 5);
    },
    floatText(x, y, text, color, big) {
      texts.push({ x, y, text, color, life: 0.9, maxLife: 0.9, size: big ? 26 : 19 });
    },
    update(dt) {
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) {
          sparks[i] = sparks[sparks.length - 1];
          sparks.pop();
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= s.drag;
        s.vy *= s.drag;
      }
      for (let i = texts.length - 1; i >= 0; i--) {
        const t = texts[i];
        t.life -= dt;
        t.y -= 46 * dt;
        if (t.life <= 0) {
          texts[i] = texts[texts.length - 1];
          texts.pop();
        }
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= dt;
        r.r += r.vr * dt;
        if (r.life <= 0) {
          rings[i] = rings[rings.length - 1];
          rings.pop();
        }
      }
    },
    draw(ctx) {
      for (const r of rings) {
        ctx.globalAlpha = Math.max(0, r.life / r.maxLife) * 0.8;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.width;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const s of sparks) {
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center';
      for (const t of texts) {
        ctx.globalAlpha = Math.max(0, Math.min(1, t.life / 0.35));
        ctx.font = `900 ${t.size}px "Arial Black", Arial, sans-serif`;
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#1a0b2e';
        ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
      }
      ctx.globalAlpha = 1;
    },
    clear() {
      sparks.length = 0;
      texts.length = 0;
      rings.length = 0;
    },
  };
}
