import { BaseGame } from "./base.js";

export class Catcher extends BaseGame {
  start() { super.start(); this.time = 35; this.x = 90; this.items = []; this.spawn = 0; }
  onPointer(e) { this.x = Math.max(14, Math.min(166, e.x)); }
  update(dt) {
    super.update(dt);
    if (this.over) return;
    this.spawn -= dt;
    if (this.spawn <= 0) {
      this.items.push({ x: 12 + Math.random() * 156, y: -10, bad: Math.random() < .25 });
      this.spawn = Math.max(.38, .65 - (35 - this.time) * .006);   // gets busier as the round goes on
    }
    const fall = 100 + (35 - this.time) * 2.2;
    for (const a of this.items) {
      a.y += fall * dt;
      if (!a.caught && a.y > 268 && a.y < 300 && Math.abs(a.x - this.x) < 22) {
        a.caught = true;
        this.addScore(a.bad ? -5 : 5);
        this.audio?.[a.bad ? "bounce" : "pop"]?.();
      }
    }
    this.items = this.items.filter(a => !a.caught && a.y < 330);
  }
  render() {
    super.render();
    const c = this.ctx;
    this.drawPet(this.x - 22, 244, .66, "cheer");
    c.fillStyle = "#ffb4d4"; c.fillRect(this.x - 14, 282, 28, 8);
    c.fillStyle = "#a65b9e"; c.fillRect(this.x - 11, 282, 22, 3);
    c.font = "16px sans-serif";
    for (const a of this.items) c.fillText(a.bad ? "💣" : "🍓", a.x - 8, a.y);
  }
}
