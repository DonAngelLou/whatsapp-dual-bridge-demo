// Real JSON-RPC 2.0 Read-Only MCP Server Endpoint for Claude
// Exposes ONLY read-only tools: get_recent_group_messages, search_group_messages (0 write/send tools)

import { ALLOWED_GROUP_JID, queryAllowedGroup } from './store.js';

const READ_ONLY_TOOLS = [
  {
    name: 'get_recent_group_messages',
    description: `Read-only retrieval of the latest messages from the single allowlisted WhatsApp group (${ALLOWED_GROUP_JID}), returning exact sender name and ISO-8601 UTC timestamp.`,
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Number of recent messages to fetch (default 5, max 50)' }
      }
    }
  },
  {
    name: 'search_group_messages',
    description: `Read-only keyword search scoped strictly to the allowlisted WhatsApp group (${ALLOWED_GROUP_JID}).`,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keyword or sender name to search for' },
        limit: { type: 'number', description: 'Max results to return (default 10)' }
      },
      required: ['query']
    }
  }
];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'MCP endpoint accepts JSON-RPC POST only' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
  const { id = 1, method, params = {} } = body;

  if (method === 'initialize') {
    return res.status(200).json({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'whatsapp-readonly-group-mcp', version: '1.0.0' }
      }
    });
  }

  if (method === 'tools/list') {
    return res.status(200).json({ jsonrpc: '2.0', id, result: { tools: READ_ONLY_TOOLS } });
  }

  if (method === 'tools/call') {
    const toolName = params?.name;
    const args = params?.arguments || {};

    if (toolName === 'get_recent_group_messages') {
      const data = queryAllowedGroup({ limit: args.limit || 5 });
      return res.status(200).json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          structuredContent: data
        }
      });
    }

    if (toolName === 'search_group_messages') {
      const data = queryAllowedGroup({ limit: args.limit || 10, search: args.query || '' });
      return res.status(200).json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          structuredContent: data
        }
      });
    }

    return res.status(200).json({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Blocked: tool "${toolName}" is not registered (read-only MCP server).` }
    });
  }

  return res.status(200).json({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown MCP method: ${method}` } });
}
