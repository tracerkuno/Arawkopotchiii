import { BaseGame } from "./base.js";

const COLORS = ["#f58baf", "#78d9a8", "#7acbff", "#c39bff"];
const NOTES = [330, 392, 494, 587];
const PAD = i => ({ x: 15 + (i % 2) * 80, y: 65 + Math.floor(i / 2) * 95, w: 65, h: 75 });

// The old version never showed the pattern (the pads never lit up), so it could only be guessed.
export class Simon extends BaseGame {
  start() {
    super.start();
    this.time = 60; this.sequence = []; this.input = []; this.lit = -1; this.phase = "show";
    this.addStep(); this.playSequence(700);
  }
  addStep() { this.sequence.push(Math.floor(Math.random() * 4)); }
  playSequence(delay = 500) {
    this.phase = "show"; this.input = []; this.lit = -1; this.message = "WATCH THE PATTERN";
    const on = Math.max(200, 380 - this.sequence.length * 18), gap = Math.max(150, 260 - this.sequence.length * 10);
    this.sequence.forEach((pad, i) => this.after(delay + i * (on + gap), () => this.flash(pad, on)));
    this.after(delay + this.sequence.length * (on + gap), () => { this.phase = "input"; this.message = "YOUR TURN!"; });
  }
  flash(pad, ms) {
    this.lit = pad;
    this.audio?.tone?.(NOTES[pad], ms / 1000, "sine", .05);
    this.after(ms, () => { if (this.lit === pad) this.lit = -1; });
  }
  update(dt) {
    if (this.over) return;
    if (this.phase === "input") super.update(dt);     // the clock only runs while it is your turn
  }
  onPointer(e) {
    if (e.type !== "down" || this.phase !== "input" || this.over) return;
    const pad = [0, 1, 2, 3].find(i => { const p = PAD(i); return e.x >= p.x - 5 && e.x <= p.x + p.w + 5 && e.y >= p.y - 5 && e.y <= p.y + p.h + 5; });
    if (pad === undefined) return;                    // taps between the pads are ignored
    this.input.push(pad);
    if (pad !== this.sequence[this.input.length - 1]) { this.message = "WRONG PAD!"; this.end(); return; }
    this.flash(pad, 180);
    if (this.input.length === this.sequence.length) {
      this.score += this.sequence.length * 5;
      this.phase = "wait"; this.message = "NICE!";
      this.addStep();
      this.after(550, () => this.playSequence(150));
    }
  }
  render() {
    super.render();
    const c = this.ctx;
    this.drawPet(52, 252, .58, "cheer");
    COLORS.forEach((col, i) => {
      const p = PAD(i), on = this.lit === i;
      c.fillStyle = col; c.globalAlpha = on ? 1 : .55; c.fillRect(p.x, p.y, p.w, p.h); c.globalAlpha = 1;
      if (on) { c.strokeStyle = "#fff"; c.lineWidth = 3; c.strokeRect(p.x + 1.5, p.y + 1.5, p.w - 3, p.h - 3); }
    });
    c.fillStyle = "#fff"; c.font = "8px monospace"; c.textAlign = "center";
    c.fillText(this.message || "", 90, 45); c.fillText(`ROUND ${this.sequence.length}`, 90, 58); c.textAlign = "left";
  }
}
