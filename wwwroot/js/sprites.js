// Sprite helpers for Mochi.
//
// mochi-sprites.png is a 4x4 grid of 317x310 cells:
//   row 0 idle, row 1 walk, row 2 apple pose, row 3 sleep / happy / jump.
//
// The feeding animation needs an open mouth, but the old "mochi-mouth-frames.png" sheet was a fully
// opaque picture (white box included) with a second mouth painted under the real one - that was the
// "extra mouth pop-up". Instead we now bake four feeding frames ONCE at load time from the normal
// transparent idle sprite: the painted mouth is wiped with the face colour and ONE new mouth is
// drawn in its place. There is no overlay: the frames are drawn exactly like any other sprite.

export const CELL_W = 317;            // reference cell size the geometry below was measured on
export const CELL_H = 310;
export const DRAW_W = 250;            // size Mochi is drawn at on the room canvas at scale 1
export const DRAW_H = 244;
export const MOUTH = { x: 146, y: 188 }; // centre of the mouth inside one cell (reference units)

export const FEED = { CLOSED: 0, OPEN_SMALL: 1, OPEN_WIDE: 2, CHEW: 3 };

/** Where Mochi's mouth is on the room canvas when the sprite is drawn at (x, y, scale). */
export function mouthOnCanvas(x, y, scale = 1) {
  return { x: x + (MOUTH.x * DRAW_W * scale) / CELL_W, y: y + (MOUTH.y * DRAW_H * scale) / CELL_H };
}

/**
 * Which feeding frame to show. `elapsed` is seconds since the bite started (null when not eating).
 * Timeline (2.05 s): mouth wide while the food flies in, three chews that line up with the chomp
 * sounds (0.5 s, 1.05 s, 1.6 s), then a closed happy smile.
 */
export function feedingFrame(elapsed, foodNear = false) {
  if (elapsed == null) return foodNear ? FEED.OPEN_WIDE : FEED.CLOSED;
  if (elapsed < 0.45) return FEED.OPEN_WIDE;
  if (elapsed >= 1.85) return FEED.CLOSED;
  const k = ((elapsed - 0.45) % 0.55) / 0.55;
  return k < 0.45 ? FEED.CHEW : FEED.OPEN_SMALL;
}

const defaultCanvas = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
};

/** Returns a canvas strip of 4 transparent frames (see FEED) the size of one sprite cell each. */
export function bakeFeedingFrames(img, makeCanvas = defaultCanvas) {
  const cw = Math.floor(img.naturalWidth / 4), ch = Math.floor(img.naturalHeight / 4);
  const strip = makeCanvas(cw * 4, ch);
  const g = strip.getContext("2d");
  const face = sampleFace(img, cw, ch, makeCanvas);
  for (let f = 0; f < 4; f++) {
    g.save();
    g.beginPath(); g.rect(f * cw, 0, cw, ch); g.clip();
    g.translate(f * cw, 0);
    g.drawImage(img, 0, 0, cw, ch, 0, 0, cw, ch);   // transparent idle sprite (row 0, col 0)
    g.scale(cw / CELL_W, ch / CELL_H);
    wipeMouth(g, face);
    drawMouth(g, f);
    g.restore();
  }
  return strip;
}

// Average colour of the plain fur just around the mouth, so the wipe is invisible.
function sampleFace(img, cw, ch, makeCanvas) {
  const fallback = [253, 238, 246];
  try {
    const c = makeCanvas(cw, ch), g = c.getContext("2d");
    g.drawImage(img, 0, 0, cw, ch, 0, 0, cw, ch);
    const pts = [[114, 190], [178, 190], [146, 207], [118, 203], [174, 203]];
    let r = 0, gr = 0, b = 0, n = 0;
    for (const [px, py] of pts) {
      const d = g.getImageData(Math.round(px * cw / CELL_W), Math.round(py * ch / CELL_H), 1, 1).data;
      if (d[3] > 200) { r += d[0]; gr += d[1]; b += d[2]; n++; }
    }
    return n ? [Math.round(r / n), Math.round(gr / n), Math.round(b / n)] : fallback;
  } catch { return fallback; }          // e.g. a tainted canvas when opened from file://
}

function wipeMouth(g, [r, gr, b]) {
  // Feathered patch of fur colour. The top edge stays crisp at y=171.5 so the nose is untouched.
  const layers = [[3.6, 0.22], [2.4, 0.45], [1.2, 0.75], [0, 1]];
  for (const [grow, alpha] of layers) {
    g.fillStyle = `rgba(${r},${gr},${b},${alpha})`;
    roundedRect(g, 119 - grow, 171.5, 54 + grow * 2, 33 + grow, 8);
    g.fill();
  }
}

function roundedRect(g, x, y, w, h, rad) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + w, y);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.lineTo(x, y);
  g.closePath();
}

const INK = "#2a1a3c", MOUTH_IN = "#e0436f", THROAT = "#5a1b46", TONGUE = "#ff8bb0", PUFF = "#f6b3cb";

function drawMouth(g, frame) {
  g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = INK;
  const cx = MOUTH.x;

  if (frame === FEED.OPEN_SMALL) {
    g.fillStyle = MOUTH_IN; g.lineWidth = 2.8;
    ellipse(g, cx, 189.5, 7.5, 8.5); g.fill(); g.stroke();
    g.fillStyle = TONGUE; ellipse(g, cx, 194.5, 4.6, 3.3); g.fill();
  } else if (frame === FEED.OPEN_WIDE) {
    g.fillStyle = THROAT; g.lineWidth = 3;
    ellipse(g, cx, 192, 12.5, 14.5); g.fill(); g.stroke();
    g.fillStyle = TONGUE; ellipse(g, cx, 200, 8.5, 5.8); g.fill();
  } else if (frame === FEED.CHEW) {
    g.fillStyle = PUFF; g.lineWidth = 2.4;
    ellipse(g, cx, 188, 9.5, 3.8); g.fill(); g.stroke();
  }

  // The cat "w" mouth sits on top of every frame, exactly where the painted one was.
  g.lineWidth = 4.2; g.beginPath();
  g.moveTo(123, 173.5);
  g.quadraticCurveTo(129, 183.5, 138, 181);
  g.quadraticCurveTo(144, 179.5, cx, 175.5);
  g.quadraticCurveTo(148, 179.5, 154, 181);
  g.quadraticCurveTo(163, 183.5, 169, 173.5);
  g.stroke();
}

function ellipse(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }

/**
 * Head-top row of every cell (16 values, row-major, in reference units) measured from the sprite itself.
 * Mochi's head bobs by up to ~15px between frames, so accessories are anchored to this instead of
 * fixed coordinates. Falls back to the idle value if the pixels cannot be read.
 */
export function measureHeadTops(img, makeCanvas = defaultCanvas) {
  const cw = Math.floor(img.naturalWidth / 4), ch = Math.floor(img.naturalHeight / 4);
  const tops = new Array(16).fill(88);
  try {
    const c = makeCanvas(img.naturalWidth, img.naturalHeight), g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    const colX = Math.round(146 * cw / CELL_W);
    for (let i = 0; i < 16; i++) {
      const row = Math.floor(i / 4), col = i % 4;
      const d = g.getImageData(col * cw + colX, row * ch, 1, ch).data;
      for (let y = 0; y < ch; y++) if (d[y * 4 + 3] > 128) { tops[i] = Math.round(y * CELL_H / ch); break; }
    }
  } catch { /* keep fallback */ }
  return tops;
}
