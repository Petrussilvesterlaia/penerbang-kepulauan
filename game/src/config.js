// Penerbang Kepulauan — config.js
// Satu-satunya tempat angka-angka dunia tinggal: ukuran dunia, pulau-pulau,
// landasan, ring, desa, konstanta fisika arcade, dan palet golden hour.
// Tidak ada logika di sini, hanya data, supaya penyeimbangan cukup mengedit berkas ini.

export const WORLD = {
  // Ukuran kanvas logis; kanvas diskalakan ke jendela oleh main.js.
  width: 1280,
  height: 720,
  // Garis horizon (dari atas kanvas) saat pesawat terbang datar.
  horizonY: 300,
  // Jarak fokus proyeksi pseudo-3D (piksel per satuan jarak-pandang).
  focal: 760,
  // Jarak pandang maksimum; yang lebih jauh tidak digambar.
  viewDistance: 5200,
};

// Pulau-pulau di kepulauan ini. Koordinat dunia dalam meter, x ke timur, z ke selatan.
// hillH = tinggi bukit tertinggi pulau (meter). Menabrak bukit = jatuh.
export const ISLANDS = [
  { id: 'home', name: 'Pulau Merdeka', x: 0, z: 0, radius: 620, hillH: 55, hillDx: -190, hillDz: -250, kind: 'home' },
  { id: 'kelapa', name: 'Pulau Kelapa', x: 1750, z: 850, radius: 480, hillH: 120, hillDx: 0, hillDz: 0, kind: 'village' },
  { id: 'batu', name: 'Pulau Batu', x: -1350, z: 1250, radius: 380, hillH: 210, hillDx: 0, hillDz: 0, kind: 'rock' },
  { id: 'senja', name: 'Pulau Senja', x: 2350, z: -950, radius: 520, hillH: 90, hillDx: 0, hillDz: 0, kind: 'island' },
  { id: 'kabut', name: 'Pulau Kabut', x: -2100, z: -1150, radius: 430, hillH: 170, hillDx: 0, hillDz: 0, kind: 'island' },
  { id: 'karang', name: 'Karang Panjang', x: 850, z: -1950, radius: 300, hillH: 40, hillDx: 0, hillDz: 0, kind: 'rock' },
  { id: 'ombak', name: 'Pulau Ombak', x: -900, z: 2350, radius: 350, hillH: 70, hillDx: 0, hillDz: 0, kind: 'island' },
];

// Landasan di Pulau Merdeka: membujur timur-barat, mulai di tengah pulau.
export const RUNWAY = {
  islandId: 'home',
  // Titik awal (ambang) dan ujung landasan dalam koordinat dunia.
  x0: -260, z0: 60,
  x1: 420, z1: 60,
  // Lebar landasan (meter) dan arah pendaratan yang benar (radian, 0 = timur).
  width: 40,
  heading: 0,
};

// Delapan ring emas untuk misi Ring Run: posisi dunia + ketinggian tengah ring (meter).
export const RINGS = [
  { x: 700, z: 120, y: 150, r: 26 },
  { x: 1250, z: 420, y: 190, r: 26 },
  { x: 1750, z: 850, y: 220, r: 26 },
  { x: 1500, z: 1500, y: 170, r: 26 },
  { x: 700, z: 1750, y: 210, r: 26 },
  { x: -300, z: 1450, y: 160, r: 26 },
  { x: -950, z: 900, y: 200, r: 26 },
  { x: -650, z: 250, y: 150, r: 26 },
];

// Desa target misi Supply Drop: di Pulau Kelapa, ditandai lingkaran jerami.
export const VILLAGE = {
  islandId: 'kelapa',
  x: 1750, z: 850,
  targetRadius: 55,
  crates: 3,
};

// Fisika arcade pesawat prop kecil.
export const PLANE = {
  // Kecepatan jelajah (m/detik) pada throttle penuh dan throttle nol.
  minSpeed: 24,
  maxSpeed: 78,
  // Seberapa cepat kecepatan mengejar targetnya (per detik).
  speedResponse: 0.55,
  // Pitch maksimum (radian) saat menanjak / menukik.
  maxPitch: 0.38,
  // Seberapa cepat pitch mengejar perintah (per detik).
  pitchResponse: 2.2,
  // Laju belok maksimum (radian/detik) pada kecepatan penuh.
  turnRate: 0.62,
  // Di bawah kecepatan ini pesawat kehilangan daya angkat dan turun sendiri.
  stallSpeed: 20,
  // Laju turun saat stall (m/detik).
  stallSink: 14,
  // Bahan bakar: 100 penuh; laju habis per detik pada throttle penuh.
  fuelDrainFull: 0.42,
  fuelDrainIdle: 0.10,
  // Mendarat di landasan mengisi bahan bakar penuh.
  refuelOnLanding: true,
};

// Angin tetap + hembusan: arah dan kekuatan (m/detik).
export const WIND = {
  x: 5.0,
  z: -2.5,
  gustStrength: 2.2,
  gustPeriod: 9,
};

// Skor.
export const SCORE = {
  ring: 100,
  ringTimeBonusPerSecond: 5,
  landing: 500,
  landingSoftBonus: 200,
  dropBullseye: 300,
  dropNear: 150,
  dropFar: 50,
};

// Palet golden hour: langit, laut, dan darat dalam satu gaya hangat.
export const PALETTE = {
  skyTop: '#2e2a63',
  skyMid: '#c65d7b',
  skyLow: '#f6a45c',
  sunCore: '#fff3c4',
  sunGlow: '#ffb347',
  seaDeep: '#1d4e6b',
  seaShallow: '#3f8ea6',
  seaGlitter: '#ffd98a',
  sand: '#e8c98a',
  grass: '#4d8a4a',
  grassDark: '#356b38',
  hill: '#5d7a4a',
  hillTop: '#7d9a5e',
  runway: '#3c3f4a',
  runwayLine: '#f5f0dc',
  ringGold: '#ffc93c',
  ringNext: '#ffe27a',
  ringDone: '#7ee787',
  planeRed: '#c0392b',
  planeCream: '#f7ead1',
  planeDark: '#2c2f38',
  hudPanel: 'rgba(12, 18, 34, 0.62)',
  hudText: '#fdf6e3',
  hudAmber: '#ffcf5c',
  hudRed: '#ff6b5e',
  hudGreen: '#7ee787',
};

// Misi yang bisa dipilih di menu awal.
export const MISSIONS = [
  {
    id: 'rings',
    name: 'Ring Run',
    short: 'Terbang melewati 8 ring emas di atas kepulauan.',
    goal: 'Lewati semua 8 ring emas secepat mungkin.',
  },
  {
    id: 'landing',
    name: 'Island Landing',
    short: 'Mendarat mulus di landasan Pulau Merdeka.',
    goal: 'Mendarat di landasan dengan lembut: pelan dan lurus.',
  },
  {
    id: 'drop',
    name: 'Supply Drop',
    short: 'Jatuhkan 3 peti pasokan ke desa di Pulau Kelapa.',
    goal: 'Jatuhkan peti (SPASI) tepat di lingkaran desa.',
  },
];
