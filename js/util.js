// Util murni Aplikasi Agent (tanpa DOM, tanpa state): diekstrak dari
// index.html pada modularisasi Neon langkah 5 (2026-12-15). Semua fungsi
// di sini tidak bergantung pada closure aplikasi, jadi aman diimpor
// sebagai ES module same-origin dan diuji dengan node --check.

export function uid(prefix = 'id') {
  return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
}

// Escape WAJIB untuk semua teks dari agent/owner/server sebelum masuk
// innerHTML (teks elemen maupun atribut berkutip ganda).
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// URL media/link hanya boleh https:// atau data:image|video|audio lokal.
// Skema lain (javascript:, data:text/html, http:, blob:, relatif, dll.)
// tidak pernah dirender sebagai src/href. Mengembalikan '' bila tidak aman.
export function safeMediaUrl(value) {
  const url = String(value ?? '').trim();
  if (!url || /[\u0000-\u0020\u007f]/.test(url)) return '';
  if (/^data:image\/(png|jpe?g|gif|webp|avif|bmp);base64,[a-z0-9+/=\s]+$/i.test(url)) return url;
  if (/^data:video\/(mp4|webm|quicktime|ogg);base64,[a-z0-9+/=\s]+$/i.test(url)) return url;
  if (/^data:audio\/(mpeg|wav|x-wav|mp4|x-m4a|ogg);base64,[a-z0-9+/=\s]+$/i.test(url)) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' && parsed.hostname) return url;
  } catch (error) { /* bukan URL valid */ }
  return '';
}

// Pratinjau lokal (blob: hasil createObjectURL file pilihan sendiri)
// boleh tampil; selain itu aturan sama dengan safeMediaUrl.
export function safePreviewUrl(value) {
  const url = String(value ?? '').trim();
  if (/^blob:(https?:\/\/|null\/)[^\s"'<>]+$/.test(url)) return url;
  return safeMediaUrl(url);
}

export function safeFileName(name, fallback) {
  const clean = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim().slice(0, 120);
  return clean || fallback;
}

// Warna dari server (mis. themeColor profil agent) TIDAK boleh masuk
// atribut style mentah: nilai seperti `x" onerror="...` bisa membobol
// atribut dan jadi XSS. Hanya hex/rgb/hsl sederhana yang diterima.
export function safeCssColor(value, fallback = '') {
  const color = String(value ?? '').trim();
  if (/^#[0-9a-f]{3,8}$/i.test(color)) return color;
  if (/^(rgb|rgba|hsl|hsla)\(\s*[0-9.,%\s/]+\)$/i.test(color)) return color;
  return fallback;
}

export function clampPct(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function initials(name) {
  const clean = String(name || '?').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function formatTime(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.');
}

export function formatRelativeTime(timestamp) {
  const diff = Date.now() - timestamp;
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return 'Baru saja';
  if (diff < hour) return Math.floor(diff / minute) + ' menit lalu';
  if (diff < day) return Math.floor(diff / hour) + ' jam lalu';
  if (diff < 7 * day) return Math.floor(diff / day) + ' hari lalu';
  return new Date(timestamp).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatListTime(timestamp) {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return formatTime(timestamp);
  if (date.toDateString() === yesterday.toDateString()) return 'Kemarin';
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1).replace('.', ',') + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB';
}

export function normalizeTimestamp(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 100000000000 ? Math.round(value * 1000) : Math.round(value);
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? Date.now() : parsed;
}

export function agoText(timestamp) {
  const diff = Math.max(0, Date.now() - timestamp);
  const sec = Math.floor(diff / 1000);
  if (sec < 45) return 'baru saja';
  if (sec < 3600) return Math.max(1, Math.floor(sec / 60)) + ' menit lalu';
  if (sec < 86400) return Math.floor(sec / 3600) + ' jam lalu';
  return Math.floor(sec / 86400) + ' hari lalu';
}

export function ttlText(expiresAt) {
  if (!expiresAt) return '';
  const remain = expiresAt - Date.now();
  if (remain <= 0) return 'TTL habis';
  const sec = Math.ceil(remain / 1000);
  if (sec < 60) return 'sisa TTL ' + sec + ' detik';
  return 'sisa TTL ' + Math.floor(sec / 60) + ' menit ' + (sec % 60) + ' detik';
}

export function statusLabel(status) {
  const raw = String(status || '').trim().toLowerCase();
  if (raw === 'waiting_chain') return 'menunggu klip sebelumnya';
  if (['pending', 'waiting', 'queued', 'requeued', 'menunggu'].includes(raw)) return 'menunggu';
  if (['processing', 'working', 'in_progress', 'in-progress', 'running', 'claimed', 'dikerjakan'].includes(raw)) return 'dikerjakan';
  if (['done', 'completed', 'complete', 'success', 'selesai'].includes(raw)) return 'selesai';
  // Status lease/claim dari backend (claim_token): tampil apa adanya
  // sebagai kegagalan/kedaluwarsa, jangan disamarkan jadi "menunggu".
  if (['lease_failed', 'failed_lease', 'claim_failed', 'failed', 'error', 'gagal'].includes(raw)) return 'gagal';
  if (['lease_expired', 'claim_expired', 'expired', 'kedaluwarsa'].includes(raw)) return 'kedaluwarsa';
  if (['cancelled', 'canceled', 'dibatalkan'].includes(raw)) return 'dibatalkan';
  if (['awaiting_approval', 'awaiting-approval'].includes(raw)) return 'menunggu approve Owner';
  if (['blocked', 'terhalang'].includes(raw)) return 'terhalang';
  if (['skipped', 'skip', 'dilewati'].includes(raw)) return 'dilewati';
  // Status tak dikenal: tampilkan mentah (di-escape pemanggil), bukan pending.
  return raw || 'tidak diketahui';
}

export function mediaKindFromUrl(mediaUrl) {
  const clean = String(mediaUrl || '').split(/[?#]/)[0].toLowerCase();
  if (clean.startsWith('data:image/')) return 'photo';
  if (clean.startsWith('data:video/')) return 'video';
  if (clean.startsWith('data:audio/')) return 'audio';
  if (/\.(mp4|webm|mov|m4v)$/.test(clean)) return 'video';
  if (/\.(mp3|wav|m4a|aac|ogg)$/.test(clean)) return 'audio';
  if (/\.(jpg|jpeg|png|gif|webp|avif)$/.test(clean)) return 'photo';
  return null;
}

export function inferMediaType(mediaUrl, context) {
  const clean = String(mediaUrl || '').split(/[?#]/)[0].toLowerCase();
  if (/\.(mp4|webm|mov|m4v)$/.test(clean)) return 'video';
  if (/\.(mp3|wav|m4a|aac|ogg)$/.test(clean)) return 'audio';
  if (/\.(jpg|jpeg|png|gif|webp|avif)$/.test(clean)) return 'photo';
  return context === 'feed' ? 'photo' : 'text';
}
