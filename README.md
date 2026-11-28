# Flappy Fire 🔥 — Volcanic Arcade Edition

A dark volcanic arcade flight game built with HTML5 Canvas, modern CSS, and vanilla JavaScript modules — preserving the original `bird.png` character, flame pillar obstacles, fireballs, and audio assets (`aag.mp3`, `death_sound.mp3`).

## Quick Start

Requirements: **Node.js** (v18+ recommended; v20+ for `--watch` in `npm run dev`). Zero third-party npm packages are required at runtime.

```bash
npm install
npm start
```

Open your browser to:

```text
http://localhost:3000
```

For development auto-restart when `server.js` changes:

```bash
npm run dev
```

To run the automated test suite:

```bash
npm test
```

## Controls

- **Flap / Hold for Extra Lift:** `Space`, `W`, `↑`, Left Mouse Click, or Screen Tap on the canvas
- **Pause / Resume:** `P`, `Esc`, or the HUD Pause button
- **Optional Hitbox Debug Overlay (Dev):** `Shift + D` or `?debugHitboxes=1` (disabled by default during normal gameplay)

## Features

### Game Modes

- **Classic:** Original endless volcanic flight with progressive speed, interval, and gap scaling.
- **Time Attack:** 60-second sprint — maximize score, combos, and power-ups before time expires.
- **Survival:** Endurance run where speed climbs with both survival time and score (`+2` base pts/sec).
- **Hardcore:** Tighter flame gaps, faster obstacles, and a `1.5×` score multiplier.

### Power-Ups, Obstacles & Combos

- **☄️ Fireball:** `+5` base points and `+1` fireball counter.
- **🛡 Shield:** Absorbs one lethal flame pillar, ring, rock, or lava collision with brief invulnerability grace.
- **2× Double Score:** Doubles all points earned for `10` seconds.
- **⏳ Slow-Mo:** Slows obstacle and hazard speed (`0.58×`) for `7` seconds without altering base difficulty.
- **Combo System:** Consecutive clean pillar passes build a streak bonus (`+1` to `+5` bonus points per pillar).
- **Progressive Obstacles & Stages (`EASY` → `NORMAL` → `DIFFICULT` → `EXTREME`):** Standard fire pillars, vertically oscillating moving pillars, rotating fire rings with orbiting magma orbs, narrow precision gaps, and telegraphed falling volcanic rocks.

### Career Progression, Skins, Environments & Achievements

- **6 Career Levels:** Level up from *Ash Initiate* (Lv.1) to *Inferno Legend* (Lv.6) through cumulative score and total flights, unlocking skins, worlds, and higher pace.
- **5 Character Skins (preserving `bird.png`):** *Original*, *Flame Aura*, *Golden Aura*, *Shadow Aura*, and *Legendary Fire*.
- **4 Playable Worlds:** *Volcano World* (classic lava), *Frozen World* (snow & cryo plasma), *Desert World* (sandstorms & solar fire), and *Shadow World* (eclipse & arcane neon).
- **8 Achievements:** *First Flight*, *Fire Collector*, *Survivor*, *Combo Master*, *Untouchable*, *High Scorer*, *Volcano Master*, and *Ash & Iron*, saved locally in `localStorage`.

### Visual Craft & Effects

- **Compact Precision HUD:** Dark translucent cards with thin orange borders, subtle outer glow, white primary values, golden accents, fixed-width `tabular-nums`, tenths-precision survival timer (`mm:ss.t`), value-change bump micro-animations, mid-run new-best highlight, and level-up glow pulse.
- **Delta-Time Character Animation:** Preserves the original `bird.png` artwork and exact hitbox while smoothing pitch transitions (`damp()`), flap impulses, fire/ember tail emission, collectible glow pulses, and crash reactions independent of 60Hz/120Hz frame rates.
- **Collision-Aligned Obstacles:** Clear dark-rimmed fire columns matching exact physics bounds (`±30px` standard, `±34px` narrow), crisp gap lip caps, contrasted rotating fire rings, jagged lava-fissured falling rocks, and optional `Shift + D` hitbox outlines.
- **5-Layer Volcanic Parallax & Animated Ground:** Atmospheric sky dome glow, distant caldera silhouettes, midground ember peaks, foreground basalt ridges, drifting atmospheric smoke/embers/dust, organic 3-layer side flames framing lower borders below the HUD, and a scrolling molten lava & cracked basalt floor aligned strictly to the ground boundary.

### Leaderboard, Audio & Mobile Optimization

- **Top-10 Local Leaderboard (*Hall of Flame*):** Stores your Top-10 local runs in browser `localStorage`, supports per-mode filtering (`All`, `Classic`, `Time Attack`, `Survival`, `Hardcore`), displays per-mode personal bests, and labels records explicitly as **Local Offline Storage**.
- **Complete Audio Settings:** Global Sound On/Off toggle, **Master Volume**, **SFX Volume**, **Music Volume**, and individual sound cue toggles (`Flap`, `Pillar Pass`, `Fireball`, `Power-Up`, `Collision`), plus per-cue cooldowns to prevent overlapping playback bursts and clean SFX stop on restart or menu return. Settings persist in `localStorage`.
- **Responsive Mobile & Desktop Support:** Adapts cleanly across phones, tablets, Retina/HiDPI laptops (`devicePixelRatio` capped at `2`), and desktop screens using `env(safe-area-inset-*)` notch spacing, `visualViewport` & `orientationchange` resizing, gap clamping on viewport changes, landscape compact styles, and canvas-scoped touch input.
- **Performance & Security:** Uses fixed-capacity pooled particles (`createParticlePool`), in-place array compaction (`compactInPlace`), pre-allocated typed buffers for obstacle flames, zero per-frame `shadowBlur` bottlenecks, idle loop pausing when the browser tab is hidden, delegated menu listeners, `localStorage` sanitization on load, and strict server validation (`GET`/`HEAD` only, `400`/`403`/`404`/`405`/`414`/`500` handling, strict CSP, and security headers).

## Project Structure

- `index.html` — Semantic game interface, HUD, main menu, and native `<dialog>` modals (Pause, Settings, Hall of Flame).
- `styles.css` — Dark volcanic styling, compact HUD micro-animations, safe-area & mobile landscape rules, top-layer dialog transitions, and reduced-motion/forced-colors support.
- `game.js` — Main Canvas DPR renderer, 5-layer parallax, side flames, lava/rock floor, collision-honest obstacles, character animation, and game loops.
- `src/config.js` — Physics constants, mode presets, power-ups, achievements, skins, environments, and difficulty calculations.
- `src/gameplay.js` — Core scoring, combo, shield, obstacle gap, collision, and power-up timer rules.
- `src/effects.js` — Frame-rate-independent exponential smoothing (`damp`), seamless parallax wrapping (`wrapParallax`), timer formatting, and pre-allocated O(1) particle pooling (`createParticlePool`).
- `src/storage.js` — Sanitized `localStorage` save state (per-mode bests, Top-10 local leaderboard, achievements, unlocked skins/worlds, audio/gameplay settings).
- `src/audio.js` — Original MP3 playback (`aag.mp3`, `death_sound.mp3`) plus autoplay-safe Web Audio API sound effects, Master/SFX/Music gain scaling, per-cue toggles, and cooldown guards.
- `server.js` — Zero-dependency Node static HTTP server with strict path blocking, method/URI validation, `HEAD` support, and CSP security headers.
- `tests/game.test.mjs` — Node automated test suite (`20` tests covering gameplay math, effects pooling/smoothing, persistence/sanitization, audio gain/cooldown logic, HTTP server security/MIME checks, and HTML/CSS DOM contracts).

## Known Limitations

- **Offline Local Leaderboard Only:** There is no remote database or online multiplayer backend; leaderboard rankings and career progress are stored per browser and device via `localStorage`. Clearing browser site data resets local records.
- **No Built-in Offline Audio Fallback Files Beyond Existing Assets:** `aag.mp3` and `death_sound.mp3` remain the only bundled MP3 files; background pulse and auxiliary SFX rely on Web Audio API synthesis after user gesture unlock.
- **Browser Automation Verification:** Interactive Playwright/Chrome DevTools browser driving was unavailable in this environment because Chrome remote debugging (`DevToolsActivePort`) was not enabled; visual rendering, 60fps Canvas performance, touch input on physical mobile devices, and live Web Audio playback should be verified interactively when running `npm start` at `http://localhost:3000`.

## Automated Testing

Run `npm test` to execute all `20` automated checks via `node --test tests/*.test.mjs`.
