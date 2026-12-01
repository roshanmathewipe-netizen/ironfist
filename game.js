(() => {
  'use strict';

  // --- Configuration & Fighter Profiles ---
  const CANVAS_W = 1100;
  const CANVAS_H = 540;
  const RING_LEFT = 155;
  const RING_RIGHT = 945;
  const FLOOR_Y = 438;
  const ROUND_DURATION = 90;
  const MAX_ROUNDS = 3;
  const CEREMONY_DURATION = 4.8;

  const PUNCH_SPECS = {
    jab: {
      name: 'JAB',
      windup: 0.11,
      active: 0.10,
      recover: 0.14,
      damage: 7,
      chip: 1.5,
      staminaCost: 8,
      range: 148,
      knockback: 18,
      specialGain: 10,
      headHeight: -102,
      guardBreak: false
    },
    cross: {
      name: 'CROSS',
      windup: 0.19,
      active: 0.12,
      recover: 0.22,
      damage: 13,
      chip: 3,
      staminaCost: 14,
      range: 162,
      knockback: 34,
      specialGain: 15,
      headHeight: -98,
      guardBreak: false
    },
    uppercut: {
      name: 'UPPERCUT',
      windup: 0.28,
      active: 0.13,
      recover: 0.30,
      damage: 20,
      chip: 6,
      staminaCost: 22,
      range: 142,
      knockback: 46,
      specialGain: 22,
      headHeight: -112,
      guardBreak: true
    },
    special: {
      name: 'KO HAYMAKER',
      windup: 0.30,
      active: 0.15,
      recover: 0.34,
      damage: 32,
      chip: 12,
      staminaCost: 0,
      range: 175,
      knockback: 78,
      specialGain: 0,
      headHeight: -104,
      guardBreak: true
    }
  };

  const OPPONENTS = {
    ricky: {
      id: 'ricky',
      name: 'RICKY FLASH',
      skin: '#d99b78',
      hair: '#1f2937',
      trunks: '#ef4444',
      trim: '#fef08a',
      gloves: '#dc2626',
      speed: 250,
      powerMult: 0.85,
      maxHp: 95,
      aiReaction: 0.36,
      aiAggression: 0.56,
      aiGuardRate: 0.32,
      aiDodgeRate: 0.16
    },
    toro: {
      id: 'toro',
      name: 'EL TORO',
      skin: '#b87654',
      hair: '#111827',
      trunks: '#991b1b',
      trim: '#f5b700',
      gloves: '#b91c1c',
      speed: 205,
      powerMult: 1.22,
      maxHp: 120,
      aiReaction: 0.30,
      aiAggression: 0.68,
      aiGuardRate: 0.45,
      aiDodgeRate: 0.12
    },
    phantom: {
      id: 'phantom',
      name: 'THE PHANTOM',
      skin: '#e7be9f',
      hair: '#e2e8f0',
      trunks: '#312e81',
      trim: '#38bdf8',
      gloves: '#7c3aed',
      speed: 280,
      powerMult: 1.12,
      maxHp: 110,
      aiReaction: 0.18,
      aiAggression: 0.72,
      aiGuardRate: 0.56,
      aiDodgeRate: 0.36
    }
  };

  const PLAYER_STYLE = {
    name: 'KID DYNAMO',
    skin: '#c98c68',
    hair: '#0f172a',
    trunks: '#1d4ed8',
    trim: '#f5b700',
    gloves: '#2563eb',
    speed: 260,
    powerMult: 1.0,
    maxHp: 100
  };

  const P2_VERSUS_STYLE = {
    name: 'RED VIPER',
    skin: '#c6865c',
    hair: '#18181b',
    trunks: '#b91c1c',
    trim: '#ffffff',
    gloves: '#ef4444',
    speed: 260,
    powerMult: 1.0,
    maxHp: 100
  };

  // --- Load Extracted Head Cutout PNGs ---
  const headImages = {
    p1: loadHeadImage('assets/p1-head.png'),
    p2: loadHeadImage('assets/p2-head.png')
  };

  function loadHeadImage(src) {
    const img = new Image();
    img.loaded = false;
    img.onload = () => {
      img.loaded = true;
    };
    img.src = src;
    return img;
  }

  // --- Enhanced Web Audio Sound Effects ---
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playBell(rings = 1) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      for (let i = 0; i < rings; i++) {
        const start = ctx.currentTime + i * 0.24;
        [880, 1318, 1760, 2637].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.15 / (idx + 1), start);
          gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.25);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 1.3);
        });
      }
    }

    playGloveTouch() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.09);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    }

    playWhoosh(heavy = false) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const dur = heavy ? 0.14 : 0.085;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(heavy ? 680 : 1080, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(heavy ? 210 : 340, ctx.currentTime + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(heavy ? 0.2 : 0.13, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
    }

    playDodge() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.11);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    playImpact(heavy = false, blocked = false, isSpecial = false) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      // Low body/chin thump
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = blocked ? 'triangle' : 'sine';
      const startFreq = blocked ? 130 : isSpecial ? 195 : heavy ? 175 : 230;
      const endFreq = blocked ? 52 : isSpecial ? 32 : 42;
      const dur = isSpecial ? 0.28 : heavy ? 0.19 : 0.11;

      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

      gain.gain.setValueAtTime(blocked ? 0.18 : isSpecial ? 0.44 : heavy ? 0.34 : 0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.02);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.03);

      // Leather snap / crack noise layer on clean hits
      if (!blocked) {
        const snapDur = heavy ? 0.09 : 0.05;
        const buf = ctx.createBuffer(1, ctx.sampleRate * snapDur, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(900, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(heavy ? 0.26 : 0.15, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + snapDur);
        noise.connect(filter);
        filter.connect(ng);
        ng.connect(ctx.destination);
        noise.start(now);
      }
    }

    playCounterChime() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [660, 990].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.045);
        gain.gain.setValueAtTime(0.11, now + i * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.045);
        osc.stop(now + i * 0.045 + 0.19);
      });
    }

    playRefCount(count) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340 + count * 22, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    playCrowdRoar(duration = 0.95) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const env = Math.sin((i / data.length) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(760, ctx.currentTime);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.002, ctx.currentTime + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
    }

    playChampionFanfare() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const start = ctx.currentTime + idx * 0.14;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1600, start);
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.09, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + (idx === 3 ? 0.9 : 0.25));
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + (idx === 3 ? 0.95 : 0.28));
      });
      this.playCrowdRoar(1.8);
    }
  }

  // --- Synthesized Championship Arena BGM ---
  class BgmSynth {
    constructor(soundFx) {
      this.sfx = soundFx;
      this.enabled = true;
      this.playing = false;
      this.timerId = null;
      this.step = 0;
      this.nextNoteTime = 0;
      this.stepDuration = 60 / 132 / 4; // 132 BPM 16th notes
      this.bassRoots = [55.0, 43.65, 49.0, 41.2]; // A1, F1, G1, E1
      this.leadNotes = [
        440, 0, 523.25, 0, 587.33, 0, 523.25, 493.88,
        440, 0, 392.0, 0, 440, 523.25, 659.25, 0,
        587.33, 0, 523.25, 0, 493.88, 0, 440, 392.0,
        329.63, 0, 392.0, 0, 440, 0, 493.88, 0
      ];
    }

    unlockAndStart() {
      if (!this.enabled || this.playing) return;
      const ctx = this.ensureAudioCtx();
      if (!ctx) return;
      this.playing = true;
      this.step = 0;
      this.nextNoteTime = ctx.currentTime + 0.05;
      this.timerId = window.setInterval(() => this.scheduler(), 75);
    }

    stop() {
      this.playing = false;
      if (this.timerId !== null) {
        clearInterval(this.timerId);
        this.timerId = null;
      }
    }

    setEnabled(val) {
      this.enabled = val;
      if (val) {
        this.unlockAndStart();
      } else {
        this.stop();
      }
    }

    ensureAudioCtx() {
      if (!this.sfx.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.sfx.ctx = new AudioCtx();
      }
      if (this.sfx.ctx.state === 'suspended') {
        this.sfx.ctx.resume().catch(() => {});
      }
      return this.sfx.ctx;
    }

    scheduler() {
      if (!this.enabled || !this.playing) return;
      const ctx = this.sfx.ctx;
      if (!ctx || ctx.state !== 'running') return;

      while (this.nextNoteTime < ctx.currentTime + 0.18) {
        this.scheduleStep(ctx, this.step, this.nextNoteTime);
        this.nextNoteTime += this.stepDuration;
        this.step = (this.step + 1) % 64;
      }
    }

    scheduleStep(ctx, step, t) {
      const stepInBar = step % 16;
      const bar = Math.floor(step / 16) % 4;
      const inFight = state.screen === 'fighting' || state.screen === 'knockdown' || state.screen === 'ceremony';
      const volScale = inFight ? 1.0 : 0.48;

      // Punchy Kick on 1, 2, 3, 4 (+ syncopated pickup on bar 3)
      if (stepInBar % 4 === 0 || (bar === 3 && stepInBar === 14)) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(118, t);
        osc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
        gain.gain.setValueAtTime(0.14 * volScale, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.13);
      }

      // Snare on beats 2 & 4 during active fight
      if (inFight && (stepInBar === 4 || stepInBar === 12)) {
        const dur = 0.08;
        const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1600, t);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.075, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start(t);
      }

      // Off-beat Hi-hat
      if (stepInBar % 2 === 1 && (inFight || stepInBar % 4 === 2)) {
        const dur = 0.03;
        const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
        }
        const hat = ctx.createBufferSource();
        hat.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(6500, t);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.028 * volScale, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        hat.connect(hp);
        hp.connect(gain);
        gain.connect(ctx.destination);
        hat.start(t);
      }

      // Driving Synth Bass on 8th notes
      if (stepInBar % 2 === 0) {
        const root = this.bassRoots[bar];
        const freq = stepInBar === 14 ? root * 1.5 : root;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(inFight ? 460 : 280, t);
        gain.gain.setValueAtTime(0.065 * volScale, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + this.stepDuration * 1.8);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + this.stepDuration * 1.85);
      }

      // Energetic Arena Lead Motif during Fight & Ceremony
      if (inFight && step % 2 === 0) {
        const leadFreq = this.leadNotes[(step / 2) % this.leadNotes.length];
        if (leadFreq > 0) {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(leadFreq, t);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(2200, t);
          gain.gain.setValueAtTime(0.042, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + this.stepDuration * 1.7);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + this.stepDuration * 1.75);
        }
      }
    }
  }

  // --- DOM Elements ---
  const canvas = document.getElementById('ring-canvas');
  const ctx = canvas.getContext('2d');

  const els = {
    hudWins: document.getElementById('hud-wins'),
    hudStreak: document.getElementById('hud-streak'),
    netPill: document.getElementById('net-pill'),
    hudPing: document.getElementById('hud-ping'),
    btnBgm: document.getElementById('btn-bgm'),
    bgmIcon: document.getElementById('bgm-icon'),
    btnSound: document.getElementById('btn-sound'),
    soundIcon: document.getElementById('sound-icon'),
    btnPause: document.getElementById('btn-pause'),
    p1Name: document.getElementById('p1-name'),
    p1Kd: document.getElementById('p1-kd'),
    p1Hp: document.getElementById('p1-hp'),
    p1HpTrail: document.getElementById('p1-hp-trail'),
    p1HpText: document.getElementById('p1-hp-text'),
    p1Stamina: document.getElementById('p1-stamina'),
    p1Special: document.getElementById('p1-special'),
    p2Name: document.getElementById('p2-name'),
    p2Kd: document.getElementById('p2-kd'),
    p2Hp: document.getElementById('p2-hp'),
    p2HpTrail: document.getElementById('p2-hp-trail'),
    p2HpText: document.getElementById('p2-hp-text'),
    p2Stamina: document.getElementById('p2-stamina'),
    p2Special: document.getElementById('p2-special'),
    roundLabel: document.getElementById('round-label'),
    roundTimer: document.getElementById('round-timer'),
    modeBadge: document.getElementById('mode-badge'),
    overlayMenu: document.getElementById('overlay-menu'),
    overlayStatus: document.getElementById('overlay-status'),
    opponentPicker: document.getElementById('opponent-picker'),
    onlineLobby: document.getElementById('online-lobby'),
    btnCreateRoom: document.getElementById('btn-create-room'),
    roomCodeBox: document.getElementById('room-code-box'),
    roomCodeDisplay: document.getElementById('room-code-display'),
    btnCopyCode: document.getElementById('btn-copy-code'),
    inputRoomCode: document.getElementById('input-room-code'),
    btnJoinRoom: document.getElementById('btn-join-room'),
    onlineStatusDot: document.getElementById('online-status-dot'),
    onlineStatusText: document.getElementById('online-status-text'),
    btnStartFight: document.getElementById('btn-start-fight'),
    statusKicker: document.getElementById('status-kicker'),
    statusTitle: document.getElementById('status-title'),
    statusSubtitle: document.getElementById('status-subtitle'),
    boutStats: document.getElementById('bout-stats'),
    statLanded: document.getElementById('stat-landed'),
    statCounters: document.getElementById('stat-counters'),
    statKds: document.getElementById('stat-kds'),
    statMethod: document.getElementById('stat-method'),
    btnStatusPrimary: document.getElementById('btn-status-primary'),
    btnStatusMenu: document.getElementById('btn-status-menu'),
    btnSpecialP1: document.getElementById('btn-special-p1'),
    p2ControlsHint: document.getElementById('p2-controls-hint'),
    controlsLabelMove: document.getElementById('controls-label-move'),
    controlsLabelStrike: document.getElementById('controls-label-strike'),
    ceremonySkipBar: document.getElementById('ceremony-skip-bar'),
    btnSkipCeremony: document.getElementById('btn-skip-ceremony')
  };

  // --- Persistent Score Tracking ---
  const storage = {
    get(key, fallback) {
      try {
        const val = localStorage.getItem(key);
        return val !== null ? Number(val) : fallback;
      } catch {
        return fallback;
      }
    },
    set(key, val) {
      try {
        localStorage.setItem(key, String(val));
      } catch {
        // Ignore storage errors
      }
    }
  };

  // --- Game State ---
  const sfx = new SoundFX();
  const bgm = new BgmSynth(sfx);

  const net = {
    role: null, // null | 'host' | 'guest'
    roomCode: '',
    connected: false,
    peer: null,
    conn: null,
    bc: null,
    pingMs: 0,
    syncAccum: 0,
    pingTimer: null,
    pendingFx: [],
    remoteInput: {
      left: false,
      right: false,
      block: false
    },
    lastSentInput: ''
  };

  const state = {
    screen: 'menu', // 'menu' | 'fighting' | 'knockdown' | 'paused' | 'round_end' | 'ceremony' | 'match_end'
    mode: 'ai',
    opponentId: 'ricky',
    round: 1,
    timer: ROUND_DURATION,
    wins: storage.get('ironRing_wins', 0),
    streak: storage.get('ironRing_streak', 0),
    shakeTimer: 0,
    shakeMagnitude: 0,
    ropeBounce: 0,
    lightPulse: 0,
    bannerText: '',
    bannerTimer: 0,
    kdCount: 0,
    kdTick: 0,
    kdTarget: null,
    kdRecoveryThreshold: 5,
    ceremony: {
      timer: 0,
      winner: null,
      loser: null,
      method: '',
      beltAttached: false,
      fanfarePlayed: false
    },
    referee: {
      x: CANVAS_W / 2,
      y: FLOOR_Y - 12,
      facing: 1,
      walkPhase: 0,
      armRaise: 0,
      holdingBelt: false
    },
    particles: [],
    confetti: [],
    callouts: [],
    cameraFlashes: [],
    crowd: createCrowd(),
    fighters: []
  };

  function createCrowd() {
    const heads = [];
    for (let i = 0; i < 66; i++) {
      heads.push({
        x: 26 + (i / 65) * (CANVAS_W - 52) + (Math.random() * 12 - 6),
        y: 232 + (i % 3) * 20 + Math.random() * 8,
        r: 12 + (i % 3) * 2,
        phase: Math.random() * Math.PI * 2,
        shade: 12 + (i % 4) * 4
      });
    }
    return heads;
  }

  function createFighter(slot, profile, x, facing) {
    return {
      slot,
      profile,
      headImg: slot === 0 ? headImages.p1 : headImages.p2,
      x,
      y: FLOOR_Y,
      vx: 0,
      facing,
      hp: profile.maxHp,
      maxHp: profile.maxHp,
      stamina: 100,
      special: 0,
      hasBelt: false,
      roundKnockdowns: 0,
      totalKnockdowns: 0,
      scorePoints: 0,
      stats: {
        thrown: 0,
        landed: 0,
        counters: 0
      },
      action: 'idle',
      actionTimer: 0,
      actionDuration: 0,
      currentPunch: null,
      punchHitRegistered: false,
      counterWindow: 0,
      bobPhase: slot === 0 ? 0 : Math.PI,
      flashTimer: 0,
      mashProgress: 0,
      ai: {
        thinkTimer: 0.25,
        desiredMove: 0,
        wantsBlock: false
      }
    };
  }

  // --- Input Tracking ---
  const keys = new Set();
  const virtualInput = {
    left: false,
    right: false,
    block: false
  };

  function isOnlineGuest() {
    return state.mode === 'online' && net.role === 'guest';
  }

  function isOnlineHost() {
    return state.mode === 'online' && net.role === 'host';
  }

  function getLocalFighter() {
    if (!state.fighters.length) return null;
    return isOnlineGuest() ? state.fighters[1] : state.fighters[0];
  }

  function setOnlineStatus(statusKind, text) {
    els.onlineStatusDot.className = 'status-dot';
    if (statusKind) els.onlineStatusDot.classList.add(`is-${statusKind}`);
    els.onlineStatusText.textContent = text;
  }

  function refreshStartButtonState() {
    if (state.mode !== 'online') {
      els.btnStartFight.disabled = false;
      els.btnStartFight.textContent = 'TOUCH GLOVES & FIGHT';
      return;
    }
    if (!net.connected) {
      els.btnStartFight.disabled = true;
      els.btnStartFight.textContent = net.role === 'host'
        ? 'WAITING FOR OPPONENT...'
        : 'CONNECT TO A ROOM FIRST';
    } else if (net.role === 'guest') {
      els.btnStartFight.disabled = true;
      els.btnStartFight.textContent = 'WAITING FOR HOST TO START...';
    } else {
      els.btnStartFight.disabled = false;
      els.btnStartFight.textContent = 'START ONLINE MATCH';
    }
  }

  function updateControlsLabels() {
    if (isOnlineGuest()) {
      els.controlsLabelMove.textContent = 'MOVEMENT & DEFENSE (YOU — RED CORNER)';
      els.controlsLabelStrike.textContent = 'STRIKES (YOU — RED CORNER)';
    } else {
      els.controlsLabelMove.textContent = 'MOVEMENT & DEFENSE (P1 — BLUE CORNER)';
      els.controlsLabelStrike.textContent = 'STRIKES (P1 — BLUE CORNER)';
    }
  }

  function disconnectOnline() {
    if (net.pingTimer) {
      clearInterval(net.pingTimer);
      net.pingTimer = null;
    }
    if (net.conn) {
      try { net.conn.close(); } catch {}
      net.conn = null;
    }
    if (net.peer) {
      try { net.peer.destroy(); } catch {}
      net.peer = null;
    }
    if (net.bc) {
      try { net.bc.close(); } catch {}
      net.bc = null;
    }
    net.role = null;
    net.connected = false;
    net.roomCode = '';
    net.pingMs = 0;
    net.remoteInput = { left: false, right: false, block: false };
    els.netPill.classList.add('is-hidden');
    els.roomCodeBox.classList.add('is-hidden');
    setOnlineStatus('', 'Select Create Room or Join Room to connect online.');
    refreshStartButtonState();
    updateControlsLabels();
  }

  function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 5; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  function sendNet(payload) {
    if (net.conn && net.conn.open) {
      try { net.conn.send(payload); } catch {}
    } else if (net.bc && net.connected) {
      try { net.bc.postMessage({ sender: net.role, payload }); } catch {}
    }
  }

  function onPeerConnected() {
    net.connected = true;
    els.netPill.classList.remove('is-hidden');
    els.hudPing.textContent = net.conn ? 'P2P' : 'TAB';
    setOnlineStatus(
      'connected',
      net.role === 'host'
        ? 'Opponent connected! Click START ONLINE MATCH.'
        : 'Connected to Host! Waiting for Host to start the match.'
    );
    refreshStartButtonState();
    updateControlsLabels();
    sfx.playGloveTouch();

    if (net.pingTimer) clearInterval(net.pingTimer);
    net.pingTimer = setInterval(() => {
      if (net.connected) {
        sendNet({ type: 'ping', t: performance.now() });
      }
    }, 2000);
  }

  function onPeerDisconnected(reason) {
    const wasInMatch = state.screen !== 'menu';
    disconnectOnline();
    setOnlineStatus('error', reason || 'Connection lost.');
    if (wasInMatch && state.mode === 'online') {
      openMenu();
      setOnlineStatus('error', reason || 'Opponent disconnected from the match.');
    }
  }

  function handleNetMessage(msg) {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'ping') {
      sendNet({ type: 'pong', t: msg.t });
      return;
    }
    if (msg.type === 'pong') {
      net.pingMs = Math.max(1, Math.round(performance.now() - msg.t));
      els.hudPing.textContent = `${net.pingMs} ms`;
      return;
    }

    // Host receives Guest inputs & commands
    if (isOnlineHost()) {
      const p2 = state.fighters[1];
      if (msg.type === 'input') {
        net.remoteInput.left = !!msg.left;
        net.remoteInput.right = !!msg.right;
        net.remoteInput.block = !!msg.block;
      } else if (msg.type === 'action' && p2) {
        triggerFighterAction(p2, msg.action);
      } else if (msg.type === 'cmd') {
        if (msg.cmd === 'skipCeremony') skipCeremony();
      }
      return;
    }

    // Guest receives Host match control, snapshots, and FX
    if (isOnlineGuest()) {
      if (msg.type === 'startMatch') {
        setupClientMatchState();
      } else if (msg.type === 'nextRound') {
        els.overlayStatus.classList.add('is-hidden');
        state.screen = 'fighting';
      } else if (msg.type === 'pause') {
        if (msg.paused) {
          state.screen = 'paused';
          showStatusOverlay({
            kicker: 'TIMEOUT',
            title: 'BOUT PAUSED',
            subtitle: 'Host paused the online match.',
            primaryLabel: 'WAITING FOR HOST',
            showStats: false
          });
          els.btnStatusPrimary.disabled = true;
        } else {
          els.btnStatusPrimary.disabled = false;
          state.screen = 'fighting';
          els.overlayStatus.classList.add('is-hidden');
        }
      } else if (msg.type === 'snapshot') {
        applyHostSnapshot(msg);
      } else if (msg.type === 'fx') {
        applyHostFx(msg.events || []);
      }
    }
  }

  function attachDataChannel(conn) {
    net.conn = conn;
    conn.on('open', onPeerConnected);
    conn.on('data', handleNetMessage);
    conn.on('close', () => onPeerDisconnected('Opponent disconnected.'));
    conn.on('error', () => onPeerDisconnected('Network connection error.'));
  }

  function setupBroadcastFallback(code, role) {
    if (typeof BroadcastChannel === 'undefined') {
      setOnlineStatus('error', 'PeerJS failed to connect and BroadcastChannel is unavailable.');
      return;
    }
    const bc = new BroadcastChannel(`ironring-room-${code}`);
    net.bc = bc;
    bc.onmessage = (ev) => {
      const data = ev.data;
      if (!data || data.sender === role) return;
      if (data.type === 'bc_join' && role === 'host') {
        bc.postMessage({ sender: 'host', type: 'bc_accept' });
        onPeerConnected();
      } else if (data.type === 'bc_accept' && role === 'guest') {
        onPeerConnected();
      } else if (data.payload) {
        handleNetMessage(data.payload);
      }
    };
    if (role === 'guest') {
      bc.postMessage({ sender: 'guest', type: 'bc_join' });
    }
  }

  function createOnlineRoom() {
    bgm.unlockAndStart();
    sfx.playGloveTouch();
    disconnectOnline();

    const code = generateRoomCode();
    net.role = 'host';
    net.roomCode = code;
    els.roomCodeDisplay.textContent = code;
    els.roomCodeBox.classList.remove('is-hidden');
    refreshStartButtonState();

    if (typeof window.Peer !== 'undefined') {
      setOnlineStatus('waiting', `Creating room ${code}...`);
      const peer = new window.Peer(`ironring-${code}`, { debug: 0 });
      net.peer = peer;
      peer.on('open', () => {
        setOnlineStatus('waiting', `Room ${code} live! Share this code with your friend.`);
      });
      peer.on('connection', (conn) => {
        if (net.conn) {
          conn.close();
          return;
        }
        attachDataChannel(conn);
      });
      peer.on('error', (err) => {
        setOnlineStatus('error', `PeerJS error (${err.type || 'network'}). Falling back to local tab channel.`);
        setupBroadcastFallback(code, 'host');
      });
    } else {
      setOnlineStatus('waiting', `Room ${code} ready (Local Tab Channel fallback).`);
      setupBroadcastFallback(code, 'host');
    }
  }

  function joinOnlineRoom() {
    bgm.unlockAndStart();
    sfx.playGloveTouch();
    const raw = (els.inputRoomCode.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (raw.length < 4) {
      setOnlineStatus('error', 'Please enter a valid room code.');
      return;
    }

    disconnectOnline();
    net.role = 'guest';
    net.roomCode = raw;
    refreshStartButtonState();
    updateControlsLabels();

    if (typeof window.Peer !== 'undefined') {
      setOnlineStatus('waiting', `Connecting to room ${raw}...`);
      const peer = new window.Peer({ debug: 0 });
      net.peer = peer;
      peer.on('open', () => {
        const conn = peer.connect(`ironring-${raw}`, { reliable: false });
        attachDataChannel(conn);
      });
      peer.on('error', (err) => {
        setOnlineStatus('error', `Could not reach room ${raw} (${err.type || 'network'}). Trying local tab channel...`);
        setupBroadcastFallback(raw, 'guest');
      });
    } else {
      setOnlineStatus('waiting', `Joining room ${raw} (Local Tab Channel fallback)...`);
      setupBroadcastFallback(raw, 'guest');
    }
  }

  function queueFx(event) {
    if (isOnlineHost() && net.connected) {
      net.pendingFx.push(event);
    }
  }

  function flushHostSync(dt) {
    if (!isOnlineHost() || !net.connected) return;
    if (net.pendingFx.length > 0) {
      sendNet({ type: 'fx', events: net.pendingFx });
      net.pendingFx = [];
    }
    net.syncAccum += dt;
    if (net.syncAccum >= 0.033) {
      net.syncAccum = 0;
      sendNet(buildHostSnapshot());
    }
  }

  function buildHostSnapshot() {
    return {
      type: 'snapshot',
      screen: state.screen,
      round: state.round,
      timer: state.timer,
      kdCount: state.kdCount,
      kdTargetSlot: state.kdTarget ? state.kdTarget.slot : -1,
      bannerText: state.bannerText,
      bannerTimer: state.bannerTimer,
      lightPulse: state.lightPulse,
      ropeBounce: state.ropeBounce,
      referee: {
        x: state.referee.x,
        facing: state.referee.facing,
        walkPhase: state.referee.walkPhase,
        armRaise: state.referee.armRaise,
        holdingBelt: state.referee.holdingBelt
      },
      ceremony: {
        timer: state.ceremony.timer,
        winnerSlot: state.ceremony.winner ? state.ceremony.winner.slot : 0,
        method: state.ceremony.method,
        beltAttached: state.ceremony.beltAttached
      },
      fighters: state.fighters.map((f) => ({
        x: f.x,
        facing: f.facing,
        hp: f.hp,
        maxHp: f.maxHp,
        stamina: f.stamina,
        special: f.special,
        action: f.action,
        currentPunch: f.currentPunch,
        flashTimer: f.flashTimer,
        hasBelt: f.hasBelt,
        roundKnockdowns: f.roundKnockdowns,
        totalKnockdowns: f.totalKnockdowns,
        stats: f.stats,
        bobPhase: f.bobPhase
      }))
    };
  }

  function setupClientMatchState() {
    state.round = 1;
    state.timer = ROUND_DURATION;
    state.particles = [];
    state.confetti = [];
    state.callouts = [];
    state.referee = {
      x: CANVAS_W / 2,
      y: FLOOR_Y - 12,
      facing: 1,
      walkPhase: 0,
      armRaise: 0,
      holdingBelt: false
    };
    state.fighters = [
      createFighter(0, PLAYER_STYLE, 370, 1),
      createFighter(1, P2_VERSUS_STYLE, 730, -1)
    ];

    els.p1Name.textContent = 'HOST (BLUE)';
    els.p2Name.textContent = 'YOU (RED)';
    els.modeBadge.textContent = 'ONLINE P2P';
    els.p2ControlsHint.classList.add('is-hidden');
    els.ceremonySkipBar.classList.add('is-hidden');
    els.overlayMenu.classList.add('is-hidden');
    els.overlayStatus.classList.add('is-hidden');
    els.btnStatusPrimary.disabled = false;
    state.screen = 'fighting';
    updateControlsLabels();
    syncHud();
  }

  function applyHostSnapshot(snap) {
    const prevScreen = state.screen;
    state.screen = snap.screen;
    state.round = snap.round;
    state.timer = snap.timer;
    state.kdCount = snap.kdCount;
    state.kdTarget =
      snap.kdTargetSlot >= 0 && state.fighters[snap.kdTargetSlot]
        ? state.fighters[snap.kdTargetSlot]
        : null;
    state.bannerText = snap.bannerText;
    state.bannerTimer = snap.bannerTimer;
    state.lightPulse = snap.lightPulse;
    state.ropeBounce = snap.ropeBounce;

    if (snap.referee) {
      Object.assign(state.referee, snap.referee);
    }

    if (snap.fighters && state.fighters.length === 2) {
      snap.fighters.forEach((sf, i) => {
        Object.assign(state.fighters[i], sf);
      });
    }

    if (snap.ceremony && state.fighters.length === 2) {
      state.ceremony.timer = snap.ceremony.timer;
      state.ceremony.winner = state.fighters[snap.ceremony.winnerSlot];
      state.ceremony.loser = state.fighters[snap.ceremony.winnerSlot === 0 ? 1 : 0];
      state.ceremony.method = snap.ceremony.method;
      state.ceremony.beltAttached = snap.ceremony.beltAttached;
    }

    if (state.screen === 'ceremony') {
      els.ceremonySkipBar.classList.remove('is-hidden');
    } else {
      els.ceremonySkipBar.classList.add('is-hidden');
    }

    if (prevScreen !== state.screen) {
      if (state.screen === 'round_end') {
        const [p1, p2] = state.fighters;
        const leader = p1.hp >= p2.hp ? 'BLUE CORNER' : 'RED CORNER';
        showStatusOverlay({
          kicker: `END OF ROUND ${state.round}`,
          title: `${leader} LEADS`,
          subtitle: 'Waiting for Host to start the next round...',
          primaryLabel: 'WAITING FOR HOST',
          showStats: false
        });
        els.btnStatusPrimary.disabled = true;
      } else if (state.screen === 'match_end') {
        els.btnStatusPrimary.disabled = true;
        const myFighter = state.fighters[1];
        const winner = state.ceremony.winner || state.fighters[0];
        const acc = myFighter.stats.thrown > 0
          ? Math.round((myFighter.stats.landed / myFighter.stats.thrown) * 100)
          : 0;
        showStatusOverlay({
          kicker: winner === myFighter ? 'CHAMPIONSHIP VICTORY!' : 'BOUT COMPLETE',
          title: winner === myFighter ? 'YOU WIN THE BELT!' : 'HOST WINS THE BELT!',
          subtitle: `Result by ${state.ceremony.method}. Host can start a rematch.`,
          primaryLabel: 'WAITING FOR HOST',
          showStats: true,
          statsData: {
            landed: `${myFighter.stats.landed} / ${myFighter.stats.thrown} (${acc}%)`,
            counters: String(myFighter.stats.counters),
            kds: String(myFighter.totalKnockdowns),
            method: state.ceremony.method
          }
        });
      } else if (state.screen === 'fighting') {
        els.btnStatusPrimary.disabled = false;
        els.overlayStatus.classList.add('is-hidden');
      }
    }

    syncHud();
  }

  function applyHostFx(events) {
    events.forEach((ev) => {
      if (ev.kind === 'sfx') {
        if (ev.name === 'bell') sfx.playBell(ev.a);
        else if (ev.name === 'whoosh') sfx.playWhoosh(ev.a);
        else if (ev.name === 'dodge') sfx.playDodge();
        else if (ev.name === 'impact') sfx.playImpact(ev.a, ev.b, ev.c);
        else if (ev.name === 'counter') sfx.playCounterChime();
        else if (ev.name === 'refCount') sfx.playRefCount(ev.a);
        else if (ev.name === 'crowd') sfx.playCrowdRoar(ev.a);
        else if (ev.name === 'fanfare') sfx.playChampionFanfare();
      } else if (ev.kind === 'particles') {
        spawnParticles(ev.x, ev.y, ev.count, ev.color);
      } else if (ev.kind === 'callout') {
        spawnCallout(ev.x, ev.y, ev.text, ev.color);
      } else if (ev.kind === 'shake') {
        triggerShake(ev.mag, ev.dur);
      } else if (ev.kind === 'confetti') {
        spawnConfettiBurst(ev.count);
      } else if (ev.kind === 'flashes') {
        triggerCameraFlashes(ev.count);
      }
    });
  }

  function triggerFighterAction(fighter, actionType) {
    if (state.screen === 'knockdown' && state.kdTarget === fighter) {
      fighter.mashProgress += 1;
      return;
    }
    if (state.screen !== 'fighting') return;

    if (actionType === 'dodge') {
      if (canStartMove(fighter) && fighter.stamina >= 12) {
        fighter.stamina -= 12;
        fighter.action = 'dodge';
        fighter.actionTimer = 0;
        fighter.actionDuration = 0.30;
        fighter.vx = -fighter.facing * 220;
        sfx.playDodge();
        queueFx({ kind: 'sfx', name: 'dodge' });
      }
      return;
    }

    const spec = PUNCH_SPECS[actionType];
    if (!spec || !canStartAttack(fighter)) return;

    if (actionType === 'special') {
      if (fighter.special < 100) return;
      fighter.special = 0;
    } else {
      if (fighter.stamina < spec.staminaCost) {
        spawnCallout(fighter.x, FLOOR_Y - 155, 'LOW STAMINA', '#94a3b8');
        queueFx({ kind: 'callout', x: fighter.x, y: FLOOR_Y - 155, text: 'LOW STAMINA', color: '#94a3b8' });
        return;
      }
      fighter.stamina -= spec.staminaCost;
    }

    fighter.currentPunch = actionType;
    fighter.punchHitRegistered = false;
    fighter.action = 'windup';
    fighter.actionTimer = 0;
    fighter.actionDuration = spec.windup;
    fighter.stats.thrown += 1;
  }

  function canStartMove(f) {
    return f.action === 'idle' || f.action === 'block';
  }

  function canStartAttack(f) {
    return f.action === 'idle' || f.action === 'block';
  }

  function handleKeyDown(e) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (e.repeat) return;

    keys.add(code);
    bgm.unlockAndStart();

    if (state.screen === 'ceremony' && (code === 'Space' || code === 'Enter' || code === 'Escape')) {
      if (isOnlineGuest()) {
        sendNet({ type: 'cmd', cmd: 'skipCeremony' });
      } else {
        skipCeremony();
      }
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (!isOnlineGuest() && (state.screen === 'fighting' || state.screen === 'paused')) {
        togglePause();
      }
      return;
    }

    const p1 = state.fighters[0];
    const p2 = state.fighters[1];
    if (!p1 || !p2) return;

    if (isOnlineGuest()) {
      const sendAct = (act) => sendNet({ type: 'action', action: act });
      if (code === 'KeyW' || code === 'Space' || code === 'ArrowUp') sendAct('dodge');
      if (code === 'KeyJ' || code === 'KeyN' || code === 'Numpad1' || code === 'Digit1') sendAct('jab');
      if (code === 'KeyK' || code === 'KeyM' || code === 'Numpad2' || code === 'Digit2') sendAct('cross');
      if (code === 'KeyL' || code === 'Comma' || code === 'Numpad3' || code === 'Digit3') sendAct('uppercut');
      if (code === 'KeyI' || code === 'Enter' || code === 'Numpad0') sendAct('special');
      return;
    }

    if (code === 'KeyW' || code === 'Space') triggerFighterAction(p1, 'dodge');
    if (code === 'KeyJ') triggerFighterAction(p1, 'jab');
    if (code === 'KeyK') triggerFighterAction(p1, 'cross');
    if (code === 'KeyL') triggerFighterAction(p1, 'uppercut');
    if (code === 'KeyI' || (state.mode === 'ai' && code === 'Enter')) {
      triggerFighterAction(p1, 'special');
    }

    if (state.mode === 'versus') {
      if (code === 'ArrowUp') triggerFighterAction(p2, 'dodge');
      if (code === 'KeyN' || code === 'Numpad1' || code === 'Digit1') triggerFighterAction(p2, 'jab');
      if (code === 'KeyM' || code === 'Numpad2' || code === 'Digit2') triggerFighterAction(p2, 'cross');
      if (code === 'Comma' || code === 'Numpad3' || code === 'Digit3') triggerFighterAction(p2, 'uppercut');
      if (code === 'Enter' || code === 'Numpad0') triggerFighterAction(p2, 'special');
    }
  }

  function handleKeyUp(e) {
    keys.delete(e.code);
  }

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);

  document.querySelectorAll('.ctrl-btn').forEach((btn) => {
    const action = btn.dataset.action;
    const isHold = action === 'left' || action === 'right' || action === 'block';

    const press = (ev) => {
      ev.preventDefault();
      bgm.unlockAndStart();
      btn.classList.add('is-pressed');
      if (isHold) {
        virtualInput[action] = true;
      } else if (isOnlineGuest()) {
        sendNet({ type: 'action', action });
      } else if (state.fighters[0]) {
        triggerFighterAction(state.fighters[0], action);
      }
    };

    const release = () => {
      btn.classList.remove('is-pressed');
      if (isHold) {
        virtualInput[action] = false;
      }
    };

    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
  });

  // --- Menu & UI Wiring ---
  document.querySelectorAll('.choice-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      bgm.unlockAndStart();
      sfx.playGloveTouch();
      document.querySelectorAll('.choice-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      state.mode = btn.dataset.mode;

      if (state.mode !== 'online' && net.role) {
        disconnectOnline();
      }

      els.opponentPicker.classList.toggle('is-hidden', state.mode === 'online');
      els.opponentPicker.classList.toggle('is-disabled', state.mode === 'versus');
      els.onlineLobby.classList.toggle('is-hidden', state.mode !== 'online');
      els.p2ControlsHint.classList.toggle('is-hidden', state.mode !== 'versus');
      els.modeBadge.textContent =
        state.mode === 'versus' ? '2P VERSUS' : state.mode === 'online' ? 'ONLINE P2P' : 'VS AI';

      refreshStartButtonState();
      updateControlsLabels();
    });
  });

  document.querySelectorAll('.opponent-card').forEach((card) => {
    card.addEventListener('click', () => {
      bgm.unlockAndStart();
      sfx.playGloveTouch();
      document.querySelectorAll('.opponent-card').forEach((c) => c.classList.remove('is-active'));
      card.classList.add('is-active');
      state.opponentId = card.dataset.opponent;
    });
  });

  els.btnBgm.addEventListener('click', () => {
    bgm.setEnabled(!bgm.enabled);
    els.bgmIcon.textContent = bgm.enabled ? '🎵' : '🔇';
    els.btnBgm.querySelector('.btn-text').textContent = bgm.enabled ? 'BGM ON' : 'BGM OFF';
  });

  els.btnSound.addEventListener('click', () => {
    sfx.enabled = !sfx.enabled;
    els.soundIcon.textContent = sfx.enabled ? '🔊' : '🔇';
    els.btnSound.querySelector('.btn-text').textContent = sfx.enabled ? 'SFX ON' : 'SFX OFF';
  });

  els.btnCreateRoom.addEventListener('click', createOnlineRoom);
  els.btnJoinRoom.addEventListener('click', joinOnlineRoom);
  els.inputRoomCode.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') joinOnlineRoom();
  });
  els.btnCopyCode.addEventListener('click', () => {
    const code = els.roomCodeDisplay.textContent;
    if (!code || code === '-----') return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    els.btnCopyCode.textContent = 'COPIED!';
    setTimeout(() => {
      els.btnCopyCode.textContent = 'COPY';
    }, 1200);
  });

  els.btnPause.addEventListener('click', () => {
    if (!isOnlineGuest()) togglePause();
  });
  els.btnStartFight.addEventListener('click', startNewMatch);
  els.btnStatusMenu.addEventListener('click', openMenu);
  els.btnSkipCeremony.addEventListener('click', () => {
    if (isOnlineGuest()) {
      sendNet({ type: 'cmd', cmd: 'skipCeremony' });
    } else {
      skipCeremony();
    }
  });

  els.btnStatusPrimary.addEventListener('click', () => {
    if (isOnlineGuest()) return;
    if (state.screen === 'paused') {
      togglePause();
    } else if (state.screen === 'round_end') {
      beginNextRound();
    } else if (state.screen === 'match_end') {
      startNewMatch();
    }
  });

  function openMenu() {
    state.screen = 'menu';
    els.ceremonySkipBar.classList.add('is-hidden');
    els.overlayStatus.classList.add('is-hidden');
    els.overlayMenu.classList.remove('is-hidden');
    refreshStartButtonState();
  }

  function togglePause() {
    if (state.screen === 'fighting') {
      state.screen = 'paused';
      if (isOnlineHost()) sendNet({ type: 'pause', paused: true });
      showStatusOverlay({
        kicker: 'TIMEOUT',
        title: 'BOUT PAUSED',
        subtitle: 'Catch your breath in the corner. Press Resume when ready.',
        primaryLabel: 'RESUME FIGHT',
        showStats: false
      });
    } else if (state.screen === 'paused') {
      state.screen = 'fighting';
      if (isOnlineHost()) sendNet({ type: 'pause', paused: false });
      els.overlayStatus.classList.add('is-hidden');
    }
  }

  function startNewMatch() {
    if (state.mode === 'online' && (!net.connected || net.role !== 'host')) return;

    sfx.ensureContext();
    bgm.unlockAndStart();
    sfx.playGloveTouch();
    const p2Profile =
      state.mode === 'versus' || state.mode === 'online'
        ? P2_VERSUS_STYLE
        : OPPONENTS[state.opponentId];

    state.round = 1;
    state.timer = ROUND_DURATION;
    state.particles = [];
    state.confetti = [];
    state.callouts = [];
    state.referee = {
      x: CANVAS_W / 2,
      y: FLOOR_Y - 12,
      facing: 1,
      walkPhase: 0,
      armRaise: 0,
      holdingBelt: false
    };
    state.fighters = [
      createFighter(0, PLAYER_STYLE, 370, 1),
      createFighter(1, p2Profile, 730, -1)
    ];

    els.p1Name.textContent = isOnlineHost() ? 'YOU (BLUE)' : PLAYER_STYLE.name;
    els.p2Name.textContent = isOnlineHost() ? 'GUEST (RED)' : p2Profile.name;
    els.modeBadge.textContent =
      state.mode === 'versus' ? '2P VERSUS' : state.mode === 'online' ? 'ONLINE P2P' : 'VS AI';
    els.p2ControlsHint.classList.toggle('is-hidden', state.mode !== 'versus');

    els.ceremonySkipBar.classList.add('is-hidden');
    els.overlayMenu.classList.add('is-hidden');
    els.overlayStatus.classList.add('is-hidden');
    els.btnStatusPrimary.disabled = false;
    state.screen = 'fighting';
    announceBanner('ROUND 1 — FIGHT!', 1.4);
    sfx.playBell(1);

    if (isOnlineHost()) {
      sendNet({ type: 'startMatch', mode: 'online' });
      queueFx({ kind: 'sfx', name: 'bell', a: 1 });
      sendNet(buildHostSnapshot());
    }

    syncHud();
  }

  function beginNextRound() {
    state.round += 1;
    state.timer = ROUND_DURATION;
    const [p1, p2] = state.fighters;
    [p1, p2].forEach((f, idx) => {
      f.x = idx === 0 ? 370 : 730;
      f.facing = idx === 0 ? 1 : -1;
      f.vx = 0;
      f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.28);
      f.stamina = 100;
      f.roundKnockdowns = 0;
      f.action = 'idle';
      f.actionTimer = 0;
      f.currentPunch = null;
    });

    state.referee.x = CANVAS_W / 2;
    state.referee.armRaise = 0;

    els.overlayStatus.classList.add('is-hidden');
    state.screen = 'fighting';
    announceBanner(`ROUND ${state.round} — FIGHT!`, 1.4);
    sfx.playBell(1);
    if (isOnlineHost()) {
      sendNet({ type: 'nextRound' });
      queueFx({ kind: 'sfx', name: 'bell', a: 1 });
    }
    syncHud();
  }

  function showStatusOverlay({ kicker, title, subtitle, primaryLabel, showStats, statsData }) {
    els.statusKicker.textContent = kicker;
    els.statusTitle.textContent = title;
    els.statusSubtitle.textContent = subtitle;
    els.btnStatusPrimary.textContent = primaryLabel;

    if (showStats && statsData) {
      els.boutStats.classList.remove('is-hidden');
      els.statLanded.textContent = statsData.landed;
      els.statCounters.textContent = statsData.counters;
      els.statKds.textContent = statsData.kds;
      els.statMethod.textContent = statsData.method;
    } else {
      els.boutStats.classList.add('is-hidden');
    }

    els.overlayStatus.classList.remove('is-hidden');
  }

  function announceBanner(text, duration = 1.3) {
    state.bannerText = text;
    state.bannerTimer = duration;
  }

  // --- Combat & Physics Update ---
  function update(dt) {
    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    if (state.ropeBounce > 0) state.ropeBounce = Math.max(0, state.ropeBounce - dt * 2.5);
    if (state.lightPulse > 0) state.lightPulse = Math.max(0, state.lightPulse - dt * 1.8);
    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);

    updateCameraFlashes(dt);
    updateParticles(dt);
    updateConfetti(dt);
    updateCallouts(dt);

    // Online Guest sends local controls and renders Host snapshots without local physics
    if (isOnlineGuest()) {
      sendGuestDirectionalInput();
      return;
    }

    if (state.screen === 'ceremony') {
      updateCeremony(dt);
      flushHostSync(dt);
      return;
    }

    if (state.screen === 'knockdown') {
      updateKnockdownCount(dt);
      updateReferee(dt);
      syncHud();
      flushHostSync(dt);
      return;
    }

    if (state.screen !== 'fighting') {
      return;
    }

    state.timer = Math.max(0, state.timer - dt);
    if (state.timer <= 0) {
      handleRoundTimeExpired();
      syncHud();
      flushHostSync(dt);
      return;
    }

    const [p1, p2] = state.fighters;

    if (p1.x < p2.x) {
      if (canStartMove(p1)) p1.facing = 1;
      if (canStartMove(p2)) p2.facing = -1;
    } else {
      if (canStartMove(p1)) p1.facing = -1;
      if (canStartMove(p2)) p2.facing = 1;
    }

    applyDirectionalInput(
      p1,
      keys.has('KeyA') || virtualInput.left,
      keys.has('KeyD') || virtualInput.right,
      keys.has('KeyS') || virtualInput.block
    );

    if (state.mode === 'versus') {
      applyDirectionalInput(
        p2,
        keys.has('ArrowLeft'),
        keys.has('ArrowRight'),
        keys.has('ArrowDown')
      );
    } else if (isOnlineHost()) {
      applyDirectionalInput(
        p2,
        net.remoteInput.left,
        net.remoteInput.right,
        net.remoteInput.block
      );
    } else {
      updateAI(p2, p1, dt);
    }

    updateFighter(p1, p2, dt);
    updateFighter(p2, p1, dt);
    resolveSeparation(p1, p2);
    updateReferee(dt);

    syncHud();
    flushHostSync(dt);
  }

  function applyDirectionalInput(fighter, moveLeft, moveRight, wantBlock) {
    if (!canStartMove(fighter)) return;
    if (wantBlock) {
      fighter.action = 'block';
      fighter.vx = 0;
    } else {
      fighter.action = 'idle';
      const dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
      fighter.vx = dir * fighter.profile.speed;
    }
  }

  function sendGuestDirectionalInput() {
    if (state.screen !== 'fighting') return;
    const left = keys.has('KeyA') || keys.has('ArrowLeft') || virtualInput.left;
    const right = keys.has('KeyD') || keys.has('ArrowRight') || virtualInput.right;
    const block = keys.has('KeyS') || keys.has('ArrowDown') || virtualInput.block;
    const sig = `${left ? 1 : 0}${right ? 1 : 0}${block ? 1 : 0}`;
    if (sig !== net.lastSentInput) {
      net.lastSentInput = sig;
      sendNet({ type: 'input', left, right, block });
    }
  }

  function updateAI(aiFighter, target, dt) {
    const cfg = aiFighter.profile;
    const dist = Math.abs(target.x - aiFighter.x);
    const dirToTarget = target.x > aiFighter.x ? 1 : -1;

    aiFighter.ai.thinkTimer -= dt;
    if (aiFighter.ai.thinkTimer <= 0) {
      aiFighter.ai.thinkTimer = cfg.aiReaction + Math.random() * 0.14;
      aiFighter.ai.wantsBlock = false;

      if (target.action === 'windup' && dist < 185) {
        const roll = Math.random();
        if (roll < cfg.aiDodgeRate && aiFighter.stamina >= 15) {
          triggerFighterAction(aiFighter, 'dodge');
          return;
        } else if (roll < cfg.aiDodgeRate + cfg.aiGuardRate) {
          aiFighter.ai.wantsBlock = true;
        }
      }

      if (dist > 142) {
        aiFighter.ai.desiredMove = dirToTarget;
      } else if (dist < 82) {
        aiFighter.ai.desiredMove = -dirToTarget * 0.65;
      } else {
        aiFighter.ai.desiredMove = (Math.random() - 0.5) * 0.6;
      }

      if (!aiFighter.ai.wantsBlock && dist < 160 && canStartAttack(aiFighter)) {
        if (aiFighter.special >= 100 && Math.random() < 0.72) {
          triggerFighterAction(aiFighter, 'special');
          return;
        }
        if (Math.random() < cfg.aiAggression && aiFighter.stamina > 18) {
          const punchRoll = Math.random();
          if (punchRoll < 0.48) triggerFighterAction(aiFighter, 'jab');
          else if (punchRoll < 0.82) triggerFighterAction(aiFighter, 'cross');
          else triggerFighterAction(aiFighter, 'uppercut');
          return;
        }
      }
    }

    if (canStartMove(aiFighter)) {
      if (aiFighter.ai.wantsBlock) {
        aiFighter.action = 'block';
        aiFighter.vx = 0;
      } else {
        aiFighter.action = 'idle';
        aiFighter.vx = aiFighter.ai.desiredMove * cfg.speed;
      }
    }
  }

  function updateFighter(f, opp, dt) {
    f.bobPhase += dt * (f.action === 'idle' ? 5.2 : 2.5);
    if (f.flashTimer > 0) f.flashTimer = Math.max(0, f.flashTimer - dt);
    if (f.counterWindow > 0) f.counterWindow = Math.max(0, f.counterWindow - dt);

    if (f.action === 'idle') {
      f.stamina = Math.min(100, f.stamina + 18 * dt);
    } else if (f.action === 'block') {
      f.stamina = Math.min(100, f.stamina + 7 * dt);
    }

    if (f.action === 'dodge') {
      f.actionTimer += dt;
      f.x += f.vx * dt;
      f.vx *= 0.90;
      if (f.actionTimer >= f.actionDuration) {
        f.action = 'idle';
        f.counterWindow = 0.45;
      }
    } else if (f.action === 'windup') {
      f.actionTimer += dt;
      if (f.actionTimer >= f.actionDuration) {
        f.action = 'strike';
        f.actionTimer = 0;
        f.actionDuration = PUNCH_SPECS[f.currentPunch].active;
        f.x += f.facing * 12;
        const isHeavyWhoosh = f.currentPunch === 'uppercut' || f.currentPunch === 'special';
        sfx.playWhoosh(isHeavyWhoosh);
        queueFx({ kind: 'sfx', name: 'whoosh', a: isHeavyWhoosh });
      }
    } else if (f.action === 'strike') {
      f.actionTimer += dt;
      if (!f.punchHitRegistered) {
        checkPunchHit(f, opp);
      }
      if (f.actionTimer >= f.actionDuration) {
        f.action = 'recover';
        f.actionTimer = 0;
        f.actionDuration = PUNCH_SPECS[f.currentPunch].recover;
      }
    } else if (f.action === 'recover' || f.action === 'hitstun') {
      f.actionTimer += dt;
      f.x += f.vx * dt;
      f.vx *= 0.85;
      if (f.actionTimer >= f.actionDuration) {
        f.action = 'idle';
        f.currentPunch = null;
      }
    } else {
      f.x += f.vx * dt;
    }

    if (f.x < RING_LEFT + 44) {
      f.x = RING_LEFT + 44;
      if (f.vx < -90) state.ropeBounce = 1;
    }
    if (f.x > RING_RIGHT - 44) {
      f.x = RING_RIGHT - 44;
      if (f.vx > 90) state.ropeBounce = 1;
    }
  }

  function updateReferee(dt) {
    const ref = state.referee;
    const [p1, p2] = state.fighters;
    if (!p1 || !p2) return;

    let targetX = (p1.x + p2.x) * 0.5;
    if (state.screen === 'knockdown' && state.kdTarget) {
      targetX = state.kdTarget.x - state.kdTarget.facing * 75;
      ref.facing = state.kdTarget.x > ref.x ? 1 : -1;
      ref.armRaise = 0.65 + Math.sin(performance.now() * 0.012) * 0.35;
    } else {
      // Stay slightly behind center so referee doesn't collide visually
      if (Math.abs(p1.x - p2.x) < 120) {
        targetX += p1.x < CANVAS_W / 2 ? 90 : -90;
      }
      targetX = Math.max(RING_LEFT + 60, Math.min(RING_RIGHT - 60, targetX));
      ref.facing = (p1.x + p2.x) * 0.5 >= ref.x ? 1 : -1;
      ref.armRaise = Math.max(0, ref.armRaise - dt * 2.5);
    }

    const dx = targetX - ref.x;
    if (Math.abs(dx) > 4) {
      const step = Math.sign(dx) * Math.min(Math.abs(dx), 190 * dt);
      ref.x += step;
      ref.walkPhase += dt * 10;
    }
  }

  function resolveSeparation(p1, p2) {
    const minDist = 78;
    const dx = p2.x - p1.x;
    const absDx = Math.abs(dx);
    if (absDx < minDist) {
      const overlap = (minDist - absDx) * 0.5;
      const sign = dx >= 0 ? 1 : -1;
      p1.x = Math.max(RING_LEFT + 44, p1.x - sign * overlap);
      p2.x = Math.min(RING_RIGHT - 44, p2.x + sign * overlap);
    }
  }

  function checkPunchHit(attacker, defender) {
    const spec = PUNCH_SPECS[attacker.currentPunch];
    const dist = Math.abs(defender.x - attacker.x);
    const facingToward = (defender.x - attacker.x) * attacker.facing >= -15;

    if (!facingToward || dist > spec.range) return;

    if (defender.action === 'dodge') {
      attacker.punchHitRegistered = true;
      spawnCallout(defender.x, FLOOR_Y - 170, 'SLIP!', '#38bdf8');
      queueFx({ kind: 'callout', x: defender.x, y: FLOOR_Y - 170, text: 'SLIP!', color: '#38bdf8' });
      defender.special = Math.min(100, defender.special + 10);
      return;
    }

    attacker.punchHitRegistered = true;
    attacker.stats.landed += 1;

    const isBlocked = defender.action === 'block' && !spec.guardBreak;
    const isCounter =
      attacker.counterWindow > 0 ||
      defender.action === 'windup' ||
      defender.action === 'recover';

    if (isBlocked) {
      const chipDmg = spec.chip * attacker.profile.powerMult;
      defender.hp = Math.max(1, defender.hp - chipDmg);
      defender.stamina = Math.max(0, defender.stamina - 8);
      defender.vx = attacker.facing * (spec.knockback * 2.2);
      attacker.special = Math.min(100, attacker.special + 4);
      sfx.playImpact(false, true, false);
      spawnParticles(defender.x - attacker.facing * 18, FLOOR_Y - 102, 6, '#94a3b8');
      spawnCallout(defender.x, FLOOR_Y - 160, 'BLOCKED', '#cbd5e1');
      queueFx({ kind: 'sfx', name: 'impact', a: false, b: true, c: false });
      queueFx({ kind: 'particles', x: defender.x - attacker.facing * 18, y: FLOOR_Y - 102, count: 6, color: '#94a3b8' });
      queueFx({ kind: 'callout', x: defender.x, y: FLOOR_Y - 160, text: 'BLOCKED', color: '#cbd5e1' });
      return;
    }

    let dmg = spec.damage * attacker.profile.powerMult;
    if (isCounter) {
      dmg *= 1.35;
      attacker.stats.counters += 1;
      sfx.playCounterChime();
      queueFx({ kind: 'sfx', name: 'counter' });
    }

    defender.hp = Math.max(0, defender.hp - dmg);
    defender.flashTimer = 0.14;
    defender.vx = attacker.facing * (spec.knockback * 4.5);
    defender.action = 'hitstun';
    defender.actionTimer = 0;
    defender.actionDuration = attacker.currentPunch === 'special' ? 0.36 : 0.20;
    defender.currentPunch = null;

    attacker.scorePoints += Math.round(dmg * 10);
    attacker.special = Math.min(100, attacker.special + spec.specialGain);
    defender.special = Math.min(100, defender.special + 7);

    const isSpecial = attacker.currentPunch === 'special';
    const heavy = attacker.currentPunch === 'uppercut' || isSpecial || isCounter;
    sfx.playImpact(heavy, false, isSpecial);
    queueFx({ kind: 'sfx', name: 'impact', a: heavy, b: false, c: isSpecial });
    if (heavy) {
      const mag = isSpecial ? 12 : 7;
      const flashes = isSpecial ? 6 : 3;
      triggerShake(mag, 0.22);
      state.lightPulse = 1;
      triggerCameraFlashes(flashes);
      queueFx({ kind: 'shake', mag, dur: 0.22 });
      queueFx({ kind: 'flashes', count: flashes });
    }

    const partX = defender.x - attacker.facing * 14;
    const partY = FLOOR_Y + spec.headHeight;
    const partCount = heavy ? 18 : 10;
    const partColor = isCounter ? '#f5b700' : '#fb7185';
    spawnParticles(partX, partY, partCount, partColor);
    queueFx({ kind: 'particles', x: partX, y: partY, count: partCount, color: partColor });

    let calloutText = `-${Math.round(dmg)}`;
    let calloutY = FLOOR_Y - 155;
    let calloutColor = '#f8fafc';
    if (isSpecial) {
      calloutText = `KO HAYMAKER! -${Math.round(dmg)}`;
      calloutY = FLOOR_Y - 175;
      calloutColor = '#f5b700';
    } else if (isCounter) {
      calloutText = `COUNTER! -${Math.round(dmg)}`;
      calloutY = FLOOR_Y - 172;
      calloutColor = '#ffd447';
    } else if (defender.action === 'block' || spec.guardBreak) {
      calloutText = `GUARD BREAK! -${Math.round(dmg)}`;
      calloutY = FLOOR_Y - 165;
      calloutColor = '#f97316';
    }
    spawnCallout(defender.x, calloutY, calloutText, calloutColor);
    queueFx({ kind: 'callout', x: defender.x, y: calloutY, text: calloutText, color: calloutColor });

    if (defender.hp <= 0) {
      triggerKnockdown(attacker, defender);
    }
  }

  function triggerKnockdown(attacker, defender) {
    defender.action = 'knockdown';
    defender.roundKnockdowns += 1;
    attacker.totalKnockdowns += 1;
    attacker.scorePoints += 250;
    defender.mashProgress = 0;

    sfx.playCrowdRoar(1.1);
    triggerShake(14, 0.35);
    state.lightPulse = 1;
    triggerCameraFlashes(7);
    queueFx({ kind: 'sfx', name: 'crowd', a: 1.1 });
    queueFx({ kind: 'shake', mag: 14, dur: 0.35 });
    queueFx({ kind: 'flashes', count: 7 });

    if (defender.roundKnockdowns >= 3) {
      beginCeremony(attacker, defender, 'TKO (3 Knockdowns)');
      return;
    }

    state.screen = 'knockdown';
    state.kdCount = 0;
    state.kdTick = 0.55;
    state.kdTarget = defender;
    state.kdRecoveryThreshold = 3 + defender.roundKnockdowns * 2;
    announceBanner('DOWN GOES THE FIGHTER!', 1.6);
  }

  function updateKnockdownCount(dt) {
    const downFighter = state.kdTarget;
    const otherFighter = state.fighters[downFighter.slot === 0 ? 1 : 0];

    if (state.mode === 'ai' && downFighter.slot === 1) {
      downFighter.mashProgress += dt * (downFighter.roundKnockdowns === 1 ? 3.2 : 1.7);
    }

    state.kdTick -= dt;
    if (state.kdTick <= 0) {
      state.kdCount += 1;
      state.kdTick = 0.56;
      sfx.playRefCount(state.kdCount);
      queueFx({ kind: 'sfx', name: 'refCount', a: state.kdCount });
      announceBanner(`COUNT: ${state.kdCount}`, 0.55);

      const canStand =
        state.kdCount >= 3 &&
        downFighter.mashProgress >= state.kdRecoveryThreshold;

      if (canStand) {
        downFighter.hp = Math.round(downFighter.maxHp * (downFighter.roundKnockdowns === 1 ? 0.42 : 0.25));
        downFighter.stamina = 70;
        downFighter.action = 'idle';
        state.screen = 'fighting';
        announceBanner('BEATS THE COUNT!', 1.2);
        return;
      }

      if (state.kdCount >= 10) {
        beginCeremony(otherFighter, downFighter, 'KNOCKOUT (10 Count)');
      }
    }
  }

  function handleRoundTimeExpired() {
    sfx.playBell(2);
    if (state.round < MAX_ROUNDS) {
      state.screen = 'round_end';
      const [p1, p2] = state.fighters;
      const leader = p1.hp >= p2.hp ? p1.profile.name : p2.profile.name;
      showStatusOverlay({
        kicker: `END OF ROUND ${state.round}`,
        title: `${leader} LEADS`,
        subtitle: `Round ${state.round} complete. Both corners recover 28% stamina & vitality.`,
        primaryLabel: `START ROUND ${state.round + 1}`,
        showStats: false
      });
    } else {
      const [p1, p2] = state.fighters;
      const p1Score = p1.hp + p1.scorePoints * 0.05;
      const p2Score = p2.hp + p2.scorePoints * 0.05;
      if (p1Score >= p2Score) {
        beginCeremony(p1, p2, 'UNANIMOUS DECISION');
      } else {
        beginCeremony(p2, p1, 'UNANIMOUS DECISION');
      }
    }
  }

  // --- Champion Belt Ceremony Animation ---
  function beginCeremony(winner, loser, method) {
    state.screen = 'ceremony';
    winner.action = 'idle';
    winner.hasBelt = false;
    if (loser.hp <= 0) {
      loser.action = 'ko';
    } else {
      loser.action = 'idle';
    }

    sfx.playBell(3);

    state.ceremony = {
      timer: 0,
      winner,
      loser,
      method,
      beltAttached: false,
      fanfarePlayed: false
    };

    state.referee.holdingBelt = true;
    state.referee.armRaise = 0;

    els.ceremonySkipBar.classList.remove('is-hidden');
    announceBanner(`WINNER: ${winner.profile.name}!`, 2.0);
    spawnConfettiBurst(60);
    triggerCameraFlashes(10);
    queueFx({ kind: 'sfx', name: 'bell', a: 3 });
    queueFx({ kind: 'confetti', count: 60 });
    queueFx({ kind: 'flashes', count: 10 });
  }

  function updateCeremony(dt) {
    const cer = state.ceremony;
    const winner = cer.winner;
    const ref = state.referee;
    cer.timer += dt;
    state.lightPulse = 0.75 + Math.sin(cer.timer * 5) * 0.25;

    // Move winner smoothly toward center-left/right spot for presentation
    const targetWinX = winner.slot === 0 ? 485 : 615;
    winner.x += (targetWinX - winner.x) * Math.min(1, dt * 4);
    winner.facing = winner.slot === 0 ? 1 : -1;
    winner.bobPhase += dt * 4.5;

    // Referee walks up holding the belt, presents it, then raises winner's hand
    const targetRefX = winner.x + (winner.slot === 0 ? 78 : -78);
    ref.x += (targetRefX - ref.x) * Math.min(1, dt * 3.5);
    ref.facing = winner.x > ref.x ? 1 : -1;
    ref.walkPhase += dt * 7;

    if (cer.timer < 1.5) {
      ref.holdingBelt = true;
      ref.armRaise = 0.3;
    } else if (cer.timer < 2.6) {
      // Attaching the championship belt onto the winner!
      if (!cer.beltAttached) {
        cer.beltAttached = true;
        winner.hasBelt = true;
        ref.holdingBelt = false;
        sfx.playChampionFanfare();
        announceBanner('CHAMPION BELT AWARDED!', 2.2);
        spawnConfettiBurst(85);
        triggerCameraFlashes(10);
        queueFx({ kind: 'sfx', name: 'fanfare' });
        queueFx({ kind: 'confetti', count: 85 });
        queueFx({ kind: 'flashes', count: 10 });
      }
      winner.action = 'victory';
      ref.armRaise = 0.85;
    } else {
      winner.action = 'victory';
      ref.armRaise = 1.0;
      if (Math.random() < dt * 10) {
        spawnConfettiBurst(6);
        queueFx({ kind: 'confetti', count: 6 });
      }
    }

    if (cer.timer >= CEREMONY_DURATION) {
      completeCeremony();
    }
  }

  function skipCeremony() {
    if (state.screen !== 'ceremony') return;
    const cer = state.ceremony;
    cer.winner.hasBelt = true;
    cer.winner.action = 'victory';
    state.referee.holdingBelt = false;
    completeCeremony();
  }

  function completeCeremony() {
    els.ceremonySkipBar.classList.add('is-hidden');
    const { winner, loser, method } = state.ceremony;
    finishMatch(winner, loser, method);
  }

  function finishMatch(winner, loser, method) {
    state.screen = 'match_end';
    winner.action = 'victory';
    winner.hasBelt = true;
    if (loser.hp <= 0) loser.action = 'ko';

    const p1 = state.fighters[0];
    if (state.mode === 'ai') {
      if (winner === p1) {
        state.wins += 1;
        state.streak += 1;
      } else {
        state.streak = 0;
      }
      storage.set('ironRing_wins', state.wins);
      storage.set('ironRing_streak', state.streak);
    }

    const acc = p1.stats.thrown > 0
      ? Math.round((p1.stats.landed / p1.stats.thrown) * 100)
      : 0;

    syncHud();
    if (isOnlineHost() && net.connected) {
      sendNet(buildHostSnapshot());
    }
    showStatusOverlay({
      kicker: winner === p1 ? 'CHAMPIONSHIP VICTORY!' : 'BOUT COMPLETE',
      title: `${winner.profile.name} WINS THE BELT!`,
      subtitle:
        winner === p1
          ? `Undisputed victory by ${method}.`
          : `${winner.profile.name} claims the belt via ${method}.`,
      primaryLabel: 'REMATCH',
      showStats: true,
      statsData: {
        landed: `${p1.stats.landed} / ${p1.stats.thrown} (${acc}%)`,
        counters: String(p1.stats.counters),
        kds: String(p1.totalKnockdowns),
        method
      }
    });
  }

  // --- Visual Effects Helpers ---
  function triggerShake(magnitude, duration) {
    state.shakeMagnitude = magnitude;
    state.shakeTimer = duration;
  }

  function triggerCameraFlashes(count = 4) {
    for (let i = 0; i < count; i++) {
      state.cameraFlashes.push({
        x: 50 + Math.random() * (CANVAS_W - 100),
        y: 215 + Math.random() * 80,
        radius: 14 + Math.random() * 18,
        life: 0.14 + Math.random() * 0.14,
        maxLife: 0.28
      });
    }
  }

  function updateCameraFlashes(dt) {
    // Occasional ambient camera flash in the stadium crowd
    if (Math.random() < dt * 2.2) {
      triggerCameraFlashes(1);
    }
    for (let i = state.cameraFlashes.length - 1; i >= 0; i--) {
      state.cameraFlashes[i].life -= dt;
      if (state.cameraFlashes[i].life <= 0) state.cameraFlashes.splice(i, 1);
    }
  }

  function spawnParticles(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 90 + Math.random() * 240;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        size: 2.5 + Math.random() * 3.5,
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6
      });
    }
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
  }

  function spawnConfettiBurst(count) {
    const palette = ['#f5b700', '#ffd447', '#38bdf8', '#ef4444', '#f8fafc'];
    for (let i = 0; i < count; i++) {
      state.confetti.push({
        x: 180 + Math.random() * (CANVAS_W - 360),
        y: -10 - Math.random() * 80,
        vx: (Math.random() - 0.5) * 140,
        vy: 90 + Math.random() * 140,
        w: 6 + Math.random() * 5,
        h: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 8,
        color: palette[i % palette.length],
        life: 3.4 + Math.random() * 1.4
      });
    }
  }

  function updateConfetti(dt) {
    for (let i = state.confetti.length - 1; i >= 0; i--) {
      const c = state.confetti[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vRot * dt;
      c.life -= dt;
      if (c.life <= 0 || c.y > CANVAS_H + 20) state.confetti.splice(i, 1);
    }
  }

  function spawnCallout(x, y, text, color) {
    state.callouts.push({
      x,
      y,
      text,
      color,
      life: 0.85,
      maxLife: 0.85
    });
  }

  function updateCallouts(dt) {
    for (let i = state.callouts.length - 1; i >= 0; i--) {
      const c = state.callouts[i];
      c.y -= 38 * dt;
      c.life -= dt;
      if (c.life <= 0) state.callouts.splice(i, 1);
    }
  }

  // --- HUD Synchronization ---
  function syncHud() {
    els.hudWins.textContent = state.wins;
    els.hudStreak.textContent = state.streak;

    const mins = Math.floor(state.timer / 60);
    const secs = Math.floor(state.timer % 60);
    els.roundTimer.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    els.roundLabel.textContent = `ROUND ${state.round} / ${MAX_ROUNDS}`;

    const [p1, p2] = state.fighters;
    if (!p1 || !p2) return;

    const p1Pct = Math.max(0, (p1.hp / p1.maxHp) * 100);
    const p2Pct = Math.max(0, (p2.hp / p2.maxHp) * 100);

    els.p1Hp.style.width = `${p1Pct}%`;
    els.p1HpTrail.style.width = `${p1Pct}%`;
    els.p1HpText.textContent = Math.ceil(p1.hp);
    els.p1Stamina.style.width = `${p1.stamina}%`;
    els.p1Special.style.width = `${p1.special}%`;
    const localFighter = isOnlineGuest() ? p2 : p1;
    els.p1Special.classList.toggle('is-ready', p1.special >= 100);
    els.btnSpecialP1.classList.toggle('is-ready', localFighter.special >= 100);
    els.p1Kd.textContent = `KD: ${p1.roundKnockdowns}`;

    els.p2Hp.style.width = `${p2Pct}%`;
    els.p2HpTrail.style.width = `${p2Pct}%`;
    els.p2HpText.textContent = Math.ceil(p2.hp);
    els.p2Stamina.style.width = `${p2.stamina}%`;
    els.p2Special.style.width = `${p2.special}%`;
    els.p2Special.classList.toggle('is-ready', p2.special >= 100);
    els.p2Kd.textContent = `KD: ${p2.roundKnockdowns}`;
  }

  // --- 2D Canvas Rendering ---
  function render() {
    ctx.save();

    if (state.shakeTimer > 0) {
      const mag = state.shakeMagnitude * (state.shakeTimer / 0.25);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    drawArenaBackground();
    drawRingFloorAndRopesBack();

    // Draw Referee behind fighters in ring depth
    drawReferee(state.referee);

    const [p1, p2] = state.fighters;
    if (p1 && p2) {
      const order = p1.action === 'strike' ? [p2, p1] : [p1, p2];
      order.forEach(drawFighter);
    }

    drawRingRopesFront();
    drawParticles();
    drawConfetti();
    drawCallouts();
    drawBanner();

    ctx.restore();
  }

  function drawArenaBackground() {
    const now = performance.now() * 0.001;
    const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    grad.addColorStop(0, '#05070e');
    grad.addColorStop(0.5, '#11182c');
    grad.addColorStop(1, '#04060b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Overhead Stadium Light Truss & Pulsing Bulbs
    ctx.fillStyle = '#0c101b';
    ctx.fillRect(110, 0, CANVAS_W - 220, 18);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(110, 1, CANVAS_W - 220, 17);

    for (let lx = 150; lx <= CANVAS_W - 150; lx += 50) {
      const pulse = 0.55 + 0.45 * Math.sin(now * 4 + lx * 0.05);
      const isCorner = lx < 320 || lx > CANVAS_W - 320;
      const glowColor = state.screen === 'ceremony'
        ? `rgba(255, 212, 71, ${0.7 + pulse * 0.3})`
        : isCorner
          ? (lx < CANVAS_W / 2 ? `rgba(96, 165, 250, ${0.5 + pulse * 0.4})` : `rgba(248, 113, 113, ${0.5 + pulse * 0.4})`)
          : `rgba(253, 224, 71, ${0.45 + pulse * 0.4})`;
      ctx.fillStyle = glowColor;
      ctx.beginPath();
      ctx.arc(lx, 18, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sweeping Volumetric Spotlights
    const beams = [
      { ox: 200, tx: 330 + Math.sin(now * 0.9) * 140, color: '59, 130, 246', alpha: 0.16 + state.lightPulse * 0.09 },
      { ox: 430, tx: 520 + Math.cos(now * 0.7) * 120, color: '245, 183, 0', alpha: 0.19 + state.lightPulse * 0.12 },
      { ox: 670, tx: 580 + Math.sin(now * 0.75 + 1.2) * 120, color: '245, 183, 0', alpha: 0.19 + state.lightPulse * 0.12 },
      { ox: 900, tx: 770 + Math.cos(now * 0.85) * 140, color: '239, 68, 68', alpha: 0.16 + state.lightPulse * 0.09 }
    ];

    beams.forEach((b) => {
      const targetX = state.screen === 'ceremony' && state.ceremony.winner
        ? state.ceremony.winner.x
        : b.tx;
      const beamGrad = ctx.createLinearGradient(b.ox, 16, targetX, 420);
      beamGrad.addColorStop(0, `rgba(${b.color}, ${b.alpha})`);
      beamGrad.addColorStop(0.75, `rgba(${b.color}, ${b.alpha * 0.35})`);
      beamGrad.addColorStop(1, `rgba(${b.color}, 0)`);

      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(b.ox - 24, 16);
      ctx.lineTo(b.ox + 24, 16);
      ctx.lineTo(targetX + 145, 430);
      ctx.lineTo(targetX - 145, 430);
      ctx.closePath();
      ctx.fill();
    });

    // Animated Crowd Silhouettes
    const crowdTime = now * 3;
    state.crowd.forEach((c) => {
      const excited = state.screen === 'knockdown' || state.screen === 'ceremony' || state.bannerTimer > 0;
      const bounce = excited
        ? Math.abs(Math.sin(crowdTime * 2.5 + c.phase)) * 7
        : Math.sin(crowdTime + c.phase) * 1.5;
      ctx.fillStyle = `rgb(${c.shade}, ${c.shade + 4}, ${c.shade + 12})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y - bounce, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(c.x - c.r * 1.15, c.y + c.r * 0.6 - bounce, c.r * 2.3, 45);
    });

    // Camera Flashes in the Crowd
    state.cameraFlashes.forEach((fl) => {
      const alpha = Math.max(0, fl.life / fl.maxLife);
      const rg = ctx.createRadialGradient(fl.x, fl.y, 1, fl.x, fl.y, fl.radius);
      rg.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      rg.addColorStop(0.4, `rgba(253, 224, 71, ${alpha * 0.55})`);
      rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, fl.radius, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawRingFloorAndRopesBack() {
    ctx.fillStyle = '#141b2d';
    ctx.fillRect(90, FLOOR_Y, CANVAS_W - 180, CANVAS_H - FLOOR_Y);

    const floorGrad = ctx.createLinearGradient(0, 340, 0, FLOOR_Y + 38);
    floorGrad.addColorStop(0, '#1e293b');
    floorGrad.addColorStop(1, '#263449');
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.moveTo(130, 340);
    ctx.lineTo(CANVAS_W - 130, 340);
    ctx.lineTo(CANVAS_W - 75, FLOOR_Y + 38);
    ctx.lineTo(75, FLOOR_Y + 38);
    ctx.closePath();
    ctx.fill();

    // Glowing Center Ring Emblem
    ctx.save();
    ctx.strokeStyle = `rgba(245, 183, 0, ${0.26 + state.lightPulse * 0.35})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(CANVAS_W / 2, 402, 128, 33, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawCornerPost(RING_LEFT - 18, '#2563eb');
    drawCornerPost(RING_RIGHT + 18, '#dc2626');

    const bounceOffset = Math.sin(state.ropeBounce * Math.PI * 3) * 4 * state.ropeBounce;
    [252, 286, 320].forEach((ry, i) => {
      ctx.strokeStyle = i === 0 ? '#ef4444' : i === 1 ? '#e2e8f0' : '#3b82f6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(RING_LEFT - 18, ry);
      ctx.quadraticCurveTo(CANVAS_W / 2, ry + bounceOffset, RING_RIGHT + 18, ry);
      ctx.stroke();
    });
  }

  function drawRingRopesFront() {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(75, FLOOR_Y + 38);
    ctx.lineTo(CANVAS_W - 75, FLOOR_Y + 38);
    ctx.stroke();
  }

  function drawCornerPost(x, color) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(x - 7, 232, 14, 152);
    ctx.fillStyle = color;
    ctx.fillRect(x - 13, 244, 26, 94);
    ctx.fillStyle = '#f5b700';
    ctx.fillRect(x - 9, 228, 18, 8);
  }

  function drawReferee(ref) {
    ctx.save();
    ctx.translate(ref.x, ref.y);
    ctx.scale(0.9, 0.9);

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    const dir = ref.facing;
    const step = Math.sin(ref.walkPhase) * 4;

    // Trousers / Legs
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -54);
    ctx.lineTo(-11 - step, -6);
    ctx.moveTo(8, -54);
    ctx.lineTo(11 + step, -6);
    ctx.stroke();

    // Shoes
    ctx.fillStyle = '#030712';
    ctx.fillRect(-17 - step, -8, 14, 8);
    ctx.fillRect(5 + step, -8, 14, 8);

    // Striped Referee Shirt
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-18, -104, 36, 52, 6);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    for (let sx = -14; sx <= 10; sx += 8) {
      ctx.fillRect(sx, -104, 4, 52);
    }

    // Bow Tie
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-6, -102);
    ctx.lineTo(6, -96);
    ctx.lineTo(6, -102);
    ctx.lineTo(-6, -96);
    ctx.closePath();
    ctx.fill();

    // Head & Hair
    ctx.fillStyle = '#e0ac89';
    ctx.beginPath();
    ctx.arc(0, -120, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(0, -124, 13.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(dir * 5, -121, 2, 0, Math.PI * 2);
    ctx.fill();

    // Referee Arms
    const raisedY = -104 - ref.armRaise * 44;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-16, -96);
    ctx.lineTo(-24, -70);
    ctx.moveTo(16, -96);
    ctx.lineTo(dir * 26, raisedY);
    ctx.stroke();

    ctx.fillStyle = '#e0ac89';
    ctx.beginPath();
    ctx.arc(-24, -70, 5, 0, Math.PI * 2);
    ctx.arc(dir * 26, raisedY, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Holding Championship Belt before awarding
    if (ref.holdingBelt) {
      drawChampionshipBelt(dir * 22, -82, 0.85);
    }

    // Knockdown Count Badge above Referee Hand
    if (state.screen === 'knockdown' && state.kdCount > 0) {
      ctx.fillStyle = '#f5b700';
      ctx.font = '800 22px "Bebas Neue", Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(state.kdCount), dir * 26, raisedY - 14);
    }

    ctx.restore();
  }

  function drawChampionshipBelt(x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Black Leather Strap
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-30, -8, 60, 16, 5);
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Side Gold Plates
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(-18, 0, 5, 0, Math.PI * 2);
    ctx.arc(18, 0, 5, 0, Math.PI * 2);
    ctx.fill();

    // Main Gold Center Plate
    ctx.fillStyle = '#f5b700';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Ruby Center Gem
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawFighter(f) {
    const p = f.profile;
    const isDown = f.action === 'knockdown' || f.action === 'ko';
    const bob = f.action === 'idle' ? Math.sin(f.bobPhase) * 4 : 0;
    const dodgeOffsetY = f.action === 'dodge' ? 24 : 0;
    const dodgeLean = f.action === 'dodge' ? -f.facing * 18 : 0;
    const hitLean = f.action === 'hitstun' ? -f.facing * 16 : 0;
    const victoryLift = f.action === 'victory' ? Math.abs(Math.sin(f.bobPhase * 1.4)) * 12 : 0;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(f.x, FLOOR_Y + 6, isDown ? 58 : 34, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(f.x, FLOOR_Y - victoryLift);

    if (isDown) {
      ctx.translate(0, -14);
      ctx.rotate(-f.facing * (Math.PI / 2));
    }

    const dir = f.facing;
    const torsoX = dodgeLean + hitLean;
    const hipY = -56 + bob + dodgeOffsetY;
    const shoulderY = -104 + bob + dodgeOffsetY;

    // Legs & Boots
    ctx.lineCap = 'round';
    ctx.lineWidth = 14;
    ctx.strokeStyle = p.skin;
    ctx.beginPath();
    ctx.moveTo(torsoX - dir * 10, hipY);
    ctx.lineTo(-dir * 20, -24);
    ctx.lineTo(-dir * 24, -4);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(torsoX + dir * 10, hipY);
    ctx.lineTo(dir * 18, -22);
    ctx.lineTo(dir * 22, -4);
    ctx.stroke();

    ctx.fillStyle = p.trunks;
    ctx.fillRect(-dir * 24 - 9, -12, 18, 12);
    ctx.fillRect(dir * 22 - 9, -12, 18, 12);

    // Trunks
    ctx.fillStyle = p.trunks;
    ctx.beginPath();
    ctx.roundRect(torsoX - 22, hipY - 10, 44, 28, 6);
    ctx.fill();
    ctx.fillStyle = p.trim;
    ctx.fillRect(torsoX - 22, hipY - 10, 44, 6);

    // Championship Belt worn around waist if awarded!
    if (f.hasBelt) {
      drawChampionshipBelt(torsoX, hipY - 6, 0.92);
    }

    // Torso
    ctx.fillStyle = f.flashTimer > 0 ? '#ffffff' : p.skin;
    ctx.beginPath();
    ctx.moveTo(torsoX - 18, hipY - 8);
    ctx.lineTo(torsoX - 24, shoulderY);
    ctx.lineTo(torsoX + 24, shoulderY);
    ctx.lineTo(torsoX + 18, hipY - 8);
    ctx.closePath();
    ctx.fill();

    // Head (Uploaded Photo Cutout, Background Removed!)
    const headX = torsoX + dir * 4;
    const headY = shoulderY - 26;
    drawFighterHead(f, headX, headY, dir);

    // Arms & Gloves
    let leadGlove = { x: torsoX + dir * 32, y: shoulderY + 6 };
    let rearGlove = { x: torsoX + dir * 16, y: shoulderY + 14 };

    if (f.action === 'block') {
      leadGlove = { x: headX + dir * 20, y: headY + 8 };
      rearGlove = { x: headX + dir * 11, y: headY + 14 };
    } else if (f.action === 'victory') {
      leadGlove = { x: torsoX + dir * 24, y: headY - 40 };
      rearGlove = { x: torsoX - dir * 24, y: headY - 40 };
    } else if (f.action === 'windup') {
      const pName = f.currentPunch;
      if (pName === 'jab') {
        leadGlove = { x: torsoX + dir * 10, y: shoulderY + 10 };
      } else if (pName === 'uppercut') {
        rearGlove = { x: torsoX - dir * 10, y: hipY - 6 };
      } else {
        rearGlove = { x: torsoX - dir * 16, y: shoulderY + 8 };
      }
    } else if (f.action === 'strike') {
      const pName = f.currentPunch;
      const spec = PUNCH_SPECS[pName];
      const reach = spec.range * 0.56;
      if (pName === 'jab') {
        leadGlove = { x: torsoX + dir * reach, y: shoulderY - 6 };
      } else if (pName === 'uppercut') {
        rearGlove = { x: torsoX + dir * (reach * 0.85), y: headY - 12 };
      } else if (pName === 'special') {
        rearGlove = { x: torsoX + dir * (reach + 14), y: shoulderY - 4 };
      } else {
        rearGlove = { x: torsoX + dir * reach, y: shoulderY - 4 };
      }
    }

    drawArmAndGlove(
      torsoX - dir * 12,
      shoulderY + 8,
      rearGlove.x,
      rearGlove.y,
      p.skin,
      f.action === 'windup' && f.currentPunch === 'special' ? '#f5b700' : p.gloves,
      f.currentPunch === 'special' && f.action === 'strike'
    );

    drawArmAndGlove(
      torsoX + dir * 14,
      shoulderY + 8,
      leadGlove.x,
      leadGlove.y,
      p.skin,
      p.gloves,
      false
    );

    ctx.restore();
  }

  function drawFighterHead(f, headX, headY, dir) {
    const img = f.headImg;
    if (img && img.loaded && img.naturalWidth > 0) {
      const drawH = 60;
      const aspect = img.naturalWidth / img.naturalHeight;
      const drawW = drawH * aspect;

      ctx.save();
      ctx.translate(headX, headY);
      ctx.scale(dir, 1);
      if (f.action === 'hitstun') {
        ctx.rotate(-0.18);
      }
      ctx.drawImage(img, -drawW * 0.5, -drawH * 0.52, drawW, drawH);

      if (f.flashTimer > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.arc(0, -2, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // Fallback vector head while image loads
    const p = f.profile;
    ctx.fillStyle = f.flashTimer > 0 ? '#ffffff' : p.skin;
    ctx.beginPath();
    ctx.arc(headX, headY, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.hair;
    ctx.beginPath();
    ctx.arc(headX - dir * 2, headY - 5, 16, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  function drawArmAndGlove(sx, sy, gx, gy, skinColor, gloveColor, hasAura) {
    ctx.strokeStyle = skinColor;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo((sx + gx) * 0.5, (sy + gy) * 0.5 + 10);
    ctx.lineTo(gx, gy);
    ctx.stroke();

    if (hasAura) {
      ctx.fillStyle = 'rgba(245, 183, 0, 0.35)';
      ctx.beginPath();
      ctx.arc(gx, gy, 24, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = gloveColor;
    ctx.beginPath();
    ctx.arc(gx, gy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawParticles() {
    state.particles.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function drawConfetti() {
    state.confetti.forEach((c) => {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
      ctx.restore();
    });
  }

  function drawCallouts() {
    ctx.textAlign = 'center';
    ctx.font = '800 18px "Inter", sans-serif';
    state.callouts.forEach((c) => {
      ctx.globalAlpha = Math.min(1, c.life / c.maxLife);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillText(c.text, c.x + 1.5, c.y + 1.5);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
    });
    ctx.globalAlpha = 1;
  }

  function drawBanner() {
    if (state.bannerTimer <= 0 || !state.bannerText) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '700 54px "Bebas Neue", Impact, sans-serif';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.fillText(state.bannerText, CANVAS_W / 2 + 3, 135 + 3);
    ctx.fillStyle = '#f5b700';
    ctx.fillText(state.bannerText, CANVAS_W / 2, 135);

    if (state.screen === 'knockdown' && state.kdTarget && state.kdTarget === getLocalFighter()) {
      ctx.font = '700 18px "Inter", sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('MASH J / K / L TO GET BACK UP!', CANVAS_W / 2, 172);
    }
    ctx.restore();
  }

  // --- Main Loop ---
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  state.fighters = [
    createFighter(0, PLAYER_STYLE, 370, 1),
    createFighter(1, OPPONENTS.ricky, 730, -1)
  ];
  syncHud();
  requestAnimationFrame(loop);
})();
