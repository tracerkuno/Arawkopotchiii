// `group` items are mutually exclusive: equipping one unequips the others in its group.
export const shopItems = [
  { id: "pinkbow",    name: "Pink Bow",          emoji: "🎀", price: 35 },
  { id: "crown",      name: "Tiny Crown",        emoji: "👑", price: 90 },
  { id: "glasses",    name: "Star Glasses",      emoji: "🤓", price: 65 },
  { id: "scarf",      name: "Cozy Scarf",        emoji: "🧣", price: 55 },
  { id: "cape",       name: "Magic Cape",        emoji: "🦸", price: 120 },
  { id: "bell",       name: "Golden Bell",       emoji: "🔔", price: 45 },
  { id: "mintfur",    name: "Mint Mochi",        emoji: "🍃", price: 110, group: "fur" },
  { id: "peachfur",   name: "Peach Mochi",       emoji: "🍑", price: 110, group: "fur" },
  { id: "nightwall",  name: "Moonlit Wallpaper", emoji: "🌙", price: 85,  group: "wall" },
  { id: "flowerwall", name: "Flower Wallpaper",  emoji: "🌸", price: 85,  group: "wall" },
  { id: "starfloor",  name: "Starry Floor",      emoji: "✨", price: 70,  group: "floor" },
  { id: "woodfloor",  name: "Warm Wood Floor",   emoji: "🪵", price: 70,  group: "floor" }
];
