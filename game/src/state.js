// Persistent state, seeded RNG, levelling and score maths for Tideledger Angler.
import { BAITS, FISH, QUEST_POOL, RARITIES, WEATHERS } from './data.js';

const SAVE_KEY = 'tideledger-angler-v1';

// Small deterministic RNG (mulberry32) so daily tournaments are reproducible per seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export const rand = (lo, hi) => lo + Math.random() * (hi - lo);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const formatCoins = (n) => n.toLocaleString('en-US') + ' coins';

export function freshState() {
  return {
    coins: 90, xp: 0, level: 1, day: 1, timeIdx: 1, seasonIdx: 0, weatherIdx: 0,
    locationId: 'pond', unlocked: ['pond'],
    rod: 'bamboo', reel: 'handline', line: 'mono6', lure: 'none',
    owned: { rods: ['bamboo'], reels: ['handline'], lines: ['mono6'], lures: ['none'] },
    baitId: 'worm',
    baits: Object.fromEntries(BAITS.map((b) => [b.id, b.id === 'worm' ? 12 : 3])),
    codex: {}, // fishId -> { count, best }
    achievements: [],
    quests: rollQuests(3),
    stats: { casts: 0, catches: 0, perfects: 0, earned: 0, escaped: 0, snapped: 0, bestScore: 0, tourneys: 0 },
    tourneyBest: 0,
    muted: false,
  };
}

export function rollQuests(n, excludeIds = []) {
  const pool = QUEST_POOL.filter((q) => !excludeIds.includes(q.id));
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n).map((q) => ({ id: q.id, progress: 0, species: [] }));
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshState();
    const parsed = JSON.parse(raw);
    const base = freshState();
    const merged = { ...base, ...parsed, stats: { ...base.stats, ...(parsed.stats || {}) },
      owned: { ...base.owned, ...(parsed.owned || {}) }, baits: { ...base.baits, ...(parsed.baits || {}) } };
    if (!Array.isArray(merged.quests) || !merged.quests.length) merged.quests = rollQuests(3);
    return merged;
  } catch { return freshState(); }
}
export function saveState(state) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch { /* private mode: play on */ }
}
export function wipeState() { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } }

export const xpForLevel = (level) => 80 + (level - 1) * 70;
export function addXp(state, amount) {
  state.xp += amount;
  let levelled = false;
  while (state.xp >= xpForLevel(state.level)) { state.xp -= xpForLevel(state.level); state.level++; levelled = true; }
  return levelled;
}

// Score for one landed fish: rarity base + weight curve + hook quality + context bonuses.
export function scoreCatch(fish, weight, hookQuality, ctx) {
  const rarityBase = RARITIES[fish.rarity].score;
  const weightPts = Math.round(Math.pow(weight, 1.25) * 14);
  const hookPts = hookQuality === 'perfect' ? 60 : hookQuality === 'good' ? 25 : 0;
  const contextPts = (ctx.timeMatch ? 30 : 0) + (ctx.weatherMatch ? 30 : 0) + (ctx.baitMatch ? 25 : 0)
    + (ctx.newSpecies ? 80 : 0) + (ctx.personalBest ? 50 : 0);
  const parts = [
    ['Rarity · ' + RARITIES[fish.rarity].name, rarityBase],
    ['Weight · ' + weight.toFixed(2) + ' kg', weightPts],
    ['Hookset · ' + hookQuality.toUpperCase(), hookPts],
    ['Conditions & records', contextPts],
  ];
  return { parts, total: parts.reduce((s, p) => s + p[1], 0) };
}

export function coinValue(fish, weight) {
  return Math.max(2, Math.round(fish.value * (0.3 + weight * 0.28) * (1 + fish.rarity * 0.25)));
}

// Weighted species draw for a cast: location pool, then bait/time/weather/season/depth biases.
export function drawFish(state, depth01, lureRare) {
  const pool = FISH.filter((f) => f.loc === state.locationId);
  const weather = WEATHERS[state.weatherIdx].id;
  const timeName = ['Dawn', 'Morning', 'Midday', 'Afternoon', 'Dusk', 'Night'][state.timeIdx];
  const weights = pool.map((f) => {
    let w = [100, 42, 15, 4.5, 0.9][f.rarity];
    if (f.bait === state.baitId) w *= 2.6;
    if (f.time === timeName) w *= 2.2;
    if (f.weather === weather) w *= 2.0;
    if (weather === 'fog' && f.rarity >= 2) w *= 1.8;
    if (weather === 'storm' && f.maxW >= 10) w *= 1.9;
    if (state.seasonIdx === 3 && f.time === 'Night') w *= 1.4; // winter nights
    if (state.seasonIdx === 1 && f.rarity >= 1) w *= 1.25; // summer feeding
    w *= 0.55 + depth01 * (0.4 + f.rarity * 0.45); // deeper casts reach rarer fish
    w *= 1 + lureRare * f.rarity * 0.55;
    return w;
  });
  let roll = Math.random() * weights.reduce((s, w) => s + w, 0);
  for (let i = 0; i < pool.length; i++) { roll -= weights[i]; if (roll <= 0) return pool[i]; }
  return pool[0];
}

export function rollWeight(fish, depth01) {
  // Skewed toward small fish; deep casts and luck push toward the record end.
  const t = Math.pow(Math.random(), 1.7 - depth01 * 0.7);
  return +(fish.minW + (fish.maxW - fish.minW) * t).toFixed(2);
}
