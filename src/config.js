// ── Game Constants, Modes, Difficulty, Levels, Skins & Worlds ──

export const PHYSICS = {
  gravity: 0.4,
  flapVel: -8.0,
  holdBonus: -0.18,
  maxFall: 8,
  frameMs: 1000 / 60,
  birdWidth: 96,
  birdHeight: 72, // Preserves bird.png 512x384 (4:3) aspect ratio
};

export const GAME_MODES = {
  classic: {
    id: 'classic',
    name: 'Classic',
    badge: 'ENDLESS',
    tagline: 'Original endless volcanic flight with escalating intensity.',
    rules: 'Pass obstacles, build combos, and collect fireballs.',
    durationSec: null,
    baseSpeed: 2.5,
    maxSpeed: 6.2,
    baseInterval: 2200,
    minInterval: 1000,
    baseGap: 0.42,
    minGap: 0.30,
    scoreMult: 1,
    rampFactor: 1.0,
  },
  timeAttack: {
    id: 'timeAttack',
    name: 'Time Attack',
    badge: '60s SPRINT',
    tagline: 'Race a 60-second clock for maximum points and combos.',
    rules: '60 seconds on the clock. Grab fireballs and 2× orbs fast!',
    durationSec: 60,
    baseSpeed: 3.0,
    maxSpeed: 6.4,
    baseInterval: 1850,
    minInterval: 980,
    baseGap: 0.40,
    minGap: 0.29,
    scoreMult: 1,
    rampFactor: 1.15,
  },
  survival: {
    id: 'survival',
    name: 'Survival',
    badge: 'ENDURANCE',
    tagline: 'Outlast steadily rising heat and win bonus points over time.',
    rules: 'Speed escalates with both survival time and score (+2/sec).',
    durationSec: null,
    baseSpeed: 2.7,
    maxSpeed: 6.8,
    baseInterval: 2050,
    minInterval: 920,
    baseGap: 0.40,
    minGap: 0.28,
    scoreMult: 1,
    rampFactor: 1.25,
  },
  hardcore: {
    id: 'hardcore',
    name: 'Hardcore',
    badge: '1.5× PTS',
    tagline: 'Tighter obstacle gaps and blistering speed for veterans.',
    rules: 'Narrower pillars, faster scroll, and 1.5× score multiplier.',
    durationSec: null,
    baseSpeed: 3.4,
    maxSpeed: 7.2,
    baseInterval: 1650,
    minInterval: 880,
    baseGap: 0.34,
    minGap: 0.26,
    scoreMult: 1.5,
    rampFactor: 1.35,
  },
};

export const DIFFICULTY_PRESETS = {
  relaxed: {
    id: 'relaxed',
    label: 'Relaxed',
    speedScale: 0.88,
    intervalScale: 1.1,
    gapBonus: 0.04,
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    speedScale: 1.0,
    intervalScale: 1.0,
    gapBonus: 0,
  },
  challenging: {
    id: 'challenging',
    label: 'Challenging',
    speedScale: 1.14,
    intervalScale: 0.92,
    gapBonus: -0.03,
  },
};

export const POWERUPS = {
  shield: {
    id: 'shield',
    label: 'Shield',
    icon: '🛡',
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.75)',
    durationMs: null,
  },
  doubleScore: {
    id: 'doubleScore',
    label: '2× Score',
    icon: '2×',
    color: '#ffd84d',
    glow: 'rgba(255, 216, 77, 0.8)',
    durationMs: 10000,
  },
  slowMo: {
    id: 'slowMo',
    label: 'Slow-Mo',
    icon: '⏳',
    color: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.8)',
    durationMs: 7000,
    timeScale: 0.58,
  },
};

export const LEVELS = [
  {
    level: 1,
    name: 'Ash Initiate',
    minTotalScore: 0,
    minGames: 0,
    speedBonus: 0,
    rewardText: 'Volcano World & Original Skin',
  },
  {
    level: 2,
    name: 'Ember Flyer',
    minTotalScore: 40,
    minGames: 1,
    speedBonus: 0.03,
    rewardText: 'Unlocks Flame Aura Skin',
  },
  {
    level: 3,
    name: 'Frost Seeker',
    minTotalScore: 120,
    minGames: 2,
    speedBonus: 0.06,
    rewardText: 'Unlocks Frozen World',
  },
  {
    level: 4,
    name: 'Sunforged Ace',
    minTotalScore: 260,
    minGames: 3,
    speedBonus: 0.09,
    rewardText: 'Unlocks Golden Aura Skin & Desert World',
  },
  {
    level: 5,
    name: 'Void Walker',
    minTotalScore: 480,
    minGames: 4,
    speedBonus: 0.12,
    rewardText: 'Unlocks Shadow Aura Skin & Shadow World',
  },
  {
    level: 6,
    name: 'Inferno Legend',
    minTotalScore: 800,
    minGames: 6,
    speedBonus: 0.15,
    rewardText: 'Unlocks Legendary Fire Skin',
  },
];

export const SKINS = [
  {
    id: 'original',
    name: 'Original',
    desc: 'Classic face with a warm volcanic amber glow.',
    unlockHint: 'Unlocked by default',
    auraColor: '#ff9a1f',
    ringColor: null,
    crown: false,
    trailColors: ['#ffdd55', '#ff8811', '#ff4400'],
  },
  {
    id: 'flame',
    name: 'Flame Aura',
    desc: 'Blazing scarlet corona and intense fire sparks.',
    unlockHint: 'Reach Level 2 or collect 15 fireballs',
    auraColor: '#ff5511',
    ringColor: 'rgba(255, 110, 30, 0.72)',
    crown: false,
    trailColors: ['#fff1a8', '#ff7b1a', '#e62200'],
  },
  {
    id: 'golden',
    name: 'Golden Aura',
    desc: 'Molten-gold halo and radiant solar trail.',
    unlockHint: 'Reach Level 4 or score 100+ in one run',
    auraColor: '#ffd84d',
    ringColor: 'rgba(255, 224, 92, 0.85)',
    crown: false,
    trailColors: ['#ffffff', '#fff29c', '#ffb703'],
  },
  {
    id: 'shadow',
    name: 'Shadow Aura',
    desc: 'Dark phantom rim glow with arcane violet embers.',
    unlockHint: 'Reach Level 5 or hit a 10× combo',
    auraColor: '#c084fc',
    ringColor: 'rgba(192, 132, 252, 0.8)',
    crown: false,
    trailColors: ['#f3e8ff', '#a855f7', '#581c87'],
  },
  {
    id: 'legendary',
    name: 'Legendary Fire',
    desc: 'Molten crown crest and dual crimson-gold vortex.',
    unlockHint: 'Reach Level 6 or score 250+ in one run',
    auraColor: '#fb7185',
    ringColor: 'rgba(255, 215, 70, 0.9)',
    crown: true,
    trailColors: ['#fde047', '#fb7185', '#e11d48'],
  },
];

// Alias kept for backwards compatibility
export const CHARACTER_EFFECTS = SKINS;

export const ENVIRONMENTS = [
  {
    id: 'volcano',
    name: 'Volcano World',
    badge: 'CLASSIC HEAT',
    desc: 'Molten calderas, drifting ash smoke, and blazing lava rivers.',
    unlockHint: 'Unlocked by default',
    skyStops: ['#090302', '#1d0704', '#420f05', '#731b03', '#a83100'],
    hazeColor: 'rgba(255, 110, 18, 0.25)',
    farMountainColors: ['#2d0c06', '#1c0704', '#110402'],
    midPeakColors: ['#38120a', '#1e0804'],
    groundBase: '#1a0800',
    riverStops: ['rgba(255,220,60,0)', 'rgba(255,160,0,0.85)', 'rgba(255,80,0,1)', 'rgba(200,30,0,0.85)', 'rgba(100,0,0,0)'],
    ridgeRgb: '255, 110, 0',
    particlePalette: ['#ffdd44', '#ff8800', '#ff3300', '#ffaa22'],
    particleMode: 'ember',
    pillarStops: ['rgba(255,255,200,0.98)', 'rgba(255,190,30,0.94)', 'rgba(255,90,0,0.88)', 'rgba(220,25,0,0.68)', 'rgba(150,10,0,0.32)', 'rgba(70,0,0,0)'],
    pillarGlow: '#ff4400',
    rockColor: '#2d120c',
    rockStroke: '#ff6a1a',
    rockCore: '#ff9a1f',
  },
  {
    id: 'frozen',
    name: 'Frozen World',
    badge: 'CRYO PEAKS',
    desc: 'Glacial ridges, falling snow, and razor-cold cryo plasma pillars.',
    unlockHint: 'Reach Level 3 (120 total score & 2 runs)',
    skyStops: ['#030b16', '#081d33', '#0e3759', '#17547a', '#287ba3'],
    hazeColor: 'rgba(125, 211, 252, 0.22)',
    farMountainColors: ['#163b5c', '#0e2840', '#081829'],
    midPeakColors: ['#1c4d73', '#0d2942'],
    groundBase: '#071726',
    riverStops: ['rgba(224,242,254,0)', 'rgba(125,211,252,0.8)', 'rgba(56,189,248,0.95)', 'rgba(14,116,144,0.85)', 'rgba(8,47,73,0)'],
    ridgeRgb: '125, 211, 252',
    particlePalette: ['#ffffff', '#e0f2fe', '#bae6fd', '#7dd3fc'],
    particleMode: 'snow',
    pillarStops: ['rgba(240,253,255,0.98)', 'rgba(165,243,252,0.94)', 'rgba(56,189,248,0.88)', 'rgba(2,132,199,0.68)', 'rgba(12,74,110,0.32)', 'rgba(8,47,73,0)'],
    pillarGlow: '#38bdf8',
    rockColor: '#16354d',
    rockStroke: '#7dd3fc',
    rockCore: '#e0f2fe',
  },
  {
    id: 'desert',
    name: 'Desert World',
    badge: 'DUNE STORM',
    desc: 'Scorched sandstone mesas, blowing sandstorms, and solar-flare columns.',
    unlockHint: 'Reach Level 4 (260 total score & 3 runs)',
    skyStops: ['#120804', '#331507', '#662b0b', '#9c4711', '#cc6b1d'],
    hazeColor: 'rgba(251, 191, 36, 0.24)',
    farMountainColors: ['#4a220d', '#331608', '#210d04'],
    midPeakColors: ['#5e2d12', '#361809'],
    groundBase: '#241106',
    riverStops: ['rgba(254,243,199,0)', 'rgba(251,191,36,0.85)', 'rgba(217,119,6,0.95)', 'rgba(146,64,14,0.85)', 'rgba(69,26,3,0)'],
    ridgeRgb: '251, 191, 36',
    particlePalette: ['#fef08a', '#fbbf24', '#f59e0b', '#d97706'],
    particleMode: 'sand',
    pillarStops: ['rgba(255,251,235,0.98)', 'rgba(253,224,71,0.94)', 'rgba(245,158,11,0.88)', 'rgba(180,83,9,0.68)', 'rgba(120,53,15,0.32)', 'rgba(69,26,3,0)'],
    pillarGlow: '#f59e0b',
    rockColor: '#452410',
    rockStroke: '#fbbf24',
    rockCore: '#fde68a',
  },
  {
    id: 'shadow',
    name: 'Shadow World',
    badge: 'VOID REALM',
    desc: 'Dark fantasy eclipse sky, glowing arcane spires, and phantom neon flames.',
    unlockHint: 'Reach Level 5 (480 total score & 4 runs)',
    skyStops: ['#04020a', '#110624', '#220b45', '#3b126b', '#581c87'],
    hazeColor: 'rgba(192, 132, 252, 0.22)',
    farMountainColors: ['#1e0b38', '#140726', '#0b0317'],
    midPeakColors: ['#29104a', '#17082b'],
    groundBase: '#0b0414',
    riverStops: ['rgba(250,232,255,0)', 'rgba(216,180,254,0.85)', 'rgba(168,85,247,0.95)', 'rgba(107,33,168,0.85)', 'rgba(59,7,100,0)'],
    ridgeRgb: '192, 132, 252',
    particlePalette: ['#fae8ff', '#e879f9', '#c084fc', '#9333ea'],
    particleMode: 'wisp',
    pillarStops: ['rgba(253,244,255,0.98)', 'rgba(232,121,249,0.92)', 'rgba(168,85,247,0.86)', 'rgba(107,33,168,0.68)', 'rgba(59,7,100,0.32)', 'rgba(29,4,49,0)'],
    pillarGlow: '#c084fc',
    rockColor: '#1f0d36',
    rockStroke: '#d8b4fe',
    rockCore: '#f0abfc',
  },
];

export const ACHIEVEMENTS = [
  {
    id: 'first_flight',
    title: 'First Flight',
    desc: 'Complete your first flight in Flappy Fire.',
    icon: '🔥',
    reward: null,
  },
  {
    id: 'fire_collector',
    title: 'Fire Collector',
    desc: 'Collect 50 fireballs across all runs.',
    icon: '☄️',
    reward: 'Mastery milestone',
  },
  {
    id: 'survivor',
    title: 'Survivor',
    desc: 'Survive 45 seconds in Survival mode.',
    icon: '🌋',
    reward: null,
  },
  {
    id: 'combo_master',
    title: 'Combo Master',
    desc: 'Achieve a 10× obstacle pass combo.',
    icon: '🎯',
    reward: 'Unlocks Shadow Aura Skin',
  },
  {
    id: 'untouchable',
    title: 'Untouchable',
    desc: 'Complete a 60s Time Attack flight with zero collisions.',
    icon: '🛡',
    reward: null,
  },
  {
    id: 'high_scorer',
    title: 'High Scorer',
    desc: 'Reach 100+ points in a single run.',
    icon: '⚡',
    reward: 'Unlocks Golden Aura Skin',
  },
  {
    id: 'volcano_master',
    title: 'Volcano Master',
    desc: 'Reach the EXTREME difficulty stage in a run.',
    icon: '👑',
    reward: null,
  },
  {
    id: 'hardcore_50',
    title: 'Ash & Iron',
    desc: 'Score 50+ points in Hardcore mode.',
    icon: '💀',
    reward: null,
  },
];

/**
 * Computes the player's persistent progression level from cumulative score and games played.
 */
export function computePlayerLevel(totalScore = 0, totalGames = 0) {
  let current = LEVELS[0];
  for (const lvl of LEVELS) {
    if (totalScore >= lvl.minTotalScore && totalGames >= lvl.minGames) {
      current = lvl;
    }
  }
  const next = LEVELS.find((l) => l.level === current.level + 1) || null;
  const scorePct = next
    ? Math.min(
        1,
        Math.max(0, (totalScore - current.minTotalScore) / Math.max(1, next.minTotalScore - current.minTotalScore))
      )
    : 1;

  return { current, next, scorePct };
}

/**
 * Computes progressive difficulty settings for the active mode, score, elapsed seconds, and player level.
 * Guarantees safe minimum playable gap for the character height.
 */
export function computeDifficulty({
  modeId = 'classic',
  presetId = 'standard',
  score = 0,
  elapsedSec = 0,
  playHeight = 600,
  playerLevel = 1,
}) {
  const mode = GAME_MODES[modeId] || GAME_MODES.classic;
  const preset = DIFFICULTY_PRESETS[presetId] || DIFFICULTY_PRESETS.standard;
  const levelDef = LEVELS.find((l) => l.level === playerLevel) || LEVELS[0];

  const scoreProgress = Math.min(1, (score * mode.rampFactor) / 120);
  const timeProgress = mode.id === 'survival' ? Math.min(1, elapsedSec / 75) : 0;
  const progress = Math.min(1, Math.max(scoreProgress, timeProgress * 0.85));

  const rawSpeed = mode.baseSpeed + (mode.maxSpeed - mode.baseSpeed) * progress;
  const speed = Math.max(1.8, Math.min(7.6, rawSpeed * preset.speedScale * (1 + levelDef.speedBonus)));

  const rawInterval = mode.baseInterval - (mode.baseInterval - mode.minInterval) * progress;
  const interval = Math.max(820, Math.min(2400, rawInterval * preset.intervalScale));

  const rawGapRatio = mode.baseGap - (mode.baseGap - mode.minGap) * progress + preset.gapBonus;
  const floorRatio = mode.id === 'hardcore' ? 0.25 : 0.27;
  const gapRatio = Math.max(floorRatio, Math.min(0.48, rawGapRatio));

  const minPixelGap = PHYSICS.birdHeight * 2.15;
  const gapPx = Math.max(minPixelGap, Math.min(playHeight * 0.65, playHeight * gapRatio));

  let tier = 'EASY';
  if (progress >= 0.77) tier = 'EXTREME';
  else if (progress >= 0.47) tier = 'DIFFICULT';
  else if (progress >= 0.20) tier = 'NORMAL';

  return { speed, interval, gapRatio, gapPx, tier, progress };
}

export function computePassPoints({ combo, modeId, doubleScoreActive }) {
  const mode = GAME_MODES[modeId] || GAME_MODES.classic;
  const comboBonus = combo >= 3 ? Math.min(5, Math.floor(combo / 3)) : 0;
  const raw = (1 + comboBonus) * mode.scoreMult * (doubleScoreActive ? 2 : 1);
  return Math.round(raw);
}

export function computeFireballPoints({ modeId, doubleScoreActive }) {
  const mode = GAME_MODES[modeId] || GAME_MODES.classic;
  return Math.round(5 * mode.scoreMult * (doubleScoreActive ? 2 : 1));
}
