import * as THREE from 'three';
import {
  applyStatic, getLang, initI18n, onLangChange, t, toggleLang,
} from './i18n.js';

const fmtTime = (s) => {
  const m = Math.floor(s / 60).toString().padStart(2, '0');
  const sec = Math.floor(s % 60).toString().padStart(2, '0');
  return `${m}:${sec}`;
};

const fmtScore = (n) => Math.max(0, Math.round(n)).toString().padStart(6, '0');

export class HUD {
  constructor({ onStart, onResume, onRestart, onFreeRoam, onToggleMute, onQuit, onToggleLang }) {
    this.root = document.getElementById('ui-root');
    this.callbacks = { onStart, onResume, onRestart, onFreeRoam, onToggleMute, onQuit, onToggleLang };
    this.vignette = null;
    this.tmp = new THREE.Vector3();
    this.toastTimer = 0;
    this.muted = false;
    this.lastBest = null;
    this.lastWinState = null;
    initI18n();
    this.build();
    this.minimapBase = null;
    onLangChange(() => this.refreshLanguage());
  }

  build() {
    this.root.innerHTML = `
      <div id="vignette"></div>
      <div id="critical-vignette"></div>
      <div id="damage-flash"></div>
      <div id="damage-arc"></div>
      <div id="cast-flash"></div>
      <div id="hud" class="hidden">
        <div class="hud-top">
          <div class="brand-block">
            <div class="brand-mark">NEON<span>VICE</span></div>
            <div class="brand-sub" data-i18n="brand.sub">NEON VICE CITY · 1987</div>
          </div>
          <div class="mission-block">
            <div class="mission-kicker" data-i18n="mission.kicker">LIVE OBJECTIVE</div>
            <div class="mission-line"><span data-i18n="mission.line">Capture nodes</span> <b id="obj-count">0</b><span>/6</span></div>
            <div class="mission-objective" id="mission-objective" data-tone="lead">▸ Head to the nearest access node</div>
            <div class="mission-district"><span id="move-state" class="move-state" data-state="idle">Idle</span><span class="mission-sep">·</span><span id="obj-district">Head to the nearest access node</span></div>
            <div class="rank-line" id="rank-line">S needs 10 more chips · 04:00 left</div>
          </div>
          <div class="stat-block">
            <div class="stat"><span class="stat-label">TIME</span><span id="stat-time" class="stat-value">00:00</span></div>
            <div class="stat"><span class="stat-label">SCORE</span><span id="stat-score" class="stat-value">000000</span></div>
            <div class="stat"><span class="stat-label">CHIPS</span><span id="stat-chips" class="stat-value">0/16</span><span class="chip-bonus hidden" id="chip-bonus">Next node -0.0s</span></div>
          </div>
          <div class="minimap-wrap">
            <canvas id="minimap" width="360" height="360"></canvas>
            <div class="minimap-n">N</div>
            <div class="minimap-frame"></div>
            <div class="minimap-caption">OCEAN DRIVE · GRID 09</div>
          </div>
        </div>

        <div id="waypoint">
          <div class="wp-icon"></div>
          <div class="wp-meta"><span id="wp-name">Neon Plaza</span><span id="wp-sec" class="wp-sec"></span><span id="wp-dist">120m</span></div>
        </div>

        <div class="hud-bottom">
          <div class="bars">
            <div id="drone-threat" class="threat-warning"><span class="threat-icon">⚠</span><span id="threat-text">drones locking on</span></div>
            <div class="bar-row">
              <div class="bar-label">INTEGRITY</div>
              <div class="bar-track"><div id="shield-fill" class="bar-fill shield"></div><div class="bar-ticks"></div></div>
              <div id="shield-num" class="bar-num">100</div>
            </div>
            <div class="bar-row">
              <div class="bar-label">ENERGY</div>
              <div class="bar-track"><div id="energy-fill" class="bar-fill energy"></div><div class="bar-ticks"></div></div>
              <div id="energy-num" class="bar-num">100</div>
            </div>
            <div class="hint-line" data-i18n-html="hint.foot"><span class="key">SHIFT</span> sprint <span class="key">SPACE</span> jump <span class="key">C</span> crouch <span class="key">V</span> camera <span class="key">E</span> vehicle</div>
            <div id="gun-hud" class="gun-hud">
              <span class="gun-name">NEON-9</span>
              <span class="gun-ammo"><b id="gun-ammo">18</b><small>/18</small></span>
              <span class="gun-state" id="gun-state">READY</span>
            </div>
          </div>

          <div class="abilities" id="abilities"></div>

          <div class="driver-panel hidden" id="driver-panel">
            <div class="speed-label">SPEED</div>
            <div class="speed-value"><span id="speed-num">0</span><small>km/h</small></div>
            <div class="speed-bar"><div id="speed-fill"></div></div>
            <div class="driver-hint" data-i18n-html="driver.hint"><span class="key">E</span> exit · <span class="key">SPACE</span> brake · <span class="key">SHIFT</span> handbrake</div>
          </div>
        </div>

        <div id="interaction" class="hidden">
          <div class="interaction-key" id="interaction-key">H</div>
          <div class="interaction-body">
            <div class="interaction-title" id="interaction-title">Hold H to hack node</div>
            <div class="interaction-sub" id="interaction-sub">Docks</div>
            <div class="interaction-track"><div id="interaction-fill"></div></div>
          </div>
        </div>

        <div id="crosshair">
          <span class="ch-dot"></span>
          <span class="ch-bracket tl"></span><span class="ch-bracket tr"></span>
          <span class="ch-bracket bl"></span><span class="ch-bracket br"></span>
        </div>

        <div id="combo">
          <div class="combo-row"><span class="combo-x">×2</span><span class="combo-label">CHAIN</span></div>
          <div class="combo-track"><div id="combo-fill"></div></div>
        </div>

        <div id="toasts"></div>
        <div id="emp-status" class="hidden" aria-live="polite">
          <div class="emp-status-head"><span class="emp-status-tag">EMP</span><span class="emp-status-label">GRID PULSE</span></div>
          <div class="emp-status-data"><b id="emp-radius">10m</b><span class="emp-status-dot">·</span><span id="emp-timer">4.0s</span><span id="emp-affected">0 offline</span></div>
        </div>
        <div id="controls-tip" data-i18n="controls.tip">Mouse look · Q / R / F abilities · LMB shoot / cast · X reload · RMB cancel · M mute · ESC pause</div>
        <div id="subtitles"></div>
      </div>

      <div id="screen-start" class="screen start">
        <div class="scanlines"></div>
        <div class="start-grid">
          <div class="start-main">
            <div class="eyebrow">OCEAN DRIVE · OPEN CITY 1987</div>
            <h1 class="game-title"><span class="t-neon">NEON</span><span class="t-vice">VICE</span></h1>
            <div class="title-cn" data-i18n="title.cn">NEON VICE CITY</div>
            <div class="tagline" data-i18n-html="title.tagline">The 1987 coastline never really sleeps.<br>Capture six access nodes and cut the patrol net.</div>
            <div class="start-actions">
              <button id="btn-start" class="btn-primary"><span class="btn-label" data-i18n="btn.start">Start Mission</span><span data-i18n="btn.start.sub">ENTER THE CITY</span></button>
              <button id="btn-mute-start" class="btn-ghost">Sound: On</button>
              <button id="btn-lang-start" class="btn-ghost btn-lang" type="button">中文</button>
            </div>
            <div class="best-record" id="best-record">No record yet · your first takeover</div>
            <div class="controls-grid">
              <div><span>W A S D</span><em data-i18n="ctrl.move">move / drive</em></div>
              <div><span>SHIFT</span><em data-i18n="ctrl.sprint">sprint / handbrake</em></div>
              <div><span>SPACE</span><em data-i18n="ctrl.jump">jump / brake</em></div>
              <div><span>C</span><em data-i18n="ctrl.crouch">crouch / stand</em></div>
              <div><span>E</span><em data-i18n="ctrl.vehicle">enter / exit vehicle</em></div>
              <div><span>Q R F</span><em data-i18n="ctrl.ability">select ability</em></div>
              <div><span data-i18n="ctrl.lmb">LMB</span><em data-i18n="ctrl.fire">shoot / cast</em></div>
              <div><span>X</span><em data-i18n="ctrl.reload">reload</em></div>
              <div><span>H</span><em data-i18n="ctrl.hack">hold to hack node</em></div>
              <div><span>V / ESC</span><em data-i18n="ctrl.view">camera / pause</em></div>
            </div>
            <div class="footnote" data-i18n="footnote">Built with three-player-controller & LinearAbiltyCastingThreeJS · procedural city, characters & vehicles · no stock packs</div>
          </div>
          <div class="start-side">
            <div class="brief-card">
              <div class="brief-kicker">MISSION BRIEF</div>
              <h3 data-i18n="brief.title">Six nodes. One coastline.</h3>
              <p data-i18n-html="brief.body">Patrol drones still sweep the streets. Find the access terminal in each plaza and hold <b>H</b> to hack it. Drones will jam you — knock them offline with Pulse Wave, Static Field, and Ion Blade.</p>
              <ul>
                <li><em>01</em> <span data-i18n-html="brief.1">Capture <b>6</b> access nodes</span></li>
                <li><em>02</em> <span data-i18n="brief.2">Collect scattered neon chips</span></li>
                <li><em>03</em> <span data-i18n="brief.3">Clear all six nodes without going dark</span></li>
              </ul>
              <div class="brief-foot" data-i18n-html="brief.tip">TIP · Press <b>E</b> to jack a roadside coupe — much faster than sprinting.</div>
            </div>
            <div class="start-quote">“The city doesn't sleep. It just changes color.”</div>
          </div>
        </div>
        <div class="screen-corner tl"></div><div class="screen-corner tr"></div>
        <div class="screen-corner bl"></div><div class="screen-corner br"></div>
        <div class="start-footer"><span>NEON VICE / BUILD 1.0</span><span>OCEAN DRIVE · NEON DISTRICT</span><span>EST. 1987</span></div>
      </div>

      <div id="screen-pause" class="screen pause hidden">
        <div class="panel pause-panel">
          <div class="panel-kicker">SYSTEM HALT</div>
          <h2 data-i18n="pause.title">Paused</h2>
          <p class="panel-sub" data-i18n="pause.sub">The city is still waiting.</p>
          <div class="pause-stats">
            <div><span data-i18n="pause.hacked">Captured</span><b id="pause-hacked">0 / 6</b></div>
            <div><span data-i18n="pause.score">Score</span><b id="pause-score">0</b></div>
            <div><span data-i18n="pause.time">Time</span><b id="pause-time">00:00</b></div>
          </div>
          <div class="panel-actions">
            <button id="btn-resume" class="btn-primary"><span class="btn-label" data-i18n="btn.resume">Continue</span><span data-i18n="btn.resume.sub">RESUME</span></button>
            <button id="btn-restart" class="btn-ghost" data-i18n="btn.restart">Restart</button>
            <button id="btn-mute" class="btn-ghost">Sound: On</button>
            <button id="btn-lang-pause" class="btn-ghost btn-lang" type="button">中文</button>
            <button id="btn-quit" class="btn-ghost" data-i18n="btn.quit">Back to Title</button>
          </div>
          <div class="pause-controls" data-i18n="pause.controls">WASD move · SHIFT sprint · SPACE jump · C crouch · E vehicle · Q / R / F abilities · LMB cast · H hack</div>
        </div>
      </div>

      <div id="screen-win" class="screen win hidden">
        <div class="panel win-panel">
          <div class="panel-kicker">CITY SECURED</div>
          <h2 data-i18n-html="win.title">Six nodes.<br><span>Link cut.</span></h2>
          <p class="panel-sub" data-i18n="win.sub">Patrol net offline. The coastline is yours.</p>
          <div class="win-rank"><span id="win-rank">S</span><small>RANK</small></div>
          <div class="win-stats">
            <div><span data-i18n="win.time">Time</span><b id="win-time">00:00</b></div>
            <div><span data-i18n="win.score">Score</span><b id="win-score">0</b></div>
            <div><span data-i18n="win.chips">Chips</span><b id="win-chips">0 / 16</b></div>
            <div><span data-i18n="win.drones">Drones down</span><b id="win-drones">0</b></div>
          </div>
          <div class="win-conditions">
            <div class="win-cond-head" data-i18n="win.sHead">S conditions · breakdown</div>
            <div id="win-condition-rows"></div>
          </div>
          <div class="panel-actions">
            <button id="btn-roam" class="btn-primary"><span class="btn-label" data-i18n="btn.roam">Free Roam</span><span data-i18n="btn.roam.sub">FREE ROAM</span></button>
            <button id="btn-again" class="btn-ghost" data-i18n="btn.again">Play Again</button>
          </div>
        </div>
      </div>

      <div id="loading" class="screen loading">
        <div class="load-title">NEON VICE</div>
        <div class="load-bar"><div id="load-fill"></div></div>
        <div class="load-text" id="load-text">Lighting the coastline…</div>
      </div>

      <div id="death-screen">
        <div class="death-noise"></div>
        <div class="death-title">SIGNAL LOST</div>
        <div class="death-sub" data-i18n="death.sub">Coastline signal lost · resyncing…</div>
      </div>
    `;

    this.hud = this.root.querySelector('#hud');
    this.minimap = this.root.querySelector('#minimap');
    this.mctx = this.minimap.getContext('2d');
    this.toasts = this.root.querySelector('#toasts');
    this.empStatus = this.root.querySelector('#emp-status');
    this.empRadius = this.root.querySelector('#emp-radius');
    this.empTimer = this.root.querySelector('#emp-timer');
    this.empAffected = this.root.querySelector('#emp-affected');
    this.waypoint = this.root.querySelector('#waypoint');
    this.wpName = this.root.querySelector('#wp-name');
    this.wpSec = this.root.querySelector('#wp-sec');
    this.wpDist = this.root.querySelector('#wp-dist');
    this.shieldFill = this.root.querySelector('#shield-fill');
    this.energyFill = this.root.querySelector('#energy-fill');
    this.shieldNum = this.root.querySelector('#shield-num');
    this.energyNum = this.root.querySelector('#energy-num');
    this.gunHud = this.root.querySelector('#gun-hud');
    this.gunAmmo = this.root.querySelector('#gun-ammo');
    this.gunState = this.root.querySelector('#gun-state');
    this.objCount = this.root.querySelector('#obj-count');
    this.objDistrict = this.root.querySelector('#obj-district');
    this.objObjective = this.root.querySelector('#mission-objective');
    this.moveState = this.root.querySelector('#move-state');
    this.rankLine = this.root.querySelector('#rank-line');
    this.winConditions = this.root.querySelector('#win-condition-rows');
    this.statTime = this.root.querySelector('#stat-time');
    this.statScore = this.root.querySelector('#stat-score');
    this.statChips = this.root.querySelector('#stat-chips');
    this.chipBonus = this.root.querySelector('#chip-bonus');
    this.interaction = this.root.querySelector('#interaction');
    this.interactionTitle = this.root.querySelector('#interaction-title');
    this.interactionSub = this.root.querySelector('#interaction-sub');
    this.interactionFill = this.root.querySelector('#interaction-fill');
    this.interactionKey = this.root.querySelector('#interaction-key');
    this.driverPanel = this.root.querySelector('#driver-panel');
    this.speedNum = this.root.querySelector('#speed-num');
    this.speedFill = this.root.querySelector('#speed-fill');
    this.abilitiesEl = this.root.querySelector('#abilities');
    this.crosshair = this.root.querySelector('#crosshair');
    this.combo = this.root.querySelector('#combo');
    this.comboX = this.root.querySelector('.combo-x');
    this.comboFill = this.root.querySelector('#combo-fill');
    this.criticalVignette = this.root.querySelector('#critical-vignette');
    this.damageFlash = this.root.querySelector('#damage-flash');
    this.damageArc = this.root.querySelector('#damage-arc');
    this.droneThreat = this.root.querySelector('#drone-threat');
    this.threatText = this.root.querySelector('#threat-text');
    this.castFlash = this.root.querySelector('#cast-flash');
    this.controlsTip = this.root.querySelector('#controls-tip');
    this.muteButtons = [this.root.querySelector('#btn-mute'), this.root.querySelector('#btn-mute-start')];
    this.langButtons = [
      this.root.querySelector('#btn-lang-start'),
      this.root.querySelector('#btn-lang-pause'),
    ];

    // ability cards
    this.abilityCards = {};
    for (const a of [
      { id: 'pulse', key: 'Q', color: '#2ce7ff' },
      { id: 'field', key: 'R', color: '#a66bff' },
      { id: 'lance', key: 'F', color: '#ff3f9e' },
    ]) {
      const el = document.createElement('div');
      el.className = 'ability';
      el.dataset.id = a.id;
      el.style.setProperty('--accent', a.color);
      el.innerHTML = `
        <div class="ability-icon">${a.key}</div>
        <div class="ability-body"><div class="ability-name"></div><div class="ability-en"></div></div>
        <div class="ability-cd"><div class="ability-cd-fill"></div><span class="ability-cd-text"></span></div>
      `;
      this.abilitiesEl.appendChild(el);
      this.abilityCards[a.id] = {
        el,
        nameEl: el.querySelector('.ability-name'),
        enEl: el.querySelector('.ability-en'),
        cdFill: el.querySelector('.ability-cd-fill'),
        cdText: el.querySelector('.ability-cd-text'),
      };
    }

    this.bindButtons();
    this.screenStart = this.root.querySelector('#screen-start');
    this.screenPause = this.root.querySelector('#screen-pause');
    this.screenWin = this.root.querySelector('#screen-win');
    this.loading = this.root.querySelector('#loading');
    this.deathScreen = this.root.querySelector('#death-screen');
    this.loadFill = this.root.querySelector('#load-fill');
    this.loadText = this.root.querySelector('#load-text');
    this.bestEl = this.root.querySelector('#best-record');
    this.refreshLanguage();
  }

  bindButtons() {
    const click = (id, fn) => this.root.querySelector(id)?.addEventListener('click', (e) => {
      e.stopPropagation();
      fn?.(e);
    });
    click('#btn-start', () => this.callbacks.onStart?.());
    click('#btn-resume', () => this.callbacks.onResume?.());
    click('#btn-restart', () => this.callbacks.onRestart?.());
    click('#btn-again', () => this.callbacks.onRestart?.());
    click('#btn-roam', () => this.callbacks.onFreeRoam?.());
    click('#btn-quit', () => this.callbacks.onQuit?.());
    click('#btn-mute', () => this.callbacks.onToggleMute?.());
    click('#btn-mute-start', () => this.callbacks.onToggleMute?.());
    const switchLang = () => {
      toggleLang();
      this.callbacks.onToggleLang?.(getLang());
    };
    click('#btn-lang-start', switchLang);
    click('#btn-lang-pause', switchLang);
  }

  refreshLanguage() {
    applyStatic(this.root);
    for (const [id, card] of Object.entries(this.abilityCards)) {
      if (card.nameEl) card.nameEl.textContent = t(`ability.${id}`);
      if (card.enEl) card.enEl.textContent = t(`ability.${id}.en`);
    }
    this.langButtons.forEach((b) => {
      if (b) b.textContent = t('btn.lang');
    });
    this.setMuteLabel(this.muted);
    this.renderBestRecord(this.lastBest);
    if (this.lastWinState && !this.screenWin?.classList.contains('hidden')) {
      this.renderWinConditions(this.lastWinState);
    }
    document.documentElement.lang = getLang() === 'zh' ? 'zh-CN' : 'en';
  }

  renderBestRecord(best) {
    if (!this.bestEl) return;
    if (!best) {
      this.bestEl.textContent = t('best.none');
      return;
    }
    this.bestEl.textContent = t('best.record', {
      rank: best.rank || '—',
      time: fmtTime(best.time ?? 0),
      chips: best.chips ?? 0,
      total: best.totalChips ?? 16,
      hacked: best.hacked ?? 6,
    });
  }

  renderWinConditions(state) {
    if (!this.winConditions || !state) return;
    const labels = {
      time: t('win.cond.time'),
      chips: t('win.cond.chips'),
      deaths: t('win.cond.deaths'),
    };
    const rows = Object.entries(state.conditions || {});
    this.winConditions.innerHTML = rows.map(([key, c]) => {
      const value = c.display || `${c.value} / ${c.target}`;
      return `<div class="win-cond"><span class="win-cond-name">${labels[key] || key}</span><b>${value}</b><em class="${c.met ? 'ok' : 'missing'}">${c.met ? t('win.met') : t('win.miss')}</em></div>`;
    }).join('');
  }

  setLoadProgress(pct, text) {
    if (this.loadFill) this.loadFill.style.width = `${Math.round(pct * 100)}%`;
    if (text) this.loadText.textContent = text;
  }

  finishLoading() {
    this.loading?.classList.add('hidden');
  }

  showTitle(best) {
    this.lastBest = best || null;
    this.screenStart?.classList.remove('hidden');
    this.screenPause?.classList.add('hidden');
    this.screenWin?.classList.add('hidden');
    this.hud?.classList.add('hidden');
    this.renderBestRecord(this.lastBest);
  }

  showPlaying() {
    this.screenStart?.classList.add('hidden');
    this.screenPause?.classList.add('hidden');
    this.screenWin?.classList.add('hidden');
    this.loading?.classList.add('hidden');
    this.hud?.classList.remove('hidden');
  }

  showPaused(state) {
    this.screenPause?.classList.remove('hidden');
    this.root.querySelector('#pause-hacked').textContent = `${state.hacked} / 6`;
    this.root.querySelector('#pause-score').textContent = fmtScore(state.score);
    this.root.querySelector('#pause-time').textContent = fmtTime(state.time);
  }

  hidePaused() {
    this.screenPause?.classList.add('hidden');
  }

  showWin(state) {
    this.lastWinState = state;
    this.screenWin?.classList.remove('hidden');
    this.hud?.classList.add('hidden');
    this.root.querySelector('#win-rank').textContent = state.rank;
    this.root.querySelector('#win-time').textContent = fmtTime(state.time);
    this.root.querySelector('#win-score').textContent = fmtScore(state.score);
    this.root.querySelector('#win-chips').textContent = `${state.chips} / ${state.totalChips}`;
    this.root.querySelector('#win-drones').textContent = String(state.drones);
    this.renderWinConditions(state);
  }

  hideWin() {
    this.screenWin?.classList.add('hidden');
    this.hud?.classList.remove('hidden');
  }

  setMuteLabel(muted) {
    this.muted = !!muted;
    this.muteButtons.forEach((b) => {
      if (b) b.textContent = muted ? t('btn.soundOff') : t('btn.soundOn');
    });
  }

  setDeath(on) {
    this.deathScreen?.classList.toggle('show', on);
  }

  toast(text, kind = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = text;
    this.toasts.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => {
      el.classList.remove('in');
      setTimeout(() => el.remove(), 500);
    }, 3000);
  }

  damage(angle = 0) {
    const a = Number.isFinite(angle) ? Math.max(-180, Math.min(180, angle)) : 0;
    this.damageArc.style.setProperty('--damage-angle', `${a.toFixed(1)}deg`);
    this.damageArc.classList.remove('hit');
    void this.damageArc.offsetWidth;
    this.damageArc.classList.add('hit');

    // The full-screen wash stays low-key; the directional arc is the readable cue.
    this.damageFlash.classList.remove('hit');
    void this.damageFlash.offsetWidth;
    this.damageFlash.classList.add('hit');
  }

  flashCast() {
    this.castFlash.classList.remove('flash');
    void this.castFlash.offsetWidth;
    this.castFlash.classList.add('flash');
  }

  previewMinimap(world) {
    const c = this.minimap;
    const size = c.width;
    const g = this.mctx;
    const scale = size / 620;
    const toMap = (x, z) => [size / 2 + x * scale, size / 2 + z * scale];
    g.clearRect(0, 0, size, size);
    g.fillStyle = '#0a0712';
    g.fillRect(0, 0, size, size);

    // blocks
    const ROADS = [-240, -120, 0, 120, 240];
    g.fillStyle = '#211a2f';
    for (let i = 0; i < ROADS.length - 1; i++) {
      for (let j = 0; j < ROADS.length - 1; j++) {
        const x0 = ROADS[i] + 10, x1 = ROADS[i + 1] - 10;
        const z0 = ROADS[j] + 10, z1 = ROADS[j + 1] - 10;
        const [a, b] = toMap(x0, z0);
        const [c2, d2] = toMap(x1, z1);
        g.fillRect(a, b, c2 - a, d2 - b);
      }
    }
    // roads glow lines
    g.strokeStyle = 'rgba(44,231,255,0.22)';
    g.lineWidth = 2;
    for (const r of ROADS) {
      const [x] = toMap(r, 0);
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, size); g.stroke();
      const [, z] = toMap(0, r);
      g.beginPath(); g.moveTo(0, z); g.lineTo(size, z); g.stroke();
    }
    // ocean
    const [ox] = toMap(-300, 0);
    const grad = g.createLinearGradient(ox, 0, ox - 44, 0);
    grad.addColorStop(0, 'rgba(80,40,110,0.55)');
    grad.addColorStop(1, 'rgba(10,8,20,0)');
    g.fillStyle = grad;
    g.fillRect(ox - 44, 0, 44, size);

    this.minimapBase = g.getImageData(0, 0, size, size);
  }

  update(state) {
    const { player, abilities, terminals, chips, drones, score, elapsed, camera } = state;
    this.statTime.textContent = fmtTime(elapsed);
    this.statScore.textContent = fmtScore(score);
    this.statChips.textContent = `${chips.collected} / ${chips.total}`;
    if (this.chipBonus) {
      const bonus = Number.isFinite(chips.bonus) ? chips.bonus : 0;
      this.chipBonus.textContent = t('chip.bonus', { s: bonus.toFixed(1) });
      this.chipBonus.classList.toggle('hidden', bonus <= 0);
    }
    this.objCount.textContent = String(terminals.hacked);
    this.objDistrict.textContent = terminals.nearestName || t('nodes.done');
    if (this.objObjective && state.objective) {
      this.objObjective.textContent = `▸ ${state.objective.text}`;
      this.objObjective.dataset.tone = state.objective.tone || 'lead';
    }
    if (this.moveState) {
      const move = player.moveState || 'idle';
      this.moveState.textContent = t(`move.${move}`) || t('move.idle');
      this.moveState.dataset.state = move;
    }
    if (this.rankLine && state.rank) {
      this.rankLine.textContent = state.rank.text;
      this.rankLine.className = `rank-line ${state.rank.tone || 'lead'}`;
    }

    this.shieldFill.style.width = `${Math.max(0, Math.min(100, player.shield))}%`;
    this.shieldNum.textContent = Math.round(player.shield);
    this.energyFill.style.width = `${Math.max(0, Math.min(100, abilities.energy))}%`;
    this.energyNum.textContent = Math.round(abilities.energy);
    this.shieldFill.classList.toggle('low', player.shield < 35);
    this.criticalVignette.classList.toggle('show', player.shield < 35 && !player.dead);

    const threat = state.threat;
    if (threat && this.droneThreat) {
      const show = !!threat.visible;
      this.droneThreat.classList.toggle('show', show);
      this.droneThreat.classList.toggle('jammed', !!threat.jammed);
      if (show) {
        const count = Math.max(0, Number(threat.count) || 0);
        let text = count > 0 ? t('threat.lock', { n: count }) : t('threat.jam');
        if (count > 0 && threat.jammed) text = t('threat.lockAndJam', { n: count });
        this.threatText.textContent = text;
      }
    }

    const gun = state.gun;
    if (gun && this.gunHud) {
      const show = gun.owned && !player.driving;
      this.gunHud.classList.toggle('hidden', !show);
      this.gunAmmo.textContent = String(gun.ammo);
      const stateLabel = gun.reloading > 0 ? 'RELOAD' : gun.ammo > 0 ? 'READY' : 'EMPTY';
      this.gunState.textContent = stateLabel;
      this.gunHud.classList.toggle('reloading', gun.reloading > 0);
      this.gunHud.classList.toggle('empty', gun.ammo <= 0 && gun.reloading <= 0);
    }

    const combo = player.combo || 0;
    this.combo.classList.toggle('show', combo > 1);
    if (combo > 1) {
      this.comboX.textContent = `×${combo}`;
      this.comboFill.style.width = `${Math.max(0, Math.min(1, player.comboRatio || 0)) * 100}%`;
    }

    const emp = state.emp;
    if (emp && emp.timer > 0) {
      this.empStatus.classList.remove('hidden');
      this.empRadius.textContent = `${Math.round(emp.radius || 10)}m`;
      this.empTimer.textContent = `${Math.max(0, emp.timer).toFixed(1)}s`;
      this.empAffected.textContent = t('emp.offline', { n: emp.affected || 0 });
    } else {
      this.empStatus.classList.add('hidden');
    }

    for (const [id, card] of Object.entries(this.abilityCards)) {
      const a = abilities.abilities[id];
      const cd = abilities.cooldowns[id];
      const ratio = cd > 0 ? cd / a.cooldown : 0;
      card.cdFill.style.height = `${Math.min(100, ratio * 100)}%`;
      card.cdText.textContent = cd > 0.05 ? cd.toFixed(1) : '';
      card.el.classList.toggle('active', abilities.armed === id);
      card.el.classList.toggle('ready', cd <= 0 && abilities.energy >= a.cost);
      card.el.classList.toggle('no-energy', cd <= 0 && abilities.energy < a.cost);
    }
    this.crosshair.classList.toggle('aiming', !!abilities.armed);
    this.crosshair.classList.toggle('invalid', !!abilities.armed && !abilities.valid);

    this.driverPanel.classList.toggle('hidden', !player.driving);
    if (player.driving) {
      const kmh = Math.abs(player.speedKmh);
      this.speedNum.textContent = Math.round(kmh);
      this.speedFill.style.width = `${Math.min(100, kmh / 1.6)}%`;
    }

    // interaction prompt
    if (state.interaction) {
      this.interaction.classList.remove('hidden');
      const rawState = state.interaction.state || 'IDLE';
      this.interaction.dataset.state = rawState === 'JAMMED' ? 'blocked' : rawState.toLowerCase();
      this.interactionTitle.textContent = state.interaction.title;
      this.interactionSub.textContent = state.interaction.sub || '';
      this.interactionFill.style.width = `${(state.interaction.progress || 0) * 100}%`;
      this.interactionKey.textContent = state.interaction.key || 'H';
      this.interactionKey.classList.toggle('pulse', rawState === 'CHANNEL');
    } else if (player.driving) {
      this.interaction.classList.add('hidden');
    } else {
      this.interaction.classList.add('hidden');
    }

    // waypoint projection
    if (state.waypoint) {
      this.waypoint.classList.remove('hidden');
      this.wpName.textContent = state.waypoint.name;
      this.wpSec.textContent = state.waypoint.secLabel
        ? `${state.waypoint.secLabel} · ${Number(state.waypoint.hack).toFixed(1)}s`
        : '';
      const dist = Math.round(state.waypoint.distance);
      this.wpDist.textContent = `${dist}m`;
      const v = this.tmp.copy(state.waypoint.position).add(new THREE.Vector3(0, 13, 0));
      v.project(camera);
      let x = (v.x * 0.5 + 0.5) * window.innerWidth;
      let y = (-v.y * 0.5 + 0.5) * window.innerHeight;
      const behind = v.z > 1;
      if (behind) { x = window.innerWidth - x; y = window.innerHeight - y; }
      const margin = 80;
      const clampedX = Math.max(margin, Math.min(window.innerWidth - margin, x));
      const clampedY = Math.max(120, Math.min(window.innerHeight - 140, y));
      const edge = behind || clampedX !== x || clampedY !== y;
      this.waypoint.style.transform = `translate(${clampedX}px, ${clampedY}px) translate(-50%, -50%)`;
      this.waypoint.classList.toggle('edge', edge);
    } else {
      this.waypoint.classList.add('hidden');
    }

    // screen shake from casts
    if (abilities.shake > 0.01) {
      const s = abilities.shake * 14;
      this.hud.style.transform = `translate(${(Math.random() - 0.5) * s}px, ${(Math.random() - 0.5) * s}px)`;
    } else {
      this.hud.style.transform = 'translate(0,0)';
    }

    this.drawMinimap(state);
  }

  drawMinimap(state) {
    const g = this.mctx;
    const size = this.minimap.width;
    const scale = size / 620;
    const toMap = (x, z) => [size / 2 + x * scale, size / 2 + z * scale];

    if (this.minimapBase) g.putImageData(this.minimapBase, 0, 0);
    else g.clearRect(0, 0, size, size);

    // chips (only nearby)
    for (const chip of state.chips.items) {
      if (chip.collected) continue;
      const [x, y] = toMap(chip.position.x, chip.position.z);
      if (x < 0 || y < 0 || x > size || y > size) continue;
      g.fillStyle = 'rgba(90,247,255,0.9)';
      g.beginPath(); g.arc(x, y, 2.5, 0, Math.PI * 2); g.fill();
    }

    // vehicles
    for (const v of state.vehicles) {
      const [x, y] = toMap(v.position.x, v.position.z);
      if (x < 0 || y < 0 || x > size || y > size) continue;
      g.fillStyle = 'rgba(255,180,92,0.9)';
      g.fillRect(x - 2.5, y - 2.5, 5, 5);
    }

    // terminals
    for (const t of state.terminals.list) {
      const [x, y] = toMap(t.position.x, t.position.z);
      const col = t.hacked ? '#5affd0' : `#${new THREE.Color(t.color).getHexString()}`;
      g.fillStyle = col;
      g.save();
      g.translate(x, y);
      g.rotate(Math.PI / 4);
      g.fillRect(-5, -5, 10, 10);
      g.restore();
      if (!t.hacked) {
        g.strokeStyle = col;
        g.globalAlpha = 0.5;
        g.beginPath(); g.arc(x, y, 8.5, 0, Math.PI * 2); g.stroke();
        g.globalAlpha = 1;
      }
    }

    // nearby drones
    for (const d of state.drones) {
      if (d.state === 'disabled') continue;
      const [x, y] = toMap(d.position.x, d.position.z);
      if (Math.hypot(d.position.x - state.player.x, d.position.z - state.player.z) > 90) continue;
      g.fillStyle = 'rgba(255,63,94,0.9)';
      g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
    }

    // player arrow + view cone
    const [px, py] = toMap(state.player.x, state.player.z);
    const angle = state.player.heading || 0;
    g.save();
    g.translate(px, py);
    g.rotate(-angle);
    // view cone
    g.fillStyle = 'rgba(44,231,255,0.12)';
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 42, -Math.PI / 2 - 0.35, -Math.PI / 2 + 0.35);
    g.fill();
    g.fillStyle = '#f4f1ff';
    g.beginPath();
    g.moveTo(0, -9);
    g.lineTo(6, 7);
    g.lineTo(0, 4);
    g.lineTo(-6, 7);
    g.closePath();
    g.fill();
    g.restore();

    // circular mask is done with CSS border-radius.
  }
}

export { fmtTime, fmtScore };
