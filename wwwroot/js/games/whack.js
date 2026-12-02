import { BaseGame } from "./base.js";

export class Whack extends BaseGame {
  start() {
    super.start();
    this.time = 30;
    this.holes = Array.from({ length: 6 }, () => ({ up: false, t: Math.random() * 1.5, gold: false, bomb: false }));
  }
  onPointer(e) {
    if (e.type !== "down" || this.over) return;
    const col = Math.floor(e.x / 60), row = Math.floor((e.y - 80) / 95), i = row * 3 + col;
    if (col < 0 || col > 2 || row < 0 || row > 1) return;
    const h = this.holes[i];
    if (h?.up) { this.addScore(h.bomb ? -8 : h.gold ? 15 : 5); this.audio?.[h.bomb ? "bounce" : "pop"]?.(); h.up = false; h.t = .4 + Math.random() * .6; }
  }
  update(dt) {
    super.update(dt);
    if (this.over) return;
    for (const h of this.holes) {
      h.t -= dt;
      if (h.t <= 0) {
        h.up = !h.up;
        const roll = Math.random();
        h.gold = roll < .12; h.bomb = !h.gold && roll < .24;        // never both at once
        h.t = h.up ? .7 + Math.random() * .7 : Math.random() * .8;
      }
    }
  }
  render() {
    super.render();
    const c = this.ctx;
    this.drawPet(65, 267, .58, "cheer");
    this.holes.forEach((h, i) => {
      const x = 30 + (i % 3) * 60, y = 100 + Math.floor(i / 3) * 95;
      c.fillStyle = "#704b38"; c.beginPath(); c.ellipse(x, y, 22, 10, 0, 0, Math.PI * 2); c.fill();
      if (h.up) { c.font = "25px sans-serif"; c.fillText(h.bomb ? "💣" : h.gold ? "🌟" : "🐾", x - 13, y - 3); }
    });
  }
}
