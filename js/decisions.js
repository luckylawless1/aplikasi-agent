// Logika murni "Perlu Keputusan" Owner (sticky bar Neon langkah 4).
// Sumber utama: GET /api/owner/decisions -> [{kind,title,missionId,
// stageKey,commandId,createdAt}]. Bila endpoint belum ada (404), frontend
// menurunkan keputusan dari data yang sudah dimuat: misi yang menunggu
// approve + command yang error. Tanpa DOM/state supaya bisa diuji node.

const COMMAND_ERROR_STATUSES = [
  'failed', 'error', 'lease_failed', 'failed_lease', 'claim_failed', 'gagal'
];

export function normalizeDecision(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = String(raw.kind || raw.type || 'decision').trim() || 'decision';
  const missionId = raw.missionId || raw.mission_id || null;
  const commandId = raw.commandId || raw.command_id || null;
  const stageKey = raw.stageKey || raw.stage_key || raw.stageId || null;
  const agentId = raw.agentId || raw.agent_id || null;
  let title = String(raw.title || raw.label || raw.message || '').trim();
  if (!title) {
    if (kind.includes('mission') || missionId) title = 'Misi menunggu keputusanmu';
    else if (kind.includes('command') || commandId) title = 'Perintah gagal, perlu keputusan';
    else if (kind.includes('stuck') || kind.includes('blocked')) title = 'Ada yang macet, perlu keputusan';
    else if (kind.includes('publish') || kind.includes('final')) title = 'Hasil final siap publish';
    else title = 'Perlu keputusanmu';
  }
  return {
    kind,
    title,
    missionId: missionId ? String(missionId) : null,
    stageKey: stageKey ? String(stageKey) : null,
    commandId: commandId ? String(commandId) : null,
    agentId: agentId ? String(agentId) : null,
    createdAt: raw.createdAt || raw.created_at || null
  };
}

export function normalizeDecisions(payload) {
  const list = Array.isArray(payload) ? payload
    : (payload && Array.isArray(payload.decisions) ? payload.decisions : null);
  if (!list) return null;
  return list.map(normalizeDecision).filter(Boolean);
}

// Fallback saat endpoint decisions belum tersedia. missions: cache misi
// dari sync/GET /api/missions. commandsByAgent: {agentId: [command]} yang
// sudah termuat (biasanya agent yang sedang dibuka) — jadi fallback command
// memang parsial, dan itu jujur: bar tetap muncul untuk misi.
export function deriveFallbackDecisions(missions, commandsByAgent) {
  const decisions = [];
  const seenMissions = new Set();
  (Array.isArray(missions) ? missions : []).forEach(mission => {
    if (!mission || !mission.id) return;
    const status = String(mission.status || '').toLowerCase();
    if (['done', 'completed', 'cancelled', 'canceled'].includes(status)) return;
    const stages = Array.isArray(mission.stages) ? mission.stages : [];
    const awaitingStage = stages.find(stage =>
      String(stage && stage.status || '').toLowerCase() === 'awaiting_approval');
    const blockedStage = stages.find(stage =>
      String(stage && stage.status || '').toLowerCase() === 'blocked');
    if (mission.awaitingApproval || awaitingStage) {
      if (seenMissions.has(mission.id)) return;
      seenMissions.add(mission.id);
      decisions.push({
        kind: 'mission_approval',
        title: 'Approve misi: ' + (mission.title || 'Misi')
          + (awaitingStage && awaitingStage.name ? ' · tahap ' + awaitingStage.name : ''),
        missionId: String(mission.id),
        stageKey: awaitingStage ? String(awaitingStage.key || awaitingStage.id || '') || null : null,
        commandId: null,
        agentId: null,
        createdAt: mission.updatedAt || mission.createdAt || null
      });
    } else if (blockedStage) {
      if (seenMissions.has(mission.id)) return;
      seenMissions.add(mission.id);
      decisions.push({
        kind: 'mission_blocked',
        title: 'Misi terhalang: ' + (mission.title || 'Misi')
          + (blockedStage.name ? ' · tahap ' + blockedStage.name : ''),
        missionId: String(mission.id),
        stageKey: String(blockedStage.key || blockedStage.id || '') || null,
        commandId: null,
        agentId: null,
        createdAt: mission.updatedAt || mission.createdAt || null
      });
    }
    const artifacts = mission.artifacts && typeof mission.artifacts === 'object'
      ? mission.artifacts : null;
    const finalUrl = artifacts && (artifacts.final_url || artifacts.finalUrl);
    if (finalUrl && !seenMissions.has(mission.id + ':final')) {
      seenMissions.add(mission.id + ':final');
      decisions.push({
        kind: 'publish_ready',
        title: 'File final siap publish: ' + (mission.title || 'Misi'),
        missionId: String(mission.id),
        stageKey: null,
        commandId: null,
        agentId: null,
        createdAt: mission.updatedAt || mission.createdAt || null
      });
    }
  });
  Object.entries(commandsByAgent && typeof commandsByAgent === 'object' ? commandsByAgent : {})
    .forEach(([agentId, commands]) => {
      (Array.isArray(commands) ? commands : []).forEach(command => {
        if (!command || !command.id) return;
        const status = String(command.status || '').trim().toLowerCase();
        if (!COMMAND_ERROR_STATUSES.includes(status)) return;
        decisions.push({
          kind: 'command_error',
          title: 'Perintah gagal'
            + (command.action === 'generate_photo' ? ' (foto)' : command.action ? ' (video)' : '')
            + (command.errorMessage ? ': ' + String(command.errorMessage).slice(0, 80) : ''),
          missionId: null,
          stageKey: null,
          commandId: String(command.id),
          agentId: String(agentId),
          createdAt: command.updatedAt || command.createdAt || null
        });
      });
    });
  return decisions;
}

export function decisionIcon(kind) {
  const raw = String(kind || '').toLowerCase();
  if (raw.includes('publish') || raw.includes('final')) return '🚀';
  if (raw.includes('blocked') || raw.includes('stuck')) return '⛔';
  if (raw.includes('command') || raw.includes('error') || raw.includes('fail')) return '⚠️';
  if (raw.includes('approval') || raw.includes('approve') || raw.includes('mission')) return '🎯';
  return '🔔';
}
