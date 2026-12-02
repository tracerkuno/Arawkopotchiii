import { BaseGame } from "./base.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Basketball extends BaseGame {
  start() {
    super.start();
    this.time = 45;
    this.ball = { x: 65, y: 260, vx: 0, vy: 0, r: 7, active: false };
    this.hoopX = 126; // Centre of the rim, not the backboard edge.
    this.hoopY = 132;
    this.dragStart = null;
    this.dragNow = null;
    this.streak = 0;
    this.makes = 0;
    this.misses = 0;
    this.moveFrom = this.hoopX;
    this.moveTo = this.hoopX;
    this.moveT = 0;
    this.moving = false;
    this.message = "PULL BACK & RELEASE TO SHOOT";
    this.swish = 0;
    this.rimFlash = 0;
  }

  // Slingshot convention: pull the pointer down and left; the ball travels up and right.
  // This exact function is used for both the preview and the released shot.
  shotVelocity(pointer) {
    const pullLeft = Math.max(0, this.dragStart.x - pointer.x);
    const pullDown = Math.max(0, pointer.y - this.dragStart.y);
    const vx = clamp(72 + pullLeft * 3.7, 72, 238);
    const vy = -clamp(220 + pullDown * 7.5, 220, 540);
    return { vx, vy };
  }

  onPointer(e) {
    const p = { x: e.x, y: e.y };
    if (this.over) return;
    if (e.type === "down" && !this.ball.active && Math.hypot(p.x - this.ball.x, p.y - this.ball.y) < 20) {
      this.dragStart = { x: this.ball.x, y: this.ball.y };
      this.dragNow = p;
    } else if (e.type === "move" && this.dragStart) {
      this.dragNow = p;
    } else if (e.type === "up" && this.dragStart) {
      const { vx, vy } = this.shotVelocity(p);
      this.ball.vx = vx;
      this.ball.vy = vy;
      this.ball.active = true;
      this.audio?.click?.();
      this.dragStart = null;
      this.dragNow = null;
      this.message = "SHOT! FOLLOW THE DOTS";
    }
  }

  update(dt) {
    super.update(dt);
    if (this.over) return;

    if (this.moving) {
      this.moveT += dt;
      const q = Math.min(1, this.moveT / 0.75);
      const eased = q * q * (3 - 2 * q);
      this.hoopX = this.moveFrom + (this.moveTo - this.moveFrom) * eased;
      if (q >= 1) this.moving = false;
    }
    this.swish = Math.max(0, this.swish - dt);
    this.rimFlash = Math.max(0, this.rimFlash - dt);

    const b = this.ball;
    if (!b.active) return;
    const oldX = b.x, oldY = b.y;
    const gravity = 560;
    // Analytic position step: matches the trajectory preview exactly.
    b.x += b.vx * dt;
    b.y += b.vy * dt + 0.5 * gravity * dt * dt;
    b.vy += gravity * dt;
    b.vx *= Math.pow(0.997, dt * 60);

    const boardX = this.hoopX + 17;
    const boardTop = this.hoopY - 47;
    const boardBottom = this.hoopY - 3;
    if (b.vx > 0 && oldX + b.r <= boardX && b.x + b.r >= boardX && b.y > boardTop && b.y < boardBottom) {
      b.x = boardX - b.r;
      b.vx *= -0.66;
      b.vy *= 0.94;
      this.rimFlash = 0.12;
    }

    // Score only when the ball crosses the rim plane from above, inside the opening.
    const openingLeft = this.hoopX - 10;
    const openingRight = this.hoopX + 10;
    if (b.vy > 0 && oldY + b.r < this.hoopY && b.y + b.r >= this.hoopY && b.x > openingLeft && b.x < openingRight) {
      const earned = 10 + Math.min(10, this.streak * 2);
      this.score += earned;
      this.streak++;
      this.makes++;
      this.swish = 0.65;
      this.audio?.swish?.();
      this.message = `SWISH! +${earned}`;
      this.resetBall();
      if (this.makes % 3 === 0) {
        this.moveFrom = this.hoopX;
        const lane = (Math.floor(this.makes / 3) % 3);
        this.moveTo = [108, 126, 144][lane];
        this.moveT = 0;
        this.moving = true;
        this.message = "NICE! THE HOOP MOVED";
      }
      return;
    }

    // Soft rim-post collisions keep missed shots believable instead of passing through the rim.
    for (const postX of [this.hoopX - 14, this.hoopX + 14]) {
      const dx = b.x - postX, dy = b.y - this.hoopY;
      const d = Math.hypot(dx, dy);
      if (d < b.r + 2 && d > 0.01) {
        const nx = dx / d, ny = dy / d;
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) { b.vx -= 1.45 * dot * nx; b.vy -= 1.45 * dot * ny; }
        this.rimFlash = 0.12;
      }
    }

    if (b.y > 326 || b.x > 194 || b.x < -15) {
      this.misses++;
      this.streak = 0;
      this.audio?.bounce?.();
      this.message = "MISS! PULL BACK TO AIM";
      this.resetBall();
    }
  }

  resetBall() {
    this.ball.x = 65; this.ball.y = 260;
    this.ball.vx = 0; this.ball.vy = 0; this.ball.active = false;
  }

  drawTrajectory() {
    if (!this.dragStart || !this.dragNow) return;
    const { vx, vy } = this.shotVelocity(this.dragNow);
    const c = this.ctx, b = this.ball, g = 560;
    // Draw a dotted direction arrow first.
    const speed = Math.hypot(vx, vy), ux = vx / speed, uy = vy / speed;
    c.fillStyle = "#fff0a8";
    for (let d = 10; d <= 46; d += 9) {
      c.beginPath(); c.arc(b.x + ux * d, b.y + uy * d, 1.7, 0, Math.PI * 2); c.fill();
    }
    // Predict the same ballistic path used by update(), in screen coordinates.
    c.fillStyle = "#9df2ff";
    for (let t = 0.08; t <= 0.88; t += 0.08) {
      const x = b.x + vx * t;
      const y = b.y + vy * t + 0.5 * g * t * t;
      if (x < 0 || x > this.w || y < 0 || y > this.h) break;
      c.fillRect(Math.round(x - 1), Math.round(y - 1), 3, 3);
      if (y > this.hoopY + 35) break;
    }
    c.fillStyle = "#fff"; c.font = "7px monospace";
    c.fillText("PULL DOWN-LEFT", 8, 69);
  }

  render() {
    super.render();
    const c = this.ctx;
    // Pixel-art indoor court.
    c.fillStyle = "#272044"; c.fillRect(0, 24, 180, 296);
    for (let x = 0; x < 180; x += 18) { c.fillStyle = "#3b3261"; c.fillRect(x, 25, 1, 190); }
    c.fillStyle = "#a65f58"; c.fillRect(0, 218, 180, 102);
    for (let y = 225; y < 320; y += 16) { c.fillStyle = "#d78c70"; c.fillRect(0, y, 180, 2); }
    c.strokeStyle = "#ffe6c2"; c.lineWidth = 1.2; c.strokeRect(8, 230, 164, 82);
    c.beginPath(); c.arc(90, 271, 34, Math.PI, Math.PI * 2); c.stroke();
    // Support pole behind the board.
    c.fillStyle = "#5a3b86"; c.fillRect(this.hoopX + 34, this.hoopY - 48, 7, 168);
    c.fillStyle = "#8b65b6"; c.fillRect(this.hoopX + 25, 304, 25, 10);
    // Full backboard with glass, frame and target square.
    const bx = this.hoopX + 9, by = this.hoopY - 58;
    c.fillStyle = "#d8f3ff"; c.fillRect(bx, by, 39, 42);
    c.fillStyle = "#5aa9dc"; c.fillRect(bx + 3, by + 3, 33, 36);
    c.fillStyle = "#8edbff"; c.fillRect(bx + 6, by + 5, 9, 3); c.fillRect(bx + 22, by + 5, 9, 3);
    c.strokeStyle = "#f6eaff"; c.lineWidth = 2; c.strokeRect(bx, by, 39, 42);
    c.strokeStyle = "#ff6686"; c.lineWidth = 2; c.strokeRect(bx + 12, by + 22, 16, 13);
    // Rim: thick elliptical orange hoop and a visible woven net.
    c.strokeStyle = this.rimFlash > 0 ? "#fff0a8" : "#ff704b"; c.lineWidth = 3.5;
    c.beginPath(); c.ellipse(this.hoopX, this.hoopY, 15, 4.5, 0, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = "#fff2e5"; c.lineWidth = 1;
    for (let i = 0; i <= 6; i++) {
      const tx = this.hoopX - 12 + i * 4;
      const bx2 = this.hoopX - 7 + i * 2.3;
      c.beginPath(); c.moveTo(tx, this.hoopY + 3); c.lineTo(bx2, this.hoopY + 25); c.stroke();
    }
    for (let y = 8; y <= 24; y += 8) {
      c.beginPath(); c.moveTo(this.hoopX - 11 + y * .16, this.hoopY + y); c.lineTo(this.hoopX + 11 - y * .16, this.hoopY + y); c.stroke();
    }
    // Mochi is visible beside the ball as the shooter.
    this.drawPet(3, 238, 0.72, this.ball.active ? "jump" : "idle");
    // Ball with pixel-like seams and highlight.
    const b = this.ball;
    c.fillStyle = "#e66d24"; c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "#5c2b25"; c.lineWidth = 1.1; c.beginPath();
    c.arc(b.x, b.y, b.r - .4, -1.15, 1.15); c.moveTo(b.x - b.r + 1, b.y - 1); c.quadraticCurveTo(b.x, b.y + 2, b.x + b.r - 1, b.y - 1); c.stroke();
    c.fillStyle = "#ffd28a"; c.fillRect(b.x - 3, b.y - 4, 3, 2);
    this.drawTrajectory();
    if (this.swish > 0) { c.fillStyle = "#fff2b5"; c.font = "bold 11px monospace"; c.fillText("SWISH!", this.hoopX - 20, this.hoopY - 18); }
    c.fillStyle = "#fff2df"; c.font = "7px monospace";
    c.fillText(this.message.slice(0, 27), 8, 39);
    c.fillText(`MADE ${this.makes}  STREAK ${this.streak}`, 8, 52);
  }
}
