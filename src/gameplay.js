import {
  GAME_MODES,
  PHYSICS,
  POWERUPS,
  computeDifficulty,
  computeFireballPoints,
  computePassPoints,
} from './config.js';

export function createRunState(modeId = 'classic') {
  const mode = GAME_MODES[modeId] || GAME_MODES.classic;
  return {
    modeId: mode.id,
    score: 0,
    fireballs: 0,
    combo: 0,
    maxCombo: 0,
    elapsedMs: 0,
    timeRemainingMs: mode.durationSec !== null ? mode.durationSec * 1000 : null,
    survivalScoreBucketMs: 0,
    hasShield: false,
    doubleScoreMs: 0,
    slowMoMs: 0,
    invulnMs: 0,
    pillarsSincePowerup: 0,
    obstacleCount: 0,
    lastObstacleKind: 'classic',
    lastTier: 'EASY',
    hadCollision: false,
    reachedExtreme: false,
    lastGapY: null,
  };
}

/**
 * Picks a reachable vertical gap coordinate inside playable bounds,
 * preventing impossible back-to-back vertical jumps or clipped gaps.
 */
export function pickNextGapY({
  playHeight,
  gapPx,
  prevGapY = null,
  rand = Math.random,
}) {
  const margin = Math.max(24, playHeight * 0.09);
  const minGapY = margin;
  const maxGapY = Math.max(minGapY, playHeight - gapPx - margin);

  if (maxGapY <= minGapY) {
    return Math.max(0, (playHeight - gapPx) / 2);
  }

  let low = minGapY;
  let high = maxGapY;
  if (prevGapY !== null && Number.isFinite(prevGapY)) {
    const maxStep = Math.max(120, playHeight * 0.42);
    low = Math.max(minGapY, prevGapY - maxStep);
    high = Math.min(maxGapY, prevGapY + maxStep);
    if (low > high) {
      low = minGapY;
      high = maxGapY;
    }
  }

  return low + rand() * (high - low);
}

/**
 * Chooses a balanced, progressive obstacle pattern based on the current difficulty stage.
 * Prevents unfair consecutive narrow gaps or repeated identical hazards.
 */
export function chooseObstaclePattern({
  tier = 'EASY',
  lastKind = 'classic',
  obstacleIndex = 0,
  rand = Math.random,
}) {
  if (tier === 'EASY') return 'classic';

  if (tier === 'NORMAL') {
    // Alternate steadily between classic and moving pillars
    if (lastKind === 'moving') return 'classic';
    return obstacleIndex % 2 === 1 || rand() < 0.55 ? 'moving' : 'classic';
  }

  if (tier === 'DIFFICULT') {
    const pool = ['classic', 'moving', 'ring', 'narrow'].filter((k) => {
      if (lastKind === 'narrow' && (k === 'narrow' || k === 'ring')) return false;
      if (lastKind === 'ring' && k === 'ring') return false;
      return true;
    });
    // Alternating rhythm on even/odd obstacles
    if (obstacleIndex % 4 === 1) return 'moving';
    if (obstacleIndex % 4 === 3 && lastKind !== 'narrow') return rand() < 0.55 ? 'ring' : 'narrow';
    return pool[Math.floor(rand() * pool.length)] || 'classic';
  }

  // EXTREME: rich mix while still prohibiting back-to-back narrow gaps
  const pool = ['moving', 'ring', 'narrow', 'classic'].filter((k) => {
    if (lastKind === 'narrow' && k === 'narrow') return false;
    if (lastKind === 'ring' && k === 'ring') return false;
    return true;
  });
  return pool[Math.floor(rand() * pool.length)] || 'moving';
}

/**
 * Computes safe obstacle dimensions and motion parameters for each obstacle pattern.
 */
export function buildObstacleSpec({
  kind,
  playHeight,
  baseGapPx,
  progress,
  prevGapY = null,
  rand = Math.random,
}) {
  const margin = Math.max(24, playHeight * 0.09);
  const gapPx =
    kind === 'narrow'
      ? Math.max(PHYSICS.birdHeight * 1.92, Math.min(baseGapPx * 0.84, playHeight * 0.44))
      : baseGapPx;

  const baseGapY = pickNextGapY({
    playHeight,
    gapPx,
    prevGapY,
    rand,
  });

  if (kind === 'moving') {
    const headroomTop = Math.max(0, baseGapY - margin);
    const headroomBot = Math.max(0, playHeight - margin - (baseGapY + gapPx));
    const maxSafeAmp = Math.min(headroomTop, headroomBot, 58);
    const moveAmp = Math.max(0, Math.min(maxSafeAmp, 24 + progress * 32));
    const moveSpeed = 1.5 + progress * 1.0;
    return {
      kind,
      gapPx,
      baseGapY,
      gapY: baseGapY,
      moveAmp,
      moveSpeed,
      movePhase: rand() * Math.PI * 2,
      ringRadius: 0,
      ringAngle: 0,
      ringSpeed: 0,
      orbRadius: 0,
    };
  }

  if (kind === 'ring') {
    const ringRadius = gapPx * 0.54;
    return {
      kind,
      gapPx,
      baseGapY,
      gapY: baseGapY,
      moveAmp: 0,
      moveSpeed: 0,
      movePhase: 0,
      ringRadius,
      ringAngle: rand() * Math.PI * 2,
      ringSpeed: (rand() < 0.5 ? 1 : -1) * (1.8 + progress * 1.3),
      orbRadius: 15,
    };
  }

  return {
    kind,
    gapPx,
    baseGapY,
    gapY: baseGapY,
    moveAmp: 0,
    moveSpeed: 0,
    movePhase: 0,
    ringRadius: 0,
    ringAngle: 0,
    ringSpeed: 0,
    orbRadius: 0,
  };
}

/**
 * Checks circle-vs-axis-aligned-rectangle collision cleanly.
 */
export function circleIntersectsRect(cx, cy, r, rect) {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

/**
 * Evaluates collision between bird hitbox and a flame obstacle (standard, moving, narrow, or ring).
 */
export function checkObstacleHit(hb, fp) {
  const flameHW = fp.kind === 'narrow' ? 34 : 30;
  const inX = hb.x + hb.w > fp.x - flameHW && hb.x < fp.x + flameHW;
  if (inX && (hb.y < fp.gapY || hb.y + hb.h > fp.gapY + fp.gap)) {
    return true;
  }

  if (fp.kind === 'ring' && fp.ringRadius > 0) {
    const centerY = fp.gapY + fp.gap / 2;
    for (let i = 0; i < 2; i++) {
      const ang = fp.ringAngle + i * Math.PI;
      const orbX = fp.x + Math.cos(ang) * fp.ringRadius;
      const orbY = centerY + Math.sin(ang) * fp.ringRadius;
      if (circleIntersectsRect(orbX, orbY, fp.orbRadius * 0.85, hb)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Advances active power-up timers, invulnerability grace, and mode clocks.
 * Reports any power-ups that expired during this step.
 */
export function stepRunTimers(run, dtMs) {
  const safeDt = Math.max(0, dtMs);
  run.elapsedMs += safeDt;

  if (run.invulnMs > 0) {
    run.invulnMs = Math.max(0, run.invulnMs - safeDt);
  }

  const expiredPowerups = [];
  if (run.doubleScoreMs > 0) {
    run.doubleScoreMs = Math.max(0, run.doubleScoreMs - safeDt);
    if (run.doubleScoreMs === 0) expiredPowerups.push('doubleScore');
  }
  if (run.slowMoMs > 0) {
    run.slowMoMs = Math.max(0, run.slowMoMs - safeDt);
    if (run.slowMoMs === 0) expiredPowerups.push('slowMo');
  }

  let timeExpired = false;
  if (run.timeRemainingMs !== null) {
    run.timeRemainingMs = Math.max(0, run.timeRemainingMs - safeDt);
    if (run.timeRemainingMs === 0) {
      timeExpired = true;
    }
  }

  // Survival mode awards +2 base points every full second survived
  let survivalBonusAwarded = 0;
  if (run.modeId === 'survival' && !timeExpired) {
    run.survivalScoreBucketMs += safeDt;
    while (run.survivalScoreBucketMs >= 1000) {
      run.survivalScoreBucketMs -= 1000;
      const bonus = run.doubleScoreMs > 0 ? 4 : 2;
      run.score += bonus;
      survivalBonusAwarded += bonus;
    }
  }

  const effectiveTimeScale = run.slowMoMs > 0 ? POWERUPS.slowMo.timeScale : 1;

  return { timeExpired, survivalBonusAwarded, effectiveTimeScale, expiredPowerups };
}

export function activatePowerup(run, kind) {
  if (kind === 'shield') {
    run.hasShield = true;
  } else if (kind === 'doubleScore') {
    run.doubleScoreMs = POWERUPS.doubleScore.durationMs;
  } else if (kind === 'slowMo') {
    run.slowMoMs = POWERUPS.slowMo.durationMs;
  }
}

/**
 * Handles a lethal collision check against shield state.
 * Returns `'ignored'` (invulnerable), `'shield_absorbed'` (protected once), or `'fatal'`.
 */
export function resolveCollisionWithShield(run, pillar = null) {
  if (run.invulnMs > 0) return 'ignored';
  run.hadCollision = true;
  if (run.hasShield) {
    run.hasShield = false;
    run.invulnMs = 1100;
    run.combo = 0;
    if (pillar) {
      pillar.shieldHit = true;
      pillar.scored = true;
    }
    return 'shield_absorbed';
  }
  run.combo = 0;
  return 'fatal';
}

/**
 * Awards pillar pass points & increments combo once per clean obstacle pass.
 * Blocks scoring if the obstacle was already scored or hit via shield recovery.
 */
export function evaluatePillarPass(run, pillar, birdX) {
  if (pillar.scored || pillar.shieldHit) return 0;
  if (birdX <= pillar.x + 30) return 0;

  pillar.scored = true;
  run.combo += 1;
  run.maxCombo = Math.max(run.maxCombo, run.combo);

  const gained = computePassPoints({
    combo: run.combo,
    modeId: run.modeId,
    doubleScoreActive: run.doubleScoreMs > 0,
  });
  run.score += gained;
  return gained;
}

export function collectFireball(run, fireball) {
  if (!fireball || fireball.collected) return 0;
  fireball.collected = true;
  run.fireballs += 1;

  const gained = computeFireballPoints({
    modeId: run.modeId,
    doubleScoreActive: run.doubleScoreMs > 0,
  });
  run.score += gained;
  return gained;
}

export function getActiveDifficulty(run, presetId, playHeight, playerLevel = 1) {
  const diff = computeDifficulty({
    modeId: run.modeId,
    presetId,
    score: run.score,
    elapsedSec: run.elapsedMs / 1000,
    playHeight,
    playerLevel,
  });
  if (diff.tier === 'EXTREME') {
    run.reachedExtreme = true;
  }
  return diff;
}

export function chooseSpawnItem(run, rand = Math.random) {
  run.pillarsSincePowerup += 1;
  if (run.pillarsSincePowerup >= 3 && rand() < 0.22) {
    run.pillarsSincePowerup = 0;
    const pool = run.hasShield
      ? ['doubleScore', 'slowMo']
      : ['shield', 'doubleScore', 'slowMo'];
    const pick = pool[Math.floor(rand() * pool.length)];
    return { kind: 'powerup', powerupType: pick };
  }
  if (rand() < 0.5) {
    return { kind: 'fireball' };
  }
  return null;
}

export function getBirdHitbox(bird) {
  const padX = Math.round(PHYSICS.birdWidth * 0.14);
  const padY = Math.round(PHYSICS.birdHeight * 0.14);
  return {
    x: bird.x + padX,
    y: bird.y + padY,
    w: bird.w - padX * 2,
    h: bird.h - padY * 2,
  };
}
