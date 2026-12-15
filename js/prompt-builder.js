// Prompt Builder Studio (2026-12-15): shot size + batas frame, focal
// length, warna cahaya, film stock. Logika murni tanpa DOM supaya bisa
// diuji node. Sumber ilmu: ~/workspace/ilmu/prompt-shot-lensa-cahaya-filmstock.md
// (Reel Promptwise + Everygen). Frasa builder dikelola terpisah dari
// prompt utama lalu digabung saat kirim, jadi ganti pilihan tidak dobel.

export const PB_GROUPS = [
  {
    key: 'shot', label: '🎥 Shot & batas frame',
    options: [
      { id: 'wide', chip: 'Wide shot', sub: 'full scene', shot_size: 'wide shot', frame_boundary: 'full scene', phrase: 'wide shot, full scene' },
      { id: 'medium', chip: 'Medium shot', sub: 'waist up', shot_size: 'medium shot', frame_boundary: 'waist up', phrase: 'medium shot, waist up' },
      { id: 'closeup', chip: 'Close-up', sub: 'head and shoulders', shot_size: 'close-up', frame_boundary: 'head and shoulders', phrase: 'close-up, head and shoulders' },
      { id: 'extreme', chip: 'Extreme close-up', sub: 'face only', shot_size: 'extreme close-up', frame_boundary: 'face only', phrase: 'extreme close-up, face only' },
    ],
  },
  {
    key: 'focal', label: '🔭 Lensa (focal length)',
    options: [
      { id: '24', chip: '24mm', sub: 'ruang dalam', focal_mm: 24, phrase: '24mm lens' },
      { id: '50', chip: '50mm', sub: 'mirip mata', focal_mm: 50, phrase: '50mm lens' },
      { id: '85', chip: '85mm', sub: 'wajah natural', focal_mm: 85, phrase: '85mm lens' },
      { id: '135', chip: '135mm', sub: 'latar hilang', focal_mm: 135, phrase: '135mm lens' },
      { id: '200', chip: '200mm', sub: 'latar terkompresi', focal_mm: 200, phrase: '200mm lens, compressed background' },
    ],
  },
  {
    key: 'light', label: '💡 Warna cahaya',
    options: [
      { id: 'moonlight', chip: 'Moonlight', sub: 'cold blue', light_color: 'moonlight cold blue', phrase: 'moonlight, cold blue light, deep shadows' },
      { id: 'blue_hour', chip: 'Blue hour', sub: 'deep blue', light_color: 'blue hour deep blue', phrase: 'blue hour, deep blue light' },
      { id: 'overcast', chip: 'Overcast', sub: 'soft gray', light_color: 'overcast soft gray', phrase: 'overcast soft gray light' },
      { id: 'daylight_5600k', chip: '5600K daylight', sub: 'bersih, anti-oranye', light_color: '5600K daylight', phrase: '5600K daylight, clean neutral color' },
      { id: 'golden_hour', chip: 'Golden hour', sub: 'sengaja oranye', light_color: 'golden hour', phrase: 'golden hour warm light' },
    ],
  },
  {
    key: 'stock', label: '🎞️ Film stock',
    options: [
      { id: 'portra400', chip: 'Kodak Portra 400', sub: 'kulit lembut', film_stock: 'Kodak Portra 400', phrase: 'Kodak Portra 400, 35mm film photo' },
      { id: 'superia400', chip: 'Fuji Superia 400', sub: 'disposable 2000an', film_stock: 'Fuji Superia 400', phrase: 'Fuji Superia 400, 35mm film photo' },
      { id: 'ektachrome', chip: 'Kodak Ektachrome E100', sub: 'punchy saturasi', film_stock: 'Kodak Ektachrome E100', phrase: 'Kodak Ektachrome E100, 35mm film photo' },
      { id: 'trix400', chip: 'Kodak Tri-X 400', sub: 'B/W grain kasar', film_stock: 'Kodak Tri-X 400', phrase: 'Kodak Tri-X 400, 35mm film photo' },
      { id: 'cinestill800t', chip: 'CineStill 800T', sub: 'glow lampu neon', film_stock: 'CineStill 800T', phrase: 'CineStill 800T, 35mm film photo' },
    ],
  },
];

export const PB_PRESETS = [
  { id: 'extreme_sports', chip: '🏂 Extreme Sports Daylight', sel: { shot: 'closeup', focal: '200', light: 'daylight_5600k', stock: 'ektachrome' } },
  { id: 'night_neon', chip: '🌃 Night Neon', sel: { shot: 'medium', focal: '85', light: 'moonlight', stock: 'cinestill800t' } },
  { id: 'retro_disposable', chip: '📸 Retro Disposable', sel: { shot: 'medium', focal: '50', light: 'overcast', stock: 'superia400' } },
  { id: 'produk_akurat', chip: '🎧 Produk Akurat', sel: { shot: 'closeup', focal: '85', light: 'daylight_5600k', stock: 'portra400' } },
];

const OPTION_BY_ID = {};
for (const group of PB_GROUPS)
  for (const opt of group.options) OPTION_BY_ID[group.key + ':' + opt.id] = opt;

// Normalisasi pilihan dari draft/prefill: hanya id yang dikenal.
export function normalizeSelection(raw) {
  const sel = { shot: null, focal: null, light: null, stock: null };
  if (!raw || typeof raw !== 'object') return sel;
  for (const group of PB_GROUPS) {
    const id = raw[group.key];
    if (id && OPTION_BY_ID[group.key + ':' + id]) sel[group.key] = String(id);
  }
  return sel;
}

export function selectionParts(sel) {
  const clean = normalizeSelection(sel);
  const parts = [];
  for (const group of PB_GROUPS) {
    const id = clean[group.key];
    if (!id) continue;
    const opt = OPTION_BY_ID[group.key + ':' + id];
    parts.push({ group: group.key, id, phrase: opt.phrase, chip: opt.chip });
  }
  return parts;
}

// Frasa Inggris gabungan, urutan baku: shot, lensa, cahaya, stok.
export function buildPhrase(sel) {
  return selectionParts(sel).map(p => p.phrase).join(', ');
}

export function hasSelection(sel) {
  return selectionParts(sel).length > 0;
}

// Metadata terstruktur yang ikut terkirim dalam command.
export function builderMetadata(sel) {
  const clean = normalizeSelection(sel);
  if (!hasSelection(clean)) return null;
  const meta = { phrase: buildPhrase(clean) };
  const shot = clean.shot && OPTION_BY_ID['shot:' + clean.shot];
  if (shot) { meta.shot_size = shot.shot_size; meta.frame_boundary = shot.frame_boundary; }
  const focal = clean.focal && OPTION_BY_ID['focal:' + clean.focal];
  if (focal) meta.focal_mm = focal.focal_mm;
  const light = clean.light && OPTION_BY_ID['light:' + clean.light];
  if (light) meta.light_color = light.light_color;
  const stock = clean.stock && OPTION_BY_ID['stock:' + clean.stock];
  if (stock) meta.film_stock = stock.film_stock;
  return meta;
}

// Gabung prompt utama + frasa builder tepat sekali. Bila frasa sudah ada
// di prompt (mis. hasil edit manual), tidak ditambah lagi.
export function mergePrompt(prompt, sel) {
  const base = String(prompt || '').trim();
  const phrase = buildPhrase(sel);
  if (!phrase) return base;
  if (base.toLowerCase().includes(phrase.toLowerCase())) return base;
  return base ? base.replace(/[.\s]+$/, '') + '. ' + phrase : phrase;
}

const BOUNDARY_WORDS = /(head and shoulders|waist up|face only|full scene|full body|upper body|chest up|shoulders up)/i;
const LIGHT_WORDS = /(moonlight|blue hour|overcast|5600k|daylight|golden hour|cold blue|deep blue|soft gray|neon light|night light)/i;
const STOCK_WORDS = /(portra|superia|ektachrome|tri-x|cinestill|film stock|35mm film)/i;

// Peringatan cerdas (nudge, tidak memblokir).
export function builderWarnings(prompt, sel) {
  const text = String(prompt || '');
  const clean = normalizeSelection(sel);
  const warnings = [];
  if (/close[-\s]?up/i.test(text) && !clean.shot && !BOUNDARY_WORDS.test(text))
    warnings.push('⚠️ "Close-up" tanpa batas frame itu ambigu buat AI — pilih shot di atas (mis. Close-up · head and shoulders) atau sebut batasnya di prompt.');
  if (!clean.light && !LIGHT_WORDS.test(text))
    warnings.push('⚠️ Warna cahaya belum dipilih — AI bakal default golden hour dan hasilnya oranye. Pilih cahaya di atas, mis. 5600K daylight buat warna bersih.');
  if (/\bcinematic\b/i.test(text) && !clean.stock && !STOCK_WORDS.test(text))
    warnings.push('⚠️ "Cinematic" saja bukan look — pilih film stock di atas biar warna dan grain-nya jelas.');
  return warnings;
}
