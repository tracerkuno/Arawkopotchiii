import { BaseGame } from "./base.js";

const FACES = ["🍎", "🍓", "🍩", "🐟", "🌸", "⭐"];
const cardX = i => 12 + (i % 3) * 52, cardY = i => 55 + Math.floor(i / 3) * 58;

export class Memory extends BaseGame {
  start() {
    super.start();
    this.time = 60;
    this.cards = [...FACES, ...FACES];
    for (let i = this.cards.length - 1; i > 0; i--) {              // Fisher-Yates (the old sort() shuffle was biased)
      const j = Math.floor(Math.random() * (i + 1));
      [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
    }
    this.open = []; this.matched = []; this.moves = 0; this.lock = false;
  }
  onPointer(e) {
    if (e.type !== "down" || this.lock || this.over) return;
    const i = this.cards.findIndex((_, k) => e.x >= cardX(k) && e.x <= cardX(k) + 43 && e.y >= cardY(k) && e.y <= cardY(k) + 48);
    if (i < 0 || this.matched.includes(i) || this.open.includes(i)) return;   // taps in the gaps or outside the grid do nothing
    this.open.push(i);
    this.audio?.pop?.();
    if (this.open.length === 2) {
      this.moves++;
      const [a, b] = this.open;
      if (this.cards[a] === this.cards[b]) {
        this.matched.push(a, b); this.score += 10; this.open = [];
        this.audio?.coin?.();
        if (this.matched.length === this.cards.length) { this.score += Math.max(0, Math.round(this.time)); this.end(); }
      } else {
        this.lock = true;
        this.after(650, () => { this.open = []; this.lock = false; });
      }
    }
  }
  render() {
    super.render();
    const c = this.ctx;
    this.drawPet(67, 20, .42, "cheer");
    this.cards.forEach((v, i) => {
      const x = cardX(i), y = cardY(i), shown = this.open.includes(i) || this.matched.includes(i);
      c.fillStyle = this.matched.includes(i) ? "#55765f" : shown ? "#8262a8" : "#51436f";
      c.fillRect(x, y, 43, 48);
      c.strokeStyle = "#c7a9e7"; c.strokeRect(x, y, 43, 48);
      if (shown) { c.font = "20px sans-serif"; c.fillText(v, x + 9, y + 31); }
    });
    c.fillStyle = "#fff"; c.font = "8px monospace"; c.fillText("MOVES " + this.moves, 10, 300);
  }
}
