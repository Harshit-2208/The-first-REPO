import {
  ACHIEVEMENTS,
  ENVIRONMENTS,
  GAME_MODES,
  SKINS,
  computePlayerLevel,
} from './config.js';

const STORAGE_KEY = 'flappyFireSave_v2';
const LEGACY_V1_KEY = 'flappyFireSave_v1';
const LEGACY_BEST_KEY = 'flappyFireBest';
export const MAX_LEADERBOARD_ENTRIES = 10;

function getSystemReducedMotion() {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

function clamp01(val, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(1, num));
}

function clampNonNegInt(val, fallback = 0) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.round(num);
}

export function createDefaultSave() {
  return {
    version: 2,
    bestByMode: {
      classic: 0,
      timeAttack: 0,
      survival: 0,
      hardcore: 0,
    },
    stats: {
      totalGames: 0,
      totalScore: 0,
      totalFireballs: 0,
      bestCombo: 0,
      bestSurvivalSec: 0,
      currentLevel: 1,
    },
    leaderboard: [],
    achievements: [],
    unlockedSkins: ['original'],
    unlockedEnvironments: ['volcano'],
    settings: {
      soundEnabled: true,
      masterVolume: 1.0,
      sfxVolume: 0.8,
      musicVolume: 0.35,
      soundCues: {
        flap: true,
        pass: true,
        fireball: true,
        powerup: true,
        death: true,
      },
      reducedMotion: getSystemReducedMotion(),
      difficulty: 'standard',
      selectedMode: 'classic',
      selectedSkin: 'original',
      selectedEnvironment: 'volcano',
    },
  };
}

function migrateSkinId(id) {
  const map = { classic: 'original', solar: 'golden', plasma: 'flame', inferno: 'legendary' };
  return map[id] || id;
}

function sanitizeLeaderboard(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter((entry) => entry && typeof entry === 'object' && Number.isFinite(Number(entry.score)))
    .map((entry) => ({
      score: clampNonNegInt(entry.score, 0),
      modeId: GAME_MODES[entry.modeId] ? entry.modeId : 'classic',
      fireballs: clampNonNegInt(entry.fireballs, 0),
      maxCombo: clampNonNegInt(entry.maxCombo, 0),
      date: typeof entry.date === 'string' ? entry.date.slice(0, 10) : '—',
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.maxCombo - a.maxCombo)
    .slice(0, MAX_LEADERBOARD_ENTRIES);
}

export function loadSave(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const defaults = createDefaultSave();
  if (!storage) return defaults;

  try {
    const raw = storage.getItem(STORAGE_KEY) || storage.getItem(LEGACY_V1_KEY);
    const legacyBest = clampNonNegInt(storage.getItem(LEGACY_BEST_KEY) || '0', 0);

    if (!raw) {
      if (legacyBest > 0) defaults.bestByMode.classic = legacyBest;
      return defaults;
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;

    const oldEffects = Array.isArray(parsed.unlockedEffects)
      ? parsed.unlockedEffects.map(migrateSkinId)
      : [];
    const savedSkins = Array.isArray(parsed.unlockedSkins) ? parsed.unlockedSkins : oldEffects;

    const rawSettings = parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {};
    const rawCues = rawSettings.soundCues && typeof rawSettings.soundCues === 'object' ? rawSettings.soundCues : {};

    const merged = {
      ...defaults,
      version: 2,
      bestByMode: {
        classic: clampNonNegInt(parsed.bestByMode?.classic, 0),
        timeAttack: clampNonNegInt(parsed.bestByMode?.timeAttack, 0),
        survival: clampNonNegInt(parsed.bestByMode?.survival, 0),
        hardcore: clampNonNegInt(parsed.bestByMode?.hardcore, 0),
      },
      stats: {
        totalGames: clampNonNegInt(parsed.stats?.totalGames, 0),
        totalScore: clampNonNegInt(parsed.stats?.totalScore, 0),
        totalFireballs: clampNonNegInt(parsed.stats?.totalFireballs, 0),
        bestCombo: clampNonNegInt(parsed.stats?.bestCombo, 0),
        bestSurvivalSec: clampNonNegInt(parsed.stats?.bestSurvivalSec, 0),
        currentLevel: clampNonNegInt(parsed.stats?.currentLevel, 1),
      },
      leaderboard: sanitizeLeaderboard(parsed.leaderboard),
      achievements: Array.isArray(parsed.achievements)
        ? Array.from(new Set(parsed.achievements.filter((id) => ACHIEVEMENTS.some((a) => a.id === id))))
        : [],
      unlockedSkins: Array.from(
        new Set(['original', ...savedSkins.filter((id) => SKINS.some((s) => s.id === id))])
      ),
      unlockedEnvironments: Array.from(
        new Set([
          'volcano',
          ...(Array.isArray(parsed.unlockedEnvironments)
            ? parsed.unlockedEnvironments.filter((id) => ENVIRONMENTS.some((e) => e.id === id))
            : []),
        ])
      ),
      settings: {
        soundEnabled: rawSettings.soundEnabled !== undefined ? Boolean(rawSettings.soundEnabled) : defaults.settings.soundEnabled,
        masterVolume: clamp01(rawSettings.masterVolume, defaults.settings.masterVolume),
        sfxVolume: clamp01(rawSettings.sfxVolume, defaults.settings.sfxVolume),
        musicVolume: clamp01(rawSettings.musicVolume, defaults.settings.musicVolume),
        soundCues: {
          flap: rawCues.flap !== undefined ? Boolean(rawCues.flap) : true,
          pass: rawCues.pass !== undefined ? Boolean(rawCues.pass) : true,
          fireball: rawCues.fireball !== undefined ? Boolean(rawCues.fireball) : true,
          powerup: rawCues.powerup !== undefined ? Boolean(rawCues.powerup) : true,
          death: rawCues.death !== undefined ? Boolean(rawCues.death) : true,
        },
        reducedMotion:
          rawSettings.reducedMotion !== undefined
            ? Boolean(rawSettings.reducedMotion)
            : defaults.settings.reducedMotion,
        difficulty: ['relaxed', 'standard', 'challenging'].includes(rawSettings.difficulty)
          ? rawSettings.difficulty
          : 'standard',
        selectedMode: GAME_MODES[rawSettings.selectedMode] ? rawSettings.selectedMode : 'classic',
        selectedSkin: rawSettings.selectedSkin || migrateSkinId(rawSettings.selectedEffect) || 'original',
        selectedEnvironment: rawSettings.selectedEnvironment || 'volcano',
      },
    };

    if (legacyBest > merged.bestByMode.classic) {
      merged.bestByMode.classic = legacyBest;
    }
    if (!merged.unlockedSkins.includes(merged.settings.selectedSkin)) {
      merged.settings.selectedSkin = 'original';
    }
    if (!merged.unlockedEnvironments.includes(merged.settings.selectedEnvironment)) {
      merged.settings.selectedEnvironment = 'volcano';
    }

    const levelInfo = computePlayerLevel(merged.stats.totalScore, merged.stats.totalGames);
    merged.stats.currentLevel = levelInfo.current.level;

    return merged;
  } catch {
    return defaults;
  }
}

export function persistSave(save, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(save));
    storage.setItem(LEGACY_BEST_KEY, String(save.bestByMode.classic || 0));
  } catch {
    // Ignore storage quota or private-mode write errors
  }
}

export function getOverallBest(save) {
  return Math.max(0, ...Object.values(save.bestByMode || {}));
}

function unlockUnique(list, value) {
  if (!list.includes(value)) {
    list.push(value);
    return true;
  }
  return false;
}

/**
 * Records a completed run, updates persistent profile stats, evaluates level-ups,
 * updates Top-10 local leaderboard, unlocks skins/environments/achievements once, and saves.
 */
export function recordRunResult(save, run, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const modeId = GAME_MODES[run.modeId] ? run.modeId : 'classic';
  const score = clampNonNegInt(run.score, 0);
  const fireballs = clampNonNegInt(run.fireballs, 0);
  const maxCombo = clampNonNegInt(run.maxCombo, 0);
  const survivalSec = Math.max(0, Number(run.survivalSec || 0));
  const hadCollision = Boolean(run.hadCollision);
  const reachedExtreme = Boolean(run.reachedExtreme);
  const completedCleanTimeAttack = modeId === 'timeAttack' && run.reason === 'timeup' && !hadCollision;

  const prevLevel = save.stats.currentLevel || 1;
  const prevBest = save.bestByMode[modeId] || 0;
  const isNewBest = score > prevBest;
  if (isNewBest) {
    save.bestByMode[modeId] = score;
  }

  save.stats.totalGames += 1;
  save.stats.totalScore += score;
  save.stats.totalFireballs += fireballs;
  save.stats.bestCombo = Math.max(save.stats.bestCombo, maxCombo);
  if (modeId === 'survival') {
    save.stats.bestSurvivalSec = Math.max(save.stats.bestSurvivalSec, Math.round(survivalSec));
  }

  const levelInfo = computePlayerLevel(save.stats.totalScore, save.stats.totalGames);
  const newLevel = levelInfo.current.level;
  save.stats.currentLevel = newLevel;
  const leveledUpTo = newLevel > prevLevel ? levelInfo.current : null;

  // Update Top-10 local leaderboard
  let isTopLeaderboard = false;
  if (score > 0) {
    const entry = {
      score,
      modeId,
      fireballs,
      maxCombo,
      date: new Date().toISOString().slice(0, 10),
    };
    const combined = [...save.leaderboard, entry]
      .sort((a, b) => b.score - a.score || b.maxCombo - a.maxCombo)
      .slice(0, MAX_LEADERBOARD_ENTRIES);
    isTopLeaderboard = combined.includes(entry);
    save.leaderboard = combined;
  }

  const unlockedAchievements = [];
  const unlockedSkinsNow = [];
  const unlockedEnvironmentsNow = [];

  const grantAchievement = (id) => {
    if (!save.achievements.includes(id)) {
      save.achievements.push(id);
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) unlockedAchievements.push(def);
    }
  };

  const grantSkin = (id) => {
    if (unlockUnique(save.unlockedSkins, id)) {
      const def = SKINS.find((s) => s.id === id);
      if (def) unlockedSkinsNow.push(def);
    }
  };

  const grantEnv = (id) => {
    if (unlockUnique(save.unlockedEnvironments, id)) {
      const def = ENVIRONMENTS.find((e) => e.id === id);
      if (def) unlockedEnvironmentsNow.push(def);
    }
  };

  if (newLevel >= 2) grantSkin('flame');
  if (newLevel >= 3) grantEnv('frozen');
  if (newLevel >= 4) {
    grantSkin('golden');
    grantEnv('desert');
  }
  if (newLevel >= 5) {
    grantSkin('shadow');
    grantEnv('shadow');
  }
  if (newLevel >= 6) grantSkin('legendary');

  if (save.stats.totalGames >= 1) grantAchievement('first_flight');
  if (save.stats.totalFireballs >= 15) grantSkin('flame');
  if (save.stats.totalFireballs >= 50) grantAchievement('fire_collector');
  if (modeId === 'survival' && survivalSec >= 45) grantAchievement('survivor');
  if (maxCombo >= 10) {
    grantAchievement('combo_master');
    grantSkin('shadow');
  }
  if (completedCleanTimeAttack) grantAchievement('untouchable');
  if (score >= 100) {
    grantAchievement('high_scorer');
    grantSkin('golden');
  }
  if (reachedExtreme) grantAchievement('volcano_master');
  if (modeId === 'hardcore' && score >= 50) grantAchievement('hardcore_50');
  if (score >= 250) grantSkin('legendary');

  persistSave(save, storage);

  return {
    isNewBest,
    isTopFive: isTopLeaderboard,
    isTopLeaderboard,
    modeBest: save.bestByMode[modeId],
    leveledUpTo,
    unlockedNow: unlockedAchievements,
    unlockedSkinsNow,
    unlockedEnvironmentsNow,
  };
}
