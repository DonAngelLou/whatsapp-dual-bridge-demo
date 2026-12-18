# WhatsApp Read-Only Group Bridge → Claude (MCP) & ChatGPT (OpenAPI Action)

Built by **Don Angel Lou Salvatierra** ([Portfolio](https://don-dev.vercel.app) · [GitHub](https://github.com/DonAngelLou)).

## Architecture Highlights
1. **Strictly Read-Only:**
   - **Claude MCP (`POST /api/mcp`):** Registers ONLY `get_recent_group_messages` and `search_group_messages` (0 send/reply/delete tools).
   - **ChatGPT Action (`GET /api/bridge?action=read` + `GET /api/bridge?action=openapi`):** Exposes strictly `GET`-only endpoints backed by a read-only query layer.
2. **Strict Chat Exclusion (`ALLOWED_GROUP_JIDS` Allowlist):**
   - Incoming events from any other group or DM are dropped in memory before storage (`403 Excluded`), and every query is hard-scoped to `WHERE group_jid = ALLOWED_GROUP_JID`.
3. **Disconnect Recovery Under Device-Linking Restrictions:**
   - Supports zero-device-linking relays (WhatsApp Business Cloud API webhook / dedicated bridge number / Matrix relay) or persisted encrypted auth credentials on an approved device, paired with exponential backoff reconnect, heartbeat alerting, and `message_id`-deduplicated catch-up sync.
