# REALBRIDGE UHAIL adoption — discovery wave
Governance reference: https://github.com/Noetfield-Systems/sina-governance-SSOT/tree/6e9cbfe8f110e36de9511969f518e83b18399900/standards/uhail/v1
The validator is copied verbatim at that revision for deterministic offline tests. Canonical discovery origin is the existing Vercel showcase; it is not an operational investment service. No live conformance stage is asserted by a commit. This wave advertises only implemented public reads; Core is a partial adoption, not full product parity.
 
## Next implementation work (parallel, existing runtime)
- Verify actual production deployment, public HTTP 200/content types, canonical URLs, crawl access, real rendered UX, manifest operation responses and indexing via verified webmaster account; no claims of rank or index latency.
- Activate existing Cloudflare Worker/D1 intake with actual account binding; keep Vercel static mode honest. Verify consent-bearing enquiry -> persisted receipt -> REALBRIDGE CRM owner and reply. Do not route through another venture. Use durable idempotency, scoped principal and rate limits for agent writes; test replay and denied scope. Publish Action only after end-to-end evidence. 
- Add native MCP read tools backed by the same existing catalog/status services; expose protocol only when transport and client tests pass. Agent actions and simulated commerce must reuse existing domain services and authoritative records; no parallel OS or checkout.
- Commerce: validate quote denomination/fees, eligibility, signed consent, sandbox receipt, ownership/status, cancellation and reconciliation. Live business-specific instrument listing and settlement require verified legal rights and authorized distribution. Do not represent sandbox as live revenue.
- Expand English and Arabic regional research pages using interviews and verified market evidence. Track professional discovery, qualified enquiries, issuer discussions, signed partnerships, and actual revenue, separately from indexing and code metrics.
- No new launch gate: independently continue market discovery and lawful commercial engagement.
 
## Verification
Run npm test. Check live canonical endpoints separately. Record stage and evidence in existing verifier; static tests do not establish live discovery, auth, journeys or settlement.

## Native MCP transport (implementation wave)
POST /api/mcp on existing Vercel and Worker surfaces, MCP 2025-11-25 handshake-era stateless JSON mode. Use Accept: application/json, text/event-stream and Content-Type: application/json. Initialize, tools/list, tools/call, ping, notifications. Public reads reuse actual showcase fixtures or Worker catalog/health handlers. Vercel scoped inquiry writes reuse p0_inquiries and validateInquiry. Configure REALBRIDGE_AGENT_PRINCIPALS_JSON as an array of {id,email,token_sha256,scopes:["inquiry:write"],expires_at}; keep it secret, provision unique random tokens out of band, bind principal email, revoke by removal. Requires existing REALBRIDGE_INTAKE_DATABASE_URL. Replay uses a stable principal/key-derived UUID; conflicting data fails. Worker exposes read tools only. No action profile declared until scoped production proof. No OAuth or live commerce is claimed. Test the actual deployed endpoint and real receipt with an authorized principal before asserting journey verification. Current rate limiting mirrors the existing inquiry service and is not a strict concurrency quota.

## Post-release readback
Run `npm run verify:live` from a network-enabled Node 22+ environment. It checks public crawl assets, OpenAPI reads, native MCP initialize/list/call and inquiry readiness without submitting contacts or payments. Indexing, authorized writes and commercial outcomes require separate evidence.
