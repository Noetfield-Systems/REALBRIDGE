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

### Persistent beta
Apply both migrations. Admin route /#/admin uses ADMIN_TOKEN, creates issuer access credentials and reviews public previews; /#/issuer uses a scoped key, creates drafts and issuer-reported monthly reports. Sandbox quote and receipt persist server-side with anonymous cookie ownership. Run tests with Node 22. GitHub Actions Cloudflare deploy workflow expects repository variables CLOUDFLARE_ACCOUNT_ID, D1_DATABASE_ID and secret CLOUDFLARE_API_TOKEN. No real investment authorization is included.
### Web3 lab
The /#/testnet route supports Base Sepolia mock-credit approval, fictional business-unit purchase and explorer receipts once a deployed market is configured. Run forge test. See docs/WEB3_SANDBOX.md. No real USDC or mainnet transactions.

## Product and brand standard
The [Product & Brand North Star](docs/PRODUCT_BRAND_NORTH_STAR.md) defines the stable product positioning, ICP, competitive quality target and shared UX standard for all surfaces.

## Capital planning and machine discovery
The issuer capital planner at /#/business/capital-plan runs local hypothetical CAD scenarios without storing user inputs. It compares equity dilution, interest-only debt and a capped revenue-share example; it is not an offer, valuation, suitability assessment or recommendation. /realbridge-capabilities.json documents preview-only capabilities and links to runtime health; the operational Worker/D1 intake and separate Vercel professional enquiry endpoint have distinct readiness checks. See AGENTS.md for public implementation requirements.

## Human + Agent discovery
See [UHAIL adoption](docs/UHAIL_ADOPTION.md). Canonical discovery: `/.well-known/uhail.json`, `/openapi.json` and `/api/mcp`. `npm run verify:live` checks public discovery, not indexing, signed enquiry delivery or settlement.

## Genesis / Work With Us
See [P0 community growth](docs/P0_COMMUNITY_GROWTH.md) for the Vercel community runtime, operator queue, venture interest, migration and release requirements.
