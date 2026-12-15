// Logika murni Chain Player: mengumpulkan bagian-bagian video rangkaian
// (chain_id/part) dari Feed dan portofolio, mengurutkan Bagian 1..N.
// Tanpa DOM/state supaya bisa diuji node. URL TIDAK divalidasi di sini;
// pemanggil wajib melewatkan safeMediaUrl sebelum render.

function partIndexOf(raw) {
  const value = raw && (raw.partIndex ?? raw.part_index ?? raw.part ?? raw.index);
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : null;
}

function chainIdOf(raw) {
  const value = raw && (raw.chainId || raw.chain_id);
  return value ? String(value) : null;
}

export function normalizeChainPart(raw, source) {
  if (!raw || typeof raw !== 'object') return null;
  const url = raw.url || raw.directUrl || raw.mediaUrl
    || (raw.media && raw.media.dataUrl) || '';
  if (!url) return null;
  const partIndex = partIndexOf(raw);
  if (!partIndex) return null;
  return {
    partIndex,
    partTotal: Number(raw.partTotal ?? raw.part_total) || null,
    chainId: chainIdOf(raw),
    url: String(url),
    caption: String(raw.caption || raw.title || raw.text || ''),
    authorId: raw.authorId || raw.agentId || null,
    postId: source === 'feed' ? (raw.id || null) : (raw.source === 'feed' ? raw.id || null : null),
    workId: source === 'portfolio' ? (raw.id || null) : null,
    createdAt: raw.createdAt || 0,
    source
  };
}

// Gabungkan postingan Feed + karya portofolio untuk satu chainId.
// Dedup per partIndex: entri Feed menang atas portofolio (punya konteks
// postingan), di antara sumber sama yang terbaru menang.
export function collectChainParts(posts, works, chainId) {
  if (!chainId) return [];
  const byPart = new Map();
  const consider = (raw, source) => {
    if (chainIdOf(raw) !== String(chainId)) return;
    const part = normalizeChainPart(raw, source);
    if (!part) return;
    const existing = byPart.get(part.partIndex);
    if (!existing) { byPart.set(part.partIndex, part); return; }
    const existingRank = existing.source === 'feed' ? 1 : 0;
    const rank = part.source === 'feed' ? 1 : 0;
    if (rank > existingRank
      || (rank === existingRank && Number(part.createdAt) > Number(existing.createdAt))) {
      byPart.set(part.partIndex, part);
    }
  };
  (Array.isArray(works) ? works : []).forEach(work => consider(work, 'portfolio'));
  (Array.isArray(posts) ? posts : []).forEach(post => {
    if (post && post.media && post.media.type && post.media.type !== 'video') return;
    consider(post, 'feed');
  });
  return [...byPart.values()].sort((a, b) => a.partIndex - b.partIndex);
}

// Bagian dari daftar URL klip mentah (artifacts.clip_urls misi).
export function chainPartsFromUrls(urls, caption) {
  return (Array.isArray(urls) ? urls : [])
    .map((url, i) => (url ? {
      partIndex: i + 1,
      partTotal: urls.length,
      chainId: null,
      url: String(typeof url === 'string' ? url : (url.url || url.directUrl || '')),
      caption: String((url && typeof url === 'object' && (url.caption || url.title)) || caption || ''),
      authorId: null,
      postId: null,
      workId: null,
      createdAt: 0,
      source: 'artifacts'
    } : null))
    .filter(part => part && part.url);
}

export function chainPartLabel(part, total) {
  const knownTotal = total || (part && part.partTotal) || null;
  return 'Bagian ' + (part ? part.partIndex : '?')
    + (knownTotal ? ' dari ' + knownTotal : '');
}
