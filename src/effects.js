// ── Frame-Rate-Independent Visual Math & Pooled Particle Engine ──

/**
 * Exponential smoothing independent of display refresh rate (30Hz, 60Hz, 120Hz).
 */
export function damp(current, target, ratePerSec, dtMs) {
  const dtSec = Math.max(0, dtMs) / 1000;
  const alpha = 1 - Math.exp(-ratePerSec * dtSec);
  return current + (target - current) * alpha;
}

/**
 * Wraps parallax scroll offset continuously inside [0, loopSpan) to prevent floating-point drift or seams.
 */
export function wrapParallax(value, delta, loopSpan) {
  if (!(loopSpan > 0)) return 0;
  const next = (value - delta) % loopSpan;
  return next < 0 ? next + loopSpan : next;
}

/**
 * Formats millisecond durations into compact mm:ss.d tabular timer strings.
 */
export function formatElapsedTimer(ms) {
  const safeMs = Math.max(0, ms);
  const totalTenths = Math.floor(safeMs / 100);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${mm}:${ss}.${tenths}`;
}

/**
 * Pre-allocates a fixed-capacity particle pool so bursts and ambient embers avoid GC churn.
 */
export function createParticlePool(capacity = 180) {
  const items = new Array(capacity);
  for (let i = 0; i < capacity; i++) {
    items[i] = {
      active: false,
      kind: 'ember',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      ax: 0,
      ay: 0,
      r: 2,
      baseR: 2,
      life: 0,
      maxLife: 1,
      decay: 0.02,
      drag: 0.99,
      shrink: 0.99,
      driftPhase: 0,
      driftFreq: 0.05,
      driftAmp: 0,
      alpha: 1,
      color: '#ffaa22',
      coreColor: '#fff3aa',
    };
  }
  return {
    capacity,
    items,
    activeCount: 0,
    overwriteIdx: 0,
  };
}

export function emitPoolParticle(pool, opts, priority = false) {
  let slot = null;
  if (pool.activeCount < pool.capacity) {
    slot = pool.items[pool.activeCount];
    pool.activeCount += 1;
  } else {
    if (!priority) return null;
    slot = pool.items[pool.overwriteIdx % pool.capacity];
    pool.overwriteIdx = (pool.overwriteIdx + 1) % pool.capacity;
  }

  slot.active = true;
  slot.kind = opts.kind || 'ember';
  slot.x = opts.x ?? 0;
  slot.y = opts.y ?? 0;
  slot.vx = opts.vx ?? 0;
  slot.vy = opts.vy ?? 0;
  slot.ax = opts.ax ?? 0;
  slot.ay = opts.ay ?? 0;
  slot.r = opts.r ?? 3;
  slot.baseR = slot.r;
  slot.maxLife = opts.maxLife ?? 1;
  slot.life = opts.life ?? slot.maxLife;
  slot.decay = opts.decay ?? 0.025;
  slot.drag = opts.drag ?? 0.985;
  slot.shrink = opts.shrink ?? 0.985;
  slot.driftPhase = opts.driftPhase ?? 0;
  slot.driftFreq = opts.driftFreq ?? 0.05;
  slot.driftAmp = opts.driftAmp ?? 0;
  slot.alpha = opts.alpha ?? 1;
  slot.color = opts.color || '#ffaa22';
  slot.coreColor = opts.coreColor || '#fff4c4';
  return slot;
}

export function stepParticlePool(pool, dtMs) {
  const scale = Math.min(Math.max(dtMs, 0) / (1000 / 60), 2.5);
  let i = 0;
  while (i < pool.activeCount) {
    const p = pool.items[i];
    const dragPow = p.drag === 1 ? 1 : Math.pow(p.drag, scale);
    p.vx = p.vx * dragPow + p.ax * scale;
    p.vy = p.vy * dragPow + p.ay * scale;
    p.driftPhase += p.driftFreq * scale;
    p.x += (p.vx + Math.sin(p.driftPhase) * p.driftAmp) * scale;
    p.y += p.vy * scale;
    if (p.shrink !== 1) {
      p.r *= Math.pow(p.shrink, scale);
    }
    p.life -= p.decay * scale;

    if (p.life <= 0 || p.r <= 0.4) {
      p.active = false;
      pool.activeCount -= 1;
      if (i < pool.activeCount) {
        const swapped = pool.items[pool.activeCount];
        pool.items[pool.activeCount] = p;
        pool.items[i] = swapped;
      }
      continue;
    }
    i += 1;
  }
}

export function clearParticlePool(pool) {
  for (let i = 0; i < pool.activeCount; i++) {
    pool.items[i].active = false;
  }
  pool.activeCount = 0;
}
