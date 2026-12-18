// Read-Only REST / OpenAPI Action Endpoint for ChatGPT + Test-Data Ingestion Simulator
import { ALLOWED_GROUP_JID, ingestEvent, queryAllowedGroup } from './store.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const action = String(req.query?.action || (req.method === 'GET' ? 'read' : 'ingest'));

  // OpenAPI 3.1 schema for ChatGPT Custom GPT Action (strictly GET-only, zero write endpoints)
  if (req.method === 'GET' && action === 'openapi') {
    const host = req.headers.host || 'whatsapp-dual-bridge-demo.vercel.app';
    return res.status(200).json({
      openapi: '3.1.0',
      info: { title: 'WhatsApp Read-Only Group Bridge (ChatGPT Action)', version: '1.0.0' },
      servers: [{ url: `https://${host}` }],
      paths: {
        '/api/bridge': {
          get: {
            operationId: 'getRecentWhatsAppGroupMessages',
            summary: 'Read-only retrieval of recent messages from the single allowlisted WhatsApp group.',
            parameters: [
              { name: 'action', in: 'query', required: true, schema: { type: 'string', enum: ['read'] } },
              { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 5 } },
              { name: 'search', in: 'query', required: false, schema: { type: 'string' } }
            ],
            responses: { '200': { description: 'Recent allowlisted WhatsApp group messages with sender and exact UTC timestamp.' } }
          }
        }
      }
    });
  }

  // Strictly Read-Only Retrieval (used by ChatGPT Custom GPT Action)
  if (req.method === 'GET' && action === 'read') {
    const data = queryAllowedGroup({ limit: req.query?.limit || 10, search: req.query?.search || '' });
    return res.status(200).json({
      connector: 'ChatGPT Read-Only OpenAPI Action (GET /api/bridge?action=read)',
      ...data
    });
  }

  // Test-Data Ingestion Webhook Simulator (for live demo & screen recording)
  if (req.method === 'POST' && action === 'ingest') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const result = ingestEvent({
      group_jid: body.group_jid || ALLOWED_GROUP_JID,
      sender_name: body.sender_name,
      sender_phone: body.sender_phone,
      text: body.text,
      message_id: body.message_id,
      timestamp_utc: body.timestamp_utc
    });
    return res.status(result.excluded ? 403 : 200).json(result);
  }

  return res.status(405).json({ error: 'Read-only API: outbound send/write/delete operations are disabled.' });
}
