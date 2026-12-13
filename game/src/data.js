// Tideledger Angler — content tables: waters, fish, tackle, contracts, honours.
// Everything the simulation weighs lives here so balance can be tuned in one place.

export const RARITIES = [
  { name: 'Common', color: '#9fb7c9', score: 10 },
  { name: 'Uncommon', color: '#57d38c', score: 35 },
  { name: 'Rare', color: '#4db2ff', score: 110 },
  { name: 'Epic', color: '#c07dff', score: 340 },
  { name: 'Legendary', color: '#ffb340', score: 1000 },
];

export const TIMES = ['Dawn', 'Morning', 'Midday', 'Afternoon', 'Dusk', 'Night'];
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const WEATHERS = [
  { id: 'clear', name: 'Clear', icon: '☀', bite: 1.0, note: 'Steady bites, shy fish stay deep.' },
  { id: 'cloud', name: 'Overcast', icon: '☁', bite: 1.15, note: 'Low light coaxes predators up.' },
  { id: 'rain', name: 'Rain', icon: '🌧', bite: 1.3, note: 'Rain washes food in — fish feed hard.' },
  { id: 'fog', name: 'Fog', icon: '🌫', bite: 0.9, note: 'Fog favours rare, cautious species.' },
  { id: 'storm', name: 'Storm', icon: '⛈', bite: 0.75, note: 'Wild water: fewer bites, bigger fish.' },
];

export const LOCATIONS = [
  { id: 'pond', name: 'Willow Pond', tag: 'Still water, first casts', level: 1, cost: 0,
    desc: 'A reed-ringed village pond. Gentle fish, forgiving fights, perfect for learning the tension game.',
    sky: ['#7ec8e3', '#dff3e8'], hill: '#5d9b6a', hill2: '#3f7d55', water: ['#2e8fa3', '#155e73'], accent: '#ffd166' },
  { id: 'river', name: 'Misty River', tag: 'Cold current, strong trout', level: 2, cost: 150,
    desc: 'A fast, cold river under pine bluffs. Current adds tension — ease off during surges or snap the line.',
    sky: ['#8fb6d9', '#e8f0e4'], hill: '#4a7a68', hill2: '#2f5d4c', water: ['#2b7f8f', '#124f63'], accent: '#a8dadc' },
  { id: 'cove', name: 'Coral Cove', tag: 'Warm shallows, bright reef fish', level: 4, cost: 450,
    desc: 'Turquoise shallows over coral heads. Reef fish dart for cover — short, violent first runs.',
    sky: ['#5fc7e8', '#fff3d6'], hill: '#7fb069', hill2: '#4c956c', water: ['#19b5c4', '#0b6e8c'], accent: '#ff8fa3' },
  { id: 'alpine', name: 'Alpine Mirror Lake', tag: 'High, clear, and very cold', level: 6, cost: 900,
    desc: 'A glassy lake at 2,400 m. Huge char and pike cruise the drop-offs; fog brings out the rarest of them.',
    sky: ['#a8c8ec', '#f2e8ff'], hill: '#6b8cae', hill2: '#47617e', water: ['#3a7ca5', '#173f5f'], accent: '#e0fbfc' },
  { id: 'delta', name: 'Mangrove Delta', tag: 'Tidal maze of roots and tarpon', level: 8, cost: 1600,
    desc: 'Brackish channels twist through mangrove roots. Tarpon leap, snook ambush, and storms stir up monsters.',
    sky: ['#f2b879', '#ffe8c9'], hill: '#5a7d4f', hill2: '#38543a', water: ['#3d8b7a', '#1c4f4a'], accent: '#ffb703' },
  { id: 'abyss', name: 'Midnight Abyss Pier', tag: 'Black water, impossible fish', level: 10, cost: 3000,
    desc: 'A lantern-lit pier over a bottomless trench. Things with lights of their own rise after dark.',
    sky: ['#1b2a4a', '#3a4a7a'], hill: '#24344f', hill2: '#16233a', water: ['#14425e', '#071c2e'], accent: '#7df9ff' },
];

// behavior: calm | dart | surge | dive | shake | leap — drives the reeling struggle pattern.
const F = (id, name, loc, rarity, minW, maxW, value, behavior, bait, time, weather, color, desc) =>
  ({ id, name, loc, rarity, minW, maxW, value, behavior, bait, time, weather, color, desc });

export const FISH = [
  // Willow Pond
  F('bluegill', 'Bluegill', 'pond', 0, 0.1, 0.6, 6, 'calm', 'worm', 'Morning', 'clear', '#5b8e7d', 'A cheerful panfish that nibbles first and asks later.'),
  F('perch', 'Yellow Perch', 'pond', 0, 0.2, 0.9, 9, 'dart', 'worm', 'Midday', 'cloud', '#e0b458', 'Striped, schooling, and always hungry at noon.'),
  F('carp', 'Common Carp', 'pond', 1, 0.8, 4.5, 14, 'surge', 'corn', 'Afternoon', 'rain', '#b08968', 'A slow, heavyweight grazer with surprising first runs.'),
  F('catfish', 'Channel Catfish', 'pond', 1, 0.7, 5.0, 18, 'dive', 'stink', 'Night', 'rain', '#6c7a89', 'Whiskered bottom-feeder that hunts by smell after dark.'),
  F('koi', 'Ghost Koi', 'pond', 2, 1.0, 3.2, 65, 'shake', 'corn', 'Dawn', 'fog', '#f2e8cf', 'A pale ornamental escapee, prized by collectors.'),
  F('oldwillow', 'Old Willow', 'pond', 4, 6.0, 11.0, 320, 'surge', 'corn', 'Dusk', 'fog', '#8a9a5b', 'The pond legend — a carp older than the village jetty.'),
  // Misty River
  F('dace', 'River Dace', 'river', 0, 0.1, 0.5, 7, 'dart', 'fly', 'Morning', 'clear', '#a8c3bc', 'Quick silver in the riffles.'),
  F('rainbow', 'Rainbow Trout', 'river', 1, 0.4, 2.4, 26, 'leap', 'fly', 'Dawn', 'cloud', '#e5989b', 'Leaps clear of the current when hooked.'),
  F('brown', 'Brown Trout', 'river', 1, 0.5, 3.0, 30, 'dive', 'minnow', 'Dusk', 'rain', '#9c6644', 'A wary ambusher under the cut banks.'),
  F('grayling', 'Arctic Grayling', 'river', 2, 0.4, 1.8, 55, 'shake', 'fly', 'Midday', 'clear', '#7f8cbd', 'Sail-finned and iridescent in cold water.'),
  F('salmon', 'King Salmon', 'river', 3, 3.0, 14.0, 95, 'surge', 'minnow', 'Morning', 'rain', '#d97b6c', 'Runs upstream like it owes the sea money.'),
  F('mistwarden', 'The Mist Warden', 'river', 4, 8.0, 18.0, 420, 'leap', 'minnow', 'Dawn', 'fog', '#cfe8ef', 'A white salmon seen only when the river fogs over.'),
  // Coral Cove
  F('damsel', 'Damselfish', 'cove', 0, 0.05, 0.3, 10, 'dart', 'shrimp', 'Midday', 'clear', '#4db2ff', 'Electric blue and utterly fearless.'),
  F('snapper', 'Red Snapper', 'cove', 1, 0.6, 4.0, 34, 'dive', 'shrimp', 'Afternoon', 'cloud', '#e4572e', 'Dives straight for the coral heads.'),
  F('grouper', 'Goliath Grouper', 'cove', 2, 4.0, 22.0, 70, 'surge', 'crab', 'Dusk', 'storm', '#7a6c5d', 'A reef boulder that occasionally swims.'),
  F('mahi', 'Mahi-Mahi', 'cove', 2, 2.0, 12.0, 62, 'leap', 'minnow', 'Morning', 'clear', '#57cc99', 'Neon green, acrobatic, delicious.'),
  F('tuna', 'Yellowfin Tuna', 'cove', 3, 6.0, 35.0, 120, 'surge', 'minnow', 'Midday', 'storm', '#3a6ea5', 'A torpedo with a grudge against drag settings.'),
  F('sunqueen', 'Sun Queen', 'cove', 4, 5.0, 15.0, 520, 'leap', 'shrimp', 'Dawn', 'clear', '#ffd166', 'A golden mahi that surfaces only at first light.'),
  // Alpine Mirror Lake
  F('whitefish', 'Mountain Whitefish', 'alpine', 0, 0.3, 1.2, 12, 'calm', 'fly', 'Morning', 'clear', '#cfd8dc', 'Humble, cold, and everywhere.'),
  F('char', 'Arctic Char', 'alpine', 1, 0.6, 3.5, 40, 'dive', 'minnow', 'Dusk', 'cloud', '#e07a5f', 'Ember-spotted char from the deep shelf.'),
  F('pike', 'Northern Pike', 'alpine', 2, 2.0, 12.0, 58, 'dart', 'minnow', 'Afternoon', 'rain', '#588157', 'A toothy ambush predator of the weed beds.'),
  F('burbot', 'Burbot', 'alpine', 2, 1.0, 6.0, 52, 'shake', 'stink', 'Night', 'fog', '#6f5b3e', 'A freshwater cod that feeds under winter ice.'),
  F('sturgeon', 'Lake Sturgeon', 'alpine', 3, 8.0, 40.0, 150, 'surge', 'worm', 'Night', 'storm', '#8d99ae', 'An armoured fossil that outlives us all.'),
  F('mirror', 'Mirror Leviathan', 'alpine', 4, 15.0, 45.0, 700, 'dive', 'minnow', 'Dawn', 'fog', '#bde0fe', 'Its flank reflects the sky — until it moves.'),
  // Mangrove Delta
  F('mullet', 'Striped Mullet', 'delta', 0, 0.3, 1.5, 11, 'leap', 'corn', 'Morning', 'clear', '#95a5a6', 'Leaps for reasons known only to mullet.'),
  F('snook', 'Common Snook', 'delta', 1, 1.0, 6.0, 44, 'dart', 'shrimp', 'Dusk', 'cloud', '#a3b18a', 'Ambushes baitfish along the root lines.'),
  F('redfish', 'Red Drum', 'delta', 1, 1.5, 9.0, 48, 'surge', 'crab', 'Afternoon', 'rain', '#bc6c25', 'A copper bulldog of the flats.'),
  F('tarpon', 'Atlantic Tarpon', 'delta', 3, 8.0, 45.0, 170, 'leap', 'crab', 'Dawn', 'storm', '#ced4da', 'The silver king — jumps like it means it.'),
  F('sawfish', 'Smalltooth Sawfish', 'delta', 3, 10.0, 60.0, 210, 'shake', 'stink', 'Night', 'rain', '#b7a99a', 'A ray with a chainsaw for a face. Handle gently.'),
  F('rootking', 'The Root King', 'delta', 4, 20.0, 70.0, 850, 'surge', 'crab', 'Night', 'storm', '#606c38', 'An ancient tarpon that owns the deepest channel.'),
  // Midnight Abyss Pier
  F('lantern', 'Lanternfish', 'abyss', 0, 0.05, 0.4, 22, 'calm', 'shrimp', 'Night', 'fog', '#7df9ff', 'Carries its own small moon.'),
  F('hatchet', 'Hatchetfish', 'abyss', 1, 0.1, 0.6, 38, 'dart', 'shrimp', 'Night', 'clear', '#caf0f8', 'A silver axe blade with eyes.'),
  F('oarfish', 'Oarfish', 'abyss', 2, 5.0, 30.0, 140, 'shake', 'minnow', 'Night', 'storm', '#e0aaff', 'The sea-serpent of sailor legend, ribbon-long.'),
  F('angler', 'Abyssal Angler', 'abyss', 3, 1.0, 8.0, 260, 'dive', 'stink', 'Night', 'fog', '#5a4a7a', 'It fishes for fish. Tonight, you fish for it.'),
  F('coelacanth', 'Coelacanth', 'abyss', 3, 12.0, 40.0, 340, 'surge', 'crab', 'Dusk', 'storm', '#4361ee', 'A living fossil, unchanged for 400 million years.'),
  F('abyssmother', 'Mother of the Abyss', 'abyss', 4, 30.0, 120.0, 1500, 'dive', 'stink', 'Night', 'storm', '#9d4edd', 'Something vast turns over in the black below the pier.'),
];

export const RODS = [
  { id: 'bamboo', name: 'Bamboo Pole', price: 0, power: 1.0, cast: 1.0, note: 'Grandfather\u2019s pole. Honest, bendy.' },
  { id: 'fibreglass', name: 'Fibreglass Rod', price: 120, power: 1.25, cast: 1.15, note: 'Forgiving action, longer casts.' },
  { id: 'carbon', name: 'Carbon Spinning Rod', price: 380, power: 1.55, cast: 1.3, note: 'Feather-light, telepathic bite feel.' },
  { id: 'surf', name: 'Surf Cannon', price: 850, power: 1.9, cast: 1.55, note: 'Launches bait into next week.' },
  { id: 'titanium', name: 'Titanium Big-Game Rod', price: 1900, power: 2.4, cast: 1.7, note: 'Built for fish that fight back.' },
  { id: 'starforged', name: 'Starforged Leviathan Rod', price: 4200, power: 3.1, cast: 1.9, note: 'Hums faintly near legendary fish.' },
];
export const REELS = [
  { id: 'handline', name: 'Hand Spool', price: 0, reel: 1.0, drag: 1.0, note: 'Your fingers are the drag system.' },
  { id: 'spinning', name: 'Spinning Reel', price: 100, reel: 1.3, drag: 1.15, note: 'Smooth retrieve, kinder tension spikes.' },
  { id: 'baitcaster', name: 'Baitcaster', price: 340, reel: 1.6, drag: 1.3, note: 'Precision casting, fast pickup.' },
  { id: 'leverdrag', name: 'Lever-Drag Reel', price: 780, reel: 1.95, drag: 1.5, note: 'Ocean-grade stopping power.' },
  { id: 'abyssal', name: 'Abyssal Winch', price: 2100, reel: 2.5, drag: 1.85, note: 'Geared for things from the trench.' },
];
export const LINES = [
  { id: 'mono6', name: 'Mono 6 lb', price: 0, strength: 1.0, note: 'Snaps if you bully a big fish.' },
  { id: 'mono12', name: 'Mono 12 lb', price: 60, strength: 1.45, note: 'A sensible all-rounder.' },
  { id: 'braid30', name: 'Braid 30 lb', price: 220, strength: 2.1, note: 'Thin, strong, zero stretch.' },
  { id: 'braid80', name: 'Braid 80 lb', price: 560, strength: 3.0, note: 'For grouper, tarpon and bad decisions.' },
  { id: 'titan', name: 'Titan-Weave 200 lb', price: 1500, strength: 4.4, note: 'Rated for small submarines.' },
];
export const LURES = [
  { id: 'none', name: 'Plain Hook', price: 0, rare: 0, note: 'Just you and the bait.' },
  { id: 'spinner', name: 'Brass Spinner', price: 90, rare: 0.35, note: 'Flash that wakes up predators.' },
  { id: 'spoon', name: 'Silver Spoon', price: 260, rare: 0.7, note: 'Wobbles like a wounded baitfish.' },
  { id: 'popper', name: 'Surface Popper', price: 620, rare: 1.1, note: 'Explosive topwater strikes.' },
  { id: 'prism', name: 'Prism Leviathan Lure', price: 1600, rare: 1.8, note: 'Bends light. Legends notice.' },
];
export const BAITS = [
  { id: 'worm', name: 'Earthworms', price: 2, note: 'The universal language of fish.' },
  { id: 'corn', name: 'Sweet Corn', price: 3, note: 'Carp and koi cannot resist.' },
  { id: 'fly', name: 'Dry Flies', price: 4, note: 'For trout sipping the surface.' },
  { id: 'minnow', name: 'Live Minnows', price: 6, note: 'Predators lose their manners.' },
  { id: 'shrimp', name: 'Shrimp', price: 6, note: 'Saltwater candy.' },
  { id: 'crab', name: 'Blue Crabs', price: 9, note: 'Tarpon and grouper territory.' },
  { id: 'stink', name: 'Stink Bait', price: 5, note: 'Catfish perfume. Wash your hands.' },
];

export const QUEST_POOL = [
  { id: 'q_catch5', name: 'Full Stringer', desc: 'Catch 5 fish anywhere', goal: 5, metric: 'catch', reward: 60 },
  { id: 'q_heavy', name: 'Heavy Lifting', desc: 'Land a fish over 5 kg', goal: 1, metric: 'heavy5', reward: 120 },
  { id: 'q_rare', name: 'Rare Air', desc: 'Catch a Rare-or-better fish', goal: 1, metric: 'rare', reward: 180 },
  { id: 'q_perfect', name: 'Perfect Hookset', desc: 'Hook 3 fish with PERFECT timing', goal: 3, metric: 'perfect', reward: 140 },
  { id: 'q_species', name: 'Field Naturalist', desc: 'Catch 4 different species', goal: 4, metric: 'species', reward: 160 },
  { id: 'q_sell', name: 'Market Day', desc: 'Earn 300 coins from catches', goal: 300, metric: 'earn', reward: 150 },
  { id: 'q_night', name: 'Night Shift', desc: 'Catch 2 fish at Night', goal: 2, metric: 'night', reward: 130 },
  { id: 'q_rain', name: 'Rain Check', desc: 'Catch 2 fish in Rain or Storm', goal: 2, metric: 'wet', reward: 130 },
  { id: 'q_epic', name: 'Epic Tale', desc: 'Catch an Epic-or-better fish', goal: 1, metric: 'epic', reward: 400 },
  { id: 'q_casts', name: 'Arm Day', desc: 'Make 12 casts', goal: 12, metric: 'cast', reward: 80 },
];

export const ACHIEVEMENTS = [
  { id: 'first', name: 'First Cast', desc: 'Catch your first fish', icon: '🎣' },
  { id: 'ten', name: 'Getting Hooked', desc: 'Catch 10 fish', icon: '🐟' },
  { id: 'fifty', name: 'Seasoned Angler', desc: 'Catch 50 fish', icon: '⚓' },
  { id: 'hundred', name: 'Tideledger Legend', desc: 'Catch 100 fish', icon: '👑' },
  { id: 'rare1', name: 'Rare Sight', desc: 'Catch a Rare fish', icon: '💎' },
  { id: 'epic1', name: 'Epic Encounter', desc: 'Catch an Epic fish', icon: '🔮' },
  { id: 'legend1', name: 'Legend Landed', desc: 'Catch a Legendary fish', icon: '🌟' },
  { id: 'big10', name: 'Double Digits', desc: 'Land a fish over 10 kg', icon: '🏋' },
  { id: 'big50', name: 'Sea Monster', desc: 'Land a fish over 50 kg', icon: '🦑' },
  { id: 'codex12', name: 'Codex Keeper', desc: 'Record 12 species in the codex', icon: '📖' },
  { id: 'codex36', name: 'Complete Codex', desc: 'Record all 36 species', icon: '🏆' },
  { id: 'rich', name: 'Coin Counter', desc: 'Hold 2,000 coins at once', icon: '🪙' },
  { id: 'tourney', name: 'Tournament Angler', desc: 'Finish a daily tournament', icon: '🏅' },
  { id: 'perfect5', name: 'Hair Trigger', desc: '5 PERFECT hooksets', icon: '⚡' },
];

export const RIVALS = ['Mara Voss', 'Old Chen', 'Priya Nair', 'Juno Park', 'Silas Reed', 'Ana Beltrán', 'Kofi Mensah', 'Yuki Mori', 'Petra Lind', 'Diego Fuentes'];
export const BEHAVIOR_LABELS = {
  calm: 'Calm — steady pull', dart: 'Dart — sudden sideways runs', surge: 'Surge — long power runs',
  dive: 'Dive — heads for the bottom', shake: 'Shake — tries to throw the hook', leap: 'Leap — airborne acrobatics',
};
export const fishById = (id) => FISH.find((f) => f.id === id);
export const locById = (id) => LOCATIONS.find((l) => l.id === id);
