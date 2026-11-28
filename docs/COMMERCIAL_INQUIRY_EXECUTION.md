# Commercial inquiry execution

Existing Neon p0_inquiries remains the single source for public Vercel human and agent introductions. This increment adds owner, follow-up, state, optimistic version and append-only event history. No separate CRM, scheduler or public PII endpoint. Worker D1 remains separate and is not silently synchronized.

Apply db/neon/002_commercial_inquiry_execution.sql to the existing REALBRIDGE inquiry database. Use a separately provisioned, expiring principal with scope inquiry:manage in REALBRIDGE_AGENT_PRINCIPALS_JSON. Existing inquiry:write principals do not gain operator access. Keep registry and token secret; do not commit them. Existing Vercel inquiry database environment is reused.

GET /api/commercial-inquiries?status=new&limit=50&offset=0 lists consented inquiries for operators. GET with id returns one inquiry and its events. POST accepts inquiry_id, request_id (stable), expected_version, from_status, to_status, assigned_owner, next_action, next_action_at (UTC ISO or null only for terminal), evidence_ref (internal reference to actual interaction/contract). Authorization: Bearer scoped token. No public browser token storage. Changes are atomic and stale versions rejected. Identical retries read original event; conflicting retries are rejected.

Stages: new -> contacted -> qualified -> meeting/proposal -> contracted. Meeting and proposal permit return to earlier discussion as defined in code; closed_lost is terminal. Record a contracted state only when actual signed commercial agreement exists. This is a workflow annotation, not a verified signature, payment, investment order or revenue ledger. Do not fabricate interactions. No automated outreach or payment execution is included.

Run node --test tests/commercial-inquiry.test.mjs, full CI and authorized production readback after deploy. For live use, provision the operator scope securely and verify access and a consented real inquiry.

GET /api/commercial-inquiries?view=summary (same operator scope) returns real grouped pipeline counts, active unassigned and overdue counts, unknown legacy statuses and as_of. No customer PII or financial claim in this aggregate. The actual migration and operator credential are required before using it in production.
