// A tiny pooled particle field: lantern embers, gem sparkles, gate dust,
// hurt flashes and the golden burst when the Dawn Door opens.

export class ParticleField {
  constructor() {
    this.pool = [];
  }

  burst(x, y, { count = 16, color = '#ffd97a', speed = 90, life = 0.7, size = 3, gravity = -30 } = {}) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.pool.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        age: 0,
        life: life * (0.6 + Math.random() * 0.8),
        size: size * (0.6 + Math.random() * 0.9),
        color, gravity,
      });
    }
  }

  ember(x, y) {
    this.pool.push({
      x: x + (Math.random() - 0.5) * 10, y,
      vx: (Math.random() - 0.5) * 14, vy: -22 - Math.random() * 26,
      age: 0, life: 0.9 + Math.random() * 0.7,
      size: 1.4 + Math.random() * 1.8, color: '#ffcf7d', gravity: -12,
    });
  }

  ring(x, y, color = '#ffe28a') {
    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2;
      this.pool.push({
        x, y, vx: Math.cos(angle) * 150, vy: Math.sin(angle) * 150,
        age: 0, life: 0.85, size: 3.2, color, gravity: 0,
      });
    }
  }

  update(dt) {
    for (const p of this.pool) {
      p.age += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      p.vy *= 0.985;
    }
    this.pool = this.pool.filter((p) => p.age < p.life);
  }

  draw(ctx) {
    for (const p of this.pool) {
      const t = 1 - p.age / p.life;
      ctx.globalAlpha = Math.max(0, t) * 0.95;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + t * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
