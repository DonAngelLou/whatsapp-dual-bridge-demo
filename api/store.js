// Shared Read-Only WhatsApp Group Bridge Store (Test Data)
// Enforces:
// 1. Hard ALLOWED_GROUP_JID allowlist (all other groups/DMs dropped in memory, never stored)
// 2. Monotonic message_id deduplication (ON CONFLICT DO NOTHING) for zero-duplicate disconnect backfill
// 3. Strictly read-only query surface for both Claude (MCP) and ChatGPT (REST/OpenAPI)

import fs from 'node:fs';

export const ALLOWED_GROUP_JID = '120363042918273645@g.us';
export const ALLOWED_GROUP_NAME = 'Studio Ops — Client Bookings (Test Group)';
const TMP_FILE = '/tmp/wa_bridge_test_store_v1.json';

const SEED_STATE = {
  allowedGroupJid: ALLOWED_GROUP_JID,
  allowedGroupName: ALLOWED_GROUP_NAME,
  droppedExcludedCount: 3,
  lastHeartbeatUtc: new Date().toISOString(),
  connectionStatus: 'CONNECTED (Read-Only Relay)',
  messages: [
    {
      message_id: 'wamid.TEST_001',
      group_jid: ALLOWED_GROUP_JID,
      sender_name: 'Alex Kaplan',
      sender_phone: '+1-917-555-0142',
      timestamp_utc: '2026-12-18T02:15:00.000Z',
      text: 'Morning team — confirming the rooftop shoot call time is moved to 2:30 PM EST today.'
    },
    {
      message_id: 'wamid.TEST_002',
      group_jid: ALLOWED_GROUP_JID,
      sender_name: 'Maya Chen (Producer)',
      sender_phone: '+1-646-555-0198',
      timestamp_utc: '2026-12-18T02:28:14.000Z',
      text: 'Got it! Lighting kit and backup Sony A7R V bodies are packed and checked.'
    }
  ]
};

export function loadStore() {
  try {
    if (fs.existsSync(TMP_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TMP_FILE, 'utf8'));
      if (Array.isArray(parsed.messages)) return parsed;
    }
  } catch {}
  return structuredClone(SEED_STATE);
}

export function saveStore(state) {
  try {
    fs.writeFileSync(TMP_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch {}
  return state;
}

export function ingestEvent({ group_jid, sender_name, sender_phone = '+1-555-0100', text, message_id, timestamp_utc }) {
  const store = loadStore();
  // Hard allowlist check BEFORE storage — unrelated DMs/groups are dropped in memory!
  if (group_jid !== ALLOWED_GROUP_JID) {
    store.droppedExcludedCount = (store.droppedExcludedCount || 0) + 1;
    saveStore(store);
    return {
      accepted: false,
      excluded: true,
      reason: `Dropped in memory: chat "${group_jid}" is not in ALLOWED_GROUP_JIDS (${ALLOWED_GROUP_JID})`,
      droppedExcludedCount: store.droppedExcludedCount
    };
  }

  const msgId = message_id || `wamid.TEST_${Date.now()}`;
  const ts = timestamp_utc || new Date().toISOString();

  // Deduplicate on message_id (safe disconnect backfill)
  if (store.messages.some((m) => m.message_id === msgId)) {
    return { accepted: true, deduplicated: true, message_id: msgId };
  }

  const record = {
    message_id: msgId,
    group_jid: ALLOWED_GROUP_JID,
    sender_name: String(sender_name || 'Unknown Sender').trim(),
    sender_phone: String(sender_phone || '').trim(),
    timestamp_utc: ts,
    text: String(text || '').trim()
  };

  store.messages.push(record);
  store.lastHeartbeatUtc = new Date().toISOString();
  saveStore(store);
  return { accepted: true, deduplicated: false, record, totalMessages: store.messages.length };
}

export function queryAllowedGroup({ limit = 10, search = '' } = {}) {
  const store = loadStore();
  // Hard query-time scoping: ONLY ALLOWED_GROUP_JID can ever be returned
  let msgs = store.messages.filter((m) => m.group_jid === ALLOWED_GROUP_JID);
  if (search) {
    const q = String(search).toLowerCase();
    msgs = msgs.filter((m) => m.text.toLowerCase().includes(q) || m.sender_name.toLowerCase().includes(q));
  }
  const sliced = msgs.slice(-Math.min(Math.max(Number(limit) || 10, 1), 50));
  return {
    readOnly: true,
    writeToolsExposed: 0,
    allowedGroupJid: ALLOWED_GROUP_JID,
    allowedGroupName: ALLOWED_GROUP_NAME,
    droppedExcludedCount: store.droppedExcludedCount,
    connectionStatus: store.connectionStatus,
    returnedCount: sliced.length,
    messages: sliced
  };
}
