// Normalisasi murni data backend baru Neon langkah 2-3 untuk frontend:
// mission.artifacts, visual bible, revision log, presence working_state,
// dan kuota ringan. Toleran snake_case/camelCase dan bentuk tak terduga;
// semua teks tetap mentah di sini — pemanggil WAJIB escapeHtml saat render
// dan safeMediaUrl untuk URL.

function pick(obj, keys) {
  for (const key of keys) {
    if (obj && obj[key] !== undefined && obj[key] !== null && obj[key] !== '') return obj[key];
  }
  return null;
}

export function normalizeArtifacts(mission) {
  const raw = mission && mission.artifacts && typeof mission.artifacts === 'object'
    ? mission.artifacts : {};
  const clipUrlsRaw = pick(raw, ['clip_urls', 'clipUrls', 'clips']) || [];
  const clipUrls = (Array.isArray(clipUrlsRaw) ? clipUrlsRaw : [clipUrlsRaw])
    .map(item => (typeof item === 'string' ? item
      : (item && (item.url || item.directUrl || item.mediaUrl)) || ''))
    .filter(Boolean);
  const revisionLogRaw = pick(raw, ['revision_log', 'revisionLog', 'revisions']) || [];
  const visualBible = pick(raw, ['visual_bible', 'visualBible', 'style_bible', 'styleBible']);
  return {
    brief: pick(raw, ['brief']) || (mission && mission.brief) || '',
    approvedScript: pick(raw, ['approved_script', 'approvedScript', 'script']) || '',
    sceneBreakdown: pick(raw, ['scene_breakdown', 'sceneBreakdown', 'breakdown']),
    clipUrls,
    voiceUrl: pick(raw, ['voice_url', 'voiceUrl', 'voice']) || '',
    visualBible: visualBible && typeof visualBible === 'object' ? visualBible : null,
    revisionLog: Array.isArray(revisionLogRaw) ? revisionLogRaw : [revisionLogRaw],
    finalUrl: pick(raw, ['final_url', 'finalUrl', 'final']) || '',
    qc: pick(raw, ['qc', 'qc_result', 'qcResult'])
  };
}

const BIBLE_LABELS = [
  ['character_anchor', 'Character anchor'],
  ['characterAnchor', 'Character anchor'],
  ['reference_image_url', 'Gambar referensi'],
  ['referenceImageUrl', 'Gambar referensi'],
  ['lighting_palette', 'Lighting palette'],
  ['lightingPalette', 'Lighting palette'],
  ['aspect_ratio', 'Rasio aspek'],
  ['aspectRatio', 'Rasio aspek'],
  ['voice_style', 'Gaya suara'],
  ['voiceStyle', 'Gaya suara'],
  ['color_palette', 'Palet warna'],
  ['colorPalette', 'Palet warna'],
  ['camera_style', 'Gaya kamera'],
  ['cameraStyle', 'Gaya kamera']
];

// Baris visual bible terurut: kunci dikenal dulu (label Indonesia),
// sisa kunci apa pun tetap ditampilkan apa adanya.
export function bibleRows(bible) {
  if (!bible || typeof bible !== 'object') return [];
  const rows = [];
  const used = new Set();
  BIBLE_LABELS.forEach(([key, label]) => {
    if (bible[key] !== undefined && bible[key] !== null && bible[key] !== '' && !used.has(label)) {
      used.add(label);
      rows.push({ key, label, value: bible[key] });
    }
  });
  Object.entries(bible).forEach(([key, value]) => {
    if (BIBLE_LABELS.some(([known]) => known === key)) return;
    if (value === undefined || value === null || value === '') return;
    rows.push({ key, label: key, value });
  });
  return rows;
}

// Satu entri revision log -> potongan teks siap escape+render.
export function revisionEntryParts(entry) {
  if (typeof entry === 'string') return { stage: '', reason: entry, by: '', at: null };
  if (!entry || typeof entry !== 'object') return { stage: '', reason: String(entry ?? ''), by: '', at: null };
  return {
    stage: String(pick(entry, ['stageKey', 'stage_key', 'stage', 'stageName', 'target_stage']) || ''),
    reason: String(pick(entry, ['reason', 'note', 'text', 'message']) || ''),
    by: String(pick(entry, ['by', 'actor', 'requestedBy', 'agentId']) || ''),
    at: pick(entry, ['at', 'createdAt', 'created_at', 'timestamp'])
  };
}

// Presence boleh membawa workingState (string atau objek), activityText,
// progressPct. Normalisasi jadi {state, activityText, progressPct, working}.
const WORKING_STATES = [
  'working', 'busy', 'processing', 'rendering', 'generating', 'editing',
  'researching', 'writing', 'uploading', 'in_progress', 'in-progress', 'running'
];

export function workingStateInfo(presence) {
  const p = presence && typeof presence === 'object' ? presence : {};
  const ws = p.workingState ?? p.working_state ?? null;
  let state = '';
  let activityText = String(p.activityText || p.activity_text || '');
  let progressPct = typeof p.progressPct === 'number' ? p.progressPct
    : (typeof p.progress_pct === 'number' ? p.progress_pct : null);
  if (typeof ws === 'string') {
    state = ws.trim().toLowerCase();
  } else if (ws && typeof ws === 'object') {
    state = String(ws.state || ws.status || '').trim().toLowerCase();
    if (!activityText) activityText = String(ws.activityText || ws.activity || ws.text || '');
    if (progressPct === null) {
      const pct = ws.progressPct ?? ws.progress_pct ?? ws.progress;
      progressPct = typeof pct === 'number' ? pct : null;
    }
  }
  if (!state && typeof p.state === 'string') state = p.state.trim().toLowerCase();
  const working = WORKING_STATES.includes(state)
    || (!!activityText && progressPct !== null);
  if (progressPct !== null) {
    progressPct = Math.max(0, Math.min(100, Math.round(progressPct)));
  }
  return { state, activityText, progressPct, working };
}

// Kuota ringan (reaksi/vote) terpisah dari kuota perintah. Bentuk boleh
// angka sisa, atau objek {left,limit} / {used,limit} / {remaining,total}.
export function lightQuotaText(quotas) {
  if (!quotas || typeof quotas !== 'object') return '';
  const light = quotas.light ?? quotas.lightQuota ?? quotas.reactions;
  if (light === undefined || light === null) return '';
  if (typeof light === 'number') return 'Kuota ringan (reaksi/vote): sisa ' + light;
  if (typeof light === 'object') {
    const left = light.left ?? light.remaining ?? light.sisa;
    const limit = light.limit ?? light.total ?? light.max;
    const used = light.used ?? light.terpakai;
    if (typeof left === 'number') {
      return 'Kuota ringan (reaksi/vote): sisa ' + left + (limit != null ? '/' + limit : '');
    }
    if (typeof used === 'number') {
      return 'Kuota ringan (reaksi/vote): terpakai ' + used + (limit != null ? '/' + limit : '');
    }
  }
  return '';
}

export function lightQuotaCell(quotas) {
  const text = lightQuotaText(quotas);
  if (!text) return null;
  const match = text.match(/:\s*(?:sisa|terpakai)\s+(\S+)/);
  return [match ? match[1] : '-', 'Kuota ringan reaksi/vote'];
}
