import { AudioManager } from './src/audio.js';
import {
  clearParticlePool,
  createParticlePool,
  damp,
  emitPoolParticle,
  formatElapsedTimer,
  stepParticlePool,
  wrapParallax,
} from './src/effects.js';
import {
  ACHIEVEMENTS,
  DIFFICULTY_PRESETS,
  ENVIRONMENTS,
  GAME_MODES,
  LEVELS,
  PHYSICS,
  POWERUPS,
  SKINS,
  computePlayerLevel,
} from './src/config.js';
import {
  activatePowerup,
  buildObstacleSpec,
  checkObstacleHit,
  chooseObstaclePattern,
  chooseSpawnItem,
  circleIntersectsRect,
  collectFireball,
  createRunState,
  evaluatePillarPass,
  getActiveDifficulty,
  getBirdHitbox,
  resolveCollisionWithShield,
  stepRunTimers,
} from './src/gameplay.js';
import {
  createDefaultSave,
  getOverallBest,
  loadSave,
  persistSave,
  recordRunResult,
} from './src/storage.js';

// ── Game States ────────────────────────────────────────────
const STATE = { IDLE: 0, PLAYING: 1, DEAD: 2, PAUSED: 3 };
let state = STATE.IDLE;

// ── DOM References ─────────────────────────────────────────
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const hudEl = document.getElementById('hud');
const hudCardScoreEl = document.getElementById('hudCardScore');
const hudCardFireballsEl = document.getElementById('hudCardFireballs');
const hudCardBestEl = document.getElementById('hudCardBest');
const hudCardStatusEl = document.getElementById('hudCardStatus');
const hudCardLevelEl = document.getElementById('hudCardLevel');
const scoreEl = document.getElementById('score');
const fireballCountEl = document.getElementById('fireballCount');
const bestScoreEl = document.getElementById('bestScore');
const modeStatusLabelEl = document.getElementById('modeStatusLabel');
const modeStatusValEl = document.getElementById('modeStatusVal');
const hudLevelBadgeEl = document.getElementById('hudLevelBadge');
const toastBannerEl = document.getElementById('toastBanner');
const comboPillEl = document.getElementById('comboPill');
const comboTextEl = document.getElementById('comboText');
const puShieldEl = document.getElementById('puShield');
const puDoubleEl = document.getElementById('puDouble');
const puDoubleTimeEl = document.getElementById('puDoubleTime');
const puDoubleFillEl = document.getElementById('puDoubleFill');
const puSlowEl = document.getElementById('puSlow');
const puSlowTimeEl = document.getElementById('puSlowTime');
const puSlowFillEl = document.getElementById('puSlowFill');

const startScreenEl = document.getElementById('startScreen');
const gameOverScreenEl = document.getElementById('gameOverScreen');
const pauseDialog = document.getElementById('pauseDialog');
const settingsDialog = document.getElementById('settingsDialog');
const leaderboardDialog = document.getElementById('leaderboardDialog');
const customizeDialog = document.getElementById('customizeDialog');

const menuLevelRankEl = document.getElementById('menuLevelRank');
const menuLevelNumEl = document.getElementById('menuLevelNum');
const menuBestModeLabelEl = document.getElementById('menuBestModeLabel');
const menuBestScoreEl = document.getElementById('menuBestScore');
const menuCharacterFrameEl = document.getElementById('menuCharacterFrame');
const menuSkinLabelEl = document.getElementById('menuSkinLabel');
const menuWorldLabelEl = document.getElementById('menuWorldLabel');
const skinGridEl = document.getElementById('skinGrid');
const envGridEl = document.getElementById('envGrid');
const modeGridEl = document.getElementById('modeGrid');
const modeDescriptionEl = document.getElementById('modeDescription');

const finalModeBadgeEl = document.getElementById('finalModeBadge');
const gameOverTitleEl = document.getElementById('gameOverTitle');
const newBestLabelEl = document.getElementById('newBestLabel');
const finalScoreEl = document.getElementById('finalScore');
const finalBestScoreEl = document.getElementById('finalBestScore');
const finalFireballsEl = document.getElementById('finalFireballs');
const finalMaxComboEl = document.getElementById('finalMaxCombo');
const finalSurvivalRowEl = document.getElementById('finalSurvivalRow');
const finalSurvivalTimeEl = document.getElementById('finalSurvivalTime');
const runUnlocksBoxEl = document.getElementById('runUnlocksBox');

// Settings & Pause controls
const settingSoundToggle = document.getElementById('settingSoundToggle');
const settingMasterRange = document.getElementById('settingMasterRange');
const settingMasterOut = document.getElementById('settingMasterOut');
const settingSfxRange = document.getElementById('settingSfxRange');
const settingSfxOut = document.getElementById('settingSfxOut');
const settingMusicRange = document.getElementById('settingMusicRange');
const settingMusicOut = document.getElementById('settingMusicOut');
const settingMotionToggle = document.getElementById('settingMotionToggle');
const difficultyGroup = document.getElementById('difficultyGroup');

const cueFlapToggle = document.getElementById('cueFlapToggle');
const cuePassToggle = document.getElementById('cuePassToggle');
const cueFireballToggle = document.getElementById('cueFireballToggle');
const cuePowerupToggle = document.getElementById('cuePowerupToggle');
const cueDeathToggle = document.getElementById('cueDeathToggle');

const pauseSoundToggle = document.getElementById('pauseSoundToggle');
const pauseMasterRange = document.getElementById('pauseMasterRange');
const pauseMasterOut = document.getElementById('pauseMasterOut');
const pauseSfxRange = document.getElementById('pauseSfxRange');
const pauseSfxOut = document.getElementById('pauseSfxOut');
const pauseMusicRange = document.getElementById('pauseMusicRange');
const pauseMusicOut = document.getElementById('pauseMusicOut');
const pauseMotionToggle = document.getElementById('pauseMotionToggle');

const leaderboardBodyEl = document.getElementById('leaderboardBody');
const leaderboardFilterGroupEl = document.getElementById('leaderboardFilterGroup');
const modeBestSummaryEl = document.getElementById('modeBestSummary');
const achievementsListEl = document.getElementById('achievementsList');
const levelsListEl = document.getElementById('levelsList');
const profileLevelTitleEl = document.getElementById('profileLevelTitle');
const profileLevelNextEl = document.getElementById('profileLevelNext');
const profileLevelBarFillEl = document.getElementById('profileLevelBarFill');
const profileUnlocksSummaryEl = document.getElementById('profileUnlocksSummary');
const statTotalGamesEl = document.getElementById('statTotalGames');
const statTotalScoreEl = document.getElementById('statTotalScore');
const statOverallBestEl = document.getElementById('statOverallBest');
const statTotalFireballsEl = document.getElementById('statTotalFireballs');
const statBestComboEl = document.getElementById('statBestCombo');
const statBestSurvivalEl = document.getElementById('statBestSurvival');
const resetProgressBtn = document.getElementById('resetProgressBtn');

// ── Save Data & Audio ──────────────────────────────────────
let save = loadSave();
let run = createRunState(save.settings.selectedMode);

const audio = new AudioManager({
  scoreEl: document.getElementById('scoreSound'),
  deathEl: document.getElementById('deathSound'),
  getSettings: () => save.settings,
});

function isReducedMotion() {
  return Boolean(
    save.settings.reducedMotion ||
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
}

function syncReducedMotionBodyAttr() {
  document.body.dataset.reducedMotion = String(isReducedMotion());
}

// ── Top-Layer Dialog Helpers (with Firefox/Safari Fallback) ──
let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    supportsDisplayTransition = false;
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

async function closeTopLayer(dialog, returnValue = '') {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 400)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close(returnValue);
}

function installClosedByFallback() {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) closeTopLayer(dialog);
    });
  }
}

// ── Canvas & DPR Scaling ───────────────────────────────────
let W = 0;
let H = 0;
let dpr = 1;
let GROUND_H = 0;
let BIRD_X = 0;

function resize() {
  const nextW = window.visualViewport ? Math.round(window.visualViewport.width) : window.innerWidth;
  const nextH = window.visualViewport ? Math.round(window.visualViewport.height) : window.innerHeight;
  const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

  if (nextW === W && nextH === H && nextDpr === dpr && canvas.width > 0) {
    return;
  }

  W = nextW;
  H = nextH;
  dpr = nextDpr;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  GROUND_H = Math.round(H * 0.10);
  BIRD_X = Math.round(W * 0.18);
  const playH = Math.max(120, H - GROUND_H);

  if (state !== STATE.IDLE) {
    bird.x = BIRD_X;
    bird.y = Math.max(0, Math.min(bird.y, playH - bird.h));
    for (const fp of firePairs) {
      fp.gap = Math.min(fp.gap, playH * 0.72);
      fp.gapY = Math.max(20, Math.min(fp.gapY, playH - fp.gap - 20));
      fp.baseGapY = Math.max(20, Math.min(fp.baseGapY, playH - fp.gap - 20));
      fp.bottomJet.nozzleY = playH;
    }
  } else {
    bird.x = BIRD_X;
    bird.y = H / 2 - bird.h / 2;
  }

  initSmokeClouds();
  ensureAmbientParticles();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 80));
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', resize);
}

// ── Character Asset & Entity ───────────────────────────────
const birdImg = new Image();
let birdImgFailed = false;
birdImg.addEventListener('error', () => {
  birdImgFailed = true;
});
birdImg.src = 'bird.png';

function activeCharacterEffect() {
  return SKINS.find((s) => s.id === save.settings.selectedSkin) || SKINS[0];
}

function activeEnvironment() {
  return ENVIRONMENTS.find((e) => e.id === save.settings.selectedEnvironment) || ENVIRONMENTS[0];
}

const MAX_FX_PARTICLES = 180;
const MAX_AMBIENT_PARTICLES = 84;
const fxPool = createParticlePool(MAX_FX_PARTICLES);
const ambientPool = createParticlePool(MAX_AMBIENT_PARTICLES);

let shockwaves = [];
let floatingTexts = [];
let shakeAmount = 0;
let flashAlpha = 0;
let flashColor = '255, 80, 0';
let ambientDustTimer = 0;
let lavaSparkTimer = 0;
let sideFlameSparkTimer = 0;

let debugHitboxes =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debugHitboxes') === '1';

const bird = {
  x: 0,
  y: 0,
  vy: 0,
  w: PHYSICS.birdWidth,
  h: PHYSICS.birdHeight,
  rot: 0,
  scaleX: 1,
  scaleY: 1,
  glowBoost: 0,
  holding: false,
  trailTimer: 0,
  deathSplashed: false,

  reset() {
    this.x = BIRD_X;
    this.y = H / 2 - this.h / 2;
    this.vy = 0;
    this.rot = 0;
    this.scaleX = 1;
    this.scaleY = 1;
    this.glowBoost = 0;
    this.holding = false;
    this.trailTimer = 0;
    this.deathSplashed = false;
  },

  flap() {
    this.vy = PHYSICS.flapVel;
    this.holding = true;
    if (!isReducedMotion()) {
      this.scaleX = 1.11;
      this.scaleY = 0.89;
      this.glowBoost = 0.9;
      spawnFlapBurst();
    }
    audio.playFlap();
  },

  releaseFlap() {
    this.holding = false;
  },

  pulseReaction() {
    if (!isReducedMotion()) {
      this.scaleX = 1.18;
      this.scaleY = 1.18;
      this.glowBoost = 1.0;
    }
  },

  update(dt) {
    const scale = frameScale(dt);
    if (this.holding && this.vy < 0) this.vy += PHYSICS.holdBonus * scale;
    this.vy = Math.min(this.vy + PHYSICS.gravity * scale, PHYSICS.maxFall);
    this.y += this.vy * scale;

    // Frame-rate-independent smooth rotation curve across rising, apex glide, and falling dive
    let targetRot;
    let rotRatePerSec;
    if (this.vy < -0.6) {
      targetRot = Math.max(this.vy * 3.4, -27);
      rotRatePerSec = 17;
    } else if (this.vy <= 1.8) {
      targetRot = this.vy * 4.2;
      rotRatePerSec = 10;
    } else {
      targetRot = Math.min((this.vy - 1.4) * 11.2, 76);
      rotRatePerSec = 8.5;
    }
    this.rot = damp(this.rot, targetRot, rotRatePerSec, dt);

    // Subtle rising flutter paired with delta-time damped squash/stretch recovery
    const flutter =
      !isReducedMotion() && this.vy < -0.5
        ? Math.sin(performance.now() / 60) * 0.03
        : 0;
    this.scaleX = damp(this.scaleX, 1 - flutter, 13, dt);
    this.scaleY = damp(this.scaleY, 1 + flutter, 13, dt);
    this.glowBoost = Math.max(0, this.glowBoost - (dt / 1000) * 2.2);

    // Dynamic tail fire trail & rising embers
    if (!isReducedMotion()) {
      this.trailTimer += dt;
      const cadence = this.vy < 0 ? 24 : this.vy > 4.2 ? 32 : 50;
      while (this.trailTimer >= cadence) {
        this.trailTimer -= cadence;
        spawnTrailParticle();
      }
    }
  },

  draw() {
    const effect = activeCharacterEffect();
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const t = isReducedMotion() ? 0 : performance.now() / 1000;

    ctx.save();
    ctx.translate(cx, cy);

    // Invulnerability blink after shield breaks
    if (run.invulnMs > 0 && Math.floor(run.invulnMs / 80) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    // Soft dual-layer molten orange & skin aura behind original character (zero shadowBlur cost)
    const auraRadius = this.w * (0.76 + this.glowBoost * 0.22);
    const auraGrd = ctx.createRadialGradient(0, 0, this.w * 0.14, 0, 0, auraRadius);
    auraGrd.addColorStop(0, `${effect.auraColor}66`);
    auraGrd.addColorStop(0.45, `${effect.auraColor}2e`);
    auraGrd.addColorStop(0.78, 'rgba(255, 88, 18, 0.10)');
    auraGrd.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = auraGrd;
    ctx.beginPath();
    ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
    ctx.fill();

    // Optional Skin aura ring (Flame / Golden / Shadow / Legendary)
    if (effect.ringColor) {
      ctx.save();
      ctx.strokeStyle = effect.ringColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, this.w * 0.56, this.h * 0.60, t * 0.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active Double Score golden halo
    if (run.doubleScoreMs > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 216, 77, 0.78)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, this.w * 0.62, this.h * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active Shield luminous barrier
    if (run.hasShield) {
      ctx.save();
      const pulse = isReducedMotion() ? 0 : Math.sin(t * 5) * 3;
      const rx = this.w * 0.66 + pulse;
      const ry = this.h * 0.70 + pulse;
      const shieldGrd = ctx.createRadialGradient(0, 0, rx * 0.45, 0, 0, rx);
      shieldGrd.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
      shieldGrd.addColorStop(0.75, 'rgba(56, 189, 248, 0.20)');
      shieldGrd.addColorStop(1, 'rgba(186, 230, 253, 0.55)');
      ctx.fillStyle = shieldGrd;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    ctx.rotate((this.rot * Math.PI) / 180);
    ctx.scale(this.scaleX, this.scaleY);

    // Subtle warm silhouette rim light backing bird.png cleanly
    const rimR = this.w * 0.52;
    const rimGrd = ctx.createRadialGradient(0, 0, rimR * 0.35, 0, 0, rimR);
    rimGrd.addColorStop(0, `rgba(255, 138, 36, ${0.22 + this.glowBoost * 0.16})`);
    rimGrd.addColorStop(1, 'rgba(255, 80, 0, 0)');
    ctx.fillStyle = rimGrd;
    ctx.beginPath();
    ctx.ellipse(0, 0, rimR, this.h * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();

    if (birdImg.complete && birdImg.naturalWidth > 0) {
      ctx.drawImage(birdImg, -this.w / 2, -this.h / 2, this.w, this.h);
    } else {
      ctx.fillStyle = '#f5c518';
      ctx.beginPath();
      ctx.ellipse(0, 0, this.w / 2, this.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Legendary Fire golden crown crest drawn cleanly above original face
    if (effect.crown) {
      ctx.fillStyle = '#ffd84d';
      ctx.strokeStyle = '#ff6b1a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-16, -this.h / 2 + 2);
      ctx.lineTo(-14, -this.h / 2 - 11);
      ctx.lineTo(-5, -this.h / 2 - 3);
      ctx.lineTo(0, -this.h / 2 - 14);
      ctx.lineTo(5, -this.h / 2 - 3);
      ctx.lineTo(14, -this.h / 2 - 11);
      ctx.lineTo(16, -this.h / 2 + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Comical orbiting dizzy stars during crash tumble
    if (state === STATE.DEAD && !isReducedMotion()) {
      ctx.save();
      ctx.translate(cx, this.y - 6);
      for (let i = 0; i < 3; i++) {
        const ang = t * 7 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(ang) * 24;
        const sy = Math.sin(ang) * 7;
        ctx.fillStyle = i % 2 === 0 ? '#ffd84d' : '#ff8811';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✦', sx, sy);
      }
      ctx.restore();
    }
  },
};

function frameScale(dt) {
  return Math.min(Math.max(dt, 0) / PHYSICS.frameMs, 2.5);
}

// ── Particle Pools, In-Place Compaction & Screen Effects ───
function compactInPlace(arr, keepFn) {
  let writeIdx = 0;
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    if (keepFn(item)) {
      arr[writeIdx++] = item;
    }
  }
  arr.length = writeIdx;
}

const MAX_JET_PARTICLES = 56;

function triggerShake(amount) {
  if (isReducedMotion()) return;
  shakeAmount = Math.max(shakeAmount, amount);
}

function triggerFlash(alpha, rgb = '255, 80, 0') {
  if (isReducedMotion()) return;
  flashAlpha = Math.max(flashAlpha, alpha);
  flashColor = rgb;
}

function getBirdTailPos() {
  const rad = (bird.rot * Math.PI) / 180;
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);
  const localX = -bird.w * 0.40;
  const localY = 3 + (Math.random() - 0.5) * 14;
  return {
    x: bird.x + bird.w / 2 + localX * cosR - localY * sinR,
    y: bird.y + bird.h / 2 + localX * sinR + localY * cosR,
  };
}

function spawnFlapBurst() {
  const colors = activeCharacterEffect().trailColors;
  const tail = getBirdTailPos();
  for (let i = 0; i < 4; i++) {
    emitPoolParticle(
      fxPool,
      {
        kind: i % 2 === 0 ? 'fire' : 'spark',
        x: tail.x + (Math.random() - 0.5) * 6,
        y: tail.y + (Math.random() - 0.5) * 6,
        vx: -(1.8 + Math.random() * 2.2),
        vy: 0.7 + Math.random() * 1.4,
        ay: -0.02,
        r: i % 2 === 0 ? 3.2 + Math.random() * 2.5 : 1.6 + Math.random() * 1.4,
        life: 0.9,
        maxLife: 0.9,
        decay: 0.042 + Math.random() * 0.018,
        drag: 0.95,
        shrink: 0.95,
        color: colors[i % colors.length],
        coreColor: '#fff6cf',
      },
      true
    );
  }
}

function spawnTrailParticle() {
  const effect = activeCharacterEffect();
  const colors = effect.trailColors;
  const tail = getBirdTailPos();
  const isEmber = Math.random() < 0.38;
  emitPoolParticle(
    fxPool,
    {
      kind: isEmber ? 'ember' : 'fire',
      x: tail.x,
      y: tail.y,
      vx: -(1.3 + Math.random() * 1.6),
      vy: isEmber ? -(0.35 + Math.random() * 0.7) : (Math.random() - 0.5) * 0.7,
      ay: isEmber ? -0.015 : 0,
      r: isEmber ? 1.8 + Math.random() * 1.6 : 2.8 + Math.random() * 2.8,
      life: 1.0,
      maxLife: 1.0,
      decay: isEmber ? 0.024 + Math.random() * 0.014 : 0.042 + Math.random() * 0.015,
      drag: 0.97,
      shrink: isEmber ? 0.985 : 0.945,
      driftPhase: Math.random() * Math.PI * 2,
      driftFreq: 0.08,
      driftAmp: isEmber ? 0.28 : 0.08,
      color: colors[Math.floor(Math.random() * colors.length)],
      coreColor: '#fff7d6',
    },
    true
  );
}

function renderParticlePool(pool, tSec = 0) {
  for (let i = 0; i < pool.activeCount; i++) {
    const p = pool.items[i];
    const norm = Math.max(0, Math.min(1, p.life / p.maxLife));
    const alpha = Math.max(0, Math.min(1, p.alpha * norm));
    if (alpha <= 0.01) continue;

    if (p.kind === 'spark' || p.kind === 'lavaSpark') {
      const tailLen = p.kind === 'lavaSpark' ? 2.1 : 1.7;
      ctx.globalAlpha = alpha * 0.55;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.2, p.r * 1.35);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * tailLen, p.y - p.vy * tailLen);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.coreColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.8, p.r * 0.65), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'smoke') {
      const envFade = Math.sin(norm * Math.PI) * p.alpha;
      if (envFade <= 0.005) continue;
      ctx.globalAlpha = envFade;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'dust') {
      const twinkle = 0.5 + 0.5 * Math.sin(tSec * 2.4 + p.driftPhase);
      ctx.globalAlpha = alpha * twinkle * 0.65;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'ember') {
      const twinkle = 0.68 + 0.32 * Math.sin(tSec * 6 + p.driftPhase);
      ctx.globalAlpha = alpha * twinkle * 0.34;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 2.0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = alpha * twinkle;
      ctx.fillStyle = p.coreColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 'fire' & burst particles: layered soft halo + hot center without shadowBlur
      ctx.globalAlpha = alpha * 0.38;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 1.75, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = norm > 0.55 ? p.coreColor : p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function spawnShockwave(x, y, color = '#56ccf2', maxR = 90) {
  shockwaves.push({ x, y, r: 12, maxR, life: 1, color });
}

function updateAndDrawShockwaves(dt) {
  const scale = frameScale(dt);
  for (const s of shockwaves) {
    s.r += ((s.maxR - s.r) * 0.18 + 2) * scale;
    s.life -= 0.045 * scale;
  }
  compactInPlace(shockwaves, (s) => s.life > 0);

  for (const s of shockwaves) {
    ctx.globalAlpha = Math.max(0, s.life * 0.85);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 3.2 * s.life;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function spawnFloatingText(text, x, y, color = '#ffea00') {
  floatingTexts.push({ text, x, y, vy: -1.8, life: 1.0, color });
}

function updateAndDrawFloatingTexts(dt) {
  const scale = frameScale(dt);
  for (const ft of floatingTexts) {
    ft.y += ft.vy * scale;
    ft.life -= 0.022 * scale;
  }
  compactInPlace(floatingTexts, (ft) => ft.life > 0);

  if (!floatingTexts.length) return;
  ctx.save();
  ctx.font = 'bold 21px "Avenir Next", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  for (const ft of floatingTexts) {
    ctx.globalAlpha = Math.max(0, ft.life);
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();
}

function spawnCollectParticles(x, y, palette = ['#fff6cf', '#ffd147', '#ff8811', '#ff3b00']) {
  const count = isReducedMotion() ? 7 : 16;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const speed = 1.8 + Math.random() * 4.4;
    const isSpark = i % 2 === 0;
    emitPoolParticle(
      fxPool,
      {
        kind: isSpark ? 'spark' : 'fire',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        ay: isSpark ? 0.06 : -0.02,
        r: isSpark ? 1.8 + Math.random() * 1.4 : 3 + Math.random() * 3.5,
        life: 1.0,
        maxLife: 1.0,
        decay: 0.03 + Math.random() * 0.015,
        drag: 0.96,
        shrink: 0.955,
        color: palette[Math.floor(Math.random() * palette.length)],
        coreColor: '#ffffff',
      },
      true
    );
  }
}

function spawnDeathParticles() {
  const cx = bird.x + bird.w / 2;
  const cy = bird.y + bird.h / 2;
  const count = isReducedMotion() ? 10 : 28;
  const palette = ['#ffd147', '#ff8800', '#ff4400', '#fff4c4', '#ff2200'];
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.35;
    const s = 2.2 + Math.random() * 5.8;
    const kind = i % 3 === 0 ? 'spark' : i % 3 === 1 ? 'fire' : 'ember';
    emitPoolParticle(
      fxPool,
      {
        kind,
        x: cx,
        y: cy,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 2,
        ay: kind === 'ember' ? 0.12 : 0.24,
        r: kind === 'spark' ? 2 + Math.random() * 1.6 : 3 + Math.random() * 5.2,
        life: 1.0,
        maxLife: 1.0,
        decay: 0.018 + Math.random() * 0.01,
        drag: 0.985,
        shrink: 0.985,
        color: palette[i % palette.length],
        coreColor: '#ffffff',
      },
      true
    );
  }
}

function drawFlash(dt = PHYSICS.frameMs) {
  if (flashAlpha <= 0) return;
  ctx.fillStyle = `rgba(${flashColor}, ${flashAlpha})`;
  ctx.fillRect(0, 0, W, H);
  flashAlpha = Math.max(0, flashAlpha - 0.048 * frameScale(dt));
}

// ── Flame Jet Obstacles ────────────────────────────────────
function makeJet(nozzleX, nozzleY, dir) {
  return { nozzleX, nozzleY, dir, particles: [], timer: 0 };
}

function spawnJetParticles(jet, dt) {
  if (isReducedMotion()) return;
  jet.timer += dt;
  while (jet.timer >= 20) {
    jet.timer -= 20;
    const dir = jet.dir;
    const count = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < count; i++) {
      if (jet.particles.length >= MAX_JET_PARTICLES) jet.particles.shift();
      const speedY = dir === -1 ? 3.0 + Math.random() * 4.5 : -(3.0 + Math.random() * 4.5);
      jet.particles.push({
        type: 'puff',
        x: jet.nozzleX + (Math.random() - 0.5) * 24,
        y: jet.nozzleY + dir * (4 + Math.random() * 12),
        vx: (Math.random() - 0.5) * 2.2,
        vy: speedY,
        life: 0.65 + Math.random() * 0.4,
        maxLife: 1,
        r: 11 + Math.random() * 16,
        hue: 14 + Math.random() * 32,
      });
    }

    const sparkCount = 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < sparkCount; i++) {
      if (jet.particles.length >= MAX_JET_PARTICLES) jet.particles.shift();
      const speedY = dir === -1 ? 4.8 + Math.random() * 6.5 : -(4.8 + Math.random() * 6.5);
      jet.particles.push({
        type: 'spark',
        x: jet.nozzleX + (Math.random() - 0.5) * 16,
        y: jet.nozzleY,
        vx: (Math.random() - 0.5) * 2.8,
        vy: speedY,
        life: 0.75 + Math.random() * 0.35,
        maxLife: 1.1,
        r: 1.5 + Math.random() * 2.2,
        color: ['#ffffff', '#fff388', '#ffaa22', '#ff5500'][Math.floor(Math.random() * 4)],
      });
    }
  }
}

function updateJetParticles(jet, dt) {
  const scale = frameScale(dt);
  for (const p of jet.particles) {
    p.x += p.vx * scale;
    p.y += p.vy * scale;
    p.vx *= 0.93;
    if (p.type === 'puff') {
      p.r *= 0.965;
      p.life -= 0.024 * scale;
    } else {
      p.r *= 0.98;
      p.life -= 0.03 * scale;
    }
  }
  compactInPlace(jet.particles, (p) => p.life > 0 && p.r > 0.6);
}

// Pre-allocated buffers avoid ~90 object allocations per pillar per frame
const JET_TONGUES = 7;
const JET_PT_COUNT = JET_TONGUES * 4 + 3; // 1 + 14 + 1 + 14 + 1 = 31 points
const jetOuterX = new Float64Array(JET_PT_COUNT);
const jetOuterY = new Float64Array(JET_PT_COUNT);
const jetMidX = new Float64Array(JET_PT_COUNT);
const jetCoreX = new Float64Array(JET_PT_COUNT);
const jetCoreY = new Float64Array(JET_PT_COUNT);

function traceSmoothPolygon(xs, ys, count) {
  ctx.beginPath();
  ctx.moveTo(xs[0], ys[0]);
  for (let i = 1; i < count; i++) {
    const px = xs[i - 1];
    const py = ys[i - 1];
    const cx = xs[i];
    const cy = ys[i];
    ctx.quadraticCurveTo(px, py, (px + cx) * 0.5, (py + cy) * 0.5);
  }
  ctx.closePath();
}

function drawJet(jet, gapEdgeY, kind = 'classic') {
  const t = isReducedMotion() ? 0 : performance.now() / 1000;
  const env = activeEnvironment();
  const isTop = jet.dir === -1;
  const fromY = jet.nozzleY;
  const span = Math.abs(gapEdgeY - fromY);
  const nx = jet.nozzleX;
  const dir = isTop ? 1 : -1;
  const hw = kind === 'narrow' ? 34 : 30; // Exact horizontal collision half-width

  if (span < 4) return;

  ctx.save();
  ctx.beginPath();
  if (isTop) ctx.rect(nx - hw - 14, 0, hw * 2 + 28, Math.max(0, gapEdgeY));
  else ctx.rect(nx - hw - 14, gapEdgeY, hw * 2 + 28, Math.max(0, H - GROUND_H - gapEdgeY));
  ctx.clip();

  // Soft controlled environmental glow flanking the exact obstacle column
  const auraGrd = ctx.createLinearGradient(nx - hw - 12, fromY, nx + hw + 12, fromY);
  auraGrd.addColorStop(0, 'rgba(255, 70, 0, 0)');
  auraGrd.addColorStop(0.22, 'rgba(255, 88, 16, 0.14)');
  auraGrd.addColorStop(0.5, 'rgba(255, 118, 28, 0.22)');
  auraGrd.addColorStop(0.78, 'rgba(255, 88, 16, 0.14)');
  auraGrd.addColorStop(1, 'rgba(255, 70, 0, 0)');
  ctx.fillStyle = auraGrd;
  ctx.fillRect(nx - hw - 12, isTop ? 0 : gapEdgeY, hw * 2 + 24, span);

  // Dark volcanic containment column matched to exact collision bounds [nx - hw, nx + hw]
  const colY = isTop ? 0 : gapEdgeY;
  const shellGrd = ctx.createLinearGradient(nx - hw, fromY, nx + hw, fromY);
  shellGrd.addColorStop(0, 'rgba(18, 5, 3, 0.92)');
  shellGrd.addColorStop(0.16, 'rgba(92, 18, 5, 0.90)');
  shellGrd.addColorStop(0.5, 'rgba(195, 58, 8, 0.85)');
  shellGrd.addColorStop(0.84, 'rgba(92, 18, 5, 0.90)');
  shellGrd.addColorStop(1, 'rgba(18, 5, 3, 0.92)');
  ctx.fillStyle = shellGrd;
  ctx.fillRect(nx - hw, colY, hw * 2, span);

  // Internal animated flame jet kept strictly inside collision half-width
  const flameHW = hw - 3;
  let idx = 0;

  jetOuterX[idx] = nx - flameHW;
  jetOuterY[idx++] = fromY;

  for (let i = 1; i <= JET_TONGUES * 2; i++) {
    const frac = i / (JET_TONGUES * 2 + 1);
    const phase = t * 5.6 + frac * Math.PI * 3.1;
    const wave = Math.sin(phase * 1.8) * (flameHW * 0.22) + Math.cos(t * 9.5 + frac * 5) * (flameHW * 0.12);
    const w = Math.max(flameHW * 0.35, Math.min(flameHW, flameHW * (0.94 - frac * 0.26) + wave));
    jetOuterX[idx] = nx - w;
    jetOuterY[idx++] = fromY + dir * span * frac;
  }

  const tipWobble = Math.sin(t * 8.2) * 5;
  jetOuterX[idx] = nx + tipWobble;
  jetOuterY[idx++] = fromY + dir * span * 0.99;

  for (let i = JET_TONGUES * 2; i >= 1; i--) {
    const frac = i / (JET_TONGUES * 2 + 1);
    const phase = t * 5.6 + frac * Math.PI * 3.1 + Math.PI * 0.65;
    const wave = Math.sin(phase * 1.8) * (flameHW * 0.22) + Math.cos(t * 9.5 + frac * 5 + 1.1) * (flameHW * 0.12);
    const w = Math.max(flameHW * 0.35, Math.min(flameHW, flameHW * (0.94 - frac * 0.26) + wave));
    jetOuterX[idx] = nx + w;
    jetOuterY[idx++] = fromY + dir * span * frac;
  }

  jetOuterX[idx] = nx + flameHW;
  jetOuterY[idx++] = fromY;

  const flameGrd = ctx.createLinearGradient(nx, fromY, nx, fromY + dir * span);
  flameGrd.addColorStop(0, env.pillarStops[0]);
  flameGrd.addColorStop(0.2, env.pillarStops[1]);
  flameGrd.addColorStop(0.55, env.pillarStops[2]);
  flameGrd.addColorStop(0.88, env.pillarStops[3]);
  flameGrd.addColorStop(1, env.pillarStops[4]);

  traceSmoothPolygon(jetOuterX, jetOuterY, idx);
  ctx.fillStyle = flameGrd;
  ctx.fill();

  for (let i = 0; i < idx; i++) {
    const ox = jetOuterX[i];
    const oy = jetOuterY[i];
    jetMidX[i] = nx + (ox - nx) * 0.65 + Math.sin(t * 11 + oy * 0.05) * 2.4;
    jetCoreX[i] = nx + (ox - nx) * 0.32 + Math.cos(t * 15 + oy * 0.08) * 1.6;
    jetCoreY[i] = fromY + (oy - fromY) * 0.86;
  }

  const midGrd = ctx.createLinearGradient(nx, fromY, nx, fromY + dir * span * 0.92);
  midGrd.addColorStop(0, env.pillarStops[0]);
  midGrd.addColorStop(0.3, env.pillarStops[1]);
  midGrd.addColorStop(0.75, env.pillarStops[2]);
  midGrd.addColorStop(1, env.pillarStops[4]);

  traceSmoothPolygon(jetMidX, jetOuterY, idx);
  ctx.fillStyle = midGrd;
  ctx.fill();

  const coreGrd = ctx.createLinearGradient(nx, fromY, nx, fromY + dir * span * 0.78);
  coreGrd.addColorStop(0, 'rgba(255, 255, 232, 0.96)');
  coreGrd.addColorStop(0.3, 'rgba(255, 236, 145, 0.88)');
  coreGrd.addColorStop(0.8, 'rgba(255, 165, 36, 0.45)');
  coreGrd.addColorStop(1, 'rgba(255, 90, 0, 0.08)');

  traceSmoothPolygon(jetCoreX, jetCoreY, idx);
  ctx.fillStyle = coreGrd;
  ctx.fill();

  // Crisp internal jet particles (no blur slowdown)
  for (const p of jet.particles) {
    if (p.x < nx - hw - 4 || p.x > nx + hw + 4) continue;
    if (p.type === 'spark') {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === 'puff') {
      const a = Math.max(0, (p.life / p.maxLife) * 0.36);
      ctx.globalAlpha = a;
      ctx.fillStyle = `hsl(${p.hue + 15}, 100%, 60%)`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.min(p.r, hw * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Contrast dark trim outside + subtle molten orange edge lighting right along exact hitbox boundaries
  ctx.strokeStyle = 'rgba(10, 3, 2, 0.78)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(nx - hw - 1, colY);
  ctx.lineTo(nx - hw - 1, gapEdgeY);
  ctx.moveTo(nx + hw + 1, colY);
  ctx.lineTo(nx + hw + 1, gapEdgeY);
  ctx.stroke();

  ctx.strokeStyle = kind === 'narrow' ? 'rgba(255, 224, 128, 0.92)' : `rgba(${env.ridgeRgb}, 0.88)`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(nx - hw + 0.5, colY);
  ctx.lineTo(nx - hw + 0.5, gapEdgeY);
  ctx.moveTo(nx + hw - 0.5, colY);
  ctx.lineTo(nx + hw - 0.5, gapEdgeY);
  ctx.stroke();

  // Sharp gap edge cap sits strictly inside the obstacle ending right at exact gapEdgeY
  const capH = 7;
  const capY = isTop ? gapEdgeY - capH : gapEdgeY;
  const lipY = gapEdgeY - (isTop ? 1 : -1);
  ctx.fillStyle = 'rgba(24, 9, 5, 0.96)';
  ctx.fillRect(nx - hw, capY, hw * 2, capH);
  ctx.strokeStyle = kind === 'moving' ? '#ffd147' : kind === 'narrow' ? '#fff0a8' : '#ff8c24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(nx - hw, lipY);
  ctx.lineTo(nx + hw, lipY);
  ctx.stroke();

  ctx.restore();
}

// ── Fire Pairs, Obstacle Variants, Falling Rocks & Pickups ──
let firePairs = [];
let fallingRocks = [];
let lastFireTime = 0;
let rockSpawnTimer = 0;

function spawnFirePair() {
  const playH = H - GROUND_H;
  const diff = getActiveDifficulty(run, save.settings.difficulty, playH, save.stats.currentLevel);

  const kind = chooseObstaclePattern({
    tier: diff.tier,
    lastKind: run.lastObstacleKind,
    obstacleIndex: run.obstacleCount,
  });
  run.obstacleCount += 1;
  run.lastObstacleKind = kind;

  const spec = buildObstacleSpec({
    kind,
    playHeight: playH,
    baseGapPx: diff.gapPx,
    progress: diff.progress,
    prevGapY: run.lastGapY,
  });
  run.lastGapY = spec.baseGapY;

  const nx = W + 64;
  const itemSpec = chooseSpawnItem(run);
  const hoverOffset = Math.random() * Math.PI * 2;

  firePairs.push({
    x: nx,
    kind: spec.kind,
    baseGapY: spec.baseGapY,
    gapY: spec.gapY,
    gap: spec.gapPx,
    moveAmp: spec.moveAmp,
    moveSpeed: spec.moveSpeed,
    movePhase: spec.movePhase,
    ringRadius: spec.ringRadius,
    ringAngle: spec.ringAngle,
    ringSpeed: spec.ringSpeed,
    orbRadius: spec.orbRadius,
    scored: false,
    shieldHit: false,
    topJet: makeJet(nx, 0, -1),
    bottomJet: makeJet(nx, H - GROUND_H, 1),
    fireball:
      itemSpec?.kind === 'fireball'
        ? {
            x: nx,
            y: spec.gapY + spec.gapPx / 2,
            r: 18,
            collected: false,
            hoverOffset,
            particles: [],
          }
        : null,
    powerup:
      itemSpec?.kind === 'powerup'
        ? {
            type: itemSpec.powerupType,
            x: nx,
            y: spec.gapY + spec.gapPx / 2,
            r: 20,
            collected: false,
            hoverOffset,
          }
        : null,
  });
}

function maybeSpawnFallingRock(scaledDt, diff) {
  if (diff.tier === 'EASY') return;
  const rockInterval = diff.tier === 'EXTREME' ? 3200 : diff.tier === 'DIFFICULT' ? 4300 : 5800;
  rockSpawnTimer += scaledDt;
  if (rockSpawnTimer < rockInterval) return;
  rockSpawnTimer = 0;

  if (fallingRocks.length >= 2) return;

  const minX = Math.min(W - 100, BIRD_X + 230);
  const maxX = Math.max(minX + 10, W - 90);
  const rx = minX + Math.random() * (maxX - minX);

  // Never drop a rock right inside a pillar corridor to prevent impossible traps
  const blockedByPillar = firePairs.some((fp) => Math.abs(fp.x - rx) < 105);
  if (blockedByPillar) return;

  fallingRocks.push({
    x: rx,
    y: -28,
    r: 20,
    vy: 4.8 + diff.progress * 2.4,
    rot: 0,
    rotSpeed: (Math.random() < 0.5 ? 1 : -1) * 0.12,
    telegraphMs: 850,
    shieldHit: false,
  });
}

function updateFallingRocks(scaledDt) {
  const scale = frameScale(scaledDt);
  for (const rock of fallingRocks) {
    if (rock.telegraphMs > 0) {
      rock.telegraphMs = Math.max(0, rock.telegraphMs - scaledDt);
      continue;
    }
    rock.y += rock.vy * scale;
    rock.rot += rock.rotSpeed * scale;
  }

  const gY = H - GROUND_H;
  const splashPalette = activeEnvironment().particlePalette;
  for (const rock of fallingRocks) {
    if (rock.y + rock.r >= gY && !rock.splashed) {
      rock.splashed = true;
      spawnCollectParticles(rock.x, gY, splashPalette);
    }
  }
  compactInPlace(fallingRocks, (r) => r.y - r.r < gY + 12);
}

function drawFallingRocks() {
  const gY = H - GROUND_H;
  const env = activeEnvironment();
  for (const rock of fallingRocks) {
    if (rock.telegraphMs > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 70);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 110, 30, ${0.28 + pulse * 0.25})`;
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rock.x, 26);
      ctx.lineTo(rock.x, gY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = `rgba(255, 88, 20, ${0.8 + pulse * 0.2})`;
      ctx.beginPath();
      ctx.arc(rock.x, 32, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff6df';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', rock.x, 33);
      ctx.restore();
      continue;
    }

    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);

    // Subtle molten outer halo matching meteor silhouette (no shadowBlur)
    const halo = ctx.createRadialGradient(0, 0, rock.r * 0.4, 0, 0, rock.r * 1.45);
    halo.addColorStop(0, 'rgba(255, 118, 24, 0.35)');
    halo.addColorStop(1, 'rgba(255, 60, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, rock.r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Jagged volcanic boulder closely matched to its 0.85 * rock.r circle hitbox
    const bodyGrd = ctx.createRadialGradient(-rock.r * 0.25, -rock.r * 0.25, 2, 0, 0, rock.r);
    bodyGrd.addColorStop(0, '#5a2614');
    bodyGrd.addColorStop(0.6, env.rockColor);
    bodyGrd.addColorStop(1, '#120604');
    ctx.fillStyle = bodyGrd;
    ctx.strokeStyle = env.rockStroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const pts = 8;
    for (let i = 0; i < pts; i++) {
      const a = (i * Math.PI * 2) / pts;
      const rad = rock.r * (i % 2 === 0 ? 0.96 : 0.82);
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing magma fissure lines across rock face
    ctx.strokeStyle = env.rockCore;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-rock.r * 0.45, -rock.r * 0.15);
    ctx.lineTo(0, rock.r * 0.05);
    ctx.lineTo(rock.r * 0.42, -rock.r * 0.22);
    ctx.moveTo(0, rock.r * 0.05);
    ctx.lineTo(-rock.r * 0.12, rock.r * 0.48);
    ctx.stroke();
    ctx.restore();
  }
}

function updateFirePairs(dt, timeScale) {
  const playH = H - GROUND_H;
  const diff = getActiveDifficulty(run, save.settings.difficulty, playH, save.stats.currentLevel);
  const scaledDt = dt * timeScale;
  const scale = frameScale(scaledDt);

  lastFireTime += scaledDt;
  if (lastFireTime >= diff.interval) {
    spawnFirePair();
    lastFireTime = 0;
  }

  maybeSpawnFallingRock(scaledDt, diff);
  updateFallingRocks(scaledDt);

  const now = performance.now();
  const elapsedSec = run.elapsedMs / 1000;
  const margin = Math.max(24, playH * 0.09);

  for (const fp of firePairs) {
    fp.x -= diff.speed * scale;

    if (fp.kind === 'moving' && fp.moveAmp > 0) {
      const targetY = fp.baseGapY + Math.sin(elapsedSec * fp.moveSpeed + fp.movePhase) * fp.moveAmp;
      fp.gapY = Math.max(margin, Math.min(playH - fp.gap - margin, targetY));
    }
    if (fp.kind === 'ring') {
      fp.ringAngle += fp.ringSpeed * 0.03 * scale;
    }

    fp.topJet.nozzleX = fp.x;
    fp.bottomJet.nozzleX = fp.x;
    fp.topJet.nozzleY = 0;
    fp.bottomJet.nozzleY = H - GROUND_H;

    spawnJetParticles(fp.topJet, scaledDt);
    spawnJetParticles(fp.bottomJet, scaledDt);
    updateJetParticles(fp.topJet, scaledDt);
    updateJetParticles(fp.bottomJet, scaledDt);

    if (fp.fireball && !fp.fireball.collected) {
      fp.fireball.x = fp.x;
      fp.fireball.y = fp.gapY + fp.gap / 2 + Math.sin(now / 240 + fp.fireball.hoverOffset) * 8;

      if (!isReducedMotion() && Math.random() < 0.4) {
        fp.fireball.particles.push({
          x: fp.fireball.x + (Math.random() - 0.5) * 8,
          y: fp.fireball.y + (Math.random() - 0.5) * 8,
          vx: 1.2 + Math.random() * 2,
          vy: (Math.random() - 0.5) * 1.5,
          r: 2 + Math.random() * 3,
          alpha: 0.8,
          color: ['#ffee33', '#ff8800', '#ff3300'][Math.floor(Math.random() * 3)],
        });
      }
      for (const p of fp.fireball.particles) {
        p.x += p.vx * scale;
        p.y += p.vy * scale;
        p.r *= 0.94;
        p.alpha -= 0.035 * scale;
      }
      compactInPlace(fp.fireball.particles, (p) => p.alpha > 0 && p.r > 0.5);
    }

    if (fp.powerup && !fp.powerup.collected) {
      fp.powerup.x = fp.x;
      fp.powerup.y = fp.gapY + fp.gap / 2 + Math.sin(now / 280 + fp.powerup.hoverOffset) * 9;
    }
  }

  compactInPlace(firePairs, (fp) => fp.x + 110 > 0);
}

function drawFireball(fb) {
  const t = isReducedMotion() ? 0 : performance.now() / 1000;
  const r = fb.r + Math.sin(t * 8 + fb.hoverOffset) * 2;

  for (const p of fb.particles) {
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const auraGrd = ctx.createRadialGradient(fb.x, fb.y, 0, fb.x, fb.y, r * 2.3);
  auraGrd.addColorStop(0, 'rgba(255, 160, 20, 0.55)');
  auraGrd.addColorStop(0.5, 'rgba(255, 68, 0, 0.28)');
  auraGrd.addColorStop(1, 'rgba(255, 0, 0, 0)');
  ctx.fillStyle = auraGrd;
  ctx.beginPath();
  ctx.arc(fb.x, fb.y, r * 2.3, 0, Math.PI * 2);
  ctx.fill();

  const bodyGrd = ctx.createRadialGradient(fb.x - r * 0.3, fb.y - r * 0.3, 1, fb.x, fb.y, r);
  bodyGrd.addColorStop(0, '#ffffff');
  bodyGrd.addColorStop(0.22, '#fff144');
  bodyGrd.addColorStop(0.58, '#ff7700');
  bodyGrd.addColorStop(0.86, '#e02200');
  bodyGrd.addColorStop(1, '#7a0900');

  ctx.fillStyle = bodyGrd;
  ctx.beginPath();
  ctx.arc(fb.x, fb.y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.font = `${Math.round(r * 1.35)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('☄️', fb.x, fb.y + 1);
  ctx.restore();
}

function drawPowerupOrb(pu) {
  const def = POWERUPS[pu.type] || POWERUPS.shield;
  const t = isReducedMotion() ? 0 : performance.now() / 1000;
  const r = pu.r + Math.sin(t * 6 + pu.hoverOffset) * 2;

  const aura = ctx.createRadialGradient(pu.x, pu.y, 2, pu.x, pu.y, r * 2.1);
  aura.addColorStop(0, def.glow);
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(pu.x, pu.y, r * 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.fillStyle = 'rgba(18, 10, 8, 0.92)';
  ctx.strokeStyle = def.color;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(pu.x, pu.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${pu.type === 'doubleScore' ? 16 : 18}px "Avenir Next", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(def.icon, pu.x, pu.y + 1);
  ctx.restore();
}

function drawFireRing(fp) {
  const cy = fp.gapY + fp.gap / 2;
  ctx.save();
  // Contrasted dark backing ring + fiery portal track
  ctx.strokeStyle = 'rgba(16, 4, 2, 0.55)';
  ctx.lineWidth = 7;
  ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -fp.ringAngle * 24;
  ctx.beginPath();
  ctx.arc(fp.x, cy, fp.ringRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 148, 38, 0.62)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(fp.x, cy, fp.ringRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Two opposite orbiting magma hazard orbs
  for (let i = 0; i < 2; i++) {
    const ang = fp.ringAngle + i * Math.PI;
    const ox = fp.x + Math.cos(ang) * fp.ringRadius;
    const oy = cy + Math.sin(ang) * fp.ringRadius;

    const halo = ctx.createRadialGradient(ox, oy, 2, ox, oy, fp.orbRadius * 1.6);
    halo.addColorStop(0, 'rgba(255, 118, 24, 0.5)');
    halo.addColorStop(1, 'rgba(255, 40, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(ox, oy, fp.orbRadius * 1.6, 0, Math.PI * 2);
    ctx.fill();

    const orbGrd = ctx.createRadialGradient(ox - 3, oy - 3, 2, ox, oy, fp.orbRadius);
    orbGrd.addColorStop(0, '#fff7cc');
    orbGrd.addColorStop(0.35, '#ff9914');
    orbGrd.addColorStop(0.78, '#d92800');
    orbGrd.addColorStop(1, '#3b0700');

    ctx.fillStyle = orbGrd;
    ctx.strokeStyle = 'rgba(255, 209, 71, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ox, oy, fp.orbRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawObstacleMarkers(fp) {
  if (fp.kind === 'moving') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 209, 71, 0.85)';
    ctx.lineWidth = 2;
    // Compact directional arrows on the exact gap lip signaling vertical motion
    ctx.beginPath();
    ctx.moveTo(fp.x - 6, fp.gapY - 12);
    ctx.lineTo(fp.x, fp.gapY - 17);
    ctx.lineTo(fp.x + 6, fp.gapY - 12);
    ctx.moveTo(fp.x - 6, fp.gapY + fp.gap + 12);
    ctx.lineTo(fp.x, fp.gapY + fp.gap + 17);
    ctx.lineTo(fp.x + 6, fp.gapY + fp.gap + 12);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFirePairs() {
  const gY = H - GROUND_H;
  for (const fp of firePairs) {
    // Pillar lava reflection glow at base
    const baseGlow = ctx.createRadialGradient(fp.x, gY, 4, fp.x, gY, 82);
    baseGlow.addColorStop(0, 'rgba(255, 132, 24, 0.34)');
    baseGlow.addColorStop(1, 'rgba(255, 60, 0, 0)');
    ctx.fillStyle = baseGlow;
    ctx.beginPath();
    ctx.ellipse(fp.x, gY, 82, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    drawJet(fp.topJet, fp.gapY, fp.kind);
    drawJet(fp.bottomJet, fp.gapY + fp.gap, fp.kind);
    drawObstacleMarkers(fp);
    if (fp.kind === 'ring') drawFireRing(fp);
    if (fp.fireball && !fp.fireball.collected) drawFireball(fp.fireball);
    if (fp.powerup && !fp.powerup.collected) drawPowerupOrb(fp.powerup);
  }
}

function drawDebugHitboxes() {
  if (!debugHitboxes) return;
  const hb = getBirdHitbox(bird);
  const gY = H - GROUND_H;

  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);

  // Bird collision box
  ctx.strokeStyle = '#38bdf8';
  ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);

  // Ground collision ceiling
  ctx.strokeStyle = '#ffd147';
  ctx.beginPath();
  ctx.moveTo(0, gY);
  ctx.lineTo(W, gY);
  ctx.stroke();

  // Obstacle slabs & ring orbs
  for (const fp of firePairs) {
    const hw = fp.kind === 'narrow' ? 34 : 30;
    ctx.strokeStyle = '#a3e635';
    ctx.strokeRect(fp.x - hw, 0, hw * 2, fp.gapY);
    ctx.strokeRect(fp.x - hw, fp.gapY + fp.gap, hw * 2, Math.max(0, gY - (fp.gapY + fp.gap)));

    if (fp.kind === 'ring' && fp.ringRadius > 0) {
      const cy = fp.gapY + fp.gap / 2;
      ctx.strokeStyle = '#f43f5e';
      for (let i = 0; i < 2; i++) {
        const ang = fp.ringAngle + i * Math.PI;
        const ox = fp.x + Math.cos(ang) * fp.ringRadius;
        const oy = cy + Math.sin(ang) * fp.ringRadius;
        ctx.beginPath();
        ctx.arc(ox, oy, fp.orbRadius * 0.85, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // Falling rock collision circles
  ctx.strokeStyle = '#f43f5e';
  for (const rock of fallingRocks) {
    if (rock.telegraphMs > 0) continue;
    ctx.beginPath();
    ctx.arc(rock.x, rock.y, rock.r * 0.85, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

// ── Collisions & Pickups ───────────────────────────────────
function checkCollisionsAndPickups() {
  const hb = getBirdHitbox(bird);
  const bx = bird.x + bird.w / 2;
  const by = bird.y + bird.h / 2;

  for (const fp of firePairs) {
    // Fireball collection
    if (fp.fireball && !fp.fireball.collected) {
      const fb = fp.fireball;
      if (Math.hypot(bx - fb.x, by - fb.y) < bird.w * 0.36 + fb.r) {
        const gained = collectFireball(run, fb);
        bird.pulseReaction();
        spawnFloatingText(`+${gained} ☄️`, fb.x, fb.y - 8, '#ffd84d');
        spawnCollectParticles(fb.x, fb.y);
        spawnShockwave(fb.x, fb.y, '#ffb82e', 65);
        audio.playFireball();
      }
    }

    // Power-up orb collection
    if (fp.powerup && !fp.powerup.collected) {
      const pu = fp.powerup;
      if (Math.hypot(bx - pu.x, by - pu.y) < bird.w * 0.36 + pu.r) {
        pu.collected = true;
        activatePowerup(run, pu.type);
        const def = POWERUPS[pu.type];
        bird.pulseReaction();
        spawnFloatingText(`${def.icon} ${def.label}!`, pu.x, pu.y - 10, def.color);
        spawnCollectParticles(pu.x, pu.y, ['#ffffff', def.color, '#ffd84d']);
        spawnShockwave(pu.x, pu.y, def.color, 85);
        audio.playPowerup(pu.type);
      }
    }

    // Obstacle pass & combo milestones
    const passGained = evaluatePillarPass(run, fp, bird.x);
    if (passGained > 0) {
      audio.playPass(run.combo);
      if (run.combo === 3 || run.combo === 5 || run.combo === 10 || run.combo === 15) {
        const label =
          run.combo >= 15
            ? 'VOLCANIC GOD'
            : run.combo >= 10
            ? 'INFERNO'
            : run.combo >= 5
            ? 'BLAZE'
            : 'STREAK';
        spawnFloatingText(`🔥 ${run.combo}× ${label}! +${passGained}`, bird.x + bird.w / 2, bird.y - 24, '#ffd147');
        triggerShake(4);
      } else if (run.combo >= 3) {
        spawnFloatingText(`🔥 ${run.combo}× +${passGained}`, bird.x + bird.w / 2, bird.y - 18, '#ffd147');
      }
    }

    // Flame pillar & rotating fire ring collisions
    if (checkObstacleHit(hb, fp)) {
      const outcome = resolveCollisionWithShield(run, fp);
      if (outcome === 'shield_absorbed') {
        handleShieldSave(bx, by);
        return 'continue';
      }
      if (outcome === 'fatal') {
        return 'fatal';
      }
    }
  }

  // Falling volcanic rock collisions
  for (const rock of fallingRocks) {
    if (rock.telegraphMs > 0 || rock.shieldHit) continue;
    if (circleIntersectsRect(rock.x, rock.y, rock.r * 0.85, hb)) {
      const outcome = resolveCollisionWithShield(run, null);
      if (outcome === 'shield_absorbed') {
        rock.shieldHit = true;
        handleShieldSave(bx, by);
        return 'continue';
      }
      if (outcome === 'fatal') {
        return 'fatal';
      }
    }
  }

  return 'continue';
}

function handleShieldSave(x, y) {
  bird.pulseReaction();
  spawnShockwave(x, y, '#56ccf2', 120);
  spawnCollectParticles(x, y, ['#ffffff', '#7dd3fc', '#38bdf8']);
  spawnFloatingText('🛡 SHIELD SAVED!', x, Math.max(60, y - 24), '#7dd3fc');
  triggerFlash(0.45, '56, 189, 248');
  triggerShake(10);
  audio.playShieldBreak();
}

// ── Multi-Layer Volcanic Parallax, Side Flames & Lava Ground ─
let bgX = 0;
let bgFarX = 0;
let bgMidX = 0;
let bgForeX = 0;
let bgGroundX = 0;
let smokeClouds = [];

function initSmokeClouds() {
  smokeClouds = [];
  const width = W || window.innerWidth || 1200;
  const height = H || window.innerHeight || 800;
  for (let i = 0; i < 6; i++) {
    smokeClouds.push({
      x: (i / 6) * width * 1.25,
      y: height * (0.14 + (i % 4) * 0.12),
      r: 88 + (i % 3) * 42,
      vx: -(0.16 + (i % 3) * 0.07),
      alpha: 0.075 + (i % 3) * 0.025,
      warm: i % 2 === 0,
    });
  }
}

function updateAndDrawSmokeClouds(dt, timeScale = 1) {
  const scale = isReducedMotion() ? 0 : frameScale(dt * timeScale);
  for (const c of smokeClouds) {
    c.x += c.vx * scale;
    if (c.x + c.r < -40) {
      c.x = W + c.r + 40;
    }

    const grd = ctx.createRadialGradient(c.x, c.y, c.r * 0.1, c.x, c.y, c.r);
    if (c.warm) {
      grd.addColorStop(0, `rgba(96, 30, 14, ${c.alpha})`);
      grd.addColorStop(0.55, `rgba(40, 13, 9, ${c.alpha * 0.6})`);
      grd.addColorStop(1, 'rgba(18, 6, 4, 0)');
    } else {
      grd.addColorStop(0, `rgba(44, 20, 16, ${c.alpha})`);
      grd.addColorStop(0.6, `rgba(22, 9, 7, ${c.alpha * 0.55})`);
      grd.addColorStop(1, 'rgba(14, 5, 4, 0)');
    }
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function seedAmbientParticle(randomSpreadY = false) {
  const env = activeEnvironment();
  const playH = Math.max(200, H - GROUND_H);
  const w = W || 1200;
  const palette = env.particlePalette;
  const roll = Math.random();

  if (env.particleMode === 'snow') {
    emitPoolParticle(ambientPool, {
      kind: 'dust',
      x: randomSpreadY ? Math.random() * w : w + 10,
      y: randomSpreadY ? Math.random() * playH : Math.random() * playH * 0.6,
      vx: -(0.35 + Math.random() * 0.45),
      vy: 0.45 + Math.random() * 0.65,
      r: 1.4 + Math.random() * 2.1,
      life: 4.5,
      maxLife: 4.5,
      decay: 0.008,
      drag: 1,
      shrink: 1,
      driftPhase: Math.random() * Math.PI * 2,
      driftFreq: 0.04,
      driftAmp: 0.35,
      alpha: 0.72,
      color: palette[Math.floor(Math.random() * palette.length)],
      coreColor: '#ffffff',
    });
    return;
  }

  if (env.particleMode === 'sand') {
    emitPoolParticle(ambientPool, {
      kind: 'spark',
      x: randomSpreadY ? Math.random() * w : w + 14,
      y: Math.random() * playH,
      vx: -(2.4 + Math.random() * 1.8),
      vy: 0.15 + Math.random() * 0.35,
      r: 1.0 + Math.random() * 1.1,
      life: 2.2,
      maxLife: 2.2,
      decay: 0.012,
      drag: 1,
      shrink: 1,
      alpha: 0.55,
      color: palette[Math.floor(Math.random() * palette.length)],
      coreColor: '#fef3c7',
    });
    return;
  }

  const isDust = roll < 0.35;
  emitPoolParticle(ambientPool, {
    kind: isDust ? 'dust' : 'ember',
    x: randomSpreadY ? Math.random() * w : Math.random() * (w + 60),
    y: randomSpreadY ? Math.random() * playH : playH - Math.random() * 18,
    vx: isDust ? -(0.22 + Math.random() * 0.35) : -(0.45 + Math.random() * 1.0),
    vy: isDust ? -(0.12 + Math.random() * 0.28) : -(0.55 + Math.random() * 1.05),
    ay: isDust ? 0 : -0.004,
    r: isDust ? 1.1 + Math.random() * 1.4 : 1.4 + Math.random() * 2.0,
    life: isDust ? 4.2 : 2.6 + Math.random() * 1.6,
    maxLife: isDust ? 4.2 : 3.4,
    decay: 0.011,
    drag: 0.996,
    shrink: 0.997,
    driftPhase: Math.random() * Math.PI * 2,
    driftFreq: 0.055,
    driftAmp: isDust ? 0.18 : 0.32,
    alpha: isDust ? 0.52 : 0.78,
    color: palette[Math.floor(Math.random() * palette.length)],
    coreColor: '#fff3aa',
  });
}

function ensureAmbientParticles() {
  if (ambientPool.activeCount > 0) return;
  const initialCount = isReducedMotion() ? 14 : 38;
  for (let i = 0; i < initialCount; i++) {
    seedAmbientParticle(true);
  }
}

function updateAndDrawAmbientParticles(dt) {
  const playH = Math.max(120, H - GROUND_H);
  const w = W || 1200;
  if (!isReducedMotion()) {
    stepParticlePool(ambientPool, dt);
    const targetCount = 46;
    ambientDustTimer += dt;
    while (ambientDustTimer >= 95 && ambientPool.activeCount < targetCount) {
      ambientDustTimer -= 95;
      seedAmbientParticle(false);
    }
    if (ambientDustTimer > 200) ambientDustTimer = 0;

    // Wrap drifting sky particles gently inside viewport bounds
    for (let i = 0; i < ambientPool.activeCount; i++) {
      const p = ambientPool.items[i];
      if (p.x < -24) p.x = w + 16;
      if (p.kind !== 'lavaSpark' && p.y < -18) p.y = playH + 6;
      if (p.kind === 'dust' && p.y > playH + 12) p.y = -10;
    }
  }
  renderParticlePool(ambientPool, isReducedMotion() ? 0 : performance.now() / 1000);
}

function updateBackground(dt, timeScale = 1) {
  const playH = Math.max(200, H - GROUND_H);
  const diff = getActiveDifficulty(run, save.settings.difficulty, playH, save.stats.currentLevel);
  const deltaPx = diff.speed * frameScale(dt * timeScale);

  const farLoopW = Math.max(W * 1.5, 1200);
  const midLoopW = Math.max(W * 1.2, 960);
  const foreLoopW = Math.max(W * 1.15, 880);
  const groundLoopW = Math.max(W, 640);

  bgX = wrapParallax(bgX, deltaPx, Math.max(W, 320));
  bgFarX = wrapParallax(bgFarX, deltaPx * 0.10, farLoopW);
  bgMidX = wrapParallax(bgMidX, deltaPx * 0.25, midLoopW);
  bgForeX = wrapParallax(bgForeX, deltaPx * 0.48, foreLoopW);
  bgGroundX = wrapParallax(bgGroundX, deltaPx * 0.95, groundLoopW);
}

// Layer 1: Atmospheric Volcanic Sky
function drawVolcanicSky(t) {
  const env = activeEnvironment();
  const playH = H - GROUND_H;
  const skyGrd = ctx.createLinearGradient(0, 0, 0, playH);
  skyGrd.addColorStop(0, env.skyStops[0]);
  skyGrd.addColorStop(0.32, env.skyStops[1]);
  skyGrd.addColorStop(0.65, env.skyStops[2]);
  skyGrd.addColorStop(0.86, env.skyStops[3]);
  skyGrd.addColorStop(1.0, env.skyStops[4]);
  ctx.fillStyle = skyGrd;
  ctx.fillRect(0, 0, W, playH);

  // Subtle breathing volcanic dome glow near horizon
  const pulse = 0.85 + 0.15 * Math.sin(t * 0.8);
  const horizonRadial = ctx.createRadialGradient(W * 0.52, playH, 20, W * 0.52, playH, Math.max(W, playH) * 0.72);
  horizonRadial.addColorStop(0, `rgba(${env.ridgeRgb}, ${0.18 * pulse})`);
  horizonRadial.addColorStop(0.45, env.hazeColor);
  horizonRadial.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = horizonRadial;
  ctx.fillRect(0, 0, W, playH);

  // Environment celestial accent (Shadow eclipse or Desert sun)
  if (env.id === 'shadow') {
    const mx = W * 0.78;
    const my = playH * 0.24;
    const halo = ctx.createRadialGradient(mx, my, 18, mx, my, 85);
    halo.addColorStop(0, 'rgba(216, 180, 254, 0.55)');
    halo.addColorStop(1, 'rgba(88, 28, 135, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, 85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090314';
    ctx.beginPath();
    ctx.arc(mx, my, 28, 0, Math.PI * 2);
    ctx.fill();
  } else if (env.id === 'desert') {
    const sx = W * 0.76;
    const sy = playH * 0.28;
    const sun = ctx.createRadialGradient(sx, sy, 8, sx, sy, 95);
    sun.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
    sun.addColorStop(0.35, 'rgba(251, 191, 36, 0.45)');
    sun.addColorStop(1, 'rgba(217, 119, 6, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(sx, sy, 95, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVolcanoPlume(vx, vy, t) {
  for (let i = 0; i < 6; i++) {
    const progress = (t * 0.28 + i * 0.16) % 1;
    const py = vy - progress * (H * 0.42);
    const px = vx - Math.sin(progress * 2.4) * 38 - progress * 34;
    const r = 16 + progress * 64;
    const alpha = Math.sin(progress * Math.PI) * 0.22;

    const smokeGrd = ctx.createRadialGradient(px, py, 0, px, py, r);
    smokeGrd.addColorStop(0, `rgba(255, 88, 22, ${alpha * 0.75})`);
    smokeGrd.addColorStop(0.45, `rgba(48, 18, 14, ${alpha * 0.6})`);
    smokeGrd.addColorStop(1, 'rgba(15, 5, 4, 0)');
    ctx.fillStyle = smokeGrd;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Layer 2: Distant Low-Contrast Mountain & Caldera Silhouettes
function drawDistantVolcanoes(t) {
  const env = activeEnvironment();
  const gY = H - GROUND_H;
  const loopW = Math.max(W * 1.5, 1200);
  const ox = ((bgFarX % loopW) + loopW) % loopW;

  for (let offset = -loopW; offset <= W + loopW; offset += loopW) {
    const vx = offset + ox + loopW * 0.36;
    const peakY = gY - H * 0.45;
    const baseW = 540;
    const craterW = 72;

    const vGrd = ctx.createLinearGradient(vx, peakY, vx, gY);
    vGrd.addColorStop(0, env.farMountainColors[0]);
    vGrd.addColorStop(0.55, env.farMountainColors[1]);
    vGrd.addColorStop(1, env.farMountainColors[2]);
    ctx.fillStyle = vGrd;

    ctx.beginPath();
    ctx.moveTo(vx - baseW, gY);
    ctx.lineTo(vx - baseW * 0.62, gY - (gY - peakY) * 0.34);
    ctx.lineTo(vx - baseW * 0.44, gY - (gY - peakY) * 0.50);
    if (env.id === 'volcano') {
      ctx.lineTo(vx - craterW / 2 - 14, peakY + 8);
      ctx.lineTo(vx - craterW / 2, peakY);
      ctx.lineTo(vx + craterW / 2, peakY);
      ctx.lineTo(vx + craterW / 2 + 14, peakY + 8);
    } else if (env.id === 'desert') {
      ctx.lineTo(vx - 110, peakY + 26);
      ctx.lineTo(vx, peakY - 12);
      ctx.lineTo(vx + 110, peakY + 26);
    } else {
      ctx.lineTo(vx - 30, peakY + 18);
      ctx.lineTo(vx, peakY - 22);
      ctx.lineTo(vx + 30, peakY + 18);
    }
    ctx.lineTo(vx + baseW * 0.42, gY - (gY - peakY) * 0.50);
    ctx.lineTo(vx + baseW * 0.68, gY - (gY - peakY) * 0.28);
    ctx.lineTo(vx + baseW, gY);
    ctx.closePath();
    ctx.fill();

    // Subtle secondary distant ridge so skyline stays continuous
    const rx2 = offset + ox + loopW * 0.82;
    const peak2 = gY - H * 0.31;
    ctx.fillStyle = env.farMountainColors[1];
    ctx.beginPath();
    ctx.moveTo(rx2 - 380, gY);
    ctx.lineTo(rx2 - 160, gY - (gY - peak2) * 0.58);
    ctx.lineTo(rx2, peak2);
    ctx.lineTo(rx2 + 180, gY - (gY - peak2) * 0.52);
    ctx.lineTo(rx2 + 390, gY);
    ctx.closePath();
    ctx.fill();

    if (env.id === 'volcano') {
      const calderaGrd = ctx.createRadialGradient(vx, peakY + 3, 2, vx, peakY + 3, craterW * 0.85);
      calderaGrd.addColorStop(0, 'rgba(255, 224, 128, 0.55)');
      calderaGrd.addColorStop(0.45, 'rgba(255, 110, 18, 0.35)');
      calderaGrd.addColorStop(1, 'rgba(100, 0, 0, 0)');
      ctx.fillStyle = calderaGrd;
      ctx.beginPath();
      ctx.ellipse(vx, peakY + 2, craterW * 0.68, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      drawVolcanoPlume(vx, peakY, t);
    }
  }
}

function drawJaggedPeak(vx, gY, width, peakY, topCol, botCol, t, phase) {
  const env = activeEnvironment();
  ctx.save();
  const vGrd = ctx.createLinearGradient(vx, peakY, vx, gY);
  vGrd.addColorStop(0, topCol);
  vGrd.addColorStop(1, botCol);
  ctx.fillStyle = vGrd;

  const hw = width / 2;
  ctx.beginPath();
  ctx.moveTo(vx - hw, gY);
  ctx.lineTo(vx - hw * 0.72, gY - (gY - peakY) * 0.38);
  ctx.lineTo(vx - hw * 0.5, gY - (gY - peakY) * 0.54);
  ctx.lineTo(vx - hw * 0.24, gY - (gY - peakY) * 0.84);
  ctx.lineTo(vx, peakY);
  ctx.lineTo(vx + hw * 0.3, gY - (gY - peakY) * 0.76);
  ctx.lineTo(vx + hw * 0.56, gY - (gY - peakY) * 0.44);
  ctx.lineTo(vx + hw * 0.82, gY - (gY - peakY) * 0.22);
  ctx.lineTo(vx + hw, gY);
  ctx.closePath();
  ctx.fill();

  // Warm orange ridge edge lighting + subtle lava channels without shadowBlur
  const pulse = Math.sin(t * 2.8 + phase);
  ctx.strokeStyle = `rgba(${env.ridgeRgb}, ${0.38 + pulse * 0.16})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(vx - hw * 0.24, gY - (gY - peakY) * 0.84);
  ctx.lineTo(vx, peakY);
  ctx.lineTo(vx + hw * 0.3, gY - (gY - peakY) * 0.76);
  ctx.stroke();

  ctx.strokeStyle = `rgba(${env.ridgeRgb}, ${0.42 + pulse * 0.18})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(vx, peakY + 4);
  ctx.quadraticCurveTo(vx - 18, peakY + (gY - peakY) * 0.42, vx - 34, gY);
  ctx.moveTo(vx + 5, peakY + 5);
  ctx.quadraticCurveTo(vx + 24, peakY + (gY - peakY) * 0.52, vx + 46, gY);
  ctx.stroke();
  ctx.restore();
}

// Layer 3: Detailed Midground Mountains with Subtle Orange Lighting
function drawMidgroundVolcanoes(t) {
  const env = activeEnvironment();
  const gY = H - GROUND_H;
  const loopW = Math.max(W * 1.2, 960);
  const ox = ((bgMidX % loopW) + loopW) % loopW;

  for (let offset = -loopW; offset <= W + loopW; offset += loopW) {
    drawJaggedPeak(offset + ox + loopW * 0.14, gY, 370, gY - H * 0.33, env.midPeakColors[0], env.midPeakColors[1], t, 0);
    drawJaggedPeak(offset + ox + loopW * 0.54, gY, 430, gY - H * 0.37, env.midPeakColors[0], env.midPeakColors[1], t, 1.4);
    drawJaggedPeak(offset + ox + loopW * 0.88, gY, 350, gY - H * 0.27, env.midPeakColors[0], env.midPeakColors[1], t, 2.7);
  }
}

// Layer 4: Dark Foreground Basalt Ridges with Crisp Volcanic Rim Light
function drawForegroundMountains(t) {
  const env = activeEnvironment();
  const gY = H - GROUND_H;
  const loopW = Math.max(W * 1.15, 880);
  const ox = ((bgForeX % loopW) + loopW) % loopW;
  const peaks = [
    { xFrac: 0.12, w: 300, hFrac: 0.21 },
    { xFrac: 0.38, w: 260, hFrac: 0.16 },
    { xFrac: 0.65, w: 330, hFrac: 0.23 },
    { xFrac: 0.90, w: 280, hFrac: 0.18 },
  ];

  const rimAlpha = 0.34 + 0.08 * Math.sin(t * 2.2);
  for (let offset = -loopW; offset <= W + loopW; offset += loopW) {
    for (const p of peaks) {
      const vx = offset + ox + loopW * p.xFrac;
      const peakY = gY - H * p.hFrac;
      const hw = p.w * 0.5;

      const fGrd = ctx.createLinearGradient(vx, peakY, vx, gY);
      fGrd.addColorStop(0, env.midPeakColors[1]);
      fGrd.addColorStop(0.55, '#130503');
      fGrd.addColorStop(1, env.groundBase);
      ctx.fillStyle = fGrd;

      ctx.beginPath();
      ctx.moveTo(vx - hw, gY);
      ctx.lineTo(vx - hw * 0.62, gY - (gY - peakY) * 0.46);
      ctx.lineTo(vx - hw * 0.34, gY - (gY - peakY) * 0.72);
      ctx.lineTo(vx - hw * 0.08, peakY + 4);
      ctx.lineTo(vx + hw * 0.12, peakY);
      ctx.lineTo(vx + hw * 0.44, gY - (gY - peakY) * 0.66);
      ctx.lineTo(vx + hw * 0.76, gY - (gY - peakY) * 0.34);
      ctx.lineTo(vx + hw, gY);
      ctx.closePath();
      ctx.fill();

      // Subtle lava upward bounce light along foreground basalt ridges
      ctx.strokeStyle = `rgba(${env.ridgeRgb}, ${rimAlpha})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(vx - hw * 0.62, gY - (gY - peakY) * 0.46);
      ctx.lineTo(vx - hw * 0.34, gY - (gY - peakY) * 0.72);
      ctx.lineTo(vx - hw * 0.08, peakY + 4);
      ctx.lineTo(vx + hw * 0.12, peakY);
      ctx.lineTo(vx + hw * 0.44, gY - (gY - peakY) * 0.66);
      ctx.stroke();
    }
  }
}

function drawBackground(dt, timeScale = 1) {
  const env = activeEnvironment();
  const t = isReducedMotion() ? 0 : performance.now() / 1000;
  const gY = H - GROUND_H;

  // 1. Sky
  drawVolcanicSky(t);
  // 2. Distant Mountains + Distant Plume Smoke
  drawDistantVolcanoes(t);
  // 5a. Atmospheric smoke drifting between far and middle ridges
  updateAndDrawSmokeClouds(dt, timeScale);
  // 3. Middle Mountains
  drawMidgroundVolcanoes(t);
  // 4. Foreground Mountains
  drawForegroundMountains(t);

  // Horizon molten bounce haze just above lava bed
  const horizonGlow = ctx.createLinearGradient(0, gY - 82, 0, gY);
  horizonGlow.addColorStop(0, 'rgba(0, 0, 0, 0)');
  horizonGlow.addColorStop(1, env.hazeColor);
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, gY - 82, W, 82);

  // 5b. Atmospheric floating embers & glowing volcanic dust
  updateAndDrawAmbientParticles(dt);

  // Subtle Slow-Motion tint
  if (run.slowMoMs > 0) {
    ctx.fillStyle = 'rgba(139, 92, 246, 0.10)';
    ctx.fillRect(0, 0, W, gY);
  }
}

// ── Dynamic Layered Side Flames (Framing Borders Below HUD) ──
function traceEdgeFlame(anchorX, sideSign, baseW, baseY, flameH, t, phaseOffset) {
  const segs = 12;
  ctx.beginPath();
  ctx.moveTo(anchorX, baseY);
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const y = baseY - f * flameH;
    const envelope = Math.pow(1 - f, 0.78);
    const flicker1 = Math.sin(t * 7.2 + f * 7.5 + phaseOffset) * 0.24;
    const flicker2 = Math.cos(t * 11.4 - f * 10.2 + phaseOffset * 1.7) * 0.14;
    const w = Math.max(1, baseW * envelope * (0.76 + flicker1 + flicker2));
    const px = anchorX + sideSign * w;
    if (i === 0) ctx.lineTo(px, y);
    else ctx.lineTo(px, y);
  }
  ctx.lineTo(anchorX, baseY - flameH);
  ctx.closePath();
}

function drawSideFlames(dt) {
  const playH = H - GROUND_H;
  if (playH < 160 || W < 220) return;

  const env = activeEnvironment();
  const isVolcano = env.id === 'volcano';
  const t = isReducedMotion() ? 0 : performance.now() / 1000;
  const gY = H - GROUND_H;

  // Confine side flames cleanly to lower side flanks outside HUD and BIRD_X
  const sideW = Math.min(34, Math.max(16, W * 0.052));
  const maxHeight = Math.min(playH * 0.34, Math.max(92, playH - 125));
  const burstL = isReducedMotion() ? 1 : 0.88 + 0.16 * Math.sin(t * 2.9 + 0.4) * Math.sin(t * 7.1);
  const burstR = isReducedMotion() ? 1 : 0.88 + 0.16 * Math.sin(t * 3.3 + 2.6) * Math.cos(t * 6.4);

  const outerColor = isVolcano ? 'rgba(164, 22, 4, 0.68)' : env.pillarStops[3];
  const midColor = isVolcano ? 'rgba(255, 96, 16, 0.78)' : env.pillarStops[2];
  const coreColor = isVolcano ? 'rgba(255, 208, 68, 0.84)' : env.pillarStops[1];

  const sides = [
    { x: 0, sign: 1, phase: 0.4, h: maxHeight * burstL },
    { x: W, sign: -1, phase: 2.9, h: maxHeight * burstR },
  ];

  for (const s of sides) {
    // Soft ambient edge glow
    const glow = ctx.createRadialGradient(s.x, gY - s.h * 0.25, 2, s.x, gY - s.h * 0.25, sideW * 2.3);
    glow.addColorStop(0, `rgba(${env.ridgeRgb}, 0.24)`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(s.sign > 0 ? 0 : W - sideW * 2.4, gY - s.h - 24, sideW * 2.4, s.h + 24);

    // 1. Dark red outer flame
    ctx.fillStyle = outerColor;
    traceEdgeFlame(s.x, s.sign, sideW, gY + 2, s.h, t, s.phase);
    ctx.fill();

    // 2. Bright orange middle flame
    ctx.fillStyle = midColor;
    traceEdgeFlame(s.x, s.sign, sideW * 0.70, gY + 2, s.h * 0.80, t * 1.15, s.phase + 1.1);
    ctx.fill();

    // 3. Yellow-orange inner highlights
    ctx.fillStyle = coreColor;
    traceEdgeFlame(s.x, s.sign, sideW * 0.40, gY + 2, s.h * 0.58, t * 1.32, s.phase + 2.2);
    ctx.fill();
  }

  // Emit subtle sparks from side hearths into ambient pool
  if (!isReducedMotion()) {
    sideFlameSparkTimer += dt;
    if (sideFlameSparkTimer >= 130) {
      sideFlameSparkTimer = 0;
      const onLeft = Math.random() < 0.5;
      emitPoolParticle(ambientPool, {
        kind: 'spark',
        x: onLeft ? 4 + Math.random() * (sideW * 0.55) : W - (4 + Math.random() * (sideW * 0.55)),
        y: gY - 8 - Math.random() * 24,
        vx: onLeft ? 0.25 + Math.random() * 0.45 : -(0.25 + Math.random() * 0.45),
        vy: -(1.2 + Math.random() * 1.6),
        ay: -0.02,
        r: 1.2 + Math.random() * 1.2,
        life: 0.9,
        maxLife: 0.9,
        decay: 0.024,
        drag: 0.98,
        shrink: 0.98,
        color: isVolcano ? '#ff9a1f' : env.particlePalette[1],
        coreColor: '#fff4c4',
      });
    }
  }
}

// ── Cohesive Animated Lava Bed & Volcanic Rock Ground ──────
function drawGround(dt = PHYSICS.frameMs) {
  const env = activeEnvironment();
  const isVolcano = env.id === 'volcano';
  const gY = H - GROUND_H;
  const t = isReducedMotion() ? 0 : performance.now() / 1000;
  const magmaPulse = 0.88 + 0.12 * Math.sin(t * 2.1);

  // Deep volcanic floor gradient (preserves exact gY collision line at H - GROUND_H)
  const baseGrd = ctx.createLinearGradient(0, gY, 0, H);
  if (isVolcano) {
    baseGrd.addColorStop(0, '#5a1302');
    baseGrd.addColorStop(0.28, '#9e2100');
    baseGrd.addColorStop(0.68, '#540c02');
    baseGrd.addColorStop(1, '#180502');
  } else {
    baseGrd.addColorStop(0, env.groundBase);
    baseGrd.addColorStop(0.45, env.midPeakColors[1]);
    baseGrd.addColorStop(1, env.groundBase);
  }
  ctx.fillStyle = baseGrd;
  ctx.fillRect(0, gY, W, GROUND_H);

  // Subtle animated lava glow wave swells across ground bed
  const steps = Math.max(16, Math.ceil(W / 32));
  const waveBandGrd = ctx.createLinearGradient(0, gY, 0, gY + GROUND_H * 0.65);
  if (isVolcano) {
    waveBandGrd.addColorStop(0, `rgba(255, 196, 48, ${0.85 * magmaPulse})`);
    waveBandGrd.addColorStop(0.32, `rgba(255, 92, 10, ${0.82 * magmaPulse})`);
    waveBandGrd.addColorStop(0.8, 'rgba(184, 28, 0, 0.45)');
    waveBandGrd.addColorStop(1, 'rgba(90, 10, 0, 0)');
  } else {
    waveBandGrd.addColorStop(0, env.riverStops[1]);
    waveBandGrd.addColorStop(0.45, env.riverStops[2]);
    waveBandGrd.addColorStop(1, env.riverStops[4]);
  }

  ctx.beginPath();
  ctx.moveTo(0, gY);
  ctx.lineTo(W, gY);
  for (let i = steps; i >= 0; i--) {
    const px = (i / steps) * W;
    const swell = Math.sin(i * 0.55 + t * 2.8 - bgGroundX * 0.025) * 4.5 + Math.cos(i * 0.9 - t * 1.9) * 2.5;
    ctx.lineTo(px, gY + GROUND_H * 0.56 + swell);
  }
  ctx.closePath();
  ctx.fillStyle = waveBandGrd;
  ctx.fill();

  // Flowing horizontal bright molten magma currents
  for (let lane = 0; lane < 2; lane++) {
    const laneY = gY + GROUND_H * (lane === 0 ? 0.24 : 0.52);
    ctx.strokeStyle = isVolcano
      ? lane === 0
        ? `rgba(255, 224, 96, ${0.65 * magmaPulse})`
        : `rgba(255, 132, 24, ${0.52 * magmaPulse})`
      : `rgba(${env.ridgeRgb}, 0.55)`;
    ctx.lineWidth = lane === 0 ? 2.6 : 1.8;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const px = (i / steps) * W;
      const waveY = laneY + Math.sin(i * 0.48 + t * (2.6 + lane) - bgGroundX * 0.035 + lane * 2) * 3.2;
      if (i === 0) ctx.moveTo(px, waveY);
      else ctx.lineTo(px, waveY);
    }
    ctx.stroke();
  }

  // Seamless scrolling jagged basalt rock formations emerging from molten lava
  const groundLoopW = Math.max(W, 640);
  const gox = ((bgGroundX % groundLoopW) + groundLoopW) % groundLoopW;
  const banks = [
    { frac: 0.06, w: 120, hFrac: 0.56, crack: true },
    { frac: 0.26, w: 92, hFrac: 0.44, crack: false },
    { frac: 0.47, w: 138, hFrac: 0.60, crack: true },
    { frac: 0.69, w: 105, hFrac: 0.48, crack: true },
    { frac: 0.88, w: 118, hFrac: 0.54, crack: false },
  ];

  for (let offset = -groundLoopW; offset <= W + groundLoopW; offset += groundLoopW) {
    for (const b of banks) {
      const rx = offset + gox + b.frac * groundLoopW;
      const rw = b.w;
      const rh = b.hFrac * GROUND_H;
      const topY = gY + GROUND_H - rh;

      // Lava splash reflection halo right around base seam
      const seamGlow = ctx.createRadialGradient(rx + rw * 0.5, topY + rh * 0.35, 4, rx + rw * 0.5, topY + rh * 0.35, rw * 0.72);
      seamGlow.addColorStop(0, `rgba(${env.ridgeRgb}, 0.28)`);
      seamGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = seamGlow;
      ctx.fillRect(rx - 18, topY - 8, rw + 36, rh + 12);

      // Irregular faceted volcanic rock crust
      const rockGrd = ctx.createLinearGradient(rx, topY, rx, H);
      rockGrd.addColorStop(0, isVolcano ? '#3c180f' : env.rockColor);
      rockGrd.addColorStop(0.45, isVolcano ? '#210b07' : env.groundBase);
      rockGrd.addColorStop(1, '#0b0302');
      ctx.fillStyle = rockGrd;

      ctx.beginPath();
      ctx.moveTo(rx - 8, H);
      ctx.lineTo(rx + rw * 0.06, topY + rh * 0.36);
      ctx.lineTo(rx + rw * 0.24, topY + rh * 0.06);
      ctx.lineTo(rx + rw * 0.52, topY);
      ctx.lineTo(rx + rw * 0.78, topY + rh * 0.12);
      ctx.lineTo(rx + rw * 0.94, topY + rh * 0.40);
      ctx.lineTo(rx + rw + 8, H);
      ctx.closePath();
      ctx.fill();

      // Lit upper rock silhouette catching orange lava glow
      ctx.strokeStyle = `rgba(${env.ridgeRgb}, ${0.65 * magmaPulse})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rx + rw * 0.06, topY + rh * 0.36);
      ctx.lineTo(rx + rw * 0.24, topY + rh * 0.06);
      ctx.lineTo(rx + rw * 0.52, topY);
      ctx.lineTo(rx + rw * 0.78, topY + rh * 0.12);
      ctx.lineTo(rx + rw * 0.94, topY + rh * 0.40);
      ctx.stroke();

      // Glowing molten rock cracks
      if (b.crack) {
        ctx.strokeStyle = isVolcano ? `rgba(255, 178, 42, ${0.78 * magmaPulse})` : env.rockCore;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(rx + rw * 0.32, topY + rh * 0.22);
        ctx.lineTo(rx + rw * 0.46, topY + rh * 0.48);
        ctx.lineTo(rx + rw * 0.38, topY + rh * 0.76);
        ctx.moveTo(rx + rw * 0.46, topY + rh * 0.48);
        ctx.lineTo(rx + rw * 0.66, topY + rh * 0.62);
        ctx.stroke();
      }
    }
  }

  // Rising molten lava bubbles along magma surface
  for (let i = 0; i < 12; i++) {
    const bx = (((i * 79 + bgGroundX * 1.15) % W) + W) % W;
    const bCycle = (t * (0.75 + (i % 4) * 0.22) + i * 0.85) % 1;
    const br = (2.2 + (i % 3) * 1.8) * Math.sin(bCycle * Math.PI);
    if (br < 0.8) continue;
    const by = gY + 6 + (i % 3) * (GROUND_H * 0.18) - bCycle * 5;
    ctx.strokeStyle = `rgba(${env.ridgeRgb}, ${(1 - bCycle * 0.4) * 0.85})`;
    ctx.fillStyle = isVolcano ? 'rgba(255, 218, 92, 0.38)' : 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Occasional small sparks & molten splashes near lava-rock boundary
  if (!isReducedMotion()) {
    lavaSparkTimer += dt;
    if (lavaSparkTimer >= 165) {
      lavaSparkTimer = 0;
      emitPoolParticle(ambientPool, {
        kind: 'lavaSpark',
        x: Math.random() * (W || 1000),
        y: gY + 3 + Math.random() * 8,
        vx: -0.6 + (Math.random() - 0.5) * 1.4,
        vy: -(1.6 + Math.random() * 1.8),
        ay: 0.08,
        r: 1.3 + Math.random() * 1.4,
        life: 0.75,
        maxLife: 0.75,
        decay: 0.032,
        drag: 0.98,
        shrink: 0.98,
        color: isVolcano ? '#ff7a18' : env.particlePalette[1],
        coreColor: '#fff3aa',
      });
    }
  }

  // Crisp glowing shoreline lip right along exact ground collision boundary gY
  ctx.fillStyle = isVolcano ? '#240903' : env.groundBase;
  ctx.fillRect(0, gY - 2, W, 5);
  ctx.strokeStyle = isVolcano ? `rgba(255, 168, 42, ${0.95 * magmaPulse})` : `rgba(${env.ridgeRgb}, 0.92)`;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, gY);
  for (let i = 0; i <= steps; i++) {
    const px = (i / steps) * W;
    const ripple = Math.sin(i * 0.85 + t * 1.6 - bgGroundX * 0.04) * 1.8;
    ctx.lineTo(px, gY + ripple);
  }
  ctx.stroke();
}

// ── DOM HUD Snapshot (Updates ONLY on Value Changes) ───────
let toastTimer = null;
function showToast(msg, durationMs = 2600) {
  if (toastTimer) clearTimeout(toastTimer);
  toastBannerEl.textContent = msg;
  toastBannerEl.classList.remove('hidden');
  toastTimer = setTimeout(() => {
    toastBannerEl.classList.add('hidden');
    toastTimer = null;
  }, durationMs);
}

const hudCache = {
  score: null,
  fireballs: null,
  best: null,
  beatRecord: false,
  modeLabel: null,
  modeVal: null,
  levelNum: null,
  levelVal: null,
  combo: null,
  shield: null,
  doubleText: null,
  slowText: null,
};

function resetHudCache() {
  for (const key of Object.keys(hudCache)) {
    hudCache[key] = key === 'beatRecord' ? false : null;
  }
  hudCardBestEl?.classList.remove('is-new-best');
  hudCardLevelEl?.classList.remove('is-leveling-up');
  hudCardScoreEl?.classList.remove('is-bumping');
  hudCardFireballsEl?.classList.remove('is-bumping');
  scoreEl.classList.remove('is-bumping');
  fireballCountEl.classList.remove('is-bumping');
}

function triggerHudPulse(el, className = 'is-bumping') {
  if (!el || isReducedMotion()) return;
  el.classList.remove(className);
  requestAnimationFrame(() => {
    el.classList.add(className);
  });
}

function syncHud() {
  const savedBest = save.bestByMode[run.modeId] || 0;
  const modeBest = Math.max(savedBest, run.score);
  const beatRecord = savedBest > 0 ? run.score > savedBest : run.score > 0;
  const liveLevel = computePlayerLevel(save.stats.totalScore + run.score, save.stats.totalGames + 1);
  const levelNum = liveLevel.current.level;
  const levelLabel = `Lv.${levelNum}`;

  if (hudCache.score !== run.score) {
    const prev = hudCache.score;
    hudCache.score = run.score;
    scoreEl.textContent = String(run.score);
    if (prev !== null && run.score > prev) {
      triggerHudPulse(scoreEl, 'is-bumping');
    }
  }
  if (hudCache.fireballs !== run.fireballs) {
    const prev = hudCache.fireballs;
    hudCache.fireballs = run.fireballs;
    fireballCountEl.textContent = String(run.fireballs);
    if (prev !== null && run.fireballs > prev) {
      triggerHudPulse(fireballCountEl, 'is-bumping');
    }
  }
  if (hudCache.best !== modeBest) {
    hudCache.best = modeBest;
    bestScoreEl.textContent = String(modeBest);
  }
  if (hudCache.beatRecord !== beatRecord) {
    hudCache.beatRecord = beatRecord;
    hudCardBestEl.classList.toggle('is-new-best', beatRecord);
    if (beatRecord) {
      triggerHudPulse(bestScoreEl, 'is-bumping');
    }
  }
  if (hudCache.levelVal !== levelLabel) {
    const prevLvl = hudCache.levelNum;
    hudCache.levelNum = levelNum;
    hudCache.levelVal = levelLabel;
    hudLevelBadgeEl.textContent = levelLabel;
    if (prevLvl !== null && levelNum > prevLvl) {
      triggerHudPulse(hudCardLevelEl, 'is-leveling-up');
    }
  }

  let mLabel = 'Tier';
  let mVal = getActiveDifficulty(run, save.settings.difficulty, Math.max(200, H - GROUND_H), save.stats.currentLevel).tier;

  if (run.modeId === 'timeAttack') {
    mLabel = 'Time Left';
    mVal = `${(run.timeRemainingMs / 1000).toFixed(1)}s`;
  } else if (run.modeId === 'survival') {
    mLabel = 'Survived';
    mVal = formatElapsedTimer(run.elapsedMs);
  } else if (run.modeId === 'hardcore') {
    mLabel = 'Hardcore';
  }

  if (hudCache.modeLabel !== mLabel) {
    hudCache.modeLabel = mLabel;
    modeStatusLabelEl.textContent = mLabel;
  }
  if (hudCache.modeVal !== mVal) {
    hudCache.modeVal = mVal;
    modeStatusValEl.textContent = mVal;
  }

  // Combo badge with pop animation when combo increments
  const showCombo = run.combo >= 2;
  const comboKey = showCombo ? `x${run.combo}` : '';
  if (hudCache.combo !== comboKey) {
    hudCache.combo = comboKey;
    comboPillEl.classList.toggle('hidden', !showCombo);
    if (showCombo) {
      comboTextEl.textContent = `${run.combo}× COMBO`;
      triggerHudPulse(comboPillEl, 'is-popping');
    }
  }

  // Shield indicator
  if (hudCache.shield !== run.hasShield) {
    hudCache.shield = run.hasShield;
    puShieldEl.classList.toggle('hidden', !run.hasShield);
  }

  // Double Score indicator
  const doubleActive = run.doubleScoreMs > 0;
  const doubleSec = doubleActive ? (run.doubleScoreMs / 1000).toFixed(1) : '';
  if (hudCache.doubleText !== doubleSec) {
    hudCache.doubleText = doubleSec;
    puDoubleEl.classList.toggle('hidden', !doubleActive);
    if (doubleActive) {
      puDoubleTimeEl.textContent = `${doubleSec}s`;
      puDoubleFillEl.style.setProperty('--pct', String(run.doubleScoreMs / POWERUPS.doubleScore.durationMs));
    }
  }

  // Slow-Mo indicator
  const slowActive = run.slowMoMs > 0;
  const slowSec = slowActive ? (run.slowMoMs / 1000).toFixed(1) : '';
  if (hudCache.slowText !== slowSec) {
    hudCache.slowText = slowSec;
    puSlowEl.classList.toggle('hidden', !slowActive);
    if (slowActive) {
      puSlowTimeEl.textContent = `${slowSec}s`;
      puSlowFillEl.style.setProperty('--pct', String(run.slowMoMs / POWERUPS.slowMo.durationMs));
    }
  }
}

// ── UI Rendering (Main Menu, Customize, Settings, Profile) ─
function renderMainMenuState() {
  const modeId = save.settings.selectedMode;
  const mode = GAME_MODES[modeId] || GAME_MODES.classic;
  const levelInfo = computePlayerLevel(save.stats.totalScore, save.stats.totalGames);
  const skin = activeCharacterEffect();
  const env = activeEnvironment();

  menuLevelRankEl.textContent = levelInfo.current.name;
  menuLevelNumEl.textContent = `Lv. ${levelInfo.current.level}`;
  menuBestModeLabelEl.textContent = `${mode.name} Best`;
  menuBestScoreEl.textContent = String(save.bestByMode[mode.id] || 0);
  modeDescriptionEl.textContent = mode.rules;

  menuCharacterFrameEl.style.setProperty('--aura-color', skin.auraColor);
  menuSkinLabelEl.textContent = skin.name;
  menuWorldLabelEl.textContent = env.name;

  for (const btn of modeGridEl.querySelectorAll('.mode-card')) {
    const active = btn.dataset.mode === mode.id;
    btn.classList.toggle('is-selected', active);
    btn.setAttribute('aria-pressed', String(active));
  }
}

function renderCustomizeDialog() {
  skinGridEl.textContent = '';
  for (const skin of SKINS) {
    const unlocked = save.unlockedSkins.includes(skin.id);
    const selected = save.settings.selectedSkin === skin.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `skin-card${selected ? ' is-selected' : ''}`;
    btn.dataset.skinId = skin.id;
    btn.setAttribute('aria-pressed', String(selected));
    if (!unlocked) btn.setAttribute('aria-disabled', 'true');

    const preview = document.createElement('div');
    preview.className = 'skin-preview-box';
    preview.style.setProperty('--skin-aura', skin.auraColor);
    const img = document.createElement('img');
    img.src = 'bird.png';
    img.width = 64;
    img.height = 48;
    img.alt = '';
    preview.appendChild(img);

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    const title = document.createElement('strong');
    title.textContent = unlocked ? skin.name : `🔒 ${skin.name}`;
    const desc = document.createElement('span');
    desc.textContent = skin.desc;
    const status = document.createElement('span');
    status.className = 'card-unlock';
    status.textContent = selected ? 'Equipped' : unlocked ? 'Unlocked — click to equip' : skin.unlockHint;

    meta.append(title, desc, status);
    btn.append(preview, meta);
    skinGridEl.appendChild(btn);
  }

  envGridEl.textContent = '';
  for (const env of ENVIRONMENTS) {
    const unlocked = save.unlockedEnvironments.includes(env.id);
    const selected = save.settings.selectedEnvironment === env.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `env-card${selected ? ' is-selected' : ''}`;
    btn.dataset.envId = env.id;
    btn.setAttribute('aria-pressed', String(selected));
    if (!unlocked) btn.setAttribute('aria-disabled', 'true');

    const swatch = document.createElement('div');
    swatch.className = 'env-swatch';
    swatch.style.setProperty('--env-top', env.skyStops[1]);
    swatch.style.setProperty('--env-bot', env.skyStops[4]);

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    const title = document.createElement('strong');
    title.textContent = unlocked ? env.name : `🔒 ${env.name}`;
    const desc = document.createElement('span');
    desc.textContent = env.desc;
    const status = document.createElement('span');
    status.className = 'card-unlock';
    status.textContent = selected ? 'Active World' : unlocked ? 'Unlocked — click to enter' : env.unlockHint;

    meta.append(title, desc, status);
    btn.append(swatch, meta);
    envGridEl.appendChild(btn);
  }
}

function syncSettingsControls() {
  const s = save.settings;
  const masterPct = Math.round((s.masterVolume ?? 1) * 100);
  const sfxPct = Math.round(s.sfxVolume * 100);
  const musPct = Math.round(s.musicVolume * 100);

  settingSoundToggle.checked = s.soundEnabled;
  pauseSoundToggle.checked = s.soundEnabled;

  settingMasterRange.value = String(masterPct);
  pauseMasterRange.value = String(masterPct);
  settingMasterOut.textContent = `${masterPct}%`;
  pauseMasterOut.textContent = `${masterPct}%`;

  settingSfxRange.value = String(sfxPct);
  pauseSfxRange.value = String(sfxPct);
  settingSfxOut.textContent = `${sfxPct}%`;
  pauseSfxOut.textContent = `${sfxPct}%`;

  settingMusicRange.value = String(musPct);
  pauseMusicRange.value = String(musPct);
  settingMusicOut.textContent = `${musPct}%`;
  pauseMusicOut.textContent = `${musPct}%`;

  const cues = s.soundCues || {};
  cueFlapToggle.checked = cues.flap !== false;
  cuePassToggle.checked = cues.pass !== false;
  cueFireballToggle.checked = cues.fireball !== false;
  cuePowerupToggle.checked = cues.powerup !== false;
  cueDeathToggle.checked = cues.death !== false;

  settingMotionToggle.checked = s.reducedMotion;
  pauseMotionToggle.checked = s.reducedMotion;

  for (const btn of difficultyGroup.querySelectorAll('.seg-btn')) {
    const active = btn.dataset.difficulty === s.difficulty;
    btn.classList.toggle('is-selected', active);
    btn.setAttribute('aria-pressed', String(active));
  }

  syncReducedMotionBodyAttr();
}

let leaderboardModeFilter = 'all';

function renderLeaderboardDialog() {
  const levelInfo = computePlayerLevel(save.stats.totalScore, save.stats.totalGames);
  profileLevelTitleEl.textContent = `Level ${levelInfo.current.level} · ${levelInfo.current.name}`;
  if (levelInfo.next) {
    profileLevelNextEl.textContent = `Next: Lv.${levelInfo.next.level} ${levelInfo.next.name} (${levelInfo.next.minTotalScore} total score & ${levelInfo.next.minGames} runs) — ${levelInfo.next.rewardText}`;
  } else {
    profileLevelNextEl.textContent = 'Maximum Level Reached — Inferno Legend!';
  }
  profileLevelBarFillEl.style.setProperty('--pct', String(levelInfo.scorePct));
  profileUnlocksSummaryEl.textContent = `${save.unlockedSkins.length}/${SKINS.length} Skins · ${save.unlockedEnvironments.length}/${ENVIRONMENTS.length} Worlds`;

  statTotalGamesEl.textContent = String(save.stats.totalGames);
  statTotalScoreEl.textContent = String(save.stats.totalScore);
  statOverallBestEl.textContent = String(getOverallBest(save));
  statTotalFireballsEl.textContent = String(save.stats.totalFireballs);
  statBestComboEl.textContent = `${save.stats.bestCombo}×`;
  statBestSurvivalEl.textContent = `${save.stats.bestSurvivalSec}s`;

  levelsListEl.textContent = '';
  for (const lvl of LEVELS) {
    const unlocked = levelInfo.current.level >= lvl.level;
    const li = document.createElement('li');
    li.className = `level-item${unlocked ? ' is-unlocked' : ''}`;
    const title = document.createElement('strong');
    title.textContent = `${unlocked ? '✓ ' : '🔒 '}Lv.${lvl.level} ${lvl.name}`;
    const req = document.createElement('span');
    req.textContent = `${lvl.minTotalScore} pts · ${lvl.minGames} runs`;
    const reward = document.createElement('span');
    reward.textContent = lvl.rewardText;
    li.append(title, req, reward);
    levelsListEl.appendChild(li);
  }

  // Personal bests per game mode
  modeBestSummaryEl.textContent = '';
  for (const mode of Object.values(GAME_MODES)) {
    const chip = document.createElement('div');
    chip.className = 'mode-best-chip';
    const label = document.createElement('span');
    label.textContent = `${mode.name} Best`;
    const val = document.createElement('strong');
    val.textContent = String(save.bestByMode[mode.id] || 0);
    chip.append(label, val);
    modeBestSummaryEl.appendChild(chip);
  }

  for (const btn of leaderboardFilterGroupEl.querySelectorAll('.filter-btn')) {
    const active = btn.dataset.filter === leaderboardModeFilter;
    btn.classList.toggle('is-selected', active);
    btn.setAttribute('aria-pressed', String(active));
  }

  const rows =
    leaderboardModeFilter === 'all'
      ? save.leaderboard
      : save.leaderboard.filter((e) => e.modeId === leaderboardModeFilter);

  leaderboardBodyEl.textContent = '';
  if (!rows.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 6;
    td.textContent =
      leaderboardModeFilter === 'all'
        ? 'No completed flights yet — play a round to set your first record!'
        : `No recorded runs in ${GAME_MODES[leaderboardModeFilter]?.name || 'this'} mode yet.`;
    tr.appendChild(td);
    leaderboardBodyEl.appendChild(tr);
  } else {
    rows.forEach((entry, idx) => {
      const tr = document.createElement('tr');
      const modeName = GAME_MODES[entry.modeId]?.name || 'Classic';
      const cells = [
        `#${idx + 1}`,
        modeName,
        String(entry.score),
        `${entry.maxCombo}×`,
        String(entry.fireballs),
        entry.date || '—',
      ];
      for (const text of cells) {
        const td = document.createElement('td');
        td.textContent = text;
        tr.appendChild(td);
      }
      leaderboardBodyEl.appendChild(tr);
    });
  }

  achievementsListEl.textContent = '';
  for (const ach of ACHIEVEMENTS) {
    const unlocked = save.achievements.includes(ach.id);
    const li = document.createElement('li');
    li.className = `achievement-item${unlocked ? ' is-unlocked' : ''}`;

    const iconSpan = document.createElement('span');
    iconSpan.className = 'ach-icon';
    iconSpan.setAttribute('aria-hidden', 'true');
    iconSpan.textContent = unlocked ? ach.icon : '🔒';

    const body = document.createElement('div');
    body.className = 'ach-body';

    const title = document.createElement('span');
    title.className = 'ach-title';
    title.textContent = ach.title;

    const desc = document.createElement('span');
    desc.className = 'ach-desc';
    desc.textContent = ach.desc;

    body.append(title, desc);
    if (ach.reward) {
      const reward = document.createElement('span');
      reward.className = 'ach-reward';
      reward.textContent = unlocked ? `Unlocked: ${ach.reward}` : ach.reward;
      body.appendChild(reward);
    }

    li.append(iconSpan, body);
    achievementsListEl.appendChild(li);
  }

  resetConfirmArmed = false;
  resetProgressBtn.textContent = 'Reset Local Progress';
}

// ── Game Lifecycle & Loops ─────────────────────────────────
let lastTime = 0;
let animFrameId = null;
let countAnimFrameId = null;
let gameOverRevealTimer = null;
let idleT = 0;
let flapHeld = false;

function stopActiveAnimation() {
  if (animFrameId !== null) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }
  if (countAnimFrameId !== null) {
    cancelAnimationFrame(countAnimFrameId);
    countAnimFrameId = null;
  }
  if (gameOverRevealTimer !== null) {
    clearTimeout(gameOverRevealTimer);
    gameOverRevealTimer = null;
  }
}

function animateCounter(el, targetVal, durationMs = 650) {
  if (isReducedMotion() || targetVal <= 0) {
    el.textContent = String(targetVal);
    return;
  }
  const start = performance.now();
  el.textContent = '0';

  const step = (now) => {
    const t = Math.min(1, (now - start) / durationMs);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = String(Math.round(targetVal * eased));
    if (t < 1) {
      countAnimFrameId = requestAnimationFrame(step);
    } else {
      el.textContent = String(targetVal);
    }
  };
  countAnimFrameId = requestAnimationFrame(step);
}

function startGame() {
  audio.unlock();
  audio.stopAllSfx();
  stopActiveAnimation();

  run = createRunState(save.settings.selectedMode);
  run.announcedLevel = save.stats.currentLevel || 1;
  firePairs = [];
  fallingRocks = [];
  clearParticlePool(fxPool);
  shockwaves = [];
  floatingTexts = [];
  lastFireTime = 0;
  rockSpawnTimer = 0;
  flashAlpha = 0;
  shakeAmount = 0;
  idleT = 0;
  bgX = 0;
  bgFarX = 0;
  bgMidX = 0;
  bgForeX = 0;
  bgGroundX = 0;
  flapHeld = false;

  bird.reset();
  bird.flap();

  resetHudCache();
  syncHud();
  hudEl.classList.remove('hidden');
  startScreenEl.classList.add('hidden');
  gameOverScreenEl.classList.add('hidden');

  state = STATE.PLAYING;
  audio.syncMusic(true);
  lastTime = performance.now();
  animFrameId = requestAnimationFrame(loop);
}

function returnToMainMenu() {
  stopActiveAnimation();
  audio.stopAllSfx();
  audio.syncMusic(false);
  state = STATE.IDLE;
  flapHeld = false;
  firePairs = [];
  fallingRocks = [];
  clearParticlePool(fxPool);
  shockwaves = [];
  floatingTexts = [];
  flashAlpha = 0;
  shakeAmount = 0;

  bird.reset();
  hudEl.classList.add('hidden');
  gameOverScreenEl.classList.add('hidden');
  renderMainMenuState();
  startScreenEl.classList.remove('hidden');

  lastTime = performance.now();
  animFrameId = requestAnimationFrame(idleLoop);
}

function pauseGame() {
  if (state !== STATE.PLAYING) return;
  state = STATE.PAUSED;
  flapHeld = false;
  bird.releaseFlap();
  audio.syncMusic(false);
  syncSettingsControls();
  if (!pauseDialog.open) pauseDialog.showModal();
}

function resumeGame() {
  if (state !== STATE.PAUSED) return;
  state = STATE.PLAYING;
  lastTime = performance.now();
  audio.syncMusic(true);
  stopActiveAnimation();
  animFrameId = requestAnimationFrame(loop);
}

function finishRun(reason = 'crash') {
  if (state === STATE.DEAD) return;
  state = STATE.DEAD;
  flapHeld = false;
  audio.syncMusic(false);

  if (reason === 'crash') {
    triggerFlash(0.75, '255, 80, 0');
    triggerShake(14);
    spawnDeathParticles();
    audio.playDeath();
    if (!isReducedMotion()) {
      bird.vy = -6.2;
    }
  } else {
    triggerFlash(0.45, '255, 209, 71');
    spawnCollectParticles(bird.x + bird.w / 2, bird.y + bird.h / 2, ['#ffffff', '#ffd84d', '#ff8800']);
    audio.playPowerup('doubleScore');
  }

  const summary = recordRunResult(save, {
    modeId: run.modeId,
    score: run.score,
    fireballs: run.fireballs,
    maxCombo: run.maxCombo,
    survivalSec: run.elapsedMs / 1000,
    hadCollision: run.hadCollision,
    reachedExtreme: run.reachedExtreme,
    reason,
  });

  syncHud();
  hudEl.classList.add('hidden');

  const mode = GAME_MODES[run.modeId] || GAME_MODES.classic;
  finalModeBadgeEl.textContent = mode.name.toUpperCase();
  gameOverTitleEl.textContent = reason === 'timeup' ? "Time's Up!" : 'Game Over';
  finalScoreEl.textContent = '0';
  finalBestScoreEl.textContent = String(summary.modeBest);
  finalFireballsEl.textContent = String(run.fireballs);
  finalMaxComboEl.textContent = `${run.maxCombo}×`;

  if (run.modeId === 'survival') {
    finalSurvivalRowEl.classList.remove('hidden');
    finalSurvivalTimeEl.textContent = `${(run.elapsedMs / 1000).toFixed(1)}s`;
  } else {
    finalSurvivalRowEl.classList.add('hidden');
  }

  if (summary.isNewBest && run.score > 0) {
    newBestLabelEl.textContent = `🏆 New ${mode.name} Record!`;
    newBestLabelEl.classList.remove('hidden');
  } else if (summary.isTopFive && run.score > 0) {
    newBestLabelEl.textContent = '✨ Top 5 Local Leaderboard Score!';
    newBestLabelEl.classList.remove('hidden');
  } else {
    newBestLabelEl.classList.add('hidden');
  }

  const unlockMessages = [];
  if (summary.leveledUpTo) {
    unlockMessages.push(`🎉 Level ${summary.leveledUpTo.level}: ${summary.leveledUpTo.name}`);
  }
  for (const s of summary.unlockedSkinsNow) unlockMessages.push(`🎨 Skin: ${s.name}`);
  for (const e of summary.unlockedEnvironmentsNow) unlockMessages.push(`🌍 World: ${e.name}`);
  for (const a of summary.unlockedNow) unlockMessages.push(`${a.icon} ${a.title}`);

  if (unlockMessages.length > 0) {
    runUnlocksBoxEl.textContent = `Unlocked: ${unlockMessages.join(' · ')}`;
    runUnlocksBoxEl.classList.remove('hidden');
    showToast(unlockMessages[0], 3200);
  } else {
    runUnlocksBoxEl.classList.add('hidden');
  }

  renderMainMenuState();

  stopActiveAnimation();
  lastTime = performance.now();
  animFrameId = requestAnimationFrame(deathLoop);

  const revealDelay = reason === 'crash' && !isReducedMotion() ? 520 : 0;
  gameOverRevealTimer = setTimeout(() => {
    gameOverRevealTimer = null;
    if (state !== STATE.DEAD) return;
    gameOverScreenEl.classList.remove('hidden');
    animateCounter(finalScoreEl, run.score, 650);
  }, revealDelay);
}

function renderScene(dt, timeScale = 1) {
  ctx.save();
  if (shakeAmount > 0.3) {
    const sx = (Math.random() - 0.5) * shakeAmount * 2;
    const sy = (Math.random() - 0.5) * shakeAmount * 2;
    ctx.translate(sx, sy);
    shakeAmount *= Math.pow(0.85, frameScale(dt));
  } else {
    shakeAmount = 0;
  }

  const tSec = isReducedMotion() ? 0 : performance.now() / 1000;
  drawBackground(dt, timeScale);
  drawSideFlames(dt);
  drawFirePairs();
  drawFallingRocks();
  drawGround(dt);
  stepParticlePool(fxPool, dt);
  renderParticlePool(fxPool, tSec);
  bird.draw();
  updateAndDrawShockwaves(dt);
  updateAndDrawFloatingTexts(dt);
  drawDebugHitboxes();
  drawFlash(dt);
  ctx.restore();
}

function loop(ts) {
  if (state !== STATE.PLAYING) return;

  const rawDt = Math.max(0, Math.min(ts - lastTime, 64));
  lastTime = ts;

  if (flapHeld) bird.holding = true;

  const { timeExpired, effectiveTimeScale, expiredPowerups } = stepRunTimers(run, rawDt);
  if (timeExpired) {
    syncHud();
    renderScene(rawDt);
    finishRun('timeup');
    return;
  }

  for (const expired of expiredPowerups) {
    const label = expired === 'doubleScore' ? '2× Score Ended' : 'Normal Speed';
    const col = expired === 'doubleScore' ? '#ffd84d' : '#c084fc';
    spawnFloatingText(label, bird.x + bird.w / 2, Math.max(55, bird.y - 22), col);
    audio.playPowerupExpire();
  }

  const diff = getActiveDifficulty(run, save.settings.difficulty, Math.max(200, H - GROUND_H), save.stats.currentLevel);
  if (diff.tier !== run.lastTier) {
    run.lastTier = diff.tier;
    spawnFloatingText(`${diff.tier} STAGE!`, W / 2, Math.max(100, H * 0.24), '#ffb82e');
    audio.playStageUp();
  }

  const liveLevel = computePlayerLevel(save.stats.totalScore + run.score, save.stats.totalGames + 1);
  if (liveLevel.current.level > (run.announcedLevel || 1)) {
    run.announcedLevel = liveLevel.current.level;
    showToast(`🎉 LEVEL UP! Lv.${liveLevel.current.level} ${liveLevel.current.name} (${liveLevel.current.rewardText})`, 3200);
    audio.playStageUp();
  }

  updateBackground(rawDt, effectiveTimeScale);
  updateFirePairs(rawDt, effectiveTimeScale);
  bird.update(rawDt);

  // Ceiling clamp
  if (bird.y < 0) {
    bird.y = 0;
    bird.vy = Math.max(0, bird.vy);
  }

  // Lava ground check (Shield can save from ground once too!)
  if (bird.y + bird.h >= H - GROUND_H) {
    bird.y = H - GROUND_H - bird.h;
    const outcome = resolveCollisionWithShield(run, null);
    if (outcome === 'shield_absorbed') {
      bird.y = H - GROUND_H - bird.h - 24;
      bird.vy = -6.8;
      handleShieldSave(bird.x + bird.w / 2, bird.y + bird.h);
    } else if (outcome === 'fatal') {
      syncHud();
      renderScene(rawDt);
      finishRun('crash');
      return;
    }
  }

  // Flame pillar & collectible checks
  const colResult = checkCollisionsAndPickups();
  if (colResult === 'fatal') {
    syncHud();
    renderScene(rawDt);
    finishRun('crash');
    return;
  }

  syncHud();
  renderScene(rawDt, effectiveTimeScale);
  animFrameId = requestAnimationFrame(loop);
}

function deathLoop(ts) {
  if (state !== STATE.DEAD) return;
  const dt = Math.max(0, Math.min(ts - lastTime, 64));
  lastTime = ts;

  if (!isReducedMotion() && bird.y + bird.h < H - GROUND_H) {
    bird.vy = Math.min(bird.vy + 0.45 * frameScale(dt), 10);
    bird.y = Math.min(H - GROUND_H - bird.h, bird.y + bird.vy * frameScale(dt));
    bird.rot += 15 * frameScale(dt);
  } else if (!bird.deathSplashed && bird.y + bird.h >= H - GROUND_H) {
    bird.deathSplashed = true;
    spawnCollectParticles(bird.x + bird.w / 2, H - GROUND_H, ['#ffd84d', '#ff7700', '#ff3300']);
    spawnShockwave(bird.x + bird.w / 2, H - GROUND_H, '#ff7700', 75);
  }

  renderScene(dt, 0.35);

  if (
    fxPool.activeCount > 0 ||
    flashAlpha > 0 ||
    floatingTexts.length > 0 ||
    shockwaves.length > 0 ||
    shakeAmount > 0.3 ||
    (!isReducedMotion() && bird.y + bird.h < H - GROUND_H)
  ) {
    animFrameId = requestAnimationFrame(deathLoop);
  } else {
    animFrameId = null;
  }
}

function idleLoop(ts = performance.now()) {
  if (state !== STATE.IDLE) return;
  const dt = lastTime ? Math.max(0, Math.min(ts - lastTime, 64)) : PHYSICS.frameMs;
  lastTime = ts;

  if (!isReducedMotion()) {
    idleT += (dt / 1000) * 2.2;
    bird.y = H / 2 - bird.h / 2 + Math.sin(idleT) * 10;
    bird.rot = Math.cos(idleT) * 3.5;
    bird.scaleX = 1 + Math.sin(idleT * 1.6) * 0.02;
    bird.scaleY = 1 - Math.sin(idleT * 1.6) * 0.02;
    updateBackground(dt, 0.55);
  } else {
    bird.y = H / 2 - bird.h / 2;
    bird.rot = 0;
    bird.scaleX = 1;
    bird.scaleY = 1;
  }

  drawBackground(dt, 0.55);
  drawSideFlames(dt);
  drawGround(dt);
  bird.draw();
  animFrameId = requestAnimationFrame(idleLoop);
}

// ── Input & UI Wiring ──────────────────────────────────────
function isAnyDialogOpen() {
  return Boolean(document.querySelector('dialog[open]'));
}

function handleFlapDown() {
  if (isAnyDialogOpen()) return;
  audio.unlock();
  if (state === STATE.PLAYING) {
    flapHeld = true;
    bird.flap();
  }
}

function handleFlapUp() {
  flapHeld = false;
  bird.releaseFlap();
}

document.addEventListener('keydown', (e) => {
  if (e.shiftKey && (e.key === 'D' || e.key === 'd')) {
    debugHitboxes = !debugHitboxes;
    return;
  }
  if (isAnyDialogOpen()) return;

  const isFlapKey = e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W';
  if (isFlapKey && state === STATE.PLAYING) {
    e.preventDefault();
    if (!e.repeat) handleFlapDown();
    return;
  }

  if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && state === STATE.PLAYING) {
    e.preventDefault();
    pauseGame();
  }
});

document.addEventListener('keyup', (e) => {
  const isFlapKey = e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W';
  if (isFlapKey) handleFlapUp();
});

// Unified Pointer Events on canvas prevent mouse+touch double triggers
canvas.addEventListener('pointerdown', (e) => {
  if (state !== STATE.PLAYING || e.button > 0) return;
  e.preventDefault();
  handleFlapDown();
});
canvas.addEventListener('pointerup', handleFlapUp);
canvas.addEventListener('pointercancel', handleFlapUp);
canvas.addEventListener('pointerleave', handleFlapUp);

// Pause/idle power-saving when tab becomes hidden or returns
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (state === STATE.PLAYING) {
      pauseGame();
    } else if (state === STATE.IDLE) {
      stopActiveAnimation();
    }
  } else if (state === STATE.IDLE && animFrameId === null) {
    lastTime = performance.now();
    animFrameId = requestAnimationFrame(idleLoop);
  }
});

// Delegated skin & world selection inside Customize dialog (no per-render closures)
skinGridEl.addEventListener('click', (e) => {
  const card = e.target.closest('.skin-card');
  if (!card) return;
  const skinId = card.dataset.skinId;
  if (!skinId || !save.unlockedSkins.includes(skinId)) return;
  save.settings.selectedSkin = skinId;
  persistSave(save);
  renderCustomizeDialog();
  renderMainMenuState();
});

envGridEl.addEventListener('click', (e) => {
  const card = e.target.closest('.env-card');
  if (!card) return;
  const envId = card.dataset.envId;
  if (!envId || !save.unlockedEnvironments.includes(envId)) return;
  save.settings.selectedEnvironment = envId;
  persistSave(save);
  renderCustomizeDialog();
  renderMainMenuState();
});

leaderboardFilterGroupEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.filter-btn');
  if (!btn) return;
  leaderboardModeFilter = btn.dataset.filter || 'all';
  renderLeaderboardDialog();
});

// Main menu mode selection
modeGridEl.addEventListener('click', (e) => {
  const card = e.target.closest('.mode-card');
  if (!card) return;
  const modeId = card.dataset.mode;
  if (!GAME_MODES[modeId]) return;
  save.settings.selectedMode = modeId;
  persistSave(save);
  renderMainMenuState();
});

document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', startGame);
document.getElementById('gameOverMenuBtn').addEventListener('click', returnToMainMenu);

document.getElementById('pauseBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  pauseGame();
});

// Pause dialog actions
document.getElementById('resumeBtn').addEventListener('click', () => {
  closeTopLayer(pauseDialog, 'resume');
});
document.getElementById('pauseRestartBtn').addEventListener('click', () => {
  closeTopLayer(pauseDialog, 'restart');
});
document.getElementById('pauseMenuBtn').addEventListener('click', () => {
  closeTopLayer(pauseDialog, 'menu');
});

pauseDialog.addEventListener('cancel', (e) => {
  e.preventDefault();
  closeTopLayer(pauseDialog, 'resume');
});

pauseDialog.addEventListener('close', () => {
  const action = pauseDialog.returnValue;
  pauseDialog.returnValue = '';
  if (action === 'restart') {
    startGame();
  } else if (action === 'menu') {
    returnToMainMenu();
  } else {
    resumeGame();
  }
});

// Settings & Leaderboard dialog triggers
function openSettings() {
  audio.unlock();
  syncSettingsControls();
  settingsDialog.showModal();
}

function openLeaderboard() {
  audio.unlock();
  renderLeaderboardDialog();
  leaderboardDialog.showModal();
}

function openCustomize() {
  audio.unlock();
  renderCustomizeDialog();
  customizeDialog.showModal();
}

document.getElementById('openSettingsBtn').addEventListener('click', openSettings);
document.getElementById('openLeaderboardBtn').addEventListener('click', openLeaderboard);
document.getElementById('gameOverLeaderboardBtn').addEventListener('click', openLeaderboard);
document.getElementById('openCustomizeBtn').addEventListener('click', openCustomize);

for (const dialog of [settingsDialog, leaderboardDialog, customizeDialog]) {
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeTopLayer(dialog);
  });
  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
  });
}

// Synchronized Settings Listeners (Settings Modal + Pause Modal)
function updateAudioSettings({ soundEnabled, masterVolume, sfxVolume, musicVolume, reducedMotion }) {
  if (soundEnabled !== undefined) save.settings.soundEnabled = soundEnabled;
  if (masterVolume !== undefined) save.settings.masterVolume = masterVolume;
  if (sfxVolume !== undefined) save.settings.sfxVolume = sfxVolume;
  if (musicVolume !== undefined) save.settings.musicVolume = musicVolume;
  if (reducedMotion !== undefined) save.settings.reducedMotion = reducedMotion;
  persistSave(save);
  syncSettingsControls();
  audio.syncMusic(state === STATE.PLAYING);
}

for (const el of [settingSoundToggle, pauseSoundToggle]) {
  el.addEventListener('change', () => updateAudioSettings({ soundEnabled: el.checked }));
}
for (const el of [settingMasterRange, pauseMasterRange]) {
  el.addEventListener('input', () => updateAudioSettings({ masterVolume: Number(el.value) / 100 }));
}
for (const el of [settingSfxRange, pauseSfxRange]) {
  el.addEventListener('input', () => updateAudioSettings({ sfxVolume: Number(el.value) / 100 }));
}
for (const el of [settingMusicRange, pauseMusicRange]) {
  el.addEventListener('input', () => updateAudioSettings({ musicVolume: Number(el.value) / 100 }));
}
for (const el of [settingMotionToggle, pauseMotionToggle]) {
  el.addEventListener('change', () => updateAudioSettings({ reducedMotion: el.checked }));
}

const cueBindings = [
  [cueFlapToggle, 'flap'],
  [cuePassToggle, 'pass'],
  [cueFireballToggle, 'fireball'],
  [cuePowerupToggle, 'powerup'],
  [cueDeathToggle, 'death'],
];
for (const [el, cueKey] of cueBindings) {
  el.addEventListener('change', () => {
    save.settings.soundCues = { ...(save.settings.soundCues || {}), [cueKey]: el.checked };
    persistSave(save);
  });
}

difficultyGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  const preset = btn.dataset.difficulty;
  if (!DIFFICULTY_PRESETS[preset]) return;
  save.settings.difficulty = preset;
  persistSave(save);
  syncSettingsControls();
});

let resetConfirmArmed = false;
resetProgressBtn.addEventListener('click', () => {
  if (!resetConfirmArmed) {
    resetConfirmArmed = true;
    resetProgressBtn.textContent = 'Click Again to Confirm Reset';
    return;
  }
  const currentSettings = {
    ...save.settings,
    selectedSkin: 'original',
    selectedEnvironment: 'volcano',
  };
  save = createDefaultSave();
  save.settings = currentSettings;
  persistSave(save);
  renderLeaderboardDialog();
  renderMainMenuState();
});

// ── Boot ───────────────────────────────────────────────────
installClosedByFallback();
syncSettingsControls();
renderMainMenuState();
resize();
startScreenEl.classList.remove('hidden');
hudEl.classList.add('hidden');
lastTime = performance.now();
animFrameId = requestAnimationFrame(idleLoop);

// Expose read-only diagnostic & optional hitbox debug hook (hitboxes off by default)
window.__FLAPPY_FIRE_DEBUG__ = {
  getHitboxes: () => debugHitboxes,
  setHitboxes: (enabled) => {
    debugHitboxes = Boolean(enabled);
  },
};

window.__FLAPPY_FIRE_STATE__ = () => ({
  state,
  mode: run.modeId,
  skin: save.settings.selectedSkin,
  environment: save.settings.selectedEnvironment,
  level: save.stats.currentLevel,
  score: run.score,
  fireballs: run.fireballs,
  combo: run.combo,
  overallBest: getOverallBest(save),
});
