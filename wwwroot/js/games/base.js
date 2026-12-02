// Shared base for every mini-game. Games draw in a fixed 180x320 space; main.js scales the canvas so
// everything (including text) stays sharp on high-DPI screens.
let sharedPetImage = null;
const petSheet = () => {
  if (!sharedPetImage) { sharedPetImage = new Image(); sharedPetImage.src = "/assets/mochi-sprites.png"; }
  return sharedPetImage;
};

export class BaseGame {
  constructor(canvas, done, audio = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.done = done;
    this.audio = audio;
    this.w = 180;
    this.h = 320;
    this.petImage = petSheet();   // one shared image instead of one download per game
    this.timers = new Set();
    this.destroyed = false;
    this.start();
  }

  start() {
    this.clearTimers();
    this.started = true;
    this.over = false;
    this.score = 0;
    this.time = 30;
    this.pointer = { x: 0, y: 0, down: false };
    this.lastSoundScore = 0;
    this.lastScoreSoundAt = 0;
  }

  // setTimeout that is cancelled automatically when the game restarts, ends or is closed.
  after(ms, fn) {
    const id = setTimeout(() => { this.timers.delete(id); if (!this.destroyed && !this.over) fn(); }, ms);
    this.timers.add(id);
    return id;
  }
  clearTimers() { for (const id of this.timers) clearTimeout(id); this.timers.clear(); }
  destroy() { this.destroyed = true; this.clearTimers(); }

  /** Score can go down (bombs, wrong picks) but never below zero. */
  addScore(n) { this.score = Math.max(0, this.score + n); }

  update(dt) {
    if (!this.started || this.over) return;
    this.time = Math.max(0, this.time - dt);
    if (this.score > this.lastSoundScore) {
      const now = performance.now();
      if (now - this.lastScoreSoundAt > 260) { this.audio?.coin?.(); this.lastScoreSoundAt = now; }
    }
    this.lastSoundScore = this.score;     // also follows the score down, so the next gain can chime
    if (this.time <= 0) this.end();
  }

  render() {
    const c = this.ctx;
    c.fillStyle = "#20152f";
    c.fillRect(0, 0, this.w, this.h);
    c.fillStyle = "#fff0d5";
    c.font = "bold 10px monospace";
    c.textAlign = "left";
    c.fillText(`SCORE ${this.score}`, 8, 15);
    c.textAlign = "right";
    c.fillText(`TIME ${Math.ceil(this.time)}`, this.w - 8, 15);
    c.textAlign = "left";
  }

  renderEndOverlay() {
    if (!this.over) return;
    const c = this.ctx, mid = this.w / 2;
    c.fillStyle = "#160d25d9"; c.fillRect(0, 0, this.w, this.h);
    this.drawPet(mid - 34, 83, .95, "cheer");
    c.textAlign = "center";
    c.fillStyle = "#ffd1f1"; c.font = "bold 15px monospace"; c.fillText("GAME OVER", mid, 190);
    c.fillStyle = "#fff0d5"; c.font = "bold 10px monospace"; c.fillText(`FINAL SCORE ${this.score}`, mid, 211);
    c.font = "8px monospace"; c.fillText("PRESS RETRY TO PLAY AGAIN", mid, 232);
    c.textAlign = "left";
  }

  onPointer(e) {
    this.pointer = { x: e.x, y: e.y, down: e.type !== "up" };
    if (e.type === "down") this.audio?.pawTap?.();
  }

  /** Wraps `text` on spaces at `maxChars` characters per line (8px monospace is ~4.8px per char). */
  drawWrapped(text, x, y, maxChars = 32, lineHeight = 9) {
    const words = String(text).split(" "); let line = "", row = 0;
    for (const word of words) {
      if ((line + " " + word).trim().length > maxChars) { this.ctx.fillText(line, x, y + row++ * lineHeight); line = word; }
      else line = (line + " " + word).trim();
    }
    if (line) this.ctx.fillText(line, x, y + row * lineHeight);
  }

  drawPet(x, y, scale = 1, pose = "idle") {
    const c = this.ctx;
    if (this.petImage.complete && this.petImage.naturalWidth) {
      const row = pose === "eat" ? 2 : pose === "jump" ? 3 : pose === "run" ? 1 : 0;
      const col = row === 0 ? Math.floor(performance.now() / 420) % 4 : Math.floor(performance.now() / 150) % 4;
      const frameW = this.petImage.naturalWidth / 4, frameH = this.petImage.naturalHeight / 4;
      c.save();
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";   // 4x downscale: smooth looks cleaner than nearest
      c.drawImage(this.petImage, col * frameW, row * frameH, frameW, frameH, x, y, 76 * scale, 74 * scale);
      c.restore();
    } else {
      c.fillStyle = "#a979df";
      c.beginPath();
      c.ellipse(x + 30 * scale, y + 28 * scale, 27 * scale, 22 * scale, 0, 0, Math.PI * 2);
      c.fill();
    }
  }

  end() {
    if (this.over) return;
    this.over = true;
    this.clearTimers();
    this.score = Math.max(0, Math.round(this.score));
    if (this.score > 0) this.audio?.win?.(); else this.audio?.lose?.();
    this.done?.(this.score);
  }
}
