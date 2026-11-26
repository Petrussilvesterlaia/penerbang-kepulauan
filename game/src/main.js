// Penerbang Kepulauan — main.js
// Titik masuk game: loop utama, mesin status (menu / terbang / jeda / akhir),
// pengkabelan input → pesawat → misi → gambar, dan pose deterministik
// untuk tangkapan layar (?shot=cover|rings|landing). Tanpa parameter shot,
// game berjalan normal dan interaktif.

import { WORLD, WIND, MISSIONS } from './config.js';
import { Terrain } from './terrain.js';
import { PlaneState, drawPlane } from './plane.js';
import { MissionManager } from './missions.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import { drawHUD, drawMenu, drawPaused, drawEnd, pointInRect } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WORLD.width;
canvas.height = WORLD.height;

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');

const terrain = new Terrain();
const sound = new SoundEngine();
const input = new Input(canvas);

const game = {
  state: 'menu', // menu | flying | paused | won | crashed
  plane: new PlaneState(),
  mission: MISSIONS[0],
  missions: new MissionManager(terrain),
  score: 0,
  elapsed: 0,
  banner: '',
  bannerColor: '#fdf6e3',
  bannerUntil: 0,
  endTitle: '',
  endDetail: '',
  windLabel: '',
  time: 0,
  propSpin: 0,
  frozen: false,
};

game.showBanner = (text, color) => {
  game.banner = text;
  game.bannerColor = color || '#fdf6e3';
  game.bannerUntil = game.time + 2.6;
};

function startMission(missionId) {
  if (!game.frozen) {
    sound.ensure();
    sound.clickSound();
  }
  game.missions.setMission(missionId);
  game.mission = game.missions.mission;
  const pose = game.missions.startPose();
  const p = game.plane;
  p.resetForTakeoff();
  p.x = pose.x; p.z = pose.z; p.alt = pose.alt;
  p.heading = pose.heading; p.speed = pose.speed; p.throttle = pose.throttle;
  p.onGround = pose.onGround;
  game.score = 0;
  game.elapsed = 0;
  game.banner = '';
  game.endTitle = '';
  game.endDetail = '';
  game.state = 'flying';
}

function endGame(state, title, detail) {
  game.state = state;
  game.endTitle = title;
  game.endDetail = detail;
  if (state === 'won') sound.winFanfare();
  if (state === 'crashed') sound.crashSound();
}

// Angin saat ini: arah tetap + hembusan sinus yang berubah pelan.
function currentWind(t) {
  const g = Math.sin((t * Math.PI * 2) / WIND.gustPeriod) * WIND.gustStrength;
  return { x: WIND.x + g * 0.6, z: WIND.z + g * 0.4 };
}

function windLabel(w) {
  const deg = Math.round(((Math.atan2(-w.z, w.x) * 180) / Math.PI + 360) % 360);
  const speed = Math.round(Math.hypot(w.x, w.z) * 3.6);
  const dirs = ['T', 'TG', 'S', 'BD', 'B', 'BL', 'U', 'TL'];
  const name = dirs[Math.round(deg / 45) % 8];
  return `${name} ${speed} km/j`;
}

// --- Pose deterministik untuk tangkapan layar (dibekukan, tanpa fisika) ---
function setupShot(kind) {
  game.frozen = true;
  game.time = 0;
  if (kind === 'cover') {
    // Lepas landas di atas laut: landasan membentang di depan-bawah, ring pertama di depan.
    startMission('rings');
    const p = game.plane;
    p.x = 40; p.z = 60; p.alt = 55; p.heading = 0.0;
    p.speed = 58; p.throttle = 0.72; p.pitch = 0.10; p.bank = 0.06;
    p.onGround = false;
    game.elapsed = 9;
    game.score = 0;
    game.showBanner('RING 1 DI DEPAN — TERBANG LURUS!', '#ffcf5c');
    game.bannerUntil = 9999;
  } else if (kind === 'rings') {
    // Tengah Ring Run: ring ke-3 tepat di depan, dua ring sudah dilewati.
    startMission('rings');
    const p = game.plane;
    game.missions.ringIndex = 2;
    game.missions.ringsPassed = 2;
    p.x = 1500; p.z = 650; p.alt = 220; p.heading = 0.675;
    p.speed = 64; p.throttle = 0.8; p.pitch = 0.04; p.bank = -0.08;
    p.onGround = false;
    game.elapsed = 41;
    game.score = 240;
    game.showBanner('RING 3/8  +120', '#7ee787');
    game.bannerUntil = 9999;
  } else if (kind === 'landing') {
    // Pendekatan akhir: landasan lurus di depan, ketinggian rendah.
    startMission('landing');
    const p = game.plane;
    p.x = -950; p.z = 62; p.alt = 130; p.heading = 0.0;
    p.speed = 44; p.throttle = 0.34; p.pitch = -0.05; p.bank = 0.02;
    p.onGround = false;
    game.elapsed = 63;
    game.score = 0;
    game.showBanner('PENDEKATAN AKHIR — KURANGI THROTTLE', '#ffcf5c');
    game.bannerUntil = 9999;
  }
  game.state = 'flying';
}

function update(dt) {
  game.time += dt;
  const wind = currentWind(game.time);
  game.windLabel = windLabel(wind);

  if (game.state === 'flying' && !game.frozen) {
    game.elapsed += dt;
    game.plane.step(input, dt, wind, terrain);
    const result = game.missions.step(game, dt);
    if (result) {
      if (result.event === 'crash') {
        endGame('crashed', 'PESAWAT JATUH', result.reason);
      } else if (result.event === 'won') {
        endGame('won', 'MISI SELESAI!', result.reason);
      }
    }
    if (input.dropPressed) game.missions.dropCrate(game);
    if (game.banner && game.time > game.bannerUntil) game.banner = '';
    sound.update(game.plane.throttle, game.plane.speed, true);
  } else if (game.state === 'menu' || game.state === 'paused' || game.state === 'won' || game.state === 'crashed') {
    sound.update(0, 0, false);
  }

  if (input.pausePressed && (game.state === 'flying' || game.state === 'paused')) {
    game.state = game.state === 'flying' ? 'paused' : 'flying';
    sound.clickSound();
  }
  if (input.mutePressed) sound.toggleMute();
  if (input.restartPressed && (game.state === 'won' || game.state === 'crashed')) {
    startMission(game.mission.id);
  }
  game.propSpin += dt * (8 + game.plane.throttle * 30);
}

function render() {
  ctx.clearRect(0, 0, WORLD.width, WORLD.height);
  const t = game.frozen ? 0 : game.time;
  if (game.state === 'menu') {
    // Latar menu: pemandangan terbang pelan di atas laut (pesawat demo).
    const demo = { x: 200, z: 0, alt: 140, heading: 0.1 };
    terrain.drawWorld(ctx, demo, t, null);
    drawPlane(ctx, { alt: 140, bank: 0.08, throttle: 0.6 }, t, game.propSpin);
    const buttons = drawMenu(ctx, game);
    handleClicks(buttons, (b) => {
      if (b.missionId) startMission(b.missionId);
    });
    return;
  }

  terrain.drawWorld(ctx, game.plane, t, game.missions);
  drawPlane(ctx, game.plane, t, game.propSpin);
  if (game.state === 'flying' || game.state === 'paused') drawHUD(ctx, game);

  let buttons = null;
  if (game.state === 'paused') buttons = drawPaused(ctx);
  if (game.state === 'won' || game.state === 'crashed') buttons = drawEnd(ctx, game);
  if (buttons) {
    handleClicks(buttons, (b) => {
      sound.clickSound();
      if (b.label === 'LANJUT') game.state = 'flying';
      else if (b.label === 'TERBANG LAGI') startMission(game.mission.id);
      else if (b.label === 'MENU UTAMA') game.state = 'menu';
    });
  }
}

function handleClicks(buttons, onHit) {
  for (const click of input.takeClicks()) {
    sound.ensure();
    for (const b of buttons) {
      if (pointInRect(click.x, click.y, b)) {
        onHit(b);
        return;
      }
    }
  }
}

// --- Loop utama ---------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}

if (shotMode) {
  setupShot(shotMode);
} else {
  // Pose menu: pesawat demo terbang di atas laut saat menu tampil.
  game.plane.x = 200;
  game.plane.z = 0;
  game.plane.alt = 140;
}
requestAnimationFrame(frame);
