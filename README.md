# REALBRIDGE
Own real businesses. Onchain.

Global marketplace for business-specific economic rights. Platform first; not an acquisition fund or a platform token. Public beta and simulated investment journeys only. No real funds accepted.
## Run
Node 22+: npm test; npm run dev (Cloudflare local). Run npm run db:local first for persistent intake.
## Deploy
Cloudflare Worker with static assets and D1. Create D1 database realbridge, set its actual database_id in wrangler.jsonc, apply migration remotely and deploy. Set ADMIN_TOKEN as a Worker secret before enabling administration. Do not deploy real-money functionality from this build.
## Product
Home, explore, individual offer, trust, sandbox checkout, portfolio, issuer application, investor interest, docs and admin intake API. Public catalog deliberately empty until approved offers exist; sample is isolated in sandbox. All checkout units and receipts are simulated.
## Roadmap
See docs/PRODUCT.md and docs/RELEASE.md. Public repo contains no confidential Founder documents or credentials.
