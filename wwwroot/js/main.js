import { Pet } from "./pet.js";
import { AudioFX } from "./audio.js";
import { foods } from "./food.js";
import { rooms } from "./rooms.js";
import { shopItems } from "./shop.js";
import { achievements, earnedIds } from "./achievements.js";
import { CELL_W, CELL_H, DRAW_W, DRAW_H, bakeFeedingFrames, feedingFrame, measureHeadTops, mouthOnCanvas } from "./sprites.js";
import { Basketball } from "./games/basketball.js";
import { Flappy } from "./games/flappy.js";
import { Catcher } from "./games/catcher.js";
import { Whack } from "./games/whack.js";
import { Memory } from "./games/memory.js";
import { Runner } from "./games/runner.js";
import { Pong } from "./games/pong.js";
import { Simon } from "./games/simon.js";
import { Breaker } from "./games/breaker.js";
import { Cooking } from "./games/cooking.js";
import { Fishing } from "./games/fishing.js";
import { Shooter } from "./games/shooter.js";

const $ = s => document.querySelector(s);

// ---- constants ------------------------------------------------------------------------------
const W = 640, H = 420;                 // room canvas, logical pixels
const MINI_W = 180, MINI_H = 320;       // mini-game canvas, logical pixels
const DAY_LENGTH_SECONDS = 7 * 60;
const EAT_SECONDS = 2.05;
const SCRUB_GOAL = 260;                 // pixels of back-and-forth scrubbing needed to wash Mochi
const STAND = { x: 197, y: 137, scale: 1 };
const BED = { x: 45, y: 190, scale: .72 };
const MOUTH = mouthOnCanvas(STAND.x, STAND.y, STAND.scale);   // where food has to go (measured from the sprite)
const KEY = { player: "arawkopotchi-player-id", save: "pixelpet-save", daily: "pixelpet-daily", awards: "arawkopotchi-awards" };

const hitPet = (x, y) => ((x - 322) / 118) ** 2 + ((y - 262) / 112) ** 2 <= 1;
const hitMouth = (x, y) => Math.hypot(x - MOUTH.x, y - MOUTH.y) < 80;

const gameDefs = [["Hoops", "🏀", Basketball], ["Catch", "🍓", Catcher], ["Breaker", "🧱", Breaker], ["Runner", "🏃", Runner], ["Rhythm", "🎵", Simon], ["Cooking", "🍳", Cooking], ["Fishing", "🎣", Fishing], ["Shooter", "🎯", Shooter], ["Flappy Pet", "🐤", Flappy], ["Whack-a-Mole", "🔨", Whack], ["Memory Match", "🃏", Memory], ["Pixel Pong", "🏓", Pong]];
const featuredDefs = gameDefs.slice(0, 8);

// ---- canvases (sharp on high-DPI screens) ---------------------------------------------------
const canvas = $("#gameCanvas"), ctx = canvas.getContext("2d");
const mini = $("#miniCanvas"), mctx = mini.getContext("2d");
const audio = new AudioFX();
const view = { k: 1, mk: 1 };

// The backing store follows the on-screen size x devicePixelRatio, and all drawing code keeps using
// the logical 640x420 / 180x320 coordinates through a scale transform.
function fit(cv, lw, lh, maxScale) {
  const rect = cv.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const scale = Math.min(maxScale, Math.max(1, (rect.width || lw) * dpr / lw));
  const w = Math.round(lw * scale), h = Math.round(lh * scale);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  return cv.width / lw;
}
function resizeCanvases() { view.k = fit(canvas, W, H, 3); view.mk = fit(mini, MINI_W, MINI_H, 4); }
function toLogical(e, cv, lw, lh) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) * lw / (r.width || lw), y: (e.clientY - r.top) * lh / (r.height || lh) };
}
const overCanvas = e => { const r = canvas.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };

// ---- assets ----------------------------------------------------------------------------------
const sprite = new Image(), roomArt = new Image();
let feedFrames = null;                  // baked in sprites.js: Mochi with ONE mouth, transparent background
let headTops = new Array(16).fill(88);  // per-frame head position, used to place accessories
sprite.addEventListener("load", () => {
  try { feedFrames = bakeFeedingFrames(sprite); headTops = measureHeadTops(sprite); }
  catch (err) { console.warn("Feeding frames unavailable:", err); }
});
sprite.src = "/assets/mochi-sprites.png";
roomArt.src = "/assets/pixelpet-room.png";

// ---- state -------------------------------------------------------------------------------------
let pet = null, room = "living", last = performance.now(), elapsed = 0, frame = 0;
let foodCategory = "fruit", dragFood = null, dragPoint = null, fallingFood = null;
let soapMode = false, soapDone = false, scrubDistance = 0, scrubLast = null, showerOn = false, petDragRewarded = false;
let game = null, gameFrame = 0, gameLast = 0, gameKey = "", gameSaveT = 0;
let refusalTimer = 0, nextBiteAt = 0, snoreTimer = 0, autosaveT = 0, saveTimer = 0;
let announced = null;

let playerId = null;
try { playerId = localStorage.getItem(KEY.player); } catch { /* storage unavailable */ }
if (!playerId) {
  playerId = crypto.randomUUID ? crypto.randomUUID() : `p${Date.now()}${Math.random().toString(36).slice(2)}`;
  try { localStorage.setItem(KEY.player, playerId); } catch { /* ignore */ }
}
const pid = encodeURIComponent(playerId);

async function api(path, options = {}) {
  try {
    const r = await fetch(path, { headers: { "Content-Type": "application/json" }, ...options });
    if (!r.ok) throw new Error("API " + r.status);
    return await r.json();
  } catch { return null; }
}

// ---- saving ------------------------------------------------------------------------------------
// localStorage is written on every call (cheap). The server request is throttled to one per 0.8s so
// tapping Mochi no longer fires a request per tap, and it is flushed when the tab is hidden.
function save(now = false) {
  if (!pet) return;
  const data = pet.toJSON();
  try { localStorage.setItem(KEY.save, JSON.stringify(data)); } catch { /* ignore */ }
  if (now) { clearTimeout(saveTimer); saveTimer = 0; api(`/api/save/${pid}`, { method: "POST", body: JSON.stringify(data) }); }
  else if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = 0; if (pet) api(`/api/save/${pid}`, { method: "POST", body: JSON.stringify(pet.toJSON()) }); }, 800);
}
function flushSave() {
  if (!pet) return;
  clearTimeout(saveTimer); saveTimer = 0;
  const data = pet.toJSON();
  try { localStorage.setItem(KEY.save, JSON.stringify(data)); } catch { /* ignore */ }
  api(`/api/save/${pid}`, { method: "POST", body: JSON.stringify(data), keepalive: true });
}

async function load() {
  const remote = await api(`/api/save/${pid}`);
  let local = null;
  try { local = JSON.parse(localStorage.getItem(KEY.save) || "null"); } catch { /* corrupt local save */ }
  const remoteTime = remote ? Date.parse(remote.savedAt) || 0 : 0;       // the server reports year 0001 when it has no save yet
  const localTime = local ? Date.parse(local.savedAt || local.lastLogin) || 0 : 0;
  const source = local && localTime > remoteTime ? local : (remoteTime > 0 ? remote : (local || remote || {}));
  pet = new Pet(source);
  elapsed = pet.dayElapsedSeconds || 0;

  const stamp = Math.max(localTime, remoteTime);
  const away = stamp > 0 ? pet.catchUp((Date.now() - stamp) / 1000) : null;
  setupAwards();
  renderAll();
  const claimed = await claimDaily(false);
  if (away && !claimed) toast(`Mochi missed you! (${away.minutes} min away)`);
  else if (away && claimed) toast(`Welcome back! Daily reward +50 coins`);
}

async function claimDaily(fromButton) {
  const tz = -new Date().getTimezoneOffset();                    // so "a new day" starts at the player's own midnight
  const today = new Date().toDateString();
  const r = await api(`/api/daily-reward/${pid}?tz=${tz}`, { method: "POST" });
  if (r?.claimed) {
    pet.coins += r.coins; audio.coin(); toast(`Daily reward: +${r.coins} coins!`);
    try { localStorage.setItem(KEY.daily, today); } catch { /* ignore */ }
    renderAll(); save(true); return true;
  }
  if (r) {                                                         // server says: already claimed today
    try { localStorage.setItem(KEY.daily, today); } catch { /* ignore */ }
    if (fromButton) toast("Already claimed today. Come back tomorrow!");
    return false;
  }
  let seen = null;                                                 // server unreachable: fall back to this device
  try { seen = localStorage.getItem(KEY.daily); } catch { /* ignore */ }
  if (seen !== today) {
    try { localStorage.setItem(KEY.daily, today); } catch { /* ignore */ }
    pet.coins += 50; audio.coin(); toast("Daily reward: +50 coins!"); renderAll(); save(); return true;
  }
  if (fromButton) toast("Already claimed today.");
  return false;
}

// ---- small UI helpers -------------------------------------------------------------------------
function toast(s) { const e = $("#toast"); e.textContent = s; e.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("show"), 2300); }
function say(s) { const e = $("#speech"); e.textContent = s; e.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { e.hidden = true; }, 1400); }
function float(s, x = .5, y = .45) {
  const e = document.createElement("span");
  e.className = "float"; e.textContent = s; e.style.left = x * 100 + "%"; e.style.top = y * 100 + "%";
  $("#floatLayer").append(e); setTimeout(() => e.remove(), 1000);
}
const cache = new Map();                          // only touch the DOM when something actually changed
function setHTML(sel, html) { const el = $(sel); if (el && cache.get(el) !== html) { cache.set(el, html); el.innerHTML = html; } }
function setText(sel, text) { const el = $(sel); if (el && cache.get(el) !== text) { cache.set(el, text); el.textContent = text; } }

const MODALS = ["gameModal", "awardsModal", "shopModal", "gamesModal", "foodModal"];
const returnFocus = new Map();
function open(id) {
  const el = $("#" + id);
  if (!el.hidden) return;
  el.hidden = false;
  if (id !== "foodModal") { returnFocus.set(id, document.activeElement); el.querySelector(".close-button")?.focus(); }
}
function close(id) {
  const el = $("#" + id);
  if (el.hidden) return;
  el.hidden = true;
  if (id === "gameModal") closeGame();
  const back = returnFocus.get(id); returnFocus.delete(id);
  if (back?.focus && document.contains(back)) back.focus();
}

// ---- rendering of the dashboard -------------------------------------------------------------
function renderStats() {
  const entries = [["happiness", "💗", "Happiness", pet.happiness], ["hunger", "🍗", "Hunger", pet.hunger], ["energy", "⚡", "Energy", pet.energy], ["hygiene", "✨", "Hygiene", pet.hygiene], ["health", "💖", "Health", pet.health]];
  setHTML("#stats", entries.map(([id, icon, label, v]) => `<div class="stat-card" data-stat="${id}"><div class="stat-top"><span>${icon} ${label}</span><b>${Math.round(v)}%</b></div><div class="bar"><i style="width:${Math.round(v)}%"></i></div></div>`).join(""));
  setHTML("#sideStats", entries.map(([id, icon, label, v]) => `<div class="side-stat"><span>${icon}</span><span>${label}<div class="bar"><i style="width:${Math.round(v)}%"></i></div></span><strong>${Math.round(v)}%</strong></div>`).join(""));
}
function renderAll() {
  if (!pet) return;
  if (!$("#avatar img")) $("#avatar").innerHTML = `<img src="/assets/mochi-sprites.png" alt="Mochi" />`;
  setText("#coins", String(Math.round(pet.coins)));
  setText("#petName", pet.name); setText("#profileName", pet.name.toUpperCase());
  setText("#level", "LV. " + pet.level);
  setText("#xpText", `LV. ${pet.level} · ${pet.xp % 100}/100 XP`);
  $("#xpBar").style.width = (pet.xp % 100) + "%";
  setText("#dayText", `Day ${pet.day} of 7`);
  setHTML("#dayline", Array.from({ length: 7 }, (_, i) => `<i class="day-dot ${i + 1 < pet.day ? "done" : i + 1 === pet.day ? "current" : ""}"></i>`).join(""));
  renderStats();
  const got = new Set(earnedIds(pet));
  const shown = [...achievements].sort((a, b) => got.has(b.id) - got.has(a.id)).slice(0, 4);
  setHTML("#achievements", shown.map(a => `<span class="achievement ${got.has(a.id) ? "" : "locked"}" title="${a.hint}">${got.has(a.id) ? "✓" : "🔒"} ${a.icon} ${a.name}</span>`).join("") +
    `<button class="achievement more" data-open="awardsModal">${got.size}/${achievements.length} · ALL</button>`);
  setText("#highScores", Object.keys(pet.highScores).length ? Object.entries(pet.highScores).map(([k, v]) => `${k}: ${v}`).join(" · ") : "Play a game to set a record.");
  checkAwards();
}
function renderFoods() {
  const cats = ["fruit", "meals", "sweets", "healthy"];
  $("#foodCategories").innerHTML = cats.map(c => `<button data-cat="${c}" class="${foodCategory === c ? "active" : ""}">${c.toUpperCase()}</button>`).join("");
  $("#foodItems").innerHTML = foods.filter(f => f.category === foodCategory).map(f => `<div class="food-item" data-food="${f.name}" tabindex="0" role="button" aria-label="Feed Mochi ${f.name}"><span class="emoji">${f.emoji}</span><small>${f.name}</small></div>`).join("");
}
function renderShop() {
  const items = room === "wardrobe" ? shopItems.filter(i => pet.ownedItems.includes(i.id)) : shopItems;
  $("#shopItems").innerHTML = items.map(i => {
    const owned = pet.ownedItems.includes(i.id), equipped = pet.equippedItems.includes(i.id);
    return `<div class="shop-item"><span class="item-icon">${i.emoji}</span><b>${i.name}</b><small>${owned ? (equipped ? "Equipped" : "Owned") : `🪙 ${i.price}`}</small><button data-item="${i.id}">${owned ? (equipped ? "UNEQUIP" : "EQUIP") : "BUY"}</button></div>`;
  }).join("") || "<p>No accessories yet. Visit the shop!</p>";
}
function renderGames() {
  $("#gameChoices").innerHTML = gameDefs.map(([name, icon]) => `<button class="game-choice" data-game="${name}"><span>${icon}</span><b>${name}</b><small>${pet?.highScores[name] ? "Best: " + pet.highScores[name] : "Play & earn coins"}</small></button>`).join("");
  const featured = $("#featuredGames");
  if (featured) featured.innerHTML = featuredDefs.map(([name, icon], i) => `<button class="featured-game game-art-${i}" data-game="${name}"><span class="featured-art">${icon}<b class="featured-pet" aria-hidden="true"></b></span><strong>${name}</strong></button>`).join("");
}
function renderAwards() {
  const got = new Set(earnedIds(pet));
  $("#awardsGrid").innerHTML = achievements.map(a => `<div class="award ${got.has(a.id) ? "unlocked" : "locked"}"><span class="award-icon">${got.has(a.id) ? a.icon : "🔒"}</span><b>${a.name}</b><small>${a.hint}</small></div>`).join("");
}

// Achievements are announced once; whatever is already unlocked when the game loads stays silent.
function setupAwards() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY.awards) || "null"); } catch { /* ignore */ }
  announced = new Set(Array.isArray(saved) ? saved : earnedIds(pet));
  try { localStorage.setItem(KEY.awards, JSON.stringify([...announced])); } catch { /* ignore */ }
}
function checkAwards() {
  if (!announced) return;
  const fresh = achievements.filter(a => a.test(pet) && !announced.has(a.id));
  if (!fresh.length) return;
  fresh.forEach(a => announced.add(a.id));
  try { localStorage.setItem(KEY.awards, JSON.stringify([...announced])); } catch { /* ignore */ }
  audio.levelUp(); toast(`🏆 Award unlocked: ${fresh[0].icon} ${fresh[0].name}`);
}
function celebrateLevel() { audio.levelUp(); float("⭐", .5, .3); toast(`Level up! Mochi is now LV. ${pet.level}`); }

// ---- rooms and actions ---------------------------------------------------------------------------
function setRoom(r) {
  room = r; soapMode = false;
  document.querySelectorAll("[data-room]").forEach(e => e.classList.toggle("active", e.dataset.room === r));
  $("#roomLabel").textContent = (rooms[r] || rooms.living).label;
  $("#roomHint").textContent = (rooms[r] || rooms.living).hint;
  if (r !== "kitchen") { $("#foodModal").hidden = true; dragFood = null; if (pet) pet.foodNear = false; }   // the tray used to stay open in every room
  renderAll(); drawScene(performance.now());
}
function goRoom(r) {
  setRoom(r);
  if (r === "kitchen") { renderFoods(); open("foodModal"); }
  else if (r === "arcade") { renderGames(); open("gamesModal"); }
  else if (r === "shop" || r === "wardrobe") { renderShop(); open("shopModal"); }
  else if (r === "achievements") { renderAwards(); open("awardsModal"); }
}
function action(a) {
  switch (a) {
    case "feed": goRoom("kitchen"); break;
    case "games": goRoom("arcade"); break;
    case "bath": setRoom("bathroom"); soapDone = false; toast("Tap the sponge, then scrub Mochi!"); break;
    case "sleep": setRoom("bedroom"); toggleSleep(); break;
    case "shop": goRoom("shop"); break;
  }
}
function toggleSleep() {
  pet.sleeping = !pet.sleeping;
  if (pet.sleeping) { dragFood = null; pet.foodNear = false; audio.sleep(); say("Sweet dreams!"); }
  else { pet.energy += 4; audio.wake(); say("Good morning!"); }
  renderAll(); save();
}
function rinse() {
  if (!soapDone) { toast("Scrub Mochi with the sponge first."); return; }
  pet.rinse(); soapDone = false; showerOn = true; setTimeout(() => { showerOn = false; }, 1200);
  audio.water(); audio.sparkle(); float("✨"); say("Sparkly clean!"); renderAll(); save();
}
function finishScrub() {
  soapMode = false; soapDone = true; scrubLast = null; pet.scrub();
  audio.bubbles(); float("🫧"); toast("Squeaky clean! Now tap the shower head to rinse."); renderAll(); save();
}

// ---- feeding ---------------------------------------------------------------------------------------
function feed(food, from) {
  if (pet.sleeping) { toast("Shh... Mochi is sleeping."); audio.refusal(); return false; }
  if (pet.hunger >= 98) {
    pet.refusing = true; refusalTimer = 1.1; pet.foodNear = false; audio.refusal(); toast("Mochi is full!"); return false;
  }
  const leveled = pet.feed(food);
  pet.eatingTimer = EAT_SECONDS; nextBiteAt = 1.55;
  pet.eatingFoodEmoji = food.emoji;
  pet.eatingFoodStart = from ? { x: from.x, y: from.y } : { x: MOUTH.x + 40, y: MOUTH.y - 10 };
  pet.animationMode = "eat"; pet.animationTimer = EAT_SECONDS;
  audio.eatStart(); float("💗", .55, .4); say("Nom nom! Yummy!");
  if (leveled) celebrateLevel();
  renderAll(); save();
  return true;
}
function endDrag() { dragFood = null; dragPoint = null; soapMode = false; scrubLast = null; if (pet) pet.foodNear = false; }

// ---- mini-games -----------------------------------------------------------------------------------
function canPlay() {
  if (pet.sleeping) { toast("Mochi is asleep. Wake Mochi up first."); audio.refusal(); return false; }
  if (pet.energy < 20 || pet.hunger < 20) { toast("Mochi needs food and rest before playing."); audio.refusal(); return false; }
  return true;
}
function payForRound() {   // starting AND retrying a round costs energy and hunger (retry used to be free)
  pet.energy -= 8; pet.hunger -= 3; pet.happiness += 4;
  pet.animationMode = "jump"; pet.animationTimer = .65; audio.gameStart();
}
function onGameOver(rawScore) {
  const name = gameKey, s = Math.max(0, Math.round(rawScore)), reward = Math.max(5, s), best = pet.highScores[name] || 0;
  pet.coins += reward; audio.coin();
  const leveled = pet.addXP(Math.round(s / 2));       // never negative any more
  if (s > best) pet.highScores[name] = s;
  $("#gameHint").textContent = `Game over! Score: ${s}${s > best && best > 0 ? " — new best!" : ""}. You earned ${reward} coins.`;
  if (leveled) celebrateLevel();
  save(true); renderAll();
  if (s > 0) api(`/api/leaderboard/${encodeURIComponent(name)}`, { method: "POST", body: JSON.stringify({ player: pet.name, score: s }) });
}
function launchGame(name) {
  const def = gameDefs.find(x => x[0] === name);
  if (!def || !canPlay()) return;
  closeGame();
  gameKey = name; payForRound();
  game = new def[2](mini, onGameOver, audio);          // the constructor already starts the game
  $("#gameTitle").textContent = name.toUpperCase();
  $("#gameHint").textContent = "Use touch or mouse to play.";
  open("gameModal"); resizeCanvases();
  gameLast = performance.now(); gameSaveT = 0;
  cancelAnimationFrame(gameFrame); gameLoop(gameLast);
  renderAll();
}
function closeGame() {
  cancelAnimationFrame(gameFrame);
  if (game) { game.destroy?.(); game = null; }
}
function gameLoop(now) {
  if (!game || $("#gameModal").hidden) return;
  const dt = Math.min(.05, (now - gameLast) / 1000); gameLast = now;
  if (!game.over) {
    pet.hunger -= dt * .18; pet.energy -= dt * .22;      // active play is tiring
    if (pet.hunger <= 0 || pet.energy <= 0) { toast("Mochi is exhausted!"); game.end(); }
  }
  if (!game.over) game.update(dt);
  mctx.setTransform(view.mk, 0, 0, view.mk, 0, 0);
  game.render(mctx);
  if (game.over) game.renderEndOverlay();
  gameSaveT += dt; if (gameSaveT >= 4) { gameSaveT = 0; renderAll(); save(); }
  gameFrame = requestAnimationFrame(gameLoop);
}
function pointerToGame(e) {
  const p = toLogical(e, mini, MINI_W, MINI_H);
  return { x: p.x, y: p.y, type: e.type === "pointerdown" ? "down" : e.type === "pointerup" ? "up" : "move" };
}
mini.addEventListener("pointerdown", e => { if (game) { try { mini.setPointerCapture(e.pointerId); } catch { /* ignore */ } game.onPointer(pointerToGame(e)); } });
mini.addEventListener("pointermove", e => game?.onPointer(pointerToGame(e)));
mini.addEventListener("pointerup", e => game?.onPointer(pointerToGame(e)));
mini.addEventListener("pointercancel", e => game?.onPointer({ ...pointerToGame(e), type: "up" }));
$("#retryGame").addEventListener("click", () => {
  if (!game || !canPlay()) return;
  payForRound(); game.start();
  $("#gameHint").textContent = "Try to beat your best score!";
  gameLast = performance.now(); gameSaveT = 0;
  cancelAnimationFrame(gameFrame); gameLoop(gameLast); renderAll();
});

// ---- drawing the room -------------------------------------------------------------------------------
function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function pickCell(mood) {
  if (pet.sleeping || mood === "sleepy") return { row: 3, col: 0 };
  if (pet.animationMode === "walk" && pet.animationTimer > 0) return { row: 1, col: Math.floor(pet.anim * 12) % 4 };
  if (pet.animationMode === "jump" && pet.animationTimer > 0) return { row: 3, col: Math.min(3, Math.floor((.7 - pet.animationTimer) * 5)) };
  const blink = pet.anim % 4.6;
  if (blink > 4.42 && blink < 4.56) return { row: 3, col: 0 };
  return { row: 0, col: mood === "happy" ? 1 : mood === "hungry" ? 3 : Math.floor(pet.anim * 5.5) % 4 };
}
function drawPet(x, y, scale, mood) {
  const dw = DRAW_W * scale, dh = DRAW_H * scale;
  if (!sprite.complete || !sprite.naturalWidth) {
    ctx.fillStyle = "#9b68d0"; ctx.beginPath(); ctx.ellipse(x + dw / 2, y + dh * .58, dw * .38, dh * .34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff0f6"; ctx.beginPath(); ctx.ellipse(x + dw / 2, y + dh * .58, dw * .30, dh * .27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#241632"; ctx.fillRect(x + dw * .34, y + dh * .48, 9, 14); ctx.fillRect(x + dw * .60, y + dh * .48, 9, 14);
    return;
  }
  const feeding = !!feedFrames && !pet.sleeping && (pet.eatingTimer > 0 || pet.foodNear);
  const { row, col } = feeding ? { row: 0, col: 0 } : pickCell(mood);
  const shake = pet.refusing ? Math.sin(performance.now() / 35) * 7 : 0;
  const bounce = pet.animationMode === "jump" && pet.animationTimer > 0 ? Math.sin((.7 - pet.animationTimer) / .7 * Math.PI) * -15 : Math.sin(pet.anim * 2.8) * 2.8;
  ctx.save(); ctx.translate(shake, bounce);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.filter = pet.equippedItems.includes("mintfur") ? "hue-rotate(75deg) saturate(.8)" : pet.equippedItems.includes("peachfur") ? "hue-rotate(-28deg) saturate(1.2)" : "none";
  if (feeding) {
    // One transparent sprite with ONE mouth. No overlay, no separate picture: it moves, bobs and recolours with Mochi.
    const f = feedingFrame(pet.eatingTimer > 0 ? EAT_SECONDS - pet.eatingTimer : null, pet.foodNear), fw = feedFrames.width / 4;
    ctx.drawImage(feedFrames, f * fw, 0, fw, feedFrames.height, x, y, dw, dh);
  } else {
    const fw = sprite.naturalWidth / 4, fh = sprite.naturalHeight / 4;
    ctx.drawImage(sprite, col * fw, row * fh, fw, fh, x, y, dw, dh);
  }
  ctx.filter = "none";
  drawAccessories(x, y, dw, dh, row * 4 + col);
  ctx.restore();
}
// Accessories follow the measured head position of the frame being shown, so they no longer float or wobble.
function drawAccessories(x, y, dw, dh, cell) {
  const sx = dw / CELL_W, sy = dh / CELL_H, ht = headTops[cell] ?? 88, X = v => x + v * sx, Y = v => y + v * sy;
  const has = id => pet.equippedItems.includes(id), px = dw / DRAW_W;
  ctx.textAlign = "center"; ctx.textBaseline = "bottom";
  if (has("crown")) { ctx.font = `${Math.round(30 * px)}px sans-serif`; ctx.fillText("👑", X(146), Y(ht + 14)); }
  if (has("pinkbow")) { ctx.font = `${Math.round(24 * px)}px sans-serif`; ctx.fillText("🎀", X(216), Y(ht + 36)); }
  if (has("glasses")) {
    const ey = ht + 75; ctx.strokeStyle = "#ffd76f"; ctx.lineWidth = 3.5 * px;
    ctx.strokeRect(X(101) - 19 * px, Y(ey) - 17 * px, 38 * px, 34 * px); ctx.strokeRect(X(191) - 19 * px, Y(ey) - 17 * px, 38 * px, 34 * px);
    ctx.beginPath(); ctx.moveTo(X(101) + 19 * px, Y(ey) - 6 * px); ctx.lineTo(X(191) - 19 * px, Y(ey) - 6 * px); ctx.stroke();
  }
  if (has("cape")) {            // a short mantle over the shoulders with a gold clasp
    ctx.fillStyle = "#7446b6"; ctx.strokeStyle = "#c49aff"; ctx.lineWidth = 2.5 * px;
    for (const m of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(X(146 + m * 8), Y(ht + 128)); ctx.quadraticCurveTo(X(146 + m * 84), Y(ht + 130), X(146 + m * 80), Y(ht + 190));
      ctx.quadraticCurveTo(X(146 + m * 50), Y(ht + 174), X(146 + m * 22), Y(ht + 178)); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillRect(X(100), Y(ht + 126), 92 * sx, 14 * sy);
    ctx.fillStyle = "#ffd76f"; ctx.beginPath(); ctx.arc(X(146), Y(ht + 138), 5 * px, 0, Math.PI * 2); ctx.fill();
  }
  if (has("scarf")) { ctx.fillStyle = "#e96cae"; ctx.fillRect(X(96), Y(ht + 133), 98 * sx, 12 * sy); ctx.fillRect(X(172), Y(ht + 140), 11 * sx, 34 * sy); }
  if (has("bell")) { ctx.font = `${Math.round(14 * px)}px sans-serif`; ctx.globalAlpha = .55 + .45 * Math.sin(performance.now() / 300); ctx.fillText("✨", X(160), Y(ht + 138)); ctx.globalAlpha = 1; }
  if (pet.dirty) { ctx.font = `${Math.round(20 * px)}px sans-serif`; ctx.fillText("🪰", X(240), Y(ht + 6)); }
  if (pet.sleeping) { ctx.font = `${Math.round(17 * px)}px monospace`; ctx.fillStyle = "#fff"; ctx.fillText("Z z z", X(246), Y(ht + 4)); }
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
}
function drawScene(now) {
  if (!pet) return;
  ctx.setTransform(view.k, 0, 0, view.k, 0, 0);
  const t = now / 1000;
  // The room art is a 1672x941 picture drawn smoothed (the old nearest-neighbour downscale shimmered).
  if (roomArt.complete && roomArt.naturalWidth) { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.drawImage(roomArt, 0, 0, W, H); }
  else { rect(0, 0, W, H, "#3d2458"); rect(0, 290, W, 130, "#8c527f"); }
  const tint = { living: "#3e1c6818", kitchen: "#ff9a4b20", bedroom: "#151d5580", bathroom: "#1b9bc033", arcade: "#5b25a044", shop: "#ff5ba322", wardrobe: "#6b4c9a33", achievements: "#33204b44" }[room] || "#00000000";
  rect(0, 0, W, H, tint);
  if (pet.equippedItems.includes("nightwall")) rect(0, 0, W, H, "#18285a33");
  if (pet.equippedItems.includes("flowerwall")) { for (let i = 0; i < 24; i++) { ctx.fillStyle = "#ffb4e455"; ctx.fillRect((i * 79) % 640, (i * 47) % 260, 5, 5); } }
  if (pet.equippedItems.includes("woodfloor")) rect(0, 280, W, 140, "#9b552533");
  if (pet.equippedItems.includes("starfloor")) { for (let i = 0; i < 22; i++) { ctx.fillStyle = "#fff3c8"; ctx.fillRect((i * 53) % 640, 300 + (i * 17) % 110, 3, 3); } }

  if (room === "bedroom") {
    rect(34, 255, 185, 92, "#6c438f"); rect(34, 247, 185, 22, "#d7a4e8"); rect(45, 267, 164, 66, "#9867c2"); rect(47, 258, 54, 30, "#f4d7f3"); rect(40, 342, 14, 14, "#49315e"); rect(196, 342, 14, 14, "#49315e");
    rect(240, 232, 5, 66, "#d8a35d"); rect(225, 218, 35, 17, pet.sleeping ? "#7760a5" : "#ffcf69");
  }
  if (room === "kitchen") {
    rect(16, 220, 130, 44, "#9a5c58"); rect(12, 212, 140, 13, "#f2b77b");
    for (let i = 0; i < 4; i++) rect(22 + i * 30, 229, 19, 25, ["#d84f69", "#f0c64e", "#6abf84", "#a67bd0"][i]);
  }
  if (room === "bathroom") {
    if (showerOn) {
      for (let i = 0; i < 17; i++) rect(445 + (i * 23) % 105, (t * 170 + i * 31) % 245 + 58, 3, 9, "#8ceaff");
      for (let i = 0; i < 8; i++) { ctx.strokeStyle = "#d8fbff"; ctx.beginPath(); ctx.arc(280 + (i * 37) % 120, 260 + (i * 19) % 75, 3 + (i % 3), 0, Math.PI * 2); ctx.stroke(); }
    }
    rect(72, 268, 55, 33, "#e4a2bd"); rect(68, 260, 64, 12, "#ffe0ef"); rect(81, 275, 37, 18, "#a6e8f4"); ctx.font = "27px sans-serif"; ctx.fillText("🧽", 88, 278);
  }
  if (room === "arcade") { rect(468, 115, 83, 48, "#21173e"); rect(476, 123, 67, 31, "#55cfff"); rect(478, 175, 68, 13, "#ed62c5"); }
  if (room === "shop" || room === "wardrobe") { rect(465, 245, 115, 54, "#a84e9b"); rect(458, 236, 130, 15, "#ffb2dd"); rect(474, 260, 96, 30, "#ffe1f0"); }

  const inBed = pet.sleeping && room === "bedroom", pos = inBed ? BED : STAND;
  if (!inBed) { ctx.fillStyle = "#24133266"; ctx.beginPath(); ctx.ellipse(322, 353, 104, 19, 0, 0, Math.PI * 2); ctx.fill(); }
  drawPet(pos.x, pos.y, pos.scale, pet.moodName);

  if (pet.eatingTimer > 0) {          // the food emoji flies into the mouth, shrinking as it goes
    const progress = Math.min(1, Math.max(0, 1 - pet.eatingTimer / EAT_SECONDS));
    const start = pet.eatingFoodStart || { x: MOUTH.x + 40, y: MOUTH.y - 10 };
    const ease = progress * progress * (3 - 2 * progress), arc = Math.sin(progress * Math.PI) * -13;
    const fx = start.x + (MOUTH.x - start.x) * ease, fy = start.y + (MOUTH.y - start.y) * ease + arc;
    const fade = progress > .88 ? Math.max(0, 1 - (progress - .88) / .12) : 1;
    ctx.save(); ctx.globalAlpha = fade; ctx.translate(fx, fy); ctx.rotate(Math.sin(progress * Math.PI * 2) * .12); ctx.scale(1 - .38 * ease, 1 - .38 * ease);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "30px sans-serif"; ctx.fillText(pet.eatingFoodEmoji || "🍽️", 0, 0); ctx.restore();
    if (pet.eatingTimer < 1.25) { ctx.fillStyle = "#ff9fcf"; ctx.font = "bold 15px sans-serif"; ctx.fillText("♥", MOUTH.x + 72, MOUTH.y - 84); }
  }
  if (dragFood && dragPoint) { ctx.font = "32px sans-serif"; ctx.fillText(dragFood.emoji, dragPoint.x - 16, dragPoint.y + 12); }
  if (fallingFood) { const bounce = Math.abs(Math.sin(fallingFood.t * 15)) * 16; ctx.font = "25px sans-serif"; ctx.fillText(fallingFood.emoji, fallingFood.x - 12, fallingFood.y + bounce); }
  if (soapMode && dragPoint) { ctx.font = "34px sans-serif"; ctx.fillText("🧽", dragPoint.x - 16, dragPoint.y + 12); }
  if (room === "bathroom") {
    const bubbles = soapDone ? 9 : soapMode ? Math.floor(Math.min(1, scrubDistance / SCRUB_GOAL) * 9) : 0;   // they appear as you scrub
    ctx.font = "18px sans-serif"; for (let i = 0; i < bubbles; i++) ctx.fillText("🫧", 245 + (i * 41) % 160, 225 + (i * 29) % 125);
  }
  if (pet.refusing) {
    ctx.fillStyle = "#fff2dc"; ctx.strokeStyle = "#37234d"; ctx.lineWidth = 3; ctx.beginPath(); ctx.rect(400, 122, 106, 42); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#43254f"; ctx.font = "bold 16px monospace"; ctx.fillText("NYAA!", 420, 149);
  }
  if (pet.sleeping) { rect(0, 0, W, H, "#11142b70"); ctx.fillStyle = "#fff2d6"; ctx.font = "bold 23px monospace"; ctx.fillText("Z  z  z", 415, 140); }
  const phase = (elapsed % DAY_LENGTH_SECONDS) / DAY_LENGTH_SECONDS;     // the house dims in the second half of each day
  if (phase > .58) rect(0, 0, W, H, `rgba(13,13,49,${Math.min(.38, (phase - .58) * .9)})`);
}

// ---- the main loop ------------------------------------------------------------------------------------
function nextDay() {
  elapsed = 0; pet.dayElapsedSeconds = 0;
  if (pet.day < 7) { pet.day++; toast(`A new day begins! Day ${pet.day}`); }
  else {                               // the counter used to freeze on day 7 forever
    pet.journeys++; pet.day = 1; pet.coins += 200; audio.levelUp();
    toast("🏆 Seven days together! +200 coins. A new journey begins.");
  }
  renderAll(); save(true);
}
function wakeUp() { pet.sleeping = false; audio.wake(); say("Good morning!"); toast("Mochi woke up fully rested!"); renderAll(); save(); }
function step(dt) {
  pet.tick(dt); elapsed += dt; pet.dayElapsedSeconds = elapsed;
  if (elapsed >= DAY_LENGTH_SECONDS) nextDay();
  if (pet.sleeping) { snoreTimer += dt; if (snoreTimer >= 4.5) { snoreTimer = 0; audio.snore(); } if (pet.energy >= 100) wakeUp(); } else snoreTimer = 0;
  if (pet.eatingTimer > 0) {
    const before = pet.eatingTimer;
    pet.eatingTimer = Math.max(0, pet.eatingTimer - dt);
    if (nextBiteAt > 0 && before > nextBiteAt && pet.eatingTimer <= nextBiteAt) { audio.chomp(); nextBiteAt -= .55; }
    if (pet.eatingTimer === 0) { audio.swallow(); audio.happy(); pet.animationMode = "happy"; pet.animationTimer = .55; }
  }
  if (refusalTimer > 0) { refusalTimer = Math.max(0, refusalTimer - dt); if (refusalTimer === 0) pet.refusing = false; }
  if (fallingFood) { fallingFood.t += dt; if (fallingFood.t > .55) fallingFood = null; }
  if (frame++ % 15 === 0) renderAll();                // ~4 times a second is plenty for the side panels
  autosaveT += dt; if (autosaveT >= 10) { autosaveT = 0; save(); }
}
function loop(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (pet) { step(dt); drawScene(now); }
  requestAnimationFrame(loop);
}

// ---- input --------------------------------------------------------------------------------------------
document.addEventListener("click", e => {
  if (e.target.closest("button")) { audio.init(); audio.click(); }
  const closeBtn = e.target.closest("[data-close]"); if (closeBtn) { close(closeBtn.dataset.close); return; }
  if (e.target.classList?.contains("modal-backdrop") && e.target.id !== "foodModal") { close(e.target.id); return; }
  const opener = e.target.closest("[data-open]"); if (opener && pet) { if (opener.dataset.open === "awardsModal") renderAwards(); open(opener.dataset.open); return; }
  const nav = e.target.closest("[data-room]"); if (nav && pet) { audio.init(); goRoom(nav.dataset.room); return; }
  const act = e.target.closest("[data-action]"); if (act && pet) { audio.init(); action(act.dataset.action); return; }
  const cat = e.target.closest("[data-cat]"); if (cat) { foodCategory = cat.dataset.cat; renderFoods(); return; }
  const item = e.target.closest("[data-item]");
  if (item && pet) {
    const it = shopItems.find(x => x.id === item.dataset.item);
    const equip = () => { if (it.group) pet.equippedItems = pet.equippedItems.filter(id => shopItems.find(s => s.id === id)?.group !== it.group); pet.equippedItems.push(it.id); };
    if (pet.ownedItems.includes(it.id)) { if (pet.equippedItems.includes(it.id)) pet.equippedItems = pet.equippedItems.filter(x => x !== it.id); else equip(); }
    else if (pet.coins >= it.price) { pet.coins -= it.price; pet.ownedItems.push(it.id); equip(); audio.coin(); toast(`Bought ${it.name}!`); }
    else { toast("Not enough coins."); audio.refusal(); }
    renderShop(); renderAll(); save(); return;
  }
  const gm = e.target.closest("[data-game]"); if (gm && pet) { audio.init(); close("gamesModal"); launchGame(gm.dataset.game); }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { const id = MODALS.find(m => !$("#" + m).hidden); if (id) close(id); return; }
  const item = e.target.closest?.(".food-item");        // keyboard feeding: Enter or Space on a snack
  if (item && pet && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); const f = foods.find(x => x.name === item.dataset.food); if (f) feed(f, null); }
});
$("#dailyBtn").addEventListener("click", () => { audio.init(); if (pet) claimDaily(true); });
$("#muteBtn").addEventListener("click", () => { const m = audio.mute(); $("#muteBtn").textContent = m ? "🔇" : "♫"; $("#muteBtn").setAttribute("aria-pressed", String(m)); });
$("#muteBtn").textContent = audio.muted ? "🔇" : "♫"; $("#muteBtn").setAttribute("aria-pressed", String(audio.muted));

$("#foodItems").addEventListener("pointerdown", e => {
  const el = e.target.closest("[data-food]"); if (!el || !pet) return;
  if (pet.sleeping) { toast("Shh... Mochi is sleeping."); return; }
  dragFood = foods.find(x => x.name === el.dataset.food);
  dragPoint = toLogical(e, canvas, W, H);              // start where the finger is (it used to start at the top-left corner)
  audio.init(); audio.pickup();
  try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
});
window.addEventListener("pointermove", e => {
  if (!pet || (!dragFood && !soapMode)) return;
  dragPoint = toLogical(e, canvas, W, H);
  if (dragFood) pet.foodNear = hitMouth(dragPoint.x, dragPoint.y);
  if (soapMode) {
    if (scrubLast && hitPet(dragPoint.x, dragPoint.y)) {
      const before = Math.floor(scrubDistance / 60);
      scrubDistance += Math.hypot(dragPoint.x - scrubLast.x, dragPoint.y - scrubLast.y);
      if (Math.floor(scrubDistance / 60) !== before) audio.pop();
      if (scrubDistance >= SCRUB_GOAL) finishScrub();
    }
    scrubLast = { ...dragPoint };
  }
});
window.addEventListener("pointerup", e => {
  if (!pet || (!dragFood && !soapMode)) return;
  if (dragFood) {
    const p = toLogical(e, canvas, W, H);
    if (overCanvas(e) && hitMouth(p.x, p.y)) feed(dragFood, p);
    else if (overCanvas(e)) { fallingFood = { emoji: dragFood.emoji, x: p.x, y: p.y, t: 0 }; audio.drop(); toast("Mochi missed it! Try again."); }
    else audio.tone(220, .06);
  } else if (soapMode && scrubDistance > 0) toast("Keep scrubbing! Drag back and forth over Mochi.");
  endDrag(); renderAll(); save();
});
window.addEventListener("pointercancel", endDrag);

canvas.addEventListener("pointerdown", e => {
  if (!pet) return;
  audio.init(); petDragRewarded = false;
  const { x, y } = toLogical(e, canvas, W, H);
  if (room === "bedroom" && x > 210 && x < 280 && y > 185 && y < 270) { toggleSleep(); return; }
  if (room === "bathroom" && x > 420 && x < 570 && y < 150) { rinse(); return; }
  if (room === "bathroom" && x > 65 && x < 145 && y > 250 && !pet.sleeping) {
    soapMode = true; soapDone = false; scrubDistance = 0; scrubLast = { x, y }; dragPoint = { x, y };
    toast("Drag the sponge back and forth over Mochi."); return;
  }
  if (!pet.sleeping && hitPet(x, y)) {
    pet.pet(); pet.animationMode = "jump"; pet.animationTimer = .72;
    audio.jump(); audio.giggle(); audio.purr(); if (pet.equippedItems.includes("bell")) audio.chime();
    float("💗", .55, .48); say("Purr!"); renderAll(); save();
  }
});
canvas.addEventListener("pointermove", e => {
  if (!pet || !(e.buttons & 1) || pet.sleeping || soapMode) return;
  const { x, y } = toLogical(e, canvas, W, H);
  if (hitPet(x, y)) {
    pet.animationMode = "walk"; pet.animationTimer = .35;
    if (!petDragRewarded) { pet.pet(); petDragRewarded = true; audio.purr(); float("💗", .52, .46); renderAll(); save(); }
  }
});

// Save when the tab is hidden or closed, so the last seconds of play are never lost.
document.addEventListener("visibilitychange", () => { if (document.hidden) flushSave(); else last = performance.now(); });
window.addEventListener("pagehide", flushSave);

// ---- start ----------------------------------------------------------------------------------------------
resizeCanvases();
if (typeof ResizeObserver !== "undefined") { const ro = new ResizeObserver(resizeCanvases); ro.observe(canvas); ro.observe(mini); }
window.addEventListener("resize", resizeCanvases);
renderFoods(); renderGames();
load().catch(err => { console.error(err); pet = pet || new Pet({}); renderAll(); }).then(() => requestAnimationFrame(loop));

// ---- installable app (PWA) -----------------------------------------------------------------------------
let installPromptEvent = null;
window.addEventListener("beforeinstallprompt", event => { event.preventDefault(); installPromptEvent = event; const b = $("#installBtn"); if (b) b.hidden = false; });
$("#installBtn")?.addEventListener("click", async () => {
  if (!installPromptEvent) return;
  installPromptEvent.prompt(); await installPromptEvent.userChoice; installPromptEvent = null; $("#installBtn").hidden = true;
});
window.addEventListener("appinstalled", () => { const b = $("#installBtn"); if (b) b.hidden = true; toast("Arawkopotchi installed!"); });
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/service-worker.js").catch(err => console.warn("Offline support unavailable:", err)));
}
