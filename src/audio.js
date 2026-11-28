// ── Audio Manager (Original MP3 Assets + Master/Cue Controls + Cooldowns) ──

export class AudioManager {
  constructor({ scoreEl, deathEl, getSettings }) {
    this.scoreEl = scoreEl;
    this.deathEl = deathEl;
    this.getSettings = getSettings;
    this.ctx = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.lastPlayedAt = {
      flap: -Infinity,
      pass: -Infinity,
      fireball: -Infinity,
      powerup: -Infinity,
      death: -Infinity,
    };
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  canTrigger(key, cooldownMs) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastPlayedAt[key] ?? -Infinity;
    if (now - prev < cooldownMs) return false;
    this.lastPlayedAt[key] = now;
    return true;
  }

  isCueEnabled(cueName) {
    const cues = this.getSettings().soundCues;
    if (!cues) return true;
    return cues[cueName] !== false;
  }

  masterFactor() {
    const s = this.getSettings();
    if (!s.soundEnabled) return 0;
    const master = s.masterVolume !== undefined ? s.masterVolume : 1;
    return Math.max(0, Math.min(1, master));
  }

  sfxGain() {
    const s = this.getSettings();
    return this.masterFactor() * Math.max(0, Math.min(1, s.sfxVolume));
  }

  musicGain() {
    const s = this.getSettings();
    return this.masterFactor() * Math.max(0, Math.min(1, s.musicVolume));
  }

  isSfxActive() {
    return this.sfxGain() > 0;
  }

  isMusicActive() {
    return this.musicGain() > 0;
  }

  playTone({ freq = 440, endFreq = null, duration = 0.12, type = 'triangle', gain = 0.18, delay = 0 }) {
    if (!this.isSfxActive() || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const vol = Math.max(0.0001, gain * this.sfxGain());

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playFlap() {
    if (!this.isCueEnabled('flap') || !this.canTrigger('flap', 55)) return;
    this.playTone({ freq: 210, endFreq: 340, duration: 0.08, type: 'sine', gain: 0.08 });
  }

  playPass(combo = 1) {
    if (!this.isCueEnabled('pass') || !this.canTrigger('pass', 80)) return;
    const base = 420 + Math.min(combo, 12) * 28;
    this.playTone({ freq: base, endFreq: base * 1.22, duration: 0.09, type: 'triangle', gain: 0.12 });
  }

  playFireball() {
    if (!this.isCueEnabled('fireball') || !this.canTrigger('fireball', 90)) return;
    const vol = this.sfxGain();
    if (vol <= 0) return;

    if (this.scoreEl) {
      try {
        this.scoreEl.pause();
        this.scoreEl.currentTime = 0;
        this.scoreEl.volume = vol;
        this.scoreEl.play().catch(() => {
          this.playTone({ freq: 587, endFreq: 880, duration: 0.14, type: 'triangle', gain: 0.2 });
        });
        return;
      } catch {
        // Fallback below
      }
    }
    this.playTone({ freq: 587, endFreq: 880, duration: 0.14, type: 'triangle', gain: 0.2 });
  }

  playPowerup(kind) {
    if (!this.isCueEnabled('powerup') || !this.canTrigger('powerup', 90)) return;
    if (kind === 'shield') {
      this.playTone({ freq: 440, endFreq: 660, duration: 0.14, type: 'sine', gain: 0.16 });
      this.playTone({ freq: 660, endFreq: 990, duration: 0.18, type: 'sine', gain: 0.14, delay: 0.07 });
    } else if (kind === 'doubleScore') {
      this.playTone({ freq: 523, endFreq: 784, duration: 0.12, type: 'triangle', gain: 0.16 });
      this.playTone({ freq: 784, endFreq: 1046, duration: 0.18, type: 'triangle', gain: 0.16, delay: 0.08 });
    } else {
      this.playTone({ freq: 620, endFreq: 310, duration: 0.22, type: 'sine', gain: 0.16 });
    }
  }

  playShieldBreak() {
    if (!this.isCueEnabled('powerup')) return;
    this.playTone({ freq: 520, endFreq: 140, duration: 0.24, type: 'sawtooth', gain: 0.18 });
    this.playTone({ freq: 880, endFreq: 320, duration: 0.16, type: 'triangle', gain: 0.12, delay: 0.04 });
  }

  playPowerupExpire() {
    if (!this.isCueEnabled('powerup')) return;
    this.playTone({ freq: 440, endFreq: 260, duration: 0.16, type: 'sine', gain: 0.09 });
  }

  playStageUp() {
    if (!this.isCueEnabled('pass')) return;
    this.playTone({ freq: 392, endFreq: 523, duration: 0.14, type: 'triangle', gain: 0.12 });
    this.playTone({ freq: 523, endFreq: 784, duration: 0.18, type: 'triangle', gain: 0.13, delay: 0.08 });
  }

  playDeath() {
    if (!this.isCueEnabled('death') || !this.canTrigger('death', 250)) return;
    const vol = this.sfxGain();
    if (vol <= 0) return;

    if (this.scoreEl) {
      try {
        this.scoreEl.pause();
        this.scoreEl.currentTime = 0;
      } catch {
        // Ignore
      }
    }

    if (this.deathEl) {
      try {
        this.deathEl.pause();
        this.deathEl.currentTime = 0;
        this.deathEl.volume = vol;
        this.deathEl.play().catch(() => {
          this.playTone({ freq: 240, endFreq: 75, duration: 0.35, type: 'sawtooth', gain: 0.2 });
        });
        return;
      } catch {
        // Fallback below
      }
    }
    this.playTone({ freq: 240, endFreq: 75, duration: 0.35, type: 'sawtooth', gain: 0.2 });
  }

  stopAllSfx() {
    for (const el of [this.scoreEl, this.deathEl]) {
      if (!el) continue;
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // Ignore
      }
    }
  }

  startMusic() {
    this.stopMusic();
    if (!this.isMusicActive()) return;
    this.unlock();

    const notes = [73.42, 73.42, 87.31, 98.0, 73.42, 110.0, 98.0, 82.41];
    this.musicTimer = setInterval(() => {
      if (!this.isMusicActive() || !this.ctx || this.ctx.state !== 'running') return;
      const freq = notes[this.musicStep % notes.length];
      this.musicStep += 1;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();
      const vol = Math.max(0.0001, 0.085 * this.musicGain());

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(vol, now + 0.03);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    }, 320);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  syncMusic(isPlaying) {
    if (isPlaying && this.isMusicActive()) {
      if (!this.musicTimer) this.startMusic();
    } else {
      this.stopMusic();
    }
  }
}
