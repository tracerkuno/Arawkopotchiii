import { BaseGame } from "./base.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Breaker extends BaseGame {
  start() {
    super.start();
    this.time = 60; this.lives = 3; this.paddle = 90;
    this.bricks = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) this.bricks.push({ x: 8 + c * 21, y: 48 + r * 16, w: 17, h: 10, alive: true, hp: r === 0 ? 2 : 1, row: r });
    this.serve();
  }
  serve() { this.ball = { x: this.paddle, y: 262, vx: (Math.random() < .5 ? -1 : 1) * 70, vy: -120, r: 5 }; }
  onPointer(e) { this.paddle = clamp(e.x, 24, 156); }
  update(dt) {
    super.update(dt);
    if (this.over) return;
    const b = this.ball;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
    if (b.x > 180 - b.r) { b.x = 180 - b.r; b.vx = -Math.abs(b.vx); }
    if (b.y < 27 + b.r) { b.y = 27 + b.r; b.vy = Math.abs(b.vy); }

    if (b.vy > 0 && b.y + b.r >= 286 && b.y - b.r <= 298 && Math.abs(b.x - this.paddle) < 27) {
      b.y = 286 - b.r;
      b.vy = -Math.min(240, Math.abs(b.vy) * 1.02);
      b.vx = clamp(b.vx + (b.x - this.paddle) * 3, -170, 170);       // speeds are capped, so it never runs away
      this.score++; this.audio?.bounce?.();
    }

    for (const br of this.bricks) {
      if (!br.alive) continue;
      const nx = clamp(b.x, br.x, br.x + br.w), ny = clamp(b.y, br.y, br.y + br.h);
      if (Math.hypot(b.x - nx, b.y - ny) > b.r) continue;
      // Bounce off the side that was actually hit.
      const dx = (b.x - (br.x + br.w / 2)) / (br.w / 2), dy = (b.y - (br.y + br.h / 2)) / (br.h / 2);
      if (Math.abs(dx) > Math.abs(dy)) b.vx = Math.sign(dx || 1) * Math.abs(b.vx); else b.vy = Math.sign(dy || 1) * Math.abs(b.vy);
      br.hp--;
      if (br.hp <= 0) { br.alive = false; this.score += 5; this.audio?.pop?.(); } else this.audio?.bounce?.();
      break;
    }

    if (b.y > 326) {
      this.lives--;
      this.audio?.lose?.();
      if (this.lives <= 0) this.end(); else this.serve();
    }
    if (this.bricks.every(x => !x.alive)) { this.score += 50; this.end(); }
  }
  render() {
    super.render();
    const c = this.ctx, colors = ["#ff7ab7", "#8d7aff", "#63d7ee"];
    c.fillStyle = "#342454"; c.fillRect(0, 25, 180, 295);
    for (const b of this.bricks) {
      if (!b.alive) continue;
      c.fillStyle = b.hp === 2 ? "#ffb45c" : colors[b.row % 3];
      c.fillRect(b.x, b.y, b.w, b.h); c.strokeStyle = "#ffe1ff"; c.strokeRect(b.x, b.y, b.w, b.h);
    }
    c.fillStyle = "#ff9bd1"; c.fillRect(this.paddle - 24, 286, 48, 8);
    this.drawPet(this.paddle - 24, 244, .62, "cheer");
    c.fillStyle = "#ffdc85"; c.beginPath(); c.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2); c.fill();
    c.font = "9px sans-serif"; c.fillText("♥".repeat(this.lives), 8, 36);
  }
}
