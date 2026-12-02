import { BaseGame } from "./base.js";

const PADDLE_Y = 285, HALF = 28;

export class Pong extends BaseGame {
  start() {
    super.start();
    this.time = 45; this.paddle = 90;
    this.x = 90; this.y = 120; this.vx = (Math.random() < .5 ? -1 : 1) * 95; this.vy = 120;
  }
  onPointer(e) { this.paddle = Math.max(HALF - 6, Math.min(this.w - HALF + 6, e.x)); }
  update(dt) {
    super.update(dt);
    if (this.over) return;
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.x < 5) { this.x = 5; this.vx = Math.abs(this.vx); }
    if (this.x > 175) { this.x = 175; this.vx = -Math.abs(this.vx); }
    if (this.y < 25) { this.y = 25; this.vy = Math.abs(this.vy); }
    // Only a ball that is moving down can hit the paddle, and it is pushed back above it. The old code
    // flipped the direction every frame while the ball overlapped the paddle: the ball stuck and scored repeatedly.
    if (this.vy > 0 && this.y >= PADDLE_Y && this.y <= PADDLE_Y + 14 && Math.abs(this.x - this.paddle) < HALF) {
      this.y = PADDLE_Y - 1;
      this.vy = -Math.min(280, Math.abs(this.vy) * 1.04);
      this.vx = Math.max(-170, Math.min(170, this.vx + (this.x - this.paddle) * 3.5));
      this.score++; this.audio?.bounce?.();
    } else if (this.y > 322) this.end();
  }
  render() {
    super.render();
    const c = this.ctx;
    c.fillStyle = "#fff"; c.fillRect(this.x - 4, this.y - 4, 8, 8);
    this.drawPet(this.paddle - 23, 268, .62, "cheer");
    c.fillStyle = "#ff9fcf"; c.fillRect(this.paddle - HALF, PADDLE_Y + 14, HALF * 2, 5);
  }
}
