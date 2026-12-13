// Tideledger Angler — game logic and UI.
// Loop: hold to charge a cast -> watch the bobber -> strike on the bite ->
// fight the fish in the tension zone -> sell or release, complete contracts,
// fill the codex, upgrade tackle, chase legends and the daily tournament.
import {
  ACHIEVEMENTS, BAITS, BEHAVIOR_LABELS, FISH, LINES, LOCATIONS, LURES, QUEST_POOL, RARITIES, REELS, RIVALS, RODS,
  SEASONS, TIMES, WEATHERS, fishById, locById,
} from './data.js';
import { isMuted, setMuted, sfx, startAmbience } from './audio.js';
import {
  addXp, clamp, coinValue, drawFish, hashSeed, loadState, mulberry32, rand, rollQuests,
  rollWeight, saveState, scoreCatch, wipeState, xpForLevel,
} from './state.js';
import { drawScene } from './scene.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const DEMO = Boolean(SHOT);
let S = loadState();
if (S.muted) setMuted(true);

const G = {
  mode: 'idle', // idle | power | cast | wait | bite | reel | catch
  tab: 'waters', paused: false, overlay: null, power: 0, powerDir: 1,
  castT: 0, castFrom: null, castTo: null, depth: 0.5, bobberDip: 0,
  waitT: 0, biteAt: 0, nibbles: [], biteT: 0, pendingFish: null, pendingWeight: 0,
  fish: null, weight: 0, hookQuality: 'good', tension: 30, distance: 60, stamina: 100,
  pattern: 'calm', patternT: 0, snapT: 0, slackT: 0, holding: false, reelClickT: 0,
  lastCatch: null, message: '', tourney: null, lineTarget: null,
};
G.lineTarget = (w, h, waterY) => {
  if (G.mode === 'cast' && G.castFrom && G.castTo) {
    const t = clamp(G.castT, 0, 1);
    return { x: G.castFrom.x + (G.castTo.x - G.castFrom.x) * t,
      y: G.castFrom.y + (G.castTo.y - G.castFrom.y) * t - Math.sin(t * Math.PI) * 150, bobber: true };
  }
  if (['wait', 'bite'].includes(G.mode) && G.castTo) return { x: G.castTo.x, y: G.castTo.y, bobber: true };
  if (G.mode === 'reel' && G.fish) {
    const fx = 250 + (G.distance / 100) * (w - 380);
    const leap = G.pattern === 'leap' ? Math.abs(Math.sin(performance.now() / 260)) * 64 : 0;
    return { x: fx, y: waterY + 30 - leap + Math.sin(performance.now() / 300) * 5,
      fish: G.fish, fishSize: clamp(20 + G.weight * 2.2, 22, 64) };
  }
  if (G.mode === 'idle' || G.mode === 'power') return { x: 318, y: waterY + 14, bobber: true };
  return null;
};

let particles = [];
const shadows = Array.from({ length: 5 }, (_, i) => ({
  x: Math.random(), depth: Math.random(), size: rand(16, 34), dir: i % 2 ? 1 : -1, phase: rand(0, 9),
}));

const app = document.getElementById('app');
app.innerHTML = `
  <header class="hud" id="hud"></header>
  <div class="stage">
    <div class="scene-wrap" id="sceneWrap">
      <canvas id="scene"></canvas>
      <div class="scene-banner" id="banner"></div>
      <div class="fight" id="fight"></div>
      <div class="dock" id="dock"></div>
    </div>
    <aside class="side">
      <nav class="tabs" id="tabs"></nav>
      <div class="pane" id="pane"></div>
    </aside>
  </div>
  <div id="overlayHost"></div>`;
const $ = (id) => document.getElementById(id);
const canvas = $('scene'); const ctx = canvas.getContext('2d');

function save() { if (!DEMO) saveState(S); }
function gear() {
  return {
    rod: RODS.find((r) => r.id === S.rod), reel: REELS.find((r) => r.id === S.reel),
    line: LINES.find((l) => l.id === S.line), lure: LURES.find((l) => l.id === S.lure),
    bait: BAITS.find((b) => b.id === S.baitId),
  };
}
function toast(html) {
  const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = html;
  $('toasts').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .4s'; }, 3400);
  setTimeout(() => el.remove(), 3900);
}
function splash(x, y, n = 22, color = '#dff6ff') {
  for (let i = 0; i < n; i++) particles.push({
    x, y, vx: rand(-90, 90), vy: rand(-190, -40), size: rand(1.6, 4.2), life: rand(0.5, 1), color,
  });
}

/* ---------------- conditions & calendar ---------------- */
function rollWeather() {
  const weights = [38, 26, 18, 10, 8];
  let roll = Math.random() * 100;
  for (let i = 0; i < weights.length; i++) { roll -= weights[i]; if (roll <= 0) { S.weatherIdx = i; return; } }
  S.weatherIdx = 0;
}
function advanceTime(steps = 1, quiet = false) {
  for (let i = 0; i < steps; i++) {
    S.timeIdx++;
    if (S.timeIdx >= TIMES.length) {
      S.timeIdx = 0; S.day++;
      if (S.day % 7 === 1 && S.day > 1) { S.seasonIdx = (S.seasonIdx + 1) % SEASONS.length; if (!quiet) toast(`🍂 A new season begins: <b>${SEASONS[S.seasonIdx]}</b>`); }
      if (!quiet) toast(`🌅 <b>Day ${S.day}</b> dawns over the water.`);
    }
    if (Math.random() < 0.45) rollWeather();
  }
  save(); renderAll();
}

/* ---------------- quests & achievements ---------------- */
function questDef(q) { return QUEST_POOL.find((d) => d.id === q.id); }
function questEvent(metric, amount = 1, extra = null) {
  for (const q of S.quests) {
    const def = questDef(q); if (!def || def.metric !== metric) continue;
    if (metric === 'species' && extra) {
      if (!q.species.includes(extra)) q.species.push(extra);
      q.progress = q.species.length;
    } else q.progress = Math.min(def.goal, q.progress + amount);
  }
}
function checkAchievements() {
  const codexCount = Object.keys(S.codex).length;
  const bestWeight = Math.max(0, ...Object.values(S.codex).map((c) => c.best));
  const maxRarity = Math.max(-1, ...Object.keys(S.codex).map((id) => fishById(id)?.rarity ?? -1));
  const tests = {
    first: S.stats.catches >= 1, ten: S.stats.catches >= 10, fifty: S.stats.catches >= 50,
    hundred: S.stats.catches >= 100, rare1: maxRarity >= 2, epic1: maxRarity >= 3,
    legend1: maxRarity >= 4, big10: bestWeight > 10, big50: bestWeight > 50,
    codex12: codexCount >= 12, codex36: codexCount >= 36, rich: S.coins >= 2000,
    tourney: S.stats.tourneys >= 1, perfect5: S.stats.perfects >= 5,
  };
  for (const a of ACHIEVEMENTS) {
    if (tests[a.id] && !S.achievements.includes(a.id)) {
      S.achievements.push(a.id);
      toast(`${a.icon} Achievement unlocked: <b>${a.name}</b> — ${a.desc}`);
      sfx.quest();
    }
  }
}

/* ---------------- fishing flow ---------------- */
function setMessage(html) { G.message = html; renderDock(); }
function idleHint() {
  const g = gear();
  if ((S.baits[S.baitId] || 0) <= 0) return `Out of <b>${g.bait.name}</b> — buy more in Tackle or switch bait below.`;
  return `Hold <b>CAST</b> (or Space) to charge, release in the golden zone for deep water. Bait: <b>${g.bait.name} ×${S.baits[S.baitId]}</b>`;
}
function press() {
  startAmbience();
  if (G.paused || G.overlay) return;
  if (G.mode === 'idle') {
    if ((S.baits[S.baitId] || 0) <= 0) { sfx.error(); toast('🪱 No bait left — visit the <b>Tackle</b> tab.'); return; }
    G.mode = 'power'; G.power = 0; G.powerDir = 1; G.holding = true; renderDock();
  } else if (G.mode === 'wait') {
    // pulled in early
    G.mode = 'idle'; sfx.escape();
    setMessage('You reel in early — the fish were only nibbling. Cast again when ready.');
    afterCastResolved(false);
  } else if (G.mode === 'bite') {
    hookFish();
  } else if (G.mode === 'reel') {
    G.holding = true;
  }
}
function release() {
  if (G.mode === 'power' && G.holding) { G.holding = false; startCast(); }
  if (G.mode === 'reel') G.holding = false;
}
function startCast() {
  const g = gear();
  S.baits[S.baitId]--; S.stats.casts++; questEvent('cast');
  const sweet = G.power >= 55 && G.power <= 88;
  G.depth = clamp((G.power / 100) * 0.75 + (sweet ? 0.25 : 0), 0.05, 1);
  const wrap = $('sceneWrap').getBoundingClientRect();
  const waterY = wrap.height * 0.62;
  G.castFrom = { x: 300, y: waterY - 150 };
  G.castTo = { x: clamp(330 + (G.power / 100) * (wrap.width - 460) * g.rod.cast * 0.82, 340, wrap.width - 70),
    y: waterY + 18 + G.depth * 46 };
  G.castT = 0; G.mode = 'cast'; sfx.cast();
  if (G.tourney) G.tourney.castsLeft--;
  setMessage(sweet ? '🎯 <b>Perfect cast!</b> Deep water — rarer fish live out there.' : 'The bait sails out… watch the bobber.');
  save(); renderAll();
}
function beginWait() {
  const g = gear();
  const weather = WEATHERS[S.weatherIdx];
  G.pendingFish = drawFish(S, G.depth, g.lure.rare);
  G.pendingWeight = rollWeight(G.pendingFish, G.depth);
  const attract = (G.pendingFish.bait === S.baitId ? 1.5 : 1) * weather.bite;
  G.biteAt = clamp(rand(1.7, 4.6) / attract, 0.9, 6);
  G.waitT = 0;
  G.nibbles = [0.35, 0.62, 0.85].map((f) => G.biteAt * f * rand(0.85, 1.1));
  G.mode = 'wait'; sfx.plop();
  splash(G.castTo.x, G.castTo.y, 16);
  setMessage('…the bobber settles. Small dips are nibbles — strike only on the <b>!</b>');
  renderDock();
}
function hookFish() {
  const elapsed = G.biteT;
  G.hookQuality = elapsed < 0.36 ? 'perfect' : elapsed < 0.8 ? 'good' : 'late';
  if (G.hookQuality === 'perfect') { S.stats.perfects++; questEvent('perfect'); }
  G.fish = G.pendingFish; G.weight = G.pendingWeight;
  const g = gear();
  G.distance = 46 + G.depth * 44;
  G.stamina = clamp(38 + G.weight * 2.6 + G.fish.rarity * 16, 40, 170);
  G.tension = 34; G.snapT = 0; G.slackT = 0; G.pattern = G.fish.behavior; G.patternT = rand(1.2, 2.2);
  G.mode = 'reel'; G.holding = false;
  sfx.hook(G.hookQuality === 'perfect');
  splash(G.castTo.x, G.castTo.y, 30);
  setMessage(`${G.hookQuality === 'perfect' ? '⚡ <b>PERFECT hookset!</b>' : G.hookQuality === 'good' ? '🎣 <b>Hooked!</b>' : '🎣 Late hookset — it barely holds!'} Hold to reel, keep tension in the <b>green zone</b>.`);
  void g; save(); renderAll();
}
function loseFish(kind) {
  if (kind === 'snap') { S.stats.snapped++; sfx.snap(); setMessage('💥 <b>Line snapped!</b> Ease off during surges — or buy stronger line in Tackle.'); }
  else if (kind === 'slack') { S.stats.escaped++; sfx.escape(); setMessage('🌀 <b>It shook the hook</b> on slack line. Keep some tension on at all times.'); }
  else { S.stats.escaped++; sfx.escape(); setMessage('🐟 It spat the bait and vanished. Strike faster on the <b>!</b>'); }
  G.mode = 'idle'; G.fish = null; G.holding = false;
  advanceTime(1, true); save(); renderAll();
  afterCastResolved(false);
}
function landFish() {
  const fish = G.fish; const weight = G.weight;
  const entry = S.codex[fish.id] || { count: 0, best: 0 };
  const newSpecies = entry.count === 0;
  const personalBest = weight > entry.best && !newSpecies;
  entry.count++; entry.best = Math.max(entry.best, weight); S.codex[fish.id] = entry;
  S.stats.catches++;
  const ctxFlags = {
    timeMatch: fish.time === TIMES[S.timeIdx], weatherMatch: fish.weather === WEATHERS[S.weatherIdx].id,
    baitMatch: fish.bait === S.baitId, newSpecies, personalBest,
  };
  const scored = scoreCatch(fish, weight, G.hookQuality, ctxFlags);
  const value = coinValue(fish, weight);
  const xpGain = 8 + fish.rarity * 14 + Math.round(weight * 1.5);
  G.lastCatch = { fish, weight, value, xpGain, scored, newSpecies, personalBest, hookQuality: G.hookQuality };
  S.stats.bestScore = Math.max(S.stats.bestScore, scored.total);
  questEvent('catch'); if (weight > 5) questEvent('heavy5');
  if (fish.rarity >= 2) questEvent('rare'); if (fish.rarity >= 3) questEvent('epic');
  questEvent('species', 1, fish.id);
  if (TIMES[S.timeIdx] === 'Night') questEvent('night');
  if (['rain', 'storm'].includes(WEATHERS[S.weatherIdx].id)) questEvent('wet');
  if (G.tourney) { G.tourney.score += scored.total; G.tourney.catches.push({ name: fish.name, weight, score: scored.total }); }
  G.mode = 'catch'; G.holding = false;
  sfx.catchFish(fish.rarity);
  const wrap = $('sceneWrap').getBoundingClientRect();
  splash(270, wrap.height * 0.62 + 20, 42, RARITIES[fish.rarity].color);
  checkAchievements(); save(); renderAll(); showCatch();
}
function resolveCatch(sell) {
  const c = G.lastCatch; if (!c) return;
  if (sell) {
    S.coins += c.value; S.stats.earned += c.value; questEvent('earn', c.value); sfx.coin();
    toast(`🪙 Sold <b>${c.fish.name}</b> for <b>${c.value} coins</b>.`);
  } else {
    toast(`💙 Released the <b>${c.fish.name}</b> — bonus XP for good karma.`);
  }
  const levelled = addXp(S, c.xpGain + (sell ? 0 : 10));
  if (levelled) { toast(`⬆️ <b>Level ${S.level}!</b> New waters may now be within reach.`); sfx.quest(); }
  G.lastCatch = null; G.fish = null; G.mode = 'idle'; G.overlay = null;
  advanceTime(1, true); checkAchievements(); save(); renderAll();
  afterCastResolved(true);
}
function afterCastResolved() {
  if (G.tourney && G.tourney.castsLeft <= 0 && G.mode === 'idle') finishTourney();
  renderAll();
}

/* ---------------- tournament ---------------- */
function tourneySeed() { return `tideledger-${new Date().toISOString().slice(0, 10)}-day${S.day}`; }
function rivalBoard() {
  const rng = mulberry32(hashSeed(tourneySeed()));
  return RIVALS.map((name) => ({ name, score: Math.round(420 + rng() * 2400) }))
    .sort((a, b) => b.score - a.score);
}
function startTourney() {
  if (G.tourney) return;
  if (G.mode !== 'idle') { toast('Finish your current cast first.'); return; }
  G.tourney = { castsLeft: 10, score: 0, catches: [], rivals: rivalBoard() };
  G.tab = 'tourney';
  toast('🏅 <b>Daily Tournament started!</b> 10 casts, best total score wins. Every cast counts.');
  sfx.quest(); renderAll();
}
function finishTourney() {
  const t = G.tourney; if (!t) return;
  const board = [...t.rivals, { name: 'You', score: t.score, me: true }].sort((a, b) => b.score - a.score);
  const rank = board.findIndex((r) => r.me) + 1;
  const prize = [600, 400, 280, 180, 120, 90, 70, 55, 45, 35, 25][rank - 1] || 25;
  S.coins += prize; S.stats.tourneys++;
  S.tourneyBest = Math.max(S.tourneyBest, t.score);
  G.tourney = null; checkAchievements(); save();
  G.overlay = 'tourneyEnd';
  $('overlayHost').innerHTML = `<div class="overlay"><div class="sheet">
    <div style="font-size:54px">🏅</div><h2>Tournament Result</h2>
    <p class="lede">Seed <b>${tourneySeed()}</b> · ${t.catches.length} fish landed in 10 casts</p>
    <div class="total">${t.score.toLocaleString()} pts — Rank #${rank} of ${board.length}</div>
    <p class="lede">Prize: <b style="color:var(--accent)">${prize} coins</b> · Your best ever: ${S.tourneyBest.toLocaleString()} pts</p>
    <div class="scoreparts">${t.catches.length ? t.catches.map((c) => `<div class="kv"><span>${c.name} · ${c.weight.toFixed(2)} kg</span><b>${c.score} pts</b></div>`).join('') : '<div class="kv"><span>No fish landed</span><b>0 pts</b></div>'}</div>
    <div class="btnrow"><button class="bigbtn" data-act="close-overlay">Collect ${prize} coins</button></div>
  </div></div>`;
  sfx.quest(); renderAll();
}

/* ---------------- rendering: HUD / banner / dock ---------------- */
function renderHud() {
  const weather = WEATHERS[S.weatherIdx];
  $('hud').innerHTML = `
    <div class="logo">🎣 Tideledger <span>Angler</span></div>
    <div class="stat">🪙 <b>${S.coins.toLocaleString()}</b></div>
    <div class="stat xpwrap">Lv <b>${S.level}</b> · ${S.xp}/${xpForLevel(S.level)} XP
      <div class="xpbar"><i style="width:${clamp(S.xp / xpForLevel(S.level) * 100, 0, 100)}%"></i></div></div>
    <div class="stat">📅 Day <b>${S.day}</b> · ${SEASONS[S.seasonIdx]}</div>
    <div class="stat">${stateTimeIcon()} <b>${TIMES[S.timeIdx]}</b></div>
    <div class="stat">${weather.icon} <b>${weather.name}</b></div>
    ${G.tourney ? `<div class="stat">🏅 Tourney <b>${G.tourney.score} pts</b> · ${G.tourney.castsLeft} casts left</div>` : ''}
    <div class="spacer"></div>
    <button class="iconbtn" data-act="help">? Help</button>
    <button class="iconbtn" data-act="mute">${isMuted() ? '🔇 Muted' : '🔊 Sound'}</button>`;
}
function stateTimeIcon() { return ['🌅', '🌤️', '☀️', '🌤️', '🌇', '🌙'][S.timeIdx]; }
function renderBanner() {
  const loc = locById(S.locationId); const weather = WEATHERS[S.weatherIdx];
  const pool = FISH.filter((f) => f.loc === loc.id);
  const known = pool.filter((f) => S.codex[f.id]).length;
  $('banner').innerHTML = `
    <div class="tag">${loc.tag}</div><h1>${loc.name}</h1><p>${loc.desc}</p>
    <div class="condchips">
      <span class="chip">${stateTimeIcon()} ${TIMES[S.timeIdx]}</span>
      <span class="chip">${weather.icon} ${weather.name} — ${weather.note}</span>
      <span class="chip">📖 Species here: ${known}/${pool.length}</span>
    </div>`;
}
function renderDock() {
  const dock = $('dock'); if (!dock) return;
  const labels = {
    idle: '🎣 HOLD TO CAST', power: 'RELEASE TO CAST!', wait: '…wait for the !', bite: '⚡ STRIKE!',
    reel: G.holding ? 'REELING… ease off in the red!' : 'HOLD TO REEL', cast: 'Casting…', catch: '🎉 Landed!',
  };
  const hint = G.mode === 'idle' ? idleHint() : (G.message || idleHint());
  dock.innerHTML = `
    <div class="hint">${hint}</div>
    <div class="powerwrap"><div class="sweet" style="left:55%;width:33%"></div>
      <div class="powerfill" id="powerFill" style="width:${G.mode === 'power' ? G.power : 0}%"></div></div>
    <button class="bigbtn ${G.mode === 'bite' ? 'bite' : ''} ${G.holding ? 'held' : ''}" id="bigBtn"
      ${['cast', 'catch'].includes(G.mode) ? 'disabled' : ''}>${labels[G.mode]}</button>
    <div class="subrow">
      <button class="smallbtn" data-act="cycle-bait" ${G.mode !== 'idle' ? 'disabled' : ''}>🪱 Bait: ${gear().bait.name} ×${S.baits[S.baitId] || 0} ⇄</button>
      <button class="smallbtn" data-act="wait-time" ${G.mode !== 'idle' ? 'disabled' : ''}>⏭ Wait (${TIMES[(S.timeIdx + 1) % TIMES.length]})</button>
      <button class="smallbtn" data-act="sleep" ${G.mode !== 'idle' ? 'disabled' : ''}>🌙 Sleep to dawn</button>
      ${G.tourney ? '' : `<button class="smallbtn" data-act="start-tourney" ${G.mode !== 'idle' ? 'disabled' : ''}>🏅 Daily Tournament (10 casts)</button>`}
    </div>`;
  const btn = $('bigBtn');
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); btn.setPointerCapture?.(e.pointerId); press(); });
  btn.addEventListener('pointerup', (e) => { e.preventDefault(); release(); });
  btn.addEventListener('pointercancel', () => release());
}
function renderFight() {
  const el = $('fight');
  if (G.mode !== 'reel' || !G.fish) { el.className = 'fight'; el.innerHTML = ''; return; }
  el.className = 'fight on';
  const g = gear();
  const zoneLo = 42; const zoneHi = clamp(42 + 26 * g.reel.drag, 55, 88);
  el.innerHTML = `
    <h3><span style="color:${RARITIES[G.fish.rarity].color}">🐟 ${G.fish.name}</span>
      <span class="pattern">${BEHAVIOR_LABELS[G.pattern] || G.pattern} · ${G.weight.toFixed(2)} kg</span></h3>
    <div class="meter"><div class="zone" style="left:${zoneLo}%;width:${zoneHi - zoneLo}%"></div>
      <div class="dangerzone" style="width:${100 - zoneHi - 8}%"></div>
      <div class="needle" id="tensionNeedle" style="left:${clamp(G.tension, 0, 100)}%"></div></div>
    <div class="meterlabels"><span>◀ slack — hook shakes free</span><span>green = reel it in</span><span>red = line snaps ▶</span></div>
    <div class="bars">
      <div>Fish stamina<div class="bar stamina"><i id="staminaBar" style="width:${clamp(G.stamina, 0, 100)}%"></i></div></div>
      <div>Distance to dock<div class="bar dist"><i id="distBar" style="width:${clamp(G.distance, 0, 100)}%"></i></div></div>
    </div>`;
}
function updateFightMeters() {
  const n = $('tensionNeedle'); if (!n) return;
  n.style.left = clamp(G.tension, 0, 100) + '%';
  const s = $('staminaBar'); if (s) s.style.width = clamp(G.stamina, 0, 100) + '%';
  const d = $('distBar'); if (d) d.style.width = clamp(G.distance, 0, 100) + '%';
}

/* ---------------- rendering: sidebar panes ---------------- */
const TABS = [['waters', '🌊 Waters'], ['shop', '🛒 Tackle'], ['quests', '📜 Contracts'], ['codex', '📖 Codex'], ['tourney', '🏅 Tourney']];
function renderTabs() {
  $('tabs').innerHTML = TABS.map(([id, label]) =>
    `<button data-tab="${id}" class="${G.tab === id ? 'on' : ''}">${label}</button>`).join('');
}
function gearCard(kind, item, statsLine) {
  const ownedList = S.owned[kind];
  const owned = ownedList.includes(item.id);
  const equipped = { rods: S.rod, reels: S.reel, lines: S.line, lures: S.lure }[kind] === item.id;
  return `<div class="card ${equipped ? 'sel' : ''}"><h4>${item.name} ${equipped ? '<span class="price">EQUIPPED</span>' : owned ? '' : `<span class="price">${item.price} 🪙</span>`}</h4>
    <p>${item.note}</p><div class="meta">${statsLine}</div>
    <div class="row">${equipped ? '<button class="smallbtn" disabled>Equipped</button>'
      : owned ? `<button class="smallbtn" data-act="equip" data-kind="${kind}" data-id="${item.id}">Equip</button>`
      : `<button class="smallbtn" data-act="buy-gear" data-kind="${kind}" data-id="${item.id}" ${S.coins < item.price ? 'disabled' : ''}>Buy for ${item.price} 🪙</button>`}</div></div>`;
}
function renderPane() {
  const pane = $('pane');
  if (G.tab === 'waters') {
    pane.innerHTML = `<h2>Choose your water</h2><p class="sub">Six waters, each with its own species, moods and legend. Time, season and weather shift what bites — match a fish's favourite bait, time and weather for score bonuses.</p>`
      + LOCATIONS.map((loc) => {
        const unlocked = S.unlocked.includes(loc.id);
        const pool = FISH.filter((f) => f.loc === loc.id);
        const known = pool.filter((f) => S.codex[f.id]).length;
        const canBuy = S.level >= loc.level && S.coins >= loc.cost;
        return `<div class="card ${S.locationId === loc.id ? 'sel' : ''} ${unlocked ? '' : 'locked'}">
          <h4>${unlocked ? '🌊' : '🔒'} ${loc.name} ${S.locationId === loc.id ? '<span class="price">FISHING HERE</span>' : ''}</h4>
          <p>${loc.desc}</p>
          <div class="meta">Species recorded ${known}/${pool.length} · Legend: ${pool.find((f) => f.rarity === 4).name}</div>
          <div class="row">${unlocked
            ? `<button class="smallbtn" data-act="travel" data-id="${loc.id}" ${S.locationId === loc.id || G.mode !== 'idle' ? 'disabled' : ''}>${S.locationId === loc.id ? 'You are here' : 'Travel here'}</button>`
            : `<button class="smallbtn" data-act="unlock" data-id="${loc.id}" ${canBuy ? '' : 'disabled'}>Unlock — Lv ${loc.level} · ${loc.cost} 🪙</button>
               <span class="meta">${S.level < loc.level ? `Reach level ${loc.level}` : S.coins < loc.cost ? `Need ${loc.cost - S.coins} more coins` : ''}</span>`}
          </div></div>`;
      }).join('')
      + `<div class="section-label">Conditions now</div><div class="card">
          <div class="kv"><span>Time</span><b>${TIMES[S.timeIdx]}</b></div>
          <div class="kv"><span>Season</span><b>${SEASONS[S.seasonIdx]} (changes weekly)</b></div>
          <div class="kv"><span>Weather</span><b>${WEATHERS[S.weatherIdx].icon} ${WEATHERS[S.weatherIdx].name}</b></div>
          <p>${WEATHERS[S.weatherIdx].note} Bite rate ×${WEATHERS[S.weatherIdx].bite}.</p></div>`;
  } else if (G.tab === 'shop') {
    pane.innerHTML = `<h2>Tackle shop</h2><p class="sub">Better rods cast deeper, reels widen the green tension zone, stronger line survives surges, and lures draw rarer fish. Balance: <b style="color:var(--accent)">${S.coins} 🪙</b></p>`
      + `<div class="section-label">Bait (consumed per cast)</div>`
      + BAITS.map((b) => `<div class="card ${S.baitId === b.id ? 'sel' : ''}"><h4>🪱 ${b.name} <span class="price">×${S.baits[b.id] || 0}</span></h4>
          <p>${b.note}</p><div class="row">
          <button class="smallbtn" data-act="use-bait" data-id="${b.id}">${S.baitId === b.id ? 'In use' : 'Use this bait'}</button>
          <button class="smallbtn" data-act="buy-bait" data-id="${b.id}" data-n="5" ${S.coins < b.price * 5 ? 'disabled' : ''}>Buy 5 · ${b.price * 5} 🪙</button>
          <button class="smallbtn" data-act="buy-bait" data-id="${b.id}" data-n="20" ${S.coins < b.price * 20 ? 'disabled' : ''}>Buy 20 · ${b.price * 20} 🪙</button>
          </div></div>`).join('')
      + `<div class="section-label">Rods — cast depth &amp; power</div>`
      + RODS.map((r) => gearCard('rods', r, `Power ×${r.power} · Cast ×${r.cast}`)).join('')
      + `<div class="section-label">Reels — retrieve &amp; drag (green zone)</div>`
      + REELS.map((r) => gearCard('reels', r, `Retrieve ×${r.reel} · Drag ×${r.drag}`)).join('')
      + `<div class="section-label">Line — snap resistance</div>`
      + LINES.map((l) => gearCard('lines', l, `Strength ×${l.strength}`)).join('')
      + `<div class="section-label">Lures — rare-fish attraction</div>`
      + LURES.map((l) => gearCard('lures', l, `Rare attraction +${l.rare}`)).join('');
  } else if (G.tab === 'quests') {
    pane.innerHTML = `<h2>Contracts</h2><p class="sub">Three standing contracts from the harbourmaster. Claim a finished one and a fresh contract replaces it.</p>`
      + S.quests.map((q, i) => {
        const def = questDef(q); const done = q.progress >= def.goal;
        return `<div class="card ${done ? 'sel' : ''}"><h4>📜 ${def.name} <span class="price">${def.reward} 🪙</span></h4>
          <p>${def.desc}</p>
          <div class="progress"><i style="width:${clamp(q.progress / def.goal * 100, 0, 100)}%"></i></div>
          <div class="row"><span class="meta">${Math.min(q.progress, def.goal)} / ${def.goal}</span>
          ${done ? `<button class="smallbtn" data-act="claim-quest" data-i="${i}">Claim ${def.reward} 🪙</button>` : ''}</div></div>`;
      }).join('')
      + `<div class="section-label">Achievements · ${S.achievements.length}/${ACHIEVEMENTS.length}</div>`
      + ACHIEVEMENTS.map((a) => `<div class="card ${S.achievements.includes(a.id) ? 'sel' : 'locked'}">
          <h4>${a.icon} ${a.name} ${S.achievements.includes(a.id) ? '<span class="price">✓</span>' : ''}</h4><p>${a.desc}</p></div>`).join('');
  } else if (G.tab === 'codex') {
    const known = Object.keys(S.codex).length;
    pane.innerHTML = `<h2>Species codex · ${known}/${FISH.length}</h2><p class="sub">Every species you land is recorded with its best weight. Hints show each fish's favourite bait, time and weather.</p>`
      + LOCATIONS.map((loc) => `<div class="section-label">${loc.name}</div><div class="grid2">`
        + FISH.filter((f) => f.loc === loc.id).map((f) => {
          const e = S.codex[f.id];
          return e ? `<div class="card fishcard"><div class="sil" style="color:${f.color}">🐟</div>
              <h4>${f.name}</h4><div class="rarity" style="color:${RARITIES[f.rarity].color}">${RARITIES[f.rarity].name}</div>
              <p>${f.desc}</p><div class="meta">Caught ×${e.count} · Best ${e.best.toFixed(2)} kg<br>
              Loves ${BAITS.find((b) => b.id === f.bait).name} · ${f.time} · ${f.weather}</div></div>`
            : `<div class="card fishcard unknown"><div class="sil">❔</div><h4>Undiscovered</h4>
              <div class="rarity" style="color:${RARITIES[f.rarity].color}">${RARITIES[f.rarity].name}</div>
              <p>Hint: active at ${f.time}, in ${f.weather} weather. Fights with a ${f.behavior} pattern.</p></div>`;
        }).join('') + `</div>`).join('');
  } else if (G.tab === 'tourney') {
    const rivals = G.tourney ? G.tourney.rivals : rivalBoard();
    const board = [...rivals, { name: 'You', score: G.tourney ? G.tourney.score : 0, me: true }]
      .sort((a, b) => b.score - a.score);
    pane.innerHTML = `<h2>Daily tournament</h2><p class="sub">Seed <b>${tourneySeed()}</b> — the same rivals for everyone today. 10 casts; rarity, weight, hookset and conditions all score. Top prize 600 🪙.</p>`
      + (G.tourney
        ? `<div class="card sel"><h4>🏅 In progress</h4><div class="kv"><span>Your score</span><b>${G.tourney.score} pts</b></div>
           <div class="kv"><span>Casts left</span><b>${G.tourney.castsLeft}</b></div>
           <div class="kv"><span>Fish landed</span><b>${G.tourney.catches.length}</b></div></div>`
        : `<div class="card"><h4>🏅 Enter today's tournament</h4><p>Free entry. Your next 10 casts are scored against today's seeded rivals.</p>
           <div class="row"><button class="smallbtn" data-act="start-tourney" ${G.mode !== 'idle' ? 'disabled' : ''}>Start — 10 casts</button></div></div>`)
      + `<div class="section-label">Leaderboard (seeded rivals)</div><div class="card"><table class="board">
          <tr><th>#</th><th>Angler</th><th>Score</th></tr>
          ${board.map((r, i) => `<tr class="${r.me ? 'me' : ''}"><td>${i + 1}</td><td>${r.name}</td><td>${r.score.toLocaleString()}</td></tr>`).join('')}
        </table></div>`
      + `<div class="section-label">Your ledger</div><div class="card">
          <div class="kv"><span>Fish caught</span><b>${S.stats.catches}</b></div>
          <div class="kv"><span>Casts made</span><b>${S.stats.casts}</b></div>
          <div class="kv"><span>Perfect hooksets</span><b>${S.stats.perfects}</b></div>
          <div class="kv"><span>Best single-fish score</span><b>${S.stats.bestScore} pts</b></div>
          <div class="kv"><span>Best tournament</span><b>${S.tourneyBest.toLocaleString()} pts</b></div>
          <div class="kv"><span>Coins earned fishing</span><b>${S.stats.earned} 🪙</b></div>
          <div class="kv"><span>Escaped / snapped</span><b>${S.stats.escaped} / ${S.stats.snapped}</b></div>
          <div class="row"><button class="smallbtn" data-act="reset-save">Reset saved game</button></div></div>`;
  }
}
function renderAll() { renderHud(); renderBanner(); renderDock(); renderFight(); renderTabs(); renderPane(); }

/* ---------------- overlays ---------------- */
function showCatch() {
  const c = G.lastCatch; if (!c) return;
  G.overlay = 'catch';
  const r = RARITIES[c.fish.rarity];
  $('overlayHost').innerHTML = `<div class="overlay"><div class="sheet">
    ${c.newSpecies ? '<span class="newbadge">NEW SPECIES!</span>' : c.personalBest ? '<span class="newbadge">PERSONAL BEST!</span>' : ''}
    <div class="fishbig" style="color:${c.fish.color}">🐟</div>
    <div class="rarity" style="color:${r.color};font-size:14px">${r.name} · ${locById(c.fish.loc).name}</div>
    <h2>${c.fish.name}</h2>
    <p class="lede"><b style="color:var(--ink)">${c.weight.toFixed(2)} kg</b> · ${c.fish.desc}</p>
    <div class="scoreparts">${c.scored.parts.map(([label, pts]) => `<div class="kv"><span>${label}</span><b>+${pts}</b></div>`).join('')}</div>
    <div class="total">${c.scored.total} pts</div>
    <p class="lede">Market value <b style="color:var(--accent)">${c.value} coins</b> · +${c.xpGain} XP${G.tourney ? ` · Tournament: ${G.tourney.score} pts, ${G.tourney.castsLeft} casts left` : ''}</p>
    <div class="btnrow">
      <button class="bigbtn" data-act="sell-catch">Sell for ${c.value} 🪙</button>
      <button class="smallbtn" data-act="release-catch" style="font-size:16px;padding:12px 22px">Release (+10 bonus XP)</button>
    </div></div></div>`;
}
function showHelp() {
  G.overlay = 'help'; G.paused = true;
  $('overlayHost').innerHTML = `<div class="overlay"><div class="sheet">
    <h2>🎣 How to fish</h2>
    <ul class="howto">
      <li><b>Cast:</b> hold the button (or Space) to charge power, release in the <b>golden zone</b> for deep water where rarer fish live.</li>
      <li><b>Strike:</b> small dips are nibbles. When the <b>!</b> appears, press fast — under 0.36s is a PERFECT hookset worth bonus points.</li>
      <li><b>Fight:</b> hold to reel, release to ease off. Keep the needle in the <b>green zone</b>: too far right snaps the line, too far left lets it shake free. Each species fights with its own pattern — surges, dives, shakes, leaps.</li>
      <li><b>Conditions matter:</b> fish favour a bait, time of day and weather. Match them for faster bites, rarer species and score bonuses. Rain feeds, fog hides legends, storms bring monsters.</li>
      <li><b>Progress:</b> sell fish for coins, buy tackle and new waters, complete contracts, fill the 36-species codex, and enter the free daily tournament (10 casts vs seeded rivals).</li>
      <li><b>Keys:</b> Space cast/strike/reel · 1–5 tabs · H help · M mute · P pause. Touch works too — just hold the big button.</li>
    </ul>
    <div class="btnrow"><button class="bigbtn" data-act="close-overlay">Back to the water</button></div>
  </div></div>`;
}
function closeOverlay() {
  G.overlay = null; G.paused = false; $('overlayHost').innerHTML = ''; renderAll();
}

/* ---------------- actions ---------------- */
document.addEventListener('click', (e) => {
  const tabBtn = e.target.closest('[data-tab]');
  if (tabBtn) { G.tab = tabBtn.dataset.tab; sfx.ui(); renderTabs(); renderPane(); return; }
  const btn = e.target.closest('[data-act]'); if (!btn || btn.disabled) return;
  const act = btn.dataset.act;
  startAmbience();
  if (act === 'help') showHelp();
  else if (act === 'close-overlay') closeOverlay();
  else if (act === 'mute') { setMuted(!isMuted()); S.muted = isMuted(); save(); renderHud(); }
  else if (act === 'sell-catch') { $('overlayHost').innerHTML = ''; resolveCatch(true); }
  else if (act === 'release-catch') { $('overlayHost').innerHTML = ''; resolveCatch(false); }
  else if (act === 'start-tourney') startTourney();
  else if (act === 'cycle-bait') {
    const idx = BAITS.findIndex((b) => b.id === S.baitId);
    for (let i = 1; i <= BAITS.length; i++) {
      const next = BAITS[(idx + i) % BAITS.length];
      if ((S.baits[next.id] || 0) > 0) { S.baitId = next.id; break; }
    }
    sfx.ui(); save(); renderAll();
  } else if (act === 'use-bait') { S.baitId = btn.dataset.id; sfx.ui(); save(); renderAll(); }
  else if (act === 'wait-time') { advanceTime(1); toast(`⏭ Time passes… now <b>${TIMES[S.timeIdx]}</b>, ${WEATHERS[S.weatherIdx].name.toLowerCase()}.`); }
  else if (act === 'sleep') {
    const steps = (TIMES.length - S.timeIdx) % TIMES.length || TIMES.length;
    advanceTime(steps); toast(`🌅 You sleep under the stars. <b>Day ${S.day}</b>, ${SEASONS[S.seasonIdx]}.`);
  } else if (act === 'travel') {
    S.locationId = btn.dataset.id; sfx.plop(); save();
    toast(`🌊 You travel to <b>${locById(S.locationId).name}</b>.`);
    renderAll();
  } else if (act === 'unlock') {
    const loc = locById(btn.dataset.id);
    if (S.level >= loc.level && S.coins >= loc.cost) {
      S.coins -= loc.cost; S.unlocked.push(loc.id); S.locationId = loc.id; sfx.buy();
      toast(`🔓 <b>${loc.name}</b> unlocked! New species await.`);
      save(); renderAll();
    }
  } else if (act === 'buy-bait') {
    const bait = BAITS.find((b) => b.id === btn.dataset.id); const n = Number(btn.dataset.n);
    if (S.coins >= bait.price * n) {
      S.coins -= bait.price * n; S.baits[bait.id] = (S.baits[bait.id] || 0) + n; sfx.buy();
      toast(`🪱 Bought <b>${n}× ${bait.name}</b>.`); save(); renderAll();
    }
  } else if (act === 'buy-gear' || act === 'equip') {
    const kind = btn.dataset.kind; const id = btn.dataset.id;
    const catalog = { rods: RODS, reels: REELS, lines: LINES, lures: LURES }[kind];
    const item = catalog.find((i) => i.id === id);
    if (act === 'buy-gear') {
      if (S.coins < item.price) return;
      S.coins -= item.price; S.owned[kind].push(id); sfx.buy();
      toast(`🛒 Bought <b>${item.name}</b> — equipped!`);
    } else sfx.ui();
    if (kind === 'rods') S.rod = id; else if (kind === 'reels') S.reel = id;
    else if (kind === 'lines') S.line = id; else S.lure = id;
    checkAchievements(); save(); renderAll();
  } else if (act === 'claim-quest') {
    const i = Number(btn.dataset.i); const q = S.quests[i]; const def = questDef(q);
    if (q && q.progress >= def.goal) {
      S.coins += def.reward; sfx.coin();
      toast(`📜 Contract complete: <b>${def.name}</b> +${def.reward} 🪙`);
      S.quests[i] = rollQuests(1, S.quests.map((x) => x.id))[0] || { id: def.id, progress: 0, species: [] };
      checkAchievements(); save(); renderAll();
    }
  } else if (act === 'reset-save') {
    if (confirm('Reset your saved game? Coins, codex and tackle will be lost.')) {
      wipeState(); S = loadState(); G.tourney = null; G.mode = 'idle'; G.overlay = null;
      $('overlayHost').innerHTML = ''; toast('🗑️ Save reset — a fresh ledger begins.'); renderAll();
    }
  }
});
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) press(); }
  else if (e.key >= '1' && e.key <= '5') { G.tab = TABS[Number(e.key) - 1][0]; renderTabs(); renderPane(); }
  else if (e.key === 'h' || e.key === 'H') { if (G.overlay === 'help') closeOverlay(); else showHelp(); }
  else if (e.key === 'm' || e.key === 'M') { setMuted(!isMuted()); S.muted = isMuted(); save(); renderHud(); }
  else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    if (G.overlay) closeOverlay();
    else { G.paused = !G.paused; toast(G.paused ? '⏸ Paused — press P to resume.' : '▶ Resumed.'); }
  }
});
document.addEventListener('keyup', (e) => { if (e.code === 'Space') { e.preventDefault(); release(); } });

/* ---------------- simulation loop ---------------- */
function resize() {
  const wrap = $('sceneWrap').getBoundingClientRect();
  canvas.width = Math.max(320, Math.floor(wrap.width));
  canvas.height = Math.max(320, Math.floor(wrap.height));
}
window.addEventListener('resize', resize);

let lastTs = performance.now(); let sceneT = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000); lastTs = ts;
  if (!G.paused) { sceneT += dt; update(dt); }
  drawScene(ctx, canvas.width, canvas.height, { state: S, game: G, t: sceneT, particles, shadows });
  requestAnimationFrame(frame);
}
function update(dt) {
  // particles & shadows always drift
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; p.life -= dt * 1.1; }
  particles = particles.filter((p) => p.life > 0);
  for (const s of shadows) {
    s.x += s.dir * dt * 0.016;
    if (s.x > 1.08) { s.x = -0.08; s.depth = Math.random(); }
    if (s.x < -0.08) { s.x = 1.08; s.depth = Math.random(); }
  }
  if (G.mode === 'power') {
    G.power += G.powerDir * dt * 95;
    if (G.power >= 100) { G.power = 100; G.powerDir = -1; }
    if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
    const fill = $('powerFill'); if (fill) fill.style.width = G.power + '%';
  } else if (G.mode === 'cast') {
    G.castT += dt / 0.75;
    if (G.castT >= 1) beginWait();
  } else if (G.mode === 'wait') {
    G.waitT += dt;
    G.bobberDip = Math.sin(sceneT * 3.2) * 2;
    while (G.nibbles.length && G.waitT >= G.nibbles[0]) {
      G.nibbles.shift(); G.bobberDip = 7; sfx.nibble();
      if (G.castTo) splash(G.castTo.x, G.castTo.y, 5);
      setTimeout(() => { if (G.mode === 'wait') G.bobberDip = 0; }, 180);
    }
    if (G.waitT >= G.biteAt) {
      G.mode = 'bite'; G.biteT = 0; G.bobberDip = 12; sfx.bite();
      if (G.castTo) splash(G.castTo.x, G.castTo.y, 26);
      setMessage('⚡ <b>BITE!</b> Strike now — the faster, the better the hookset!');
      renderDock();
    }
  } else if (G.mode === 'bite') {
    G.biteT += dt; G.bobberDip = 10 + Math.sin(sceneT * 16) * 3;
    if (G.biteT > 1.15) { G.bobberDip = 0; loseFish('missed'); }
  } else if (G.mode === 'reel' && G.fish) {
    updateReel(dt);
  }
}
const PATTERN_FORCE = { calm: 4, dart: 13, surge: 20, dive: 16, shake: 11, leap: 17 };
function updateReel(dt) {
  const g = gear();
  G.patternT -= dt;
  if (G.patternT <= 0) {
    // Fish cycles between its signature pattern and brief calm windows.
    G.pattern = G.pattern === 'calm' ? G.fish.behavior : 'calm';
    G.patternT = G.pattern === 'calm' ? rand(0.9, 1.7) : rand(1.3, 2.4);
    renderFight();
  }
  const tired = clamp(G.stamina / 60, 0.25, 1);
  const fishPull = (PATTERN_FORCE[G.pattern] || 6) * tired * (0.7 + G.weight / 22) / g.rod.power;
  const wobble = G.pattern === 'shake' ? Math.sin(sceneT * 13) * 26 : G.pattern === 'dart' ? Math.sin(sceneT * 6) * 14 : 0;
  if (G.holding) {
    G.tension += (34 + fishPull + wobble) * dt / g.reel.drag;
    G.reelClickT -= dt;
    if (G.reelClickT <= 0) { sfx.reel(); G.reelClickT = 0.09; }
  } else {
    G.tension += (fishPull * 0.55 - 30 + wobble * 0.5) * dt;
  }
  G.tension = clamp(G.tension, 0, 112);
  const zoneLo = 42; const zoneHi = clamp(42 + 26 * g.reel.drag, 55, 88);
  const inZone = G.tension >= zoneLo && G.tension <= zoneHi;
  if (G.holding && inZone) {
    G.distance -= dt * 18 * g.reel.reel * (1.15 - clamp(G.weight / 60, 0, 0.55));
    G.stamina -= dt * (7 + G.tension / 9);
  } else if (G.holding && G.tension > zoneHi) {
    G.distance -= dt * 5 * g.reel.reel;
    G.stamina -= dt * 4;
    if (Math.random() < dt * 3) sfx.strain();
  } else {
    G.stamina -= dt * 1.6;
    if (G.pattern === 'surge' || G.pattern === 'leap') G.distance += dt * 3.2 * tired;
  }
  G.stamina = Math.max(0, G.stamina);
  G.distance = clamp(G.distance, 0, 110);
  const snapLimit = 96 + g.line.strength * 4;
  if (G.tension >= snapLimit) { G.snapT += dt; if (G.snapT > 0.65) { loseFish('snap'); return; } }
  else G.snapT = Math.max(0, G.snapT - dt * 2);
  if (G.tension <= 5) { G.slackT += dt; if (G.slackT > 2.4) { loseFish('slack'); return; } }
  else G.slackT = Math.max(0, G.slackT - dt * 2);
  if (Math.random() < dt * (G.pattern === 'leap' ? 6 : 1.6)) {
    const wrap = $('sceneWrap').getBoundingClientRect();
    splash(250 + (G.distance / 100) * (wrap.width - 380), wrap.height * 0.62 + 26, 12);
  }
  updateFightMeters();
  const btn = $('bigBtn');
  if (btn) btn.textContent = G.holding ? (G.tension > zoneHi ? '⚠️ EASE OFF — LINE STRAINING!' : 'REELING…') : 'HOLD TO REEL';
  if (G.distance <= 0) landFish();
}

/* ---------------- screenshot demo states ---------------- */
function seedDemo() {
  S = loadState();
  S.coins = 2450; S.level = 9; S.xp = 240; S.day = 18; S.seasonIdx = 1;
  S.unlocked = ['pond', 'river', 'cove', 'alpine', 'delta'];
  S.rod = 'surf'; S.reel = 'leverdrag'; S.line = 'braid80'; S.lure = 'popper';
  S.owned = { rods: ['bamboo', 'fibreglass', 'carbon', 'surf'], reels: ['handline', 'spinning', 'baitcaster', 'leverdrag'],
    lines: ['mono6', 'mono12', 'braid30', 'braid80'], lures: ['none', 'spinner', 'spoon', 'popper'] };
  S.baits = { worm: 24, corn: 14, fly: 11, minnow: 16, shrimp: 13, crab: 9, stink: 8 };
  const caught = ['bluegill', 'perch', 'carp', 'catfish', 'koi', 'dace', 'rainbow', 'brown', 'grayling', 'salmon',
    'damsel', 'snapper', 'grouper', 'mahi', 'whitefish', 'char', 'pike', 'burbot', 'mullet', 'snook', 'redfish'];
  caught.forEach((id, i) => { const f = fishById(id); S.codex[id] = { count: 2 + (i % 5), best: +(f.minW + (f.maxW - f.minW) * 0.68).toFixed(2) }; });
  S.stats = { casts: 148, catches: 86, perfects: 19, earned: 5240, escaped: 9, snapped: 4, bestScore: 812, tourneys: 3 };
  S.achievements = ['first', 'ten', 'fifty', 'rare1', 'epic1', 'big10', 'codex12', 'rich', 'tourney', 'perfect5'];
  S.tourneyBest = 2680;
  S.quests = [
    { id: 'q_epic', progress: 0, species: [] },
    { id: 'q_species', progress: 3, species: ['tarpon', 'snook', 'redfish'] },
    { id: 'q_sell', progress: 210, species: [] },
  ];
  if (SHOT === 'title') {
    S.locationId = 'cove'; S.timeIdx = 0; S.weatherIdx = 0; S.baitId = 'shrimp'; G.tab = 'waters';
    G.message = '';
  } else if (SHOT === 'action') {
    S.locationId = 'delta'; S.timeIdx = 4; S.weatherIdx = 2; S.baitId = 'crab'; G.tab = 'quests';
    G.fish = fishById('tarpon'); G.weight = 28.4; G.mode = 'reel'; G.pattern = 'leap';
    G.tension = 63; G.distance = 92; G.stamina = 54; G.hookQuality = 'perfect'; G.patternT = 99;
    G.message = '⚡ <b>PERFECT hookset!</b> A tarpon is airborne — hold to reel, keep tension in the <b>green zone</b>.';
  } else if (SHOT === 'codex') {
    S.locationId = 'alpine'; S.timeIdx = 1; S.weatherIdx = 3; S.baitId = 'minnow'; G.tab = 'codex';
  } else if (SHOT === 'tourney') {
    S.locationId = 'river'; S.timeIdx = 0; S.weatherIdx = 3; S.baitId = 'minnow'; G.tab = 'tourney';
    G.tourney = { castsLeft: 4, score: 1935, rivals: rivalBoard(),
      catches: [{ name: 'King Salmon', weight: 9.8, score: 640 }, { name: 'Arctic Grayling', weight: 1.4, score: 285 },
        { name: 'Brown Trout', weight: 2.6, score: 240 }, { name: 'Rainbow Trout', weight: 2.1, score: 225 }] };
    const fish = fishById('salmon');
    G.lastCatch = { fish, weight: 11.26, value: coinValue(fish, 11.26), xpGain: 67,
      scored: scoreCatch(fish, 11.26, 'perfect', { timeMatch: true, weatherMatch: true, baitMatch: true, newSpecies: false, personalBest: true }),
      newSpecies: false, personalBest: true, hookQuality: 'perfect' };
    G.mode = 'catch';
    setTimeout(showCatch, 60);
  }
}

/* ---------------- boot ---------------- */
if (DEMO) seedDemo();
resize();
renderAll();
if (!DEMO && S.stats.casts === 0) setTimeout(showHelp, 350);
requestAnimationFrame(frame);
window.__game = { get state() { return S; }, game: G, press, release };
