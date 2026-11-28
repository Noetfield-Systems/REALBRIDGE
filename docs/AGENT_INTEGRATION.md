# REALBRIDGE Agent Integration
Current transport versions: MCP 2025-11-25 handshake; A2A 0.3.0 synchronous JSON-RPC. No latest-version or certified conformance claim. Public canonical origin: https://realbridge-showcase.vercel.app. Deployments and credential provisioning must be checked separately.
 
## Native surfaces
- MCP: POST /api/mcp (Accept: application/json, text/event-stream; Content-Type: application/json). initialize -> notifications/initialized -> tools/list -> tools/call.
- A2A: GET /.well-known/agent-card.json; POST /api/a2a, JSON-RPC message/send, one user message with a data part containing operation and arguments. Response is a synchronous agent Message. No tasks, cancellation or streaming advertised.
- Typed HTTP: POST /api/agent with {"operation":"list_business_previews","arguments":{}}. See agent-openapi.json.
 
## Tools
Public: get_platform_status, list_business_previews, get_testnet_config, get_inquiry_status, get_sandbox_business, preview_sandbox_quote (amount string in CAD).
Scoped: submit_professional_inquiry and get_inquiry_receipt. Use a stable request_id (16–80 letters/digits/underscore/hyphen). Submit requires audience, name and explicit consent; optional company/country/message. No user-supplied email override. The principal email is bound by provisioning. Retry with same key and same payload. Read receipt with original key. Data stays in REALBRIDGE's p0_inquiries table. This is an introduction request, not an order or paid transaction.
 
## Auth
The existing scoped bearer registry REALBRIDGE_AGENT_PRINCIPALS_JSON is provisioned by the operator out of band. Unique token hashes, identity, scope, expiry and revocation by removal. Do not publish keys or raw tokens. This is not OAuth discovery or dynamic client registration. External OAuth integration requires a verified identity provider; do not invent an issuer. Public clients do not need a credential for read operations. Cloudflare currently supports the six read tools; Vercel supports scoped introduction writes if provisioned.
 
## Example A2A message
```json
{"jsonrpc":"2.0","id":1,"method":"message/send","params":{"message":{"kind":"message","role":"user","messageId":"example-1","parts":[{"kind":"data","data":{"operation":"list_business_previews","arguments":{}}}]}}}
```
 
## Evidence
Run npm test. Verify each production endpoint independently; use a consenting provisioned principal to test one actual inquiry and replay/readback. Do not submit fabricated leads to the production table. Agent Card describes protocol implementation; UHAIL action/collaboration profile evidence remains pending. No live settlement, booking guarantee, securities offering, return, token issuance or legal ownership claim. The sandbox quote is nonbinding and does not create an order.
