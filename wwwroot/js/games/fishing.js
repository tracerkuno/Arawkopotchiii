import { BaseGame } from "./base.js";

// States: idle -> cast (waiting for a bite) -> bite (tap now!) -> idle.
// The old version compared a float timer with === 0, so after the first missed bite it could never
// recover and every tap was punished as "too early".
export class Fishing extends BaseGame {
  start() {
    super.start();
    this.time = 45; this.state = "idle"; this.wait = 0; this.biteLeft = 0; this.cooldown = 0;
    this.message = "TAP TO CAST YOUR LINE";
  }
  onPointer(e) {
    if (e.type !== "down" || this.over || this.cooldown > 0) return;
    if (this.state === "bite") {
      this.addScore(15); this.state = "idle"; this.cooldown = .7; this.message = "GREAT CATCH!"; this.audio?.coin?.();
    } else if (this.state === "idle") {
      this.state = "cast"; this.wait = 1 + Math.random() * 2.2; this.message = "WAIT FOR A BITE...";
    } else {
      this.addScore(-2); this.state = "idle"; this.cooldown = .5; this.message = "TOO EARLY! CAST AGAIN"; this.audio?.bounce?.();
    }
  }
  update(dt) {
    super.update(dt);
    if (this.over) return;
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.state === "cast") {
      this.wait -= dt;
      if (this.wait <= 0) { this.state = "bite"; this.biteLeft = 1.1; this.message = "BITE! TAP NOW!"; this.audio?.pop?.(); }
    } else if (this.state === "bite") {
      this.biteLeft -= dt;
      if (this.biteLeft <= 0) { this.state = "idle"; this.message = "IT GOT AWAY! CAST AGAIN"; }
    }
  }
  render() {
    super.render();
    const c = this.ctx, now = performance.now(), biting = this.state === "bite";
    c.fillStyle = "#283c70"; c.fillRect(0, 25, 180, 295);
    c.fillStyle = "#5bb6d0"; c.fillRect(0, 160, 180, 160);
    for (let y = 178; y < 310; y += 24) {
      c.strokeStyle = "#a5eaff55"; c.beginPath(); c.moveTo(0, y + Math.sin(now / 400 + y) * 3); c.lineTo(180, y); c.stroke();
    }
    c.fillStyle = "#b27a4b"; c.fillRect(0, 145, 180, 15);
    c.fillStyle = "#f5d8a4"; c.font = "8px monospace"; c.fillText(this.message, 8, 40);
    this.drawPet(15, 205, .88, "cheer");
    if (this.state === "idle") return;                       // no line in the water until you cast
    const bob = biting ? Math.sin(now / 35) * 9 : Math.sin(now / 500) * 1.5;
    c.strokeStyle = "#f9e6c5"; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(72, 222); c.quadraticCurveTo(105, 170, 140, 190); c.lineTo(140, 220 + bob); c.stroke();
    c.fillStyle = "#ff8a9e"; c.beginPath(); c.ellipse(140, 220 + bob, 5, 7, 0, 0, Math.PI * 2); c.fill();
    if (biting) { c.font = "19px sans-serif"; c.fillText("🐟", 126, 205); }
  }
}
