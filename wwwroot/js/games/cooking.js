import { BaseGame } from "./base.js";

const FOODS = ["🍅", "🥕", "🥬", "🍄"];
const BUTTONS = FOODS.map((_, i) => ({ x: 8 + i * 43, y: 272, w: 38, h: 38 }));

// The old version had no ingredient buttons on screen and always asked for the same three foods in
// the same order. Now the recipe is random, gets longer, and you tap real buttons.
export class Cooking extends BaseGame {
  start() {
    super.start();
    this.time = 45; this.dishes = 0; this.flash = 0; this.shake = 0; this.message = "FOLLOW THE RECIPE!";
    this.newRecipe();
  }
  newRecipe() {
    const len = Math.min(5, 3 + Math.floor(this.dishes / 2));
    this.recipe = Array.from({ length: len }, () => FOODS[Math.floor(Math.random() * FOODS.length)]);
    this.step = 0;
  }
  onPointer(e) {
    if (e.type !== "down" || this.over) return;
    const i = BUTTONS.findIndex(b => e.x >= b.x - 2 && e.x <= b.x + b.w + 2 && e.y >= b.y - 6 && e.y <= b.y + b.h + 6);
    if (i < 0) return;
    if (FOODS[i] === this.recipe[this.step]) {
      this.score += 10; this.step++; this.flash = .35; this.audio?.pop?.();
      if (this.step >= this.recipe.length) { this.score += 15; this.dishes++; this.message = "PERFECT DISH!"; this.audio?.coin?.(); this.newRecipe(); }
      else this.message = "GOOD! KEEP GOING";
    } else {
      this.addScore(-3); this.shake = .25; this.message = "WRONG INGREDIENT!"; this.audio?.bounce?.();
    }
  }
  update(dt) { super.update(dt); this.flash = Math.max(0, this.flash - dt); this.shake = Math.max(0, this.shake - dt); }
  render() {
    super.render();
    const c = this.ctx;
    c.fillStyle = "#54315c"; c.fillRect(0, 25, 180, 295);
    c.fillStyle = "#fff0d5"; c.font = "8px monospace"; c.fillText(this.message, 8, 40); c.fillText("ADD IN THIS ORDER:", 8, 58);
    this.recipe.forEach((food, i) => {
      const x = 10 + i * 33, done = i < this.step, current = i === this.step;
      c.fillStyle = current ? "#ffd27a" : "#3d2447"; c.fillRect(x - 3, 64, 30, 30);
      c.font = "20px sans-serif"; c.fillStyle = "#fff"; c.fillText(done ? "✓" : food, x + 1, 87);
    });
    c.fillStyle = "#d58a55"; c.fillRect(10, 190, 160, 14);
    c.fillStyle = "#a45b4d"; c.fillRect(15, 204, 150, 52);
    c.fillStyle = "#a9e4f6"; c.beginPath(); c.ellipse(118, 205, 30, 15, 0, 0, Math.PI * 2); c.fill();
    c.font = "20px sans-serif"; c.fillText("🥣", 106, 212);
    this.drawPet(14 + (this.shake ? Math.sin(performance.now() / 20) * 3 : 0), 190, .78, this.flash ? "eat" : "cheer");
    BUTTONS.forEach((b, i) => {
      c.fillStyle = "#7a4d9b"; c.fillRect(b.x, b.y, b.w, b.h); c.strokeStyle = "#e6c2ff"; c.strokeRect(b.x + .5, b.y + .5, b.w - 1, b.h - 1);
      c.font = "22px sans-serif"; c.fillStyle = "#fff"; c.fillText(FOODS[i], b.x + 8, b.y + 27);
    });
  }
}
