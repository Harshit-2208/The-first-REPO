// ── Game states ───────────────────────────────────────────
const STATE = { IDLE: 0, PLAYING: 1, DEAD: 2, PAUSED: 3 };
let state = STATE.IDLE;

// ── Canvas ─────────────────────────────────────────────────
const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d');

let W, H, GROUND_H, BIRD_X;

function resize() {
  W        = canvas.width  = window.innerWidth;
  H        = canvas.height = window.innerHeight;
  GROUND_H = Math.round(H * 0.10);
  BIRD_X   = Math.round(W * 0.18);
  if (state !== STATE.IDLE) {
    bird.x = BIRD_X;
    bird.y = Math.min(bird.y, H - GROUND_H - bird.h);
  } else {
    bird.x = BIRD_X;
    bird.y = H / 2 - 20;
  }
  if (typeof initVolcanicEmbers === 'function' && !volcanicEmbers.length) initVolcanicEmbers();
}
window.addEventListener('resize', resize);

// ── Physics constants (standard Flappy Bird values) ────────
const PHYSICS = {
  gravity:      0.4,    // px/frame²
  flapVel:     -8.0,    // px/frame  (upward impulse)
  holdBonus:   -0.18,   // extra lift per frame while holding
  maxFall:      8,      // terminal velocity px/frame
  pipeSpeed:    2.5,    // px/frame  obstacle moves left
  pipeInterval: 2200,   // ms between new pairs (wider horizontal gap)
};

const FRAME_MS = 1000 / 60;

function frameScale(dt) {
  return Math.min(dt / FRAME_MS, 2);
}

// vertical gap: 42% of playable height  (wider than before)
function getDifficulty() {
  if (score >= 1000) return { speed: 6.0, interval: 1000, gap: 0.30, label: 'insane' };
  if (score >= 500)  return { speed: 4.5, interval: 1300, gap: 0.35, label: 'harder' };
  if (score >= 100)  return { speed: 3.5, interval: 1700, gap: 0.40, label: 'faster' };
  return { speed: 2.5, interval: 2200, gap: 0.42, label: 'easy' };
}

function fireGap()   { return (H - GROUND_H) * getDifficulty().gap; }

// ── Flap sound ─────────────────────────────────────────────

function playFlapSound() {
  // Audio removed as per user request
}
const birdImg = new Image();
birdImg.src   = 'bird.png';

const bird = {
  x: 0, y: 0, vy: 0,
  w: 90, h: 90,
  rot: 0, wingFrame: 0, wingTimer: 0,
  holding: false,

  reset() {
    this.x = BIRD_X; this.y = H / 2 - 20;
    this.vy = 0; this.rot = 0;
    this.wingFrame = 0; this.holding = false;
  },

  flap() {
    this.vy      = PHYSICS.flapVel;
    this.holding = true;
    playFlapSound();
  },

  releaseFlap() { this.holding = false; },

  update(dt) {
    const scale = frameScale(dt);
    if (this.holding && this.vy < 0) this.vy += PHYSICS.holdBonus * scale;
    this.vy  = Math.min(this.vy + PHYSICS.gravity * scale, PHYSICS.maxFall);
    this.y  += this.vy * scale;
    this.rot = Math.min(Math.max(this.vy * 3.5, -30), 85);
    const spd = this.vy < 0 ? 3 : 6;
    if (++this.wingTimer >= spd) {
      this.wingFrame = (this.wingFrame + 1) % 3;
      this.wingTimer = 0;
    }
  },

  draw() {
    ctx.save();
    ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
    ctx.rotate((this.rot * Math.PI) / 180);
    if (birdImg.complete && birdImg.naturalWidth > 0) {
      ctx.shadowColor = '#ffaa00';
      ctx.shadowBlur  = 18;
      ctx.drawImage(birdImg, -this.w / 2, -this.h / 2, this.w, this.h);
      ctx.shadowBlur  = 0;
    } else {
      ctx.fillStyle = '#f5c518';
      ctx.beginPath();
      ctx.ellipse(0, 0, this.w / 2, this.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  hitbox() {
    const p = 10;
    return { x: this.x + p, y: this.y + p, w: this.w - p * 2, h: this.h - p * 2 };
  },
};

// ── Flame jet particles ────────────────────────────────────
// Each "jet" is attached to one side (top wall or bottom wall).
// Particles shoot horizontally LEFT (toward the bird) from x=jetX.

function makeJet(nozzleX, nozzleY, dir) {
  // dir: -1 = top wall shoots DOWN, 1 = bottom wall shoots UP
  return { nozzleX, nozzleY, dir, particles: [], timer: 0 };
}

const JET_LEN      = 220;  // how far the flame jet reaches horizontally
const NOZZLE_SIZE  = 28;   // nozzle head radius

function spawnJetParticles(jet, dt) {
  jet.timer += dt;

  while (jet.timer >= 15) {
    jet.timer -= 15;
    const dir = jet.dir; // -1 = top (shoots down), 1 = bottom (shoots up)

    // Billowing flame puffs with expanding hot gas
    const count = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const speedY = dir === -1
        ? (3.0 + Math.random() * 5.0)
        : -(3.0 + Math.random() * 5.0);
      jet.particles.push({
        type: 'puff',
        x:    jet.nozzleX + (Math.random() - 0.5) * 26,
        y:    jet.nozzleY + dir * (4 + Math.random() * 12),
        vx:   (Math.random() - 0.5) * 2.4,
        vy:   speedY,
        life: 0.65 + Math.random() * 0.45,
        maxLife: 1,
        r:    12 + Math.random() * 18,
        hue:  14 + Math.random() * 32,
      });
    }

    // High velocity sparks & embers shooting along flame column
    const sparkCount = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < sparkCount; i++) {
      const speedY = dir === -1
        ? (5.0 + Math.random() * 7.5)
        : -(5.0 + Math.random() * 7.5);
      jet.particles.push({
        type: 'spark',
        x:    jet.nozzleX + (Math.random() - 0.5) * 16,
        y:    jet.nozzleY,
        vx:   (Math.random() - 0.5) * 3.2,
        vy:   speedY,
        life: 0.8 + Math.random() * 0.4,
        maxLife: 1.2,
        r:    1.5 + Math.random() * 2.5,
        color: ['#ffffff', '#fff388', '#ffaa22', '#ff5500'][Math.floor(Math.random() * 4)],
      });
    }
  }
}

function updateJetParticles(jet) {
  for (const p of jet.particles) {
    p.x    += p.vx;
    p.y    += p.vy;
    p.vx   *= 0.93;
    if (p.type === 'puff') {
      p.r    *= 0.965;
      p.life -= 0.022;
    } else {
      p.r    *= 0.98;
      p.life -= 0.028;
    }
  }
  jet.particles = jet.particles.filter(p => p.life > 0 && p.r > 0.6);
}

function drawJet(jet, gapEdgeY) {
  const t     = performance.now() / 1000;
  const isTop = jet.dir === -1;
  const fromY = jet.nozzleY;
  const span  = Math.abs(gapEdgeY - fromY);
  const nx    = jet.nozzleX;
  const dir   = isTop ? 1 : -1;

  if (span < 4) return;

  // Clip to flame column with ample width for licking tongues
  ctx.save();
  ctx.beginPath();
  if (isTop) ctx.rect(nx - 110, 0, 220, gapEdgeY + 8);
  else       ctx.rect(nx - 110, gapEdgeY - 8, 220, H - gapEdgeY + 8);
  ctx.clip();

  // ══ 1. FLAME POLYGON BODY (Turbulent multi-frequency) ══
  const tongues = 7;
  const baseHW  = 34;
  const pts     = [];

  pts.push({ x: nx - baseHW, y: fromY });

  for (let i = 1; i <= tongues * 2; i++) {
    const frac  = i / (tongues * 2 + 1);
    const phase = t * 5.2 + frac * Math.PI * 3.2;
    const wave1 = Math.sin(phase * 1.9) * (baseHW * 0.6);
    const wave2 = Math.cos(t * 9.1 + frac * 6) * (baseHW * 0.3);
    const w     = (baseHW * (1 - frac * 0.78) + wave1 + wave2);
    pts.push({ x: nx - Math.abs(w), y: fromY + dir * span * frac });
  }

  // Tip point with energetic turbulent licking
  const tipWobble = Math.sin(t * 8.5) * 8 + Math.cos(t * 14) * 4;
  pts.push({ x: nx + tipWobble, y: fromY + dir * span * (0.98 + 0.04 * Math.sin(t * 12)) });

  // Right side (mirror with wave offset)
  for (let i = tongues * 2; i >= 1; i--) {
    const frac  = i / (tongues * 2 + 1);
    const phase = t * 5.2 + frac * Math.PI * 3.2 + Math.PI * 0.7;
    const wave1 = Math.sin(phase * 1.9) * (baseHW * 0.6);
    const wave2 = Math.cos(t * 9.1 + frac * 6 + 1.2) * (baseHW * 0.3);
    const w     = (baseHW * (1 - frac * 0.78) + wave1 + wave2);
    pts.push({ x: nx + Math.abs(w), y: fromY + dir * span * frac });
  }

  pts.push({ x: nx + baseHW, y: fromY });

  // Outer Mantle Gradient
  const flameGrd = ctx.createLinearGradient(nx, fromY, nx, fromY + dir * span);
  flameGrd.addColorStop(0,    'rgba(255, 255, 200, 0.98)');
  flameGrd.addColorStop(0.15, 'rgba(255, 190, 30, 0.94)');
  flameGrd.addColorStop(0.40, 'rgba(255, 90, 0, 0.88)');
  flameGrd.addColorStop(0.70, 'rgba(220, 25, 0, 0.68)');
  flameGrd.addColorStop(0.90, 'rgba(150, 10, 0, 0.32)');
  flameGrd.addColorStop(1,    'rgba(70, 0, 0, 0)');

  ctx.shadowColor = '#ff4400';
  ctx.shadowBlur  = 22;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const cur  = pts[i];
    ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + cur.x) / 2, (prev.y + cur.y) / 2);
  }
  ctx.closePath();
  ctx.fillStyle = flameGrd;
  ctx.fill();
  ctx.shadowBlur = 0;

  // ══ 2. MID INTENSE COMBUSTION ZONE ══
  const midPts = pts.map(p => ({
    x: nx + (p.x - nx) * 0.62 + Math.sin(t * 11 + p.y * 0.05) * 3,
    y: p.y,
  }));
  const midGrd = ctx.createLinearGradient(nx, fromY, nx, fromY + dir * span * 0.85);
  midGrd.addColorStop(0,    'rgba(255, 255, 240, 1.0)');
  midGrd.addColorStop(0.20, 'rgba(255, 220, 70, 0.92)');
  midGrd.addColorStop(0.60, 'rgba(255, 120, 0, 0.65)');
  midGrd.addColorStop(1,    'rgba(255, 40, 0, 0)');

  ctx.beginPath();
  ctx.moveTo(midPts[0].x, midPts[0].y);
  for (let i = 1; i < midPts.length; i++) {
    const prev = midPts[i - 1];
    const cur  = midPts[i];
    ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + cur.x) / 2, (prev.y + cur.y) / 2);
  }
  ctx.closePath();
  ctx.fillStyle = midGrd;
  ctx.fill();

  // ══ 3. WHITE-HOT ROARING INNER JET CORE ══
  const corePts = pts.map(p => ({
    x: nx + (p.x - nx) * 0.28 + Math.cos(t * 15 + p.y * 0.08) * 2,
    y: fromY + (p.y - fromY) * 0.72,
  }));
  const coreGrd = ctx.createLinearGradient(nx, fromY, nx, fromY + dir * span * 0.65);
  coreGrd.addColorStop(0,    'rgba(255, 255, 255, 1.0)');
  coreGrd.addColorStop(0.25, 'rgba(255, 250, 180, 0.95)');
  coreGrd.addColorStop(0.70, 'rgba(255, 170, 40, 0.6)');
  coreGrd.addColorStop(1,    'rgba(255, 80, 0, 0)');

  ctx.shadowColor = '#ffffaa';
  ctx.shadowBlur  = 12;
  ctx.beginPath();
  ctx.moveTo(corePts[0].x, corePts[0].y);
  for (let i = 1; i < corePts.length; i++) {
    const prev = corePts[i - 1];
    const cur  = corePts[i];
    ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + cur.x) / 2, (prev.y + cur.y) / 2);
  }
  ctx.closePath();
  ctx.fillStyle = coreGrd;
  ctx.fill();
  ctx.shadowBlur = 0;

  // ══ 4. PARTICLES: SPARKS AND BILLOWING FLAME PUFFS ══
  for (const p of jet.particles) {
    if (p.type === 'spark') {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (p.type === 'puff') {
      const a = (p.life / p.maxLife);
      const grd = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      grd.addColorStop(0,   `hsla(${p.hue + 30}, 100%, 80%, ${a * 0.85})`);
      grd.addColorStop(0.4, `hsla(${p.hue},      100%, 55%, ${a * 0.60})`);
      grd.addColorStop(0.8, `hsla(${p.hue - 15}, 90%, 35%, ${a * 0.25})`);
      grd.addColorStop(1,   `hsla(${p.hue - 25}, 80%, 20%, 0)`);
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore(); // end clip
}

// ── Fire pairs & Fireballs ──────────────────────────────────
let firePairs    = [];
let lastFireTime = 0;

function spawnFirePair() {
  const gap    = fireGap();
  const playH  = H - GROUND_H;
  const minGapY = playH * 0.10;
  const maxGapY = playH - gap - playH * 0.10;
  const gapY    = minGapY + Math.random() * (maxGapY - minGapY);

  const nx = W + 40;
  const hasFireball = Math.random() < 0.5;

  firePairs.push({
    x: nx,
    gapY,
    gap,
    scored: false,
    // Top nozzle is FIXED to ceiling (y=0), flame shoots DOWN to gapY
    topJet:    makeJet(nx, 0,           -1),
    // Bottom nozzle is FIXED to ground (y=H-GROUND_H), flame shoots UP to gapY+gap
    bottomJet: makeJet(nx, H - GROUND_H, 1),
    // Fireball placed randomly inside the gap (~50% chance)
    fireball: hasFireball ? {
      x: nx,
      y: gapY + gap / 2,
      r: 18,
      collected: false,
      hoverOffset: Math.random() * Math.PI * 2,
      particles: [],
    } : null,
  });
}

function updateFirePairs(dt) {
  const scale = frameScale(dt);
  const diff = getDifficulty();
  lastFireTime += dt;
  if (lastFireTime >= diff.interval) {
    spawnFirePair();
    lastFireTime = 0;
  }

  for (const fp of firePairs) {
    fp.x                  -= diff.speed * scale;
    fp.topJet.nozzleX      = fp.x;
    fp.bottomJet.nozzleX   = fp.x;
    // Nozzles stay pinned to boundaries — never move vertically
    fp.topJet.nozzleY      = 0;
    fp.bottomJet.nozzleY   = H - GROUND_H;

    spawnJetParticles(fp.topJet,    dt);
    spawnJetParticles(fp.bottomJet, dt);
    updateJetParticles(fp.topJet);
    updateJetParticles(fp.bottomJet);

    // Update fireball floating motion and trail particles
    if (fp.fireball && !fp.fireball.collected) {
      fp.fireball.x = fp.x;
      fp.fireball.y = fp.gapY + (fp.gap / 2) + Math.sin(performance.now() / 240 + fp.fireball.hoverOffset) * 8;

      if (Math.random() < 0.45) {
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
        p.alpha -= 0.035;
      }
      fp.fireball.particles = fp.fireball.particles.filter(p => p.alpha > 0 && p.r > 0.5);
    }
  }

  // Remove pairs fully off screen
  firePairs = firePairs.filter(fp => fp.x + 80 > 0);
}

function drawFireball(fb) {
  const t = performance.now() / 1000;
  const pulse = Math.sin(t * 8 + fb.hoverOffset) * 2;
  const r = fb.r + pulse;

  // Trailing embers
  for (const p of fb.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  // Outer fiery aura
  const auraGrd = ctx.createRadialGradient(fb.x, fb.y, 0, fb.x, fb.y, r * 2.4);
  auraGrd.addColorStop(0, 'rgba(255, 140, 0, 0.65)');
  auraGrd.addColorStop(0.5, 'rgba(255, 60, 0, 0.35)');
  auraGrd.addColorStop(1, 'rgba(255, 0, 0, 0)');
  ctx.fillStyle = auraGrd;
  ctx.beginPath();
  ctx.arc(fb.x, fb.y, r * 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Core sphere
  const bodyGrd = ctx.createRadialGradient(fb.x - r * 0.3, fb.y - r * 0.3, 1, fb.x, fb.y, r);
  bodyGrd.addColorStop(0, '#ffffff');
  bodyGrd.addColorStop(0.2, '#fff144');
  bodyGrd.addColorStop(0.55, '#ff7700');
  bodyGrd.addColorStop(0.85, '#e02200');
  bodyGrd.addColorStop(1, '#800000');

  ctx.shadowColor = '#ff6600';
  ctx.shadowBlur = 18;
  ctx.fillStyle = bodyGrd;
  ctx.beginPath();
  ctx.arc(fb.x, fb.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Comet / Fireball icon in center
  ctx.font = `${Math.round(r * 1.35)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('☄️', fb.x, fb.y + 1);

  ctx.restore();
}

function drawFirePairs() {
  for (const fp of firePairs) {
    drawJet(fp.topJet,    fp.gapY);
    drawJet(fp.bottomJet, fp.gapY + (fp.gap || fireGap()));
    if (fp.fireball && !fp.fireball.collected) {
      drawFireball(fp.fireball);
    }
  }
}

// ── Collision ──────────────────────────────────────────────
function checkFireCollisions() {
  const hb  = bird.hitbox();

  for (const fp of firePairs) {
    const gap = fp.gap || fireGap();

    // Check fireball collection (+1 fireball, +5 score)
    if (fp.fireball && !fp.fireball.collected) {
      const fb = fp.fireball;
      const bx = bird.x + bird.w / 2;
      const by = bird.y + bird.h / 2;
      const dist = Math.hypot(bx - fb.x, by - fb.y);
      if (dist < (bird.w * 0.42 + fb.r)) {
        fb.collected = true;
        fireballs++;
        score += 5;
        updateScoreDisplay();
        saveBest();
        spawnFloatingText('+5 ☄️', fb.x, fb.y);
        spawnCollectParticles(fb.x, fb.y);

        const scoreSound = document.getElementById('scoreSound');
        if (scoreSound) {
          scoreSound.currentTime = 0;
          scoreSound.volume = 1;
          scoreSound.play().catch((e) => { console.warn("Score audio play blocked or failed:", e); });
        }
      }
    }

    // Score when bird passes the flame column x
    if (!fp.scored && bird.x > fp.x + 30) {
      fp.scored = true; score++;
      updateScoreDisplay(); saveBest();
    }

    // Flame column collision: bird is within the horizontal width of the flame
    const flameHW = 32; // half-width of flame base
    const inX = hb.x + hb.w > fp.x - flameHW && hb.x < fp.x + flameHW;
    if (inX) {
      if (hb.y < fp.gapY)              return true;
      if (hb.y + hb.h > fp.gapY + gap) return true;
    }
  }
  return false;
}

// ── Volcanic Background & Scenery ─────────────────────────
let bgX = 0;
let bgFarX = 0;
let bgMidX = 0;
let volcanicEmbers = [];

function initVolcanicEmbers() {
  volcanicEmbers = [];
  const count = 45;
  const width = W || window.innerWidth || 1200;
  const height = H || window.innerHeight || 800;
  for (let i = 0; i < count; i++) {
    volcanicEmbers.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: -(0.5 + Math.random() * 1.5),
      vy: -(0.4 + Math.random() * 1.2),
      r: 1 + Math.random() * 2.5,
      alpha: 0.3 + Math.random() * 0.7,
      pulse: Math.random() * Math.PI * 2,
      color: ['#ffdd44', '#ff8800', '#ff3300', '#ffaa22'][Math.floor(Math.random() * 4)],
    });
  }
}

function updateAndDrawVolcanicEmbers(dt) {
  const scale = frameScale(dt);
  const playH = H - GROUND_H;
  for (const e of volcanicEmbers) {
    e.x += e.vx * scale;
    e.y += e.vy * scale;
    e.pulse += 0.05 * scale;

    if (e.x < -20) e.x = W + 20;
    if (e.y < -20) {
      e.y = playH + Math.random() * 20;
      e.x = Math.random() * W;
    }

    const a = Math.max(0.1, Math.min(1, e.alpha + Math.sin(e.pulse) * 0.25));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = e.color;
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function updateBackground(dt) {
  const speed = getDifficulty().speed * frameScale(dt);
  bgX -= speed;
  if (bgX <= -W) bgX = 0;

  bgFarX -= speed * 0.12;
  if (bgFarX <= -W * 2) bgFarX = 0;

  bgMidX -= speed * 0.35;
  if (bgMidX <= -W * 2) bgMidX = 0;
}

function drawVolcanicSky() {
  const skyGrd = ctx.createLinearGradient(0, 0, 0, H - GROUND_H);
  skyGrd.addColorStop(0,    '#0e0403'); // deep ash sky
  skyGrd.addColorStop(0.35, '#220804'); // smoky ember brown-red
  skyGrd.addColorStop(0.65, '#481005'); // burning volcanic red
  skyGrd.addColorStop(0.85, '#781c03'); // fiery horizon
  skyGrd.addColorStop(1.0,  '#b33600'); // magma glow at ground level
  ctx.fillStyle = skyGrd;
  ctx.fillRect(0, 0, W, H - GROUND_H);

  // Distant glowing volcanic horizon haze
  const hazeGrd = ctx.createLinearGradient(0, (H - GROUND_H) * 0.45, 0, H - GROUND_H);
  hazeGrd.addColorStop(0, 'rgba(255, 60, 0, 0)');
  hazeGrd.addColorStop(0.5, 'rgba(255, 80, 0, 0.14)');
  hazeGrd.addColorStop(1, 'rgba(255, 130, 0, 0.30)');
  ctx.fillStyle = hazeGrd;
  ctx.fillRect(0, (H - GROUND_H) * 0.45, W, (H - GROUND_H) * 0.55);
}

function drawVolcanoPlume(vx, vy, t) {
  for (let i = 0; i < 10; i++) {
    const progress = ((t * 0.32 + i * 0.1) % 1);
    const py = vy - progress * (H * 0.45);
    const px = vx - Math.sin(progress * 2.5) * 45 - progress * 40;
    const r = 18 + progress * 75;
    const alpha = Math.sin(progress * Math.PI) * 0.38;

    const smokeGrd = ctx.createRadialGradient(px, py, 0, px, py, r);
    smokeGrd.addColorStop(0,    `rgba(255, 90, 20, ${alpha * 0.85})`);
    smokeGrd.addColorStop(0.35, `rgba(60, 20, 15, ${alpha * 0.7})`);
    smokeGrd.addColorStop(0.75, `rgba(30, 10, 8, ${alpha * 0.4})`);
    smokeGrd.addColorStop(1,    'rgba(15, 5, 4, 0)');
    ctx.fillStyle = smokeGrd;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Intense glow at crater mouth
  const mouthGlow = ctx.createRadialGradient(vx, vy, 0, vx, vy, 70);
  mouthGlow.addColorStop(0,   `rgba(255, 190, 60, ${0.55 + 0.25 * Math.sin(t * 3)})`);
  mouthGlow.addColorStop(0.5, 'rgba(255, 70, 0, 0.28)');
  mouthGlow.addColorStop(1,   'rgba(255, 0, 0, 0)');
  ctx.fillStyle = mouthGlow;
  ctx.beginPath();
  ctx.arc(vx, vy, 70, 0, Math.PI * 2);
  ctx.fill();
}

function drawMountainLava(vx, vy, baseW, gY, t) {
  const pulse = Math.sin(t * 2.5);
  ctx.save();
  ctx.strokeStyle = `rgba(255, ${100 + Math.round(pulse * 30)}, 0, 0.85)`;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = '#ff6600';
  ctx.shadowBlur = 8;

  // Main lava river 1 (left slope)
  ctx.beginPath();
  ctx.moveTo(vx - 10, vy + 4);
  ctx.quadraticCurveTo(vx - 35, vy + (gY - vy) * 0.3, vx - 50, vy + (gY - vy) * 0.55);
  ctx.quadraticCurveTo(vx - 90, vy + (gY - vy) * 0.75, vx - 140, gY);
  ctx.stroke();

  // Branch
  ctx.beginPath();
  ctx.moveTo(vx - 45, vy + (gY - vy) * 0.45);
  ctx.quadraticCurveTo(vx - 15, vy + (gY - vy) * 0.7, vx + 10, gY);
  ctx.stroke();

  // Main lava river 2 (right slope)
  ctx.beginPath();
  ctx.moveTo(vx + 8, vy + 4);
  ctx.quadraticCurveTo(vx + 40, vy + (gY - vy) * 0.35, vx + 65, vy + (gY - vy) * 0.6);
  ctx.quadraticCurveTo(vx + 110, vy + (gY - vy) * 0.8, vx + 180, gY);
  ctx.stroke();

  // Hot golden filament
  ctx.strokeStyle = `rgba(255, 240, 150, ${0.7 + pulse * 0.2})`;
  ctx.lineWidth = 1;
  ctx.shadowBlur = 4;
  ctx.stroke();

  ctx.restore();
}

function drawDistantVolcanoes(t) {
  const gY = H - GROUND_H;
  const loopW = Math.max(W * 1.5, 1200);
  const ox = ((bgFarX % loopW) + loopW) % loopW;

  for (let offset = -loopW; offset <= W + loopW; offset += loopW) {
    const vx = offset + ox + 350;
    const peakY = gY - H * 0.46;
    const baseW = 550;
    const craterW = 75;

    ctx.save();
    const vGrd = ctx.createLinearGradient(vx, peakY, vx, gY);
    vGrd.addColorStop(0, '#2d0c06');
    vGrd.addColorStop(0.4, '#1c0704');
    vGrd.addColorStop(1, '#110402');
    ctx.fillStyle = vGrd;

    ctx.beginPath();
    ctx.moveTo(vx - baseW, gY);
    ctx.lineTo(vx - baseW * 0.6, gY - (gY - peakY) * 0.35);
    ctx.lineTo(vx - baseW * 0.45, gY - (gY - peakY) * 0.48);
    ctx.lineTo(vx - craterW / 2 - 15, peakY + 8);
    ctx.lineTo(vx - craterW / 2, peakY);
    ctx.lineTo(vx + craterW / 2, peakY);
    ctx.lineTo(vx + craterW / 2 + 15, peakY + 8);
    ctx.lineTo(vx + baseW * 0.4, gY - (gY - peakY) * 0.52);
    ctx.lineTo(vx + baseW * 0.65, gY - (gY - peakY) * 0.3);
    ctx.lineTo(vx + baseW, gY);
    ctx.closePath();
    ctx.fill();

    // Caldera glowing lake
    const calderaGrd = ctx.createRadialGradient(vx, peakY + 4, 2, vx, peakY + 4, craterW);
    calderaGrd.addColorStop(0, 'rgba(255, 255, 180, 0.95)');
    calderaGrd.addColorStop(0.3, 'rgba(255, 140, 0, 0.85)');
    calderaGrd.addColorStop(0.7, 'rgba(200, 30, 0, 0.5)');
    calderaGrd.addColorStop(1, 'rgba(100, 0, 0, 0)');
    ctx.fillStyle = calderaGrd;
    ctx.beginPath();
    ctx.ellipse(vx, peakY + 2, craterW * 0.7, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    drawVolcanoPlume(vx, peakY, t);
    drawMountainLava(vx, peakY, baseW, gY, t);

    ctx.restore();
  }
}

function drawJaggedPeak(vx, gY, width, peakY, topCol, botCol, t, phase) {
  ctx.save();
  const vGrd = ctx.createLinearGradient(vx, peakY, vx, gY);
  vGrd.addColorStop(0, topCol);
  vGrd.addColorStop(1, botCol);
  ctx.fillStyle = vGrd;

  const hw = width / 2;
  ctx.beginPath();
  ctx.moveTo(vx - hw, gY);
  ctx.lineTo(vx - hw * 0.7, gY - (gY - peakY) * 0.38);
  ctx.lineTo(vx - hw * 0.5, gY - (gY - peakY) * 0.5);
  ctx.lineTo(vx - hw * 0.25, gY - (gY - peakY) * 0.82);
  ctx.lineTo(vx, peakY);
  ctx.lineTo(vx + hw * 0.3, gY - (gY - peakY) * 0.75);
  ctx.lineTo(vx + hw * 0.55, gY - (gY - peakY) * 0.45);
  ctx.lineTo(vx + hw * 0.8, gY - (gY - peakY) * 0.22);
  ctx.lineTo(vx + hw, gY);
  ctx.closePath();
  ctx.fill();

  // Glowing lava stream on peak
  const pulse = Math.sin(t * 3 + phase);
  ctx.strokeStyle = `rgba(255, ${80 + Math.round(pulse * 40)}, 0, 0.9)`;
  ctx.lineWidth = 2.2;
  ctx.shadowColor = '#ff5500';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(vx, peakY + 2);
  ctx.quadraticCurveTo(vx - 20, peakY + (gY - peakY) * 0.4, vx - 35, gY);
  ctx.moveTo(vx + 4, peakY + 2);
  ctx.quadraticCurveTo(vx + 25, peakY + (gY - peakY) * 0.5, vx + 50, gY);
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.restore();
}

function drawMidgroundVolcanoes(t) {
  const gY = H - GROUND_H;
  const loopW = Math.max(W * 1.2, 900);
  const ox = ((bgMidX % loopW) + loopW) % loopW;

  for (let offset = -loopW; offset <= W + loopW; offset += loopW) {
    drawJaggedPeak(offset + ox + 120, gY, 380, gY - H * 0.34, '#38120a', '#1e0804', t, 0);
    drawJaggedPeak(offset + ox + 560, gY, 440, gY - H * 0.38, '#42160c', '#220a05', t, 1.4);
    drawJaggedPeak(offset + ox + 940, gY, 360, gY - H * 0.26, '#320f08', '#1a0603', t, 2.7);
  }
}

function drawBackground() {
  const t = performance.now() / 1000;

  // 1. Apocalyptic volcanic sky
  drawVolcanicSky();

  // 2. Parallax distant volcano with active caldera & plume
  drawDistantVolcanoes(t);

  // 3. Parallax midground volcanoes with cascading lava streams
  drawMidgroundVolcanoes(t);

  // 4. Floating atmospheric embers
  updateAndDrawVolcanicEmbers(FRAME_MS);
}

function drawGround() {
  const gY = H - GROUND_H;
  const t  = performance.now() / 1000;

  // ── 1. Dark cooled crust base ──────────────────────────
  ctx.fillStyle = '#1a0800';
  ctx.fillRect(0, gY, W, GROUND_H);

  // ── 2. Lava rivers — glowing channels between dark rock ──
  // Draw several winding horizontal lava rivers
  const rivers = [
    { yOff: 0.18, width: 18, speed: 0.6,  phase: 0 },
    { yOff: 0.42, width: 12, speed: 0.9,  phase: 2.1 },
    { yOff: 0.65, width: 22, speed: 0.5,  phase: 4.4 },
    { yOff: 0.85, width: 10, speed: 1.1,  phase: 1.3 },
  ];

  for (const r of rivers) {
    const ry    = gY + GROUND_H * r.yOff;
    const steps = 12; // Reduced for performance
    const grd   = ctx.createLinearGradient(0, ry - r.width / 2, 0, ry + r.width / 2);
    grd.addColorStop(0,    'rgba(255,220,60,0.0)');
    grd.addColorStop(0.18, 'rgba(255,160,0,0.85)');
    grd.addColorStop(0.5,  'rgba(255,80,0,1.0)');
    grd.addColorStop(0.82, 'rgba(200,30,0,0.85)');
    grd.addColorStop(1,    'rgba(100,0,0,0.0)');

    ctx.beginPath();
    for (let s = 0; s <= steps; s++) {
      const px  = (s / steps) * W;
      const py  = ry + Math.sin(t * r.speed + s * 0.38 + r.phase) * 3
                     + Math.sin(t * r.speed * 1.7 + s * 0.22) * 1.5;
      const hw  = (r.width / 2) * (0.7 + 0.3 * Math.sin(t * r.speed * 2 + s * 0.5));
      if (s === 0) {
        ctx.moveTo(px, py - hw);
      } else {
        ctx.lineTo(px, py - hw);
      }
    }
    for (let s = steps; s >= 0; s--) {
      const px = (s / steps) * W;
      const py = ry + Math.sin(t * r.speed + s * 0.38 + r.phase) * 3
                    + Math.sin(t * r.speed * 1.7 + s * 0.22) * 1.5;
      const hw = (r.width / 2) * (0.7 + 0.3 * Math.sin(t * r.speed * 2 + s * 0.5));
      ctx.lineTo(px, py + hw);
    }
    ctx.closePath();
    ctx.fillStyle = grd;
    ctx.fill();

    // Bright specular highlight in river centre
    ctx.beginPath();
    for (let s = 0; s <= steps; s++) {
      const px = (s / steps) * W;
      const py = ry + Math.sin(t * r.speed + s * 0.38 + r.phase) * 3;
      const hw = r.width * 0.12 * (0.8 + 0.2 * Math.sin(t * 4 + s * 0.6));
      if (s === 0) ctx.moveTo(px, py - hw);
      else         ctx.lineTo(px, py - hw);
    }
    for (let s = steps; s >= 0; s--) {
      const px = (s / steps) * W;
      const py = ry + Math.sin(t * r.speed + s * 0.38 + r.phase) * 3;
      const hw = r.width * 0.12 * (0.8 + 0.2 * Math.sin(t * 4 + s * 0.6));
      ctx.lineTo(px, py + hw);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(255,245,180,${0.55 + 0.25 * Math.sin(t * 3 + r.phase)})`;
    ctx.fill();
  }

  // ── 3. Dark cooled rock slabs (cracked texture) ──────────
  const rockSlabs = [
    { x: 0.02, w: 0.14, h: 0.55 }, { x: 0.18, w: 0.09, h: 0.45 },
    { x: 0.29, w: 0.12, h: 0.60 }, { x: 0.43, w: 0.08, h: 0.38 },
    { x: 0.53, w: 0.15, h: 0.52 }, { x: 0.70, w: 0.10, h: 0.42 },
    { x: 0.82, w: 0.11, h: 0.58 }, { x: 0.95, w: 0.04, h: 0.48 },
  ];

  for (const rs of rockSlabs) {
    const rx = rs.x * W;
    const rw = rs.w * W;
    const rh = rs.h * GROUND_H;
    const ry = gY + GROUND_H - rh;

    const rGrd = ctx.createLinearGradient(rx, ry, rx, ry + rh);
    rGrd.addColorStop(0,   '#2a1000');
    rGrd.addColorStop(0.4, '#1a0800');
    rGrd.addColorStop(1,   '#0a0400');
    ctx.fillStyle = rGrd;

    // Irregular rock shape
    ctx.beginPath();
    ctx.moveTo(rx,            ry + rh * 0.25);
    ctx.lineTo(rx + rw * 0.1, ry);
    ctx.lineTo(rx + rw * 0.5, ry + rh * 0.05);
    ctx.lineTo(rx + rw * 0.9, ry + rh * 0.02);
    ctx.lineTo(rx + rw,       ry + rh * 0.20);
    ctx.lineTo(rx + rw,       ry + rh);
    ctx.lineTo(rx,            ry + rh);
    ctx.closePath();
    ctx.fill();

    // Cracks glowing orange from within
    ctx.strokeStyle = `rgba(255,80,0,${0.3 + 0.2 * Math.sin(t * 1.5 + rx)})`;
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(rx + rw * 0.3, ry + rh * 0.1);
    ctx.lineTo(rx + rw * 0.35, ry + rh * 0.5);
    ctx.lineTo(rx + rw * 0.25, ry + rh * 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx + rw * 0.65, ry + rh * 0.05);
    ctx.lineTo(rx + rw * 0.60, ry + rh * 0.4);
    ctx.lineTo(rx + rw * 0.70, ry + rh * 0.75);
    ctx.stroke();
  }

  // ── 4. Lava surface bubbles ───────────────────────────────
  for (let i = 0; i < 18; i++) {
    const bx    = ((i * 57 + bgX * 2.5) % W + W) % W;
    const bPhase = t * (0.8 + (i % 4) * 0.25) + i * 0.9;
    const bLife  = (Math.sin(bPhase) + 1) / 2; // 0→1 bubble inflate
    if (bLife < 0.05) continue;

    // Place bubble on top of a lava river
    const riverIdx = i % rivers.length;
    const river    = rivers[riverIdx];
    const by       = gY + GROUND_H * river.yOff - river.width * 0.3;
    const br       = (3 + (i % 5) * 2.5) * bLife;

    // Bubble ring
    ctx.strokeStyle = `rgba(255,${120 + Math.round(bLife * 100)},0,${bLife * 0.9})`;
    ctx.lineWidth   = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();

    // Bright highlight on top of bubble
    ctx.fillStyle = `rgba(255,240,120,${bLife * 0.6})`;
    ctx.beginPath();
    ctx.arc(bx - br * 0.25, by - br * 0.3, br * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  // ── 5. Heat shimmer glow at the surface ──────────────────
  const shimmerGrd = ctx.createLinearGradient(0, gY - 18, 0, gY + 12);
  shimmerGrd.addColorStop(0,   'rgba(255,100,0,0)');
  shimmerGrd.addColorStop(0.45,'rgba(255,80,0,0.22)');
  shimmerGrd.addColorStop(1,   'rgba(200,40,0,0)');
  ctx.fillStyle = shimmerGrd;
  ctx.fillRect(0, gY - 18, W, 30);

  // ── 6. Jagged rock edge at top of lava ───────────────────
  const edgeSteps = Math.ceil(W / 16);
  ctx.fillStyle = '#1e0a00';
  ctx.beginPath();
  ctx.moveTo(0, gY);
  for (let i = 0; i <= edgeSteps; i++) {
    const ex  = (i / edgeSteps) * W;
    const ey  = gY - 6 - (i % 3 === 0 ? 10 : i % 2 === 0 ? 5 : 2)
                * (0.7 + 0.3 * Math.sin(t * 0.3 + i * 1.3));
    ctx.lineTo(ex, ey);
  }
  ctx.lineTo(W, gY + 4);
  ctx.lineTo(0, gY + 4);
  ctx.closePath();
  ctx.fill();

  // ── 7. Glowing edge line ──────────────────────────────────
  ctx.strokeStyle = `rgba(255,${100 + Math.round(40 * Math.sin(t * 2))},0,0.9)`;
  ctx.lineWidth   = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, gY);
  for (let i = 0; i <= edgeSteps; i++) {
    const ex = (i / edgeSteps) * W;
    const ey = gY - 6 - (i % 3 === 0 ? 10 : i % 2 === 0 ? 5 : 2)
               * (0.7 + 0.3 * Math.sin(t * 0.3 + i * 1.3));
    ctx.lineTo(ex, ey);
  }
  ctx.stroke();
}

// ── Score / HUD ────────────────────────────────────────────
let score     = 0;
let fireballs = 0;
let bestScore = parseInt(localStorage.getItem('flappyFireBest') || '0');
let floatingTexts    = [];
let collectParticles = [];

function spawnFloatingText(text, x, y) {
  floatingTexts.push({
    text,
    x,
    y,
    vy: -2,
    life: 1.0,
  });
}

function updateAndDrawFloatingTexts(dt) {
  const scale = frameScale(dt);
  for (const ft of floatingTexts) {
    ft.y += ft.vy * scale;
    ft.life -= 0.022;
  }
  floatingTexts = floatingTexts.filter(ft => ft.life > 0);

  for (const ft of floatingTexts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life);
    ctx.font = 'bold 24px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 4;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = '#ffea00';
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}

function spawnCollectParticles(x, y) {
  for (let i = 0; i < 20; i++) {
    const angle = (Math.PI * 2 * i) / 20 + (Math.random() - 0.5) * 0.4;
    const speed = 2 + Math.random() * 5;
    collectParticles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 3 + Math.random() * 5,
      life: 1.0,
      color: ['#ffffff', '#ffea00', '#ff8800', '#ff3300'][Math.floor(Math.random() * 4)],
    });
  }
}

function updateAndDrawCollectParticles(dt) {
  const scale = frameScale(dt);
  for (const p of collectParticles) {
    p.x += p.vx * scale;
    p.y += p.vy * scale;
    p.r *= 0.94;
    p.life -= 0.035;
  }
  collectParticles = collectParticles.filter(p => p.life > 0 && p.r > 0.6);

  for (const p of collectParticles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function updateScoreDisplay() {
  document.getElementById('score').textContent = score;
  const fbEl = document.getElementById('fireballCount');
  if (fbEl) fbEl.textContent = fireballs;
}

function saveBest() {
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem('flappyFireBest', bestScore);
    document.getElementById('bestScore').textContent = bestScore;
  }
}

function drawHUD() {
  const fs = Math.round(Math.min(W, H) * 0.07);
  ctx.textAlign   = 'center';
  ctx.font        = `bold ${fs}px Arial`;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 5;
  ctx.strokeText(score, W / 2, fs + 12);
  ctx.fillStyle   = '#ffffff';
  ctx.fillText(score, W / 2, fs + 12);

  const diffLabel = getDifficulty().label;
  const diffFs = Math.round(fs * 0.4);
  ctx.font = `bold ${diffFs}px Arial`;
  const diffY = fs + 12 + diffFs * 1.5;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 4;
  ctx.strokeText(diffLabel.toUpperCase(), W / 2, diffY);
  ctx.fillStyle = diffLabel === 'insane' ? '#ff4400' : diffLabel === 'harder' ? '#ff8800' : diffLabel === 'faster' ? '#ffcc00' : '#88ff88';
  ctx.fillText(diffLabel.toUpperCase(), W / 2, diffY);
}

// ── Death flash & particles ────────────────────────────────
let flashAlpha     = 0;
let deathParticles = [];

function drawFlash() {
  if (flashAlpha <= 0) return;
  ctx.fillStyle = `rgba(255,80,0,${flashAlpha})`;
  ctx.fillRect(0, 0, W, H);
  flashAlpha = Math.max(0, flashAlpha - 0.05);
}

function spawnDeathParticles() {
  const cx = bird.x + bird.w / 2, cy = bird.y + bird.h / 2;
  for (let i = 0; i < 32; i++) {
    const a = (Math.PI * 2 * i) / 32 + Math.random() * 0.3;
    const s = 2 + Math.random() * 6;
    deathParticles.push({
      x: cx, y: cy,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2,
      life: 1, r: 3 + Math.random() * 7,
      color: ['#f5c518','#ff8800','#ff4400','#fff','#ffcc00'][Math.floor(Math.random() * 5)],
    });
  }
}

function updateDeathParticles() {
  for (const p of deathParticles) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.28; p.life -= 0.02;
  }
  deathParticles = deathParticles.filter(p => p.life > 0);
}

function drawDeathParticles() {
  for (const p of deathParticles) {
    ctx.globalAlpha = p.life;
    ctx.fillStyle   = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur  = 8;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur  = 0;
}

// ── Input ──────────────────────────────────────────────────
let flapHeld = false;

function handleFlapDown() {
  flapHeld = true;
  if (state === STATE.IDLE)    { startGame(); return; }
  if (state === STATE.PLAYING) { bird.flap(); }
}
function handleFlapUp() { flapHeld = false; bird.releaseFlap(); }

document.addEventListener('keydown', (e) => {
  const k = e.code === 'Space' ? 'Space' : e.key;
  if (['Space', ' ', 'ArrowUp', 'w', 'W'].includes(k)) {
    e.preventDefault();
    if (!e.repeat) handleFlapDown();
  }
  if (e.key === 'p' || e.key === 'P') togglePause();
});
document.addEventListener('keyup', (e) => {
  const k = e.code === 'Space' ? 'Space' : e.key;
  if (['Space', ' ', 'ArrowUp', 'w', 'W'].includes(k)) handleFlapUp();
});
canvas.addEventListener('mousedown',  (e) => { e.preventDefault(); handleFlapDown(); });
canvas.addEventListener('mouseup',    (e) => { e.preventDefault(); handleFlapUp(); });
canvas.addEventListener('touchstart', (e) => { e.preventDefault(); handleFlapDown(); }, { passive: false });
canvas.addEventListener('touchend',   (e) => { e.preventDefault(); handleFlapUp();   }, { passive: false });

document.getElementById('startBtn').addEventListener('click',   (e) => { e.stopPropagation(); startGame(); });
document.getElementById('restartBtn').addEventListener('click', (e) => { e.stopPropagation(); startGame(); });

// ── Pause ──────────────────────────────────────────────────
function togglePause() {
  if (state === STATE.PLAYING) {
    state = STATE.PAUSED;
  } else if (state === STATE.PAUSED) {
    state    = STATE.PLAYING;
    lastTime = performance.now();
  }
}

// ── Game lifecycle ─────────────────────────────────────────
let lastTime    = 0;
let animFrameId = null;

function startGame() {
  score          = 0;
  fireballs      = 0;
  firePairs      = [];
  deathParticles = [];
  collectParticles = [];
  floatingTexts  = [];
  lastFireTime   = 0;
  flashAlpha     = 0;
  idleT          = 0;
  bgX            = 0;

  bird.reset();
  bird.flap();

  updateScoreDisplay();
  document.getElementById('bestScore').textContent        = bestScore;
  document.getElementById('startScreen').style.display    = 'none';
  document.getElementById('gameOverScreen').style.display = 'none';

  state       = STATE.PLAYING;
  if (animFrameId) cancelAnimationFrame(animFrameId);
  lastTime    = performance.now();
  animFrameId = requestAnimationFrame(loop);
}

function killBird() {
  state      = STATE.DEAD;
  flashAlpha = 0.9;
  spawnDeathParticles();
  saveBest();

  const deathSound = document.getElementById('deathSound');
  if (deathSound) {
    deathSound.currentTime = 0;
    deathSound.volume = 1;
    deathSound.play().catch((e) => { console.warn("Death audio play blocked or failed:", e); });
  }

  document.getElementById('finalScore').textContent   = score;
  const finalFb = document.getElementById('finalFireballs');
  if (finalFb) finalFb.textContent = fireballs;
  document.getElementById('newBestLabel').textContent =
    score > 0 && score >= bestScore ? '🏆 New Best!' : '';
  document.getElementById('gameOverScreen').style.display = 'flex';

  cancelAnimationFrame(animFrameId);
  lastTime = performance.now();
  requestAnimationFrame(deathLoop);
}

function deathLoop(ts) {
  if (state !== STATE.DEAD) return;
  updateDeathParticles();
  flashAlpha = Math.max(0, flashAlpha - 0.05);
  drawBackground();
  drawFirePairs();
  drawGround();
  bird.draw();
  drawDeathParticles();
  updateAndDrawCollectParticles(16);
  updateAndDrawFloatingTexts(16);
  drawFlash();
  if (deathParticles.length > 0 || flashAlpha > 0 || collectParticles.length > 0 || floatingTexts.length > 0) {
    requestAnimationFrame(deathLoop);
  }
}

function drawPauseOverlay() {
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.font      = `bold ${Math.round(W * 0.08)}px Arial`;
  ctx.fillText('PAUSED', W / 2, H / 2 - 14);
  ctx.font      = `${Math.round(W * 0.035)}px Arial`;
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText('Press P to resume', W / 2, H / 2 + 26);
}

// ── Main loop ──────────────────────────────────────────────
function loop(ts) {
  if (state !== STATE.PLAYING && state !== STATE.PAUSED) return;
  const dt = ts - lastTime;
  lastTime = ts;

  if (state === STATE.PAUSED) {
    drawBackground(); drawFirePairs(); drawGround();
    bird.draw(); drawHUD(); drawPauseOverlay();
    animFrameId = requestAnimationFrame(loop);
    return;
  }

  if (flapHeld) bird.holding = true;

  updateBackground(dt);
  updateFirePairs(dt);
  bird.update(dt);

  // Ceiling
  if (bird.y < 0) { bird.y = 0; bird.vy = Math.max(0, bird.vy); }
  // Ground
  if (bird.y + bird.h >= H - GROUND_H) { bird.y = H - GROUND_H - bird.h; killBird(); return; }
  // Flame
  if (checkFireCollisions()) { killBird(); return; }

  drawBackground();
  drawFirePairs();
  drawGround();
  bird.draw();
  drawDeathParticles();
  updateAndDrawCollectParticles(dt);
  updateAndDrawFloatingTexts(dt);
  drawHUD();
  drawFlash();

  animFrameId = requestAnimationFrame(loop);
}

// ── Idle loop ──────────────────────────────────────────────
let idleT = 0;
function idleLoop(ts) {
  if (state !== STATE.IDLE) return;
  idleT += 0.035;
  bird.y = H / 2 - 20 + Math.sin(idleT) * 10;
  drawBackground();
  updateBackground(FRAME_MS);
  drawGround();
  bird.draw();
  requestAnimationFrame(idleLoop);
}

// ── Init ───────────────────────────────────────────────────
resize();
document.getElementById('bestScore').textContent     = bestScore;
document.getElementById('startScreen').style.display = 'flex';
requestAnimationFrame(idleLoop);
