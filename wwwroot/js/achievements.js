// Achievements are derived from the saved pet state, so they need no extra storage.
const scored = p => Object.values(p.highScores || {}).filter(v => v > 0);
const bought = p => (p.ownedItems || []).filter(id => id !== "default").length;

export const achievements = [
  { id: "first-day", icon: "🌱", name: "First Day",      hint: "Adopt Mochi.",                    test: () => true },
  { id: "level-up",  icon: "🔓", name: "Level Up",       hint: "Reach level 2.",                  test: p => p.level >= 2 },
  { id: "level-5",   icon: "⭐", name: "Rising Star",    hint: "Reach level 5.",                  test: p => p.level >= 5 },
  { id: "shopper",   icon: "🛍️", name: "First Purchase", hint: "Buy an accessory.",               test: p => bought(p) >= 1 },
  { id: "fashion",   icon: "👑", name: "Fashionista",    hint: "Own 5 accessories.",              test: p => bought(p) >= 5 },
  { id: "gamer",     icon: "🎮", name: "Player One",     hint: "Finish a mini-game with a score.", test: p => scored(p).length >= 1 },
  { id: "arcade",    icon: "🕹️", name: "Arcade Regular", hint: "Score in 6 different games.",     test: p => scored(p).length >= 6 },
  { id: "century",   icon: "💯", name: "Century",        hint: "Score 100 in one game.",          test: p => scored(p).some(v => v >= 100) },
  { id: "rich",      icon: "🪙", name: "Piggy Bank",     hint: "Hold 500 coins.",                 test: p => p.coins >= 500 },
  { id: "journey",   icon: "🏆", name: "Seven Days",     hint: "Finish the 7-day journey.",       test: p => p.journeys > 0 }
];

export const earnedIds = pet => achievements.filter(a => a.test(pet)).map(a => a.id);
