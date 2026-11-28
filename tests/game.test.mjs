import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

import {
  ENVIRONMENTS,
  LEVELS,
  PHYSICS,
  SKINS,
  computeDifficulty,
  computeFireballPoints,
  computePassPoints,
  computePlayerLevel,
} from '../src/config.js';
import {
  activatePowerup,
  buildObstacleSpec,
  checkObstacleHit,
  chooseObstaclePattern,
  circleIntersectsRect,
  collectFireball,
  createRunState,
  evaluatePillarPass,
  pickNextGapY,
  resolveCollisionWithShield,
  stepRunTimers,
} from '../src/gameplay.js';
import {
  clearParticlePool,
  createParticlePool,
  damp,
  emitPoolParticle,
  formatElapsedTimer,
  stepParticlePool,
  wrapParallax,
} from '../src/effects.js';
import { MAX_LEADERBOARD_ENTRIES, loadSave, persistSave, recordRunResult } from '../src/storage.js';
import { AudioManager } from '../src/audio.js';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const { server } = require('../server.js');

function createMockStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('computeDifficulty scales progressively and never yields impossible gaps', () => {
  const easy = computeDifficulty({ modeId: 'classic', presetId: 'standard', score: 0, playHeight: 700 });
  const hard = computeDifficulty({ modeId: 'classic', presetId: 'standard', score: 900, playHeight: 700 });
  assert.ok(hard.speed > easy.speed);
  assert.ok(hard.interval < easy.interval);
  assert.ok(hard.gapPx <= easy.gapPx);

  // Even on hardcore + challenging on a short 360px screen, gap stays >= 2.15 * birdHeight
  const tight = computeDifficulty({ modeId: 'hardcore', presetId: 'challenging', score: 5000, playHeight: 360 });
  assert.ok(tight.gapPx >= PHYSICS.birdHeight * 2.15);
});

test('pickNextGapY keeps gaps inside playable bounds and limits abrupt vertical jumps', () => {
  const playHeight = 600;
  const gapPx = 180;
  const prevGapY = 200;
  for (let i = 0; i < 50; i++) {
    const nextY = pickNextGapY({ playHeight, gapPx, prevGapY });
    assert.ok(nextY >= 24);
    assert.ok(nextY + gapPx <= playHeight);
    assert.ok(Math.abs(nextY - prevGapY) <= playHeight * 0.42 + 1);
  }
});

test('combos award increasing bonus points and block duplicate scoring on the same pillar', () => {
  const run = createRunState('classic');
  const p1 = { x: 100, scored: false, shieldHit: false };
  const p2 = { x: 100, scored: false, shieldHit: false };
  const p3 = { x: 100, scored: false, shieldHit: false };

  assert.equal(evaluatePillarPass(run, p1, 140), 1);
  assert.equal(evaluatePillarPass(run, p1, 150), 0); // cannot re-score same pillar
  assert.equal(evaluatePillarPass(run, p2, 140), 1);
  assert.equal(evaluatePillarPass(run, p3, 140), 2); // combo 3 adds +1 bonus
  assert.equal(run.combo, 3);
  assert.equal(run.maxCombo, 3);
  assert.equal(run.score, 4);
});

test('fireballs award +5 base points once and respect doubleScore & hardcore multiplier', () => {
  const run = createRunState('hardcore');
  activatePowerup(run, 'doubleScore');
  const fb = { collected: false };

  const gained = collectFireball(run, fb);
  assert.equal(gained, 15); // 5 * 1.5 * 2 = 15
  assert.equal(run.fireballs, 1);
  assert.equal(collectFireball(run, fb), 0); // cannot double collect
});

test('shield prevents exactly one collision, grants brief grace, resets combo, and blocks exploit points', () => {
  const run = createRunState('classic');
  run.combo = 4;
  activatePowerup(run, 'shield');

  const pillar = { x: 100, scored: false, shieldHit: false };
  assert.equal(resolveCollisionWithShield(run, pillar), 'shield_absorbed');
  assert.equal(run.hasShield, false);
  assert.equal(run.combo, 0);
  assert.equal(evaluatePillarPass(run, pillar, 200), 0); // hit pillar cannot grant pass points

  // Ignored while invulnerability grace active
  assert.equal(resolveCollisionWithShield(run, pillar), 'ignored');

  // Once grace expires, next collision is fatal
  stepRunTimers(run, 1200);
  assert.equal(resolveCollisionWithShield(run, { x: 200, scored: false }), 'fatal');
});

test('doubleScore and slowMo timers work for exact durations and expire cleanly', () => {
  const run = createRunState('classic');
  activatePowerup(run, 'doubleScore');
  activatePowerup(run, 'slowMo');

  let step = stepRunTimers(run, 5000);
  assert.equal(step.effectiveTimeScale, 0.58);
  assert.equal(computePassPoints({ combo: 1, modeId: 'classic', doubleScoreActive: run.doubleScoreMs > 0 }), 2);

  // At 7500ms, slowMo (7000ms) has expired while doubleScore (10000ms) remains active
  step = stepRunTimers(run, 2500);
  assert.equal(step.effectiveTimeScale, 1);
  assert.deepEqual(step.expiredPowerups, ['slowMo']);
  assert.ok(run.doubleScoreMs > 0);

  // At 10500ms, doubleScore has expired cleanly
  step = stepRunTimers(run, 3000);
  assert.equal(run.doubleScoreMs, 0);
  assert.deepEqual(step.expiredPowerups, ['doubleScore']);
  assert.equal(computePassPoints({ combo: 1, modeId: 'classic', doubleScoreActive: run.doubleScoreMs > 0 }), 1);
});

test('difficulty progresses through EASY, NORMAL, DIFFICULT, and EXTREME stages within safe bounds', () => {
  const s0 = computeDifficulty({ modeId: 'classic', presetId: 'standard', score: 0, playHeight: 700 });
  const s1 = computeDifficulty({ modeId: 'classic', presetId: 'standard', score: 30, playHeight: 700 });
  const s2 = computeDifficulty({ modeId: 'classic', presetId: 'standard', score: 65, playHeight: 700 });
  const s3 = computeDifficulty({ modeId: 'classic', presetId: 'standard', score: 110, playHeight: 700 });

  assert.equal(s0.tier, 'EASY');
  assert.equal(s1.tier, 'NORMAL');
  assert.equal(s2.tier, 'DIFFICULT');
  assert.equal(s3.tier, 'EXTREME');
  assert.ok(s3.speed <= 7.6 && s0.speed >= 1.8);
  assert.ok(s3.interval >= 820 && s0.interval <= 2400);
});

test('obstacle patterns introduce variants progressively without impossible back-to-back hazards', () => {
  assert.equal(chooseObstaclePattern({ tier: 'EASY', lastKind: 'classic', obstacleIndex: 0 }), 'classic');

  for (let i = 0; i < 40; i++) {
    const pDiff = chooseObstaclePattern({ tier: 'DIFFICULT', lastKind: 'narrow', obstacleIndex: i });
    assert.notEqual(pDiff, 'narrow');
    assert.notEqual(pDiff, 'ring');

    const pExt = chooseObstaclePattern({ tier: 'EXTREME', lastKind: 'ring', obstacleIndex: i });
    assert.notEqual(pExt, 'ring');
  }

  const movingSpec = buildObstacleSpec({ kind: 'moving', playHeight: 600, baseGapPx: 200, progress: 0.6 });
  assert.equal(movingSpec.kind, 'moving');
  assert.ok(movingSpec.moveAmp > 0);
  assert.ok(movingSpec.baseGapY - movingSpec.moveAmp >= 24);

  const narrowSpec = buildObstacleSpec({ kind: 'narrow', playHeight: 600, baseGapPx: 200, progress: 0.8 });
  assert.ok(narrowSpec.gapPx >= PHYSICS.birdHeight * 1.92);
});

test('new obstacle collisions detect flame pillars, rotating ring orbs, and falling rocks accurately', () => {
  const pillar = { kind: 'classic', x: 200, gapY: 200, gap: 180, ringRadius: 0, ringAngle: 0, orbRadius: 0 };
  const safeBird = { x: 185, y: 260, w: 68, h: 52 };
  const topHitBird = { x: 185, y: 170, w: 68, h: 52 };
  assert.equal(checkObstacleHit(safeBird, pillar), false);
  assert.equal(checkObstacleHit(topHitBird, pillar), true);

  const ring = {
    kind: 'ring',
    x: 200,
    gapY: 160,
    gap: 220,
    ringRadius: 118,
    ringAngle: 0,
    orbRadius: 16,
  };
  const centerPass = { x: 170, y: 245, w: 60, h: 48 };
  const orbHit = { x: 295, y: 248, w: 60, h: 48 };
  assert.equal(checkObstacleHit(centerPass, ring), false);
  assert.equal(checkObstacleHit(orbHit, ring), true);

  assert.equal(circleIntersectsRect(210, 260, 17, centerPass), true);
  assert.equal(circleIntersectsRect(400, 260, 17, centerPass), false);
});

test('Time Attack ends after exactly 60 seconds and Survival awards per-second points', () => {
  const ta = createRunState('timeAttack');
  assert.equal(stepRunTimers(ta, 59500).timeExpired, false);
  assert.equal(stepRunTimers(ta, 500).timeExpired, true);
  assert.equal(ta.timeRemainingMs, 0);

  const surv = createRunState('survival');
  const res = stepRunTimers(surv, 3200);
  assert.equal(res.survivalBonusAwarded, 6); // 3 full seconds * 2 pts
  assert.equal(surv.score, 6);
});

test('storage persists profile, level-ups, skins, environments, and avoids duplicate achievement unlocks', () => {
  const storage = createMockStorage({ flappyFireBest: '42' });
  const save = loadSave(storage);
  assert.equal(save.bestByMode.classic, 42);
  assert.equal(save.stats.currentLevel, 1);
  assert.deepEqual(save.unlockedSkins, ['original']);
  assert.deepEqual(save.unlockedEnvironments, ['volcano']);

  save.settings.soundEnabled = false;
  save.settings.difficulty = 'challenging';

  // Run 1: reaches high score & combo, unlocking achievements and skins
  const r1 = recordRunResult(
    save,
    {
      modeId: 'classic',
      score: 260,
      fireballs: 16,
      maxCombo: 10,
      survivalSec: 0,
      hadCollision: true,
      reachedExtreme: true,
      reason: 'crash',
    },
    storage
  );

  assert.equal(r1.isNewBest, true);
  assert.equal(r1.isTopFive, true);
  assert.equal(r1.leveledUpTo?.level, 2); // 1 game played caps at Lv.2 until minGames increases
  assert.ok(save.unlockedSkins.includes('flame'));
  assert.ok(save.unlockedSkins.includes('golden'));
  assert.ok(save.unlockedSkins.includes('shadow'));
  assert.ok(save.unlockedSkins.includes('legendary'));
  assert.ok(save.achievements.includes('first_flight'));
  assert.ok(save.achievements.includes('combo_master'));
  assert.ok(save.achievements.includes('high_scorer'));
  assert.ok(save.achievements.includes('volcano_master'));
  assert.ok(!save.achievements.includes('untouchable'));

  // Run 2: repeat same metrics -> previously earned achievements do not unlock again
  const r2 = recordRunResult(
    save,
    {
      modeId: 'timeAttack',
      score: 120,
      fireballs: 35, // total fireballs = 51 -> unlocks fire_collector
      maxCombo: 10,
      survivalSec: 60,
      hadCollision: false,
      reachedExtreme: false,
      reason: 'timeup',
    },
    storage
  );

  assert.equal(r2.leveledUpTo?.level, 3); // 380 total score, 2 games -> Lv.3 Frost Seeker -> unlocks Frozen World
  assert.ok(save.unlockedEnvironments.includes('frozen'));
  assert.ok(r2.unlockedNow.some((a) => a.id === 'fire_collector'));
  assert.ok(r2.unlockedNow.some((a) => a.id === 'untouchable'));
  assert.ok(!r2.unlockedNow.some((a) => a.id === 'first_flight')); // never re-unlocked

  // Select unlocked skin and environment and verify reload persistence
  save.settings.selectedSkin = 'golden';
  save.settings.selectedEnvironment = 'frozen';
  recordRunResult(save, { modeId: 'survival', score: 10, fireballs: 0, maxCombo: 1, survivalSec: 46 }, storage);

  const reloaded = loadSave(storage);
  assert.equal(reloaded.bestByMode.classic, 260);
  assert.equal(reloaded.stats.totalGames, 3);
  assert.equal(reloaded.stats.totalScore, 390);
  assert.equal(reloaded.stats.currentLevel, 4);
  assert.ok(reloaded.unlockedEnvironments.includes('desert'));
  assert.equal(reloaded.settings.selectedSkin, 'golden');
  assert.equal(reloaded.settings.selectedEnvironment, 'frozen');
  assert.equal(reloaded.settings.soundEnabled, false);
  assert.ok(reloaded.achievements.includes('survivor'));
});

test('computePlayerLevel evaluates score and games thresholds cleanly across all 6 levels', () => {
  assert.equal(LEVELS.length, 6);
  assert.equal(SKINS.length, 5);
  assert.equal(ENVIRONMENTS.length, 4);

  assert.equal(computePlayerLevel(0, 0).current.level, 1);
  assert.equal(computePlayerLevel(50, 0).current.level, 1); // needs minGames: 1 for Lv.2
  assert.equal(computePlayerLevel(50, 1).current.level, 2);
  assert.equal(computePlayerLevel(500, 4).current.level, 5);
  assert.equal(computePlayerLevel(900, 6).current.level, 6);
});

test('server serves all game assets with proper MIME types and blocks protected paths', async () => {
  const send = (url) =>
    new Promise((resolve) => {
      let status = 0;
      let headers = {};
      server.emit(
        'request',
        { url },
        {
          writeHead(code, hdrs) {
            status = code;
            headers = hdrs;
          },
          end(body) {
            resolve({ status, type: headers['Content-Type'], bytes: body ? body.length : 0 });
          },
        }
      );
    });

  const checks = [
    ['/', 200, 'text/html'],
    ['/styles.css', 200, 'text/css'],
    ['/game.js', 200, 'text/javascript'],
    ['/src/config.js', 200, 'text/javascript'],
    ['/src/gameplay.js', 200, 'text/javascript'],
    ['/src/storage.js', 200, 'text/javascript'],
    ['/src/audio.js', 200, 'text/javascript'],
    ['/src/effects.js', 200, 'text/javascript'],
    ['/bird.png', 200, 'image/png'],
    ['/aag.mp3', 200, 'audio/mpeg'],
    ['/death_sound.mp3', 200, 'audio/mpeg'],
    ['/nonexistent.xyz', 404, 'text/plain'],
    ['/server.js', 403, 'text/plain'],
    ['/package.json', 403, 'text/plain'],
    ['/../etc/passwd', 403, 'text/plain'],
  ];

  for (const [url, expectedStatus, expectedMimePrefix] of checks) {
    const res = await send(url);
    assert.equal(res.status, expectedStatus, `Expected ${expectedStatus} for ${url}, got ${res.status}`);
    assert.ok(
      res.type.startsWith(expectedMimePrefix),
      `Expected MIME ${expectedMimePrefix} for ${url}, got ${res.type}`
    );
    if (expectedStatus === 200) {
      assert.ok(res.bytes > 0, `Expected non-empty body for ${url}`);
    }
  }
});

test('all DOM IDs referenced by game.js exist in index.html and HTML/CSS follow accessibility & dialog contracts', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const gameSrc = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

  const idMatches = [...gameSrc.matchAll(/getElementById\(['"]([A-Za-z0-9_-]+)['"]\)/g)];
  assert.ok(idMatches.length > 20);
  for (const [, id] of idMatches) {
    assert.ok(
      html.includes(`id="${id}"`),
      `Missing id="${id}" in index.html referenced by game.js`
    );
  }

  // Accessibility & modern dialog contracts
  assert.ok(!html.includes('user-scalable=no'));
  assert.ok(!html.includes('onclick='));
  assert.ok(!/<dialog[^>]*role=["']dialog["']/.test(html));
  assert.ok(!/<dialog[^>]*aria-modal/.test(html));
  assert.match(html, /<img[^>]*src="bird\.png"[^>]*width="512"[^>]*height="384"[^>]*alt="/);

  assert.match(css, /dialog\.arcade-dialog:modal\s*\{[^}]*overscroll-behavior:\s*contain/);
  assert.match(css, /dialog\.arcade-dialog::backdrop\s*\{[^}]*overflow:\s*hidden[^}]*overscroll-behavior:\s*contain/);
  assert.match(css, /transition-behavior:\s*allow-discrete/);
});

test('server enforces HTTP methods, input validation, HEAD headers, and CSP security headers', async () => {
  const sendReq = (method, url) =>
    new Promise((resolve) => {
      let status = 0;
      let headers = {};
      server.emit(
        'request',
        { method, url },
        {
          writeHead(code, hdrs) {
            status = code;
            headers = hdrs;
          },
          end(body) {
            resolve({ status, headers, bytes: body ? body.length : 0 });
          },
        }
      );
    });

  const headCss = await sendReq('HEAD', '/styles.css');
  assert.equal(headCss.status, 200);
  assert.equal(headCss.bytes, 0);
  assert.ok(headCss.headers['Content-Type'].startsWith('text/css'));
  assert.ok(Number(headCss.headers['Content-Length']) > 0);
  assert.equal(headCss.headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(headCss.headers['X-Frame-Options'], 'DENY');
  assert.equal(headCss.headers['Referrer-Policy'], 'no-referrer');
  assert.equal(headCss.headers['Cross-Origin-Resource-Policy'], 'same-origin');
  assert.ok(headCss.headers['Content-Security-Policy'].includes("script-src 'self'"));
  assert.ok(headCss.headers['Content-Security-Policy'].includes("frame-ancestors 'none'"));

  const postRes = await sendReq('POST', '/index.html');
  assert.equal(postRes.status, 405);
  assert.equal(postRes.headers.Allow, 'GET, HEAD');

  assert.equal((await sendReq('GET', '/%E0%A4%A')).status, 400);
  assert.equal((await sendReq('GET', '/file%00.js')).status, 400);
  assert.equal((await sendReq('GET', `/${'a'.repeat(2100)}`)).status, 414);
  assert.equal((await sendReq('GET', '/.git/config')).status, 403);
  assert.equal((await sendReq('GET', '/tests/game.test.mjs')).status, 403);
  assert.equal((await sendReq('GET', '/README.md')).status, 403);
  assert.equal((await sendReq('GET', '/src')).status, 404);
});

test('storage maintains Top-10 local leaderboard sorted by score and sanitizes corrupted save data', () => {
  assert.equal(MAX_LEADERBOARD_ENTRIES, 10);

  const storage = createMockStorage();
  const save = loadSave(storage);

  const modes = ['classic', 'timeAttack', 'survival', 'hardcore'];
  for (let i = 1; i <= 12; i += 1) {
    recordRunResult(
      save,
      {
        modeId: modes[i % modes.length],
        score: i * 15,
        fireballs: i,
        maxCombo: i,
        survivalSec: 12,
        hadCollision: i % 2 === 0,
        reachedExtreme: false,
        reason: 'crash',
      },
      storage
    );
  }

  const reloaded = loadSave(storage);
  assert.equal(reloaded.leaderboard.length, 10);
  assert.equal(reloaded.leaderboard[0].score, 180);
  assert.equal(reloaded.leaderboard[9].score, 45);

  const corruptStorage = createMockStorage({
    flappyFireSave_v2: JSON.stringify({
      bestByMode: { classic: -50, timeAttack: 'abc' },
      stats: { totalGames: -4, totalScore: 'NaN' },
      leaderboard: [
        { score: -10, modeId: 'classic' },
        { score: 42, modeId: 'unknownMode', date: '2026-11-29T12:00:00Z' },
      ],
      settings: {
        soundEnabled: true,
        masterVolume: 5,
        sfxVolume: -1,
        musicVolume: 'bad',
        difficulty: 'impossible',
        selectedMode: 'bogus',
        soundCues: { flap: false, pass: true },
      },
    }),
  });

  const sanitized = loadSave(corruptStorage);
  assert.equal(sanitized.bestByMode.classic, 0);
  assert.equal(sanitized.bestByMode.timeAttack, 0);
  assert.equal(sanitized.stats.totalGames, 0);
  assert.equal(sanitized.leaderboard.length, 1);
  assert.equal(sanitized.leaderboard[0].score, 42);
  assert.equal(sanitized.leaderboard[0].modeId, 'classic');
  assert.equal(sanitized.leaderboard[0].date, '2026-11-29');
  assert.equal(sanitized.settings.masterVolume, 1);
  assert.equal(sanitized.settings.sfxVolume, 0);
  assert.equal(sanitized.settings.musicVolume, 0.35);
  assert.equal(sanitized.settings.difficulty, 'standard');
  assert.equal(sanitized.settings.selectedMode, 'classic');
  assert.equal(sanitized.settings.soundCues.flap, false);
  assert.equal(sanitized.settings.soundCues.pass, true);
  assert.equal(sanitized.settings.soundCues.fireball, true);
  persistSave(sanitized, corruptStorage);
  assert.equal(loadSave(corruptStorage).settings.soundCues.flap, false);
});

test('AudioManager scales volumes with masterVolume, respects cue toggles, enforces cooldowns, and stops SFX safely', () => {
  const settings = {
    soundEnabled: true,
    masterVolume: 0.5,
    sfxVolume: 0.8,
    musicVolume: 0.4,
    soundCues: {
      flap: false,
      pass: true,
      fireball: true,
      powerup: true,
      death: true,
    },
  };

  const makeMockAudioEl = () => ({
    volume: 1,
    currentTime: 5,
    playCount: 0,
    pauseCount: 0,
    pause() {
      this.pauseCount += 1;
    },
    play() {
      this.playCount += 1;
      return Promise.resolve();
    },
  });

  const scoreEl = makeMockAudioEl();
  const deathEl = makeMockAudioEl();
  const audio = new AudioManager({ scoreEl, deathEl, getSettings: () => settings });

  assert.ok(Math.abs(audio.sfxGain() - 0.4) < 1e-9);
  assert.ok(Math.abs(audio.musicGain() - 0.2) < 1e-9);
  assert.equal(audio.isCueEnabled('flap'), false);
  assert.equal(audio.isCueEnabled('pass'), true);

  audio.playFlap();
  audio.playFireball();
  audio.playFireball(); // blocked by 90ms overlap cooldown
  assert.equal(scoreEl.playCount, 1);
  assert.ok(Math.abs(scoreEl.volume - 0.4) < 1e-9);

  audio.playDeath();
  audio.playDeath(); // blocked by 250ms overlap cooldown
  assert.equal(deathEl.playCount, 1);
  assert.equal(scoreEl.currentTime, 0);

  audio.stopAllSfx();
  assert.equal(deathEl.currentTime, 0);
  assert.ok(deathEl.pauseCount >= 2);

  settings.soundEnabled = false;
  assert.equal(audio.sfxGain(), 0);
  assert.equal(audio.musicGain(), 0);
});

test('damp, wrapParallax, and formatElapsedTimer stay frame-rate independent and seam-free', () => {
  // Two 60Hz steps (~33.33ms total) must match four 120Hz steps (same 33.33ms elapsed)
  let r60 = 0;
  for (let i = 0; i < 2; i++) r60 = damp(r60, -27, 17, 100 / 6);

  let r120 = 0;
  for (let i = 0; i < 4; i++) r120 = damp(r120, -27, 17, 100 / 12);

  assert.ok(Math.abs(r60 - r120) < 1e-9);

  let offset = 15;
  for (let i = 0; i < 250; i++) {
    offset = wrapParallax(offset, 4.3, 1200);
    assert.ok(offset >= 0 && offset < 1200);
  }

  assert.equal(formatElapsedTimer(0), '00:00.0');
  assert.equal(formatElapsedTimer(12480), '00:12.4');
  assert.equal(formatElapsedTimer(65950), '01:05.9');
});

test('createParticlePool reuses pre-allocated slots, enforces caps, and recycles expired particles cleanly', () => {
  const pool = createParticlePool(6);
  assert.equal(pool.items.length, 6);

  for (let i = 0; i < 10; i++) {
    emitPoolParticle(pool, { x: i, y: i, life: 0.4, maxLife: 1, decay: 0.2 }, false);
  }
  assert.equal(pool.activeCount, 6);
  assert.equal(pool.items.length, 6);

  // Priority burst overwrites cleanly without growing array memory
  emitPoolParticle(pool, { x: 99, y: 99, life: 0.2, maxLife: 1, decay: 0.2 }, true);
  assert.equal(pool.activeCount, 6);
  assert.equal(pool.items.length, 6);

  for (let step = 0; step < 5; step++) {
    stepParticlePool(pool, 1000 / 60);
  }
  assert.equal(pool.activeCount, 0);

  emitPoolParticle(pool, { x: 5, y: 5, life: 1, maxLife: 1, decay: 0.01 }, true);
  clearParticlePool(pool);
  assert.equal(pool.activeCount, 0);
  assert.equal(pool.items[0].active, false);
});

test('gameplay hitboxes remain unchanged and obstacle rendering aligns collision widths with debug disabled by default', () => {
  assert.equal(PHYSICS.birdWidth, 96);
  assert.equal(PHYSICS.birdHeight, 72);

  const gameSrc = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  const gameplaySrc = fs.readFileSync(new URL('../src/gameplay.js', import.meta.url), 'utf8');

  assert.match(gameplaySrc, /flameHW\s*=\s*fp\.kind\s*===\s*'narrow'\s*\?\s*34\s*:\s*30/);
  assert.match(gameSrc, /const hw\s*=\s*kind\s*===\s*'narrow'\s*\?\s*34\s*:\s*30/);
  assert.match(gameSrc, /new URLSearchParams\(window\.location\.search\)\.get\('debugHitboxes'\)\s*===\s*'1'/);
  assert.ok(!gameSrc.includes('shadowBlur = '));
});
