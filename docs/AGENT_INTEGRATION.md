# REALBRIDGE Agent Integration
Current transport versions: MCP 2025-11-25 handshake; A2A 0.3.0 synchronous JSON-RPC. No latest-version or certified conformance claim. Public canonical origin: https://realbridge-showcase.vercel.app. Deployments and credential provisioning must be checked separately.
 
## Native surfaces
- MCP: POST /api/mcp (Accept: application/json, text/event-stream; Content-Type: application/json). initialize -> notifications/initialized -> tools/list -> tools/call.
- A2A: GET /.well-known/agent-card.json; POST /api/a2a, JSON-RPC message/send, one user message with a data part containing operation and arguments. Response is a synchronous agent Message. Vercel supports independent synchronous messages; the Cloudflare Worker additionally supports persistent sandbox tasks, status and cancellation. Neither advertises streaming or background execution.
- Typed HTTP: POST /api/agent with {"operation":"list_business_previews","arguments":{}}. See agent-openapi.json.
 
## Tools
Public: get_platform_status, list_business_previews, get_testnet_config, get_inquiry_status, get_sandbox_business, preview_sandbox_quote (amount string in CAD).
Scoped: submit_professional_inquiry and get_inquiry_receipt. Use a stable request_id (16–80 letters/digits/underscore/hyphen). Submit requires audience, name and explicit consent; optional company/country/message. No user-supplied email override. The principal email is bound by provisioning. Retry with same key and same payload. Read receipt with original key. Data stays in REALBRIDGE's p0_inquiries table. This is an introduction request, not an order or paid transaction.
 
## Auth
The existing scoped bearer registry REALBRIDGE_AGENT_PRINCIPALS_JSON is provisioned by the operator out of band. Unique token hashes, identity, scope, expiry and revocation by removal. Do not publish keys or raw tokens. This is not OAuth discovery or dynamic client registration. External OAuth integration requires a verified identity provider; do not invent an issuer. Public clients do not need a credential for read operations. Cloudflare supports public reads (including business preview detail) and scoped sandbox lifecycle operations; Vercel supports scoped introduction writes if provisioned.
 
## Example A2A message
```json
{"jsonrpc":"2.0","id":1,"method":"message/send","params":{"message":{"kind":"message","role":"user","messageId":"example-1","parts":[{"kind":"data","data":{"operation":"list_business_previews","arguments":{}}}]}}}
```
 
## Evidence
Run npm test. Verify each production endpoint independently; use a consenting provisioned principal to test one actual inquiry and replay/readback. Do not submit fabricated leads to the production table. Agent Card describes protocol implementation; UHAIL action/collaboration profile evidence remains pending. No live settlement, booking guarantee, securities offering, return, token issuance or legal ownership claim. The sandbox quote is nonbinding and does not create an order.

## Cloudflare native sandbox journey
Apply migration `0006_agent_sandbox_lifecycle.sql` using the existing Cloudflare migration workflow before deploying the updated Worker. Provision a principal with scope `sandbox:write` using the existing bearer registry; use a distinct, stable principal ID and a unique token hash. GET /api/agent or MCP tools/list returns only the tools available for that runtime and principal.

| Operation | Input | Result |
|---|---|---|
| get_business_preview | offer_id | Published business preview only |
| create_sandbox_quote | request_id, amount (CAD string) | Persistent quote; same key and amount reconcile to same ID |
| get_sandbox_quote | quote_id | Own quote, fee, amount, expiry, state, receipt |
| acknowledge_sandbox_quote | quote_id, acknowledged=true | Explicit simulation acknowledgement |
| simulate_sandbox_checkout | quote_id | Fictional checkout receipt; replay returns original receipt |
| cancel_sandbox_quote | quote_id | Persist cancellation of an uncompleted quote |
| get_sandbox_portfolio | none | Own simulated positions only |

## A2A delegated sandbox workflow
On the Worker use `message/send` with operation `delegate_sandbox_checkout` and arguments containing request_id and amount. The returned Task uses the persisted quote ID as task and context ID. Continue with the same taskId/contextId and quote_id using acknowledge_sandbox_quote and simulate_sandbox_checkout. `tasks/get` and `tasks/cancel` accept params.id. Cancellation and checkout operate atomically on the same record. Terminal state is derived from database state, not a fabricated background job. Independent MCP and HTTP operations reconcile with the same task. No background worker, SSE, push notifications or financial settlement is represented.

## Verification
The Node SQLite integration test uses actual SQL migrations and Worker handlers across MCP, A2A and typed HTTP. It checks replay, payload conflict, denied scope, principal isolation, checkout before consent, cancellation, completed-task cancellation denial, and shared receipt readback. This is local database evidence, not live Cloudflare/D1 or third-party client conformance. Deployment and external credential provisioning remain distinct evidence stages.

## Worker public evidence and matching
The Worker adds get_business_passport, get_evidence_coverage and filter_business_previews on existing MCP, A2A and typed HTTP. Evidence reads only the published projection; coverage reports missing, issuer-reported and document-reviewed sections without claiming assurance. Filters use exact currency, proposed amount range, and at least one exact sector/country; results are ordered by ID, not recommended rank. The catalog limit is disclosed. No private investor mandate is persisted or suitability inferred. Vercel's static catalog does not advertise these Worker-only tools. Dynamic GET /api/agent is the runtime tool list; the canonical Vercel OpenAPI remains unchanged. Worker deployment and live verification are still required.

## Issuer Agent Workspace
Cloudflare Worker only. Provision an existing authorized principal with scope `issuer:manage` and an explicit `issuer_id` referencing an active issuer. The same issuer records, offer drafts, passport revisions and reports are used by the human portal and all three agent interfaces. No issuer ID is accepted from tool arguments. Revoked issuers lose access. Seven tools: list_issuer_offers, create_issuer_offer_draft, submit_issuer_offer_review, list_issuer_passport_revisions, save_issuer_passport_draft, list_issuer_reports, submit_issuer_monthly_report. Stable request IDs replay draft creation and passport revisions; reports reconcile by offer and month. Issuers cannot assign independent assurance or publish offers; no financial transaction is performed. Local SQLite tests cover cross-transport replay, tenant isolation, self-review denial, reports and revocation. Live scoped credentials and runtime proof are separately required.
