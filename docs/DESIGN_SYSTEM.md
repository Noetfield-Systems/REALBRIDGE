# REALBRIDGE Design System 1.0 — product standard

## Single reference
Superstate is the primary reference for visual restraint, institutional product presentation, asset directories, evidence visibility and investor/issuer navigation. Reference surfaces: https://superstate.com/, https://superstate.com/assets, https://superstate.com/investors. This is a design reference, not a claim of feature parity, partnership, affiliation or a license to copy trademarks/assets. REALBRIDGE retains independent brand, marketplace of identifiable businesses, and own commercial model.

## Implementation
- `public/design-system.css`: canonical shared brand, color, typography, spacing, radii, semantic state and control tokens; common buttons, form inputs, evidence pills, financial tables, portal cards, mobile and reduced-motion behaviors.
- `public/briefing.html` / `public/briefing.css`: centered proposition, one wide photo-led product feature, marketplace sector cards, evidence-first bento, audiences, feedback.
- `public/index.html` / `public/app.js`: same brand shell, investor portal, marketplace data table, separate illustrative deal, links to passport, portfolio, service and issuers. Existing checkout and operation modules retain their functionality; shared CSS applies the baseline styling without claiming bespoke redesign of every workflow.
- Existing passport, portfolio, checkout, documentation and workspace modules use common surface, controls and status classes.

## Visual language
Canvas #f7f8fa; surface #ffffff; subtle #eef2f6; ink #142237; accent #245ab0; night #102844. Status colors are reserved for evidence, warnings and actual transaction states. Avoid neon, fake market activity, anonymous dashboard screenshots, excessive gradients and decorative card grids. Photography is illustrative and credited. Preserve visual contrast and readable text. A distinct REALBRIDGE wordmark and bridge symbol apply across surfaces.

Typography: system sans with Inter preferred; display 44–88px on landing, product titles 36–58px, body 15–19px, labels 11–14px, tabular numeric amounts. Spacing scale 4/8/12/16/24/32/48/64/96 px; radius 6/10/16/22 px; max content 1248px; controls 46px default. Use clear content hierarchy rather than artificial decoration.

## Component contracts
- Navigation: shared identity, accessible links, mobile layout, distinct marketplace and investor/issuer paths.
- Buttons: one primary action per decision area; secondary actions outlined; disabled states are visible.
- Asset directory: business name, sector, instrument, proposed target, availability, detail action. Do not invent listings, returns, AUM, investors, funding, partner logos or liquidity. Empty and unavailable states must remain actionable. On narrow screens tables scroll within their container, never at page level.
- Deal page: overview, terms, actual availability, evidence and separate checkout action. Distinguish proposed, fictional and legally allocated rights.
- Evidence: unavailable is neutral; issuer-reported and document-reviewed use information status; reconciled/audited use distinct factual labels. None is a safety rating.
- Form: accessible labels, focus, required information, local-only feedback clearly disclosed, no false submission.
- Portfolio/checkout: readable numeric amounts, transaction states, explicit simulation or live status; never communicate success before evidence.
- Motion: 180ms standard transitions, no movement required to read or operate the site; respect reduced-motion.
- Human + authorized Agent Native: semantic HTML, stable links, machine-readable routes, scoped documented access and existing API surfaces. Do not replace actual programmatic capability with visual design.

## Verification
Browser regression checks at 360, 768 and 1440px validate landing, investor portal, empty catalog and sandbox passport, image decoding, heading fit, navigation, feedback preparation and page overflow. Local app tests use mocked health/catalog data to test UI; they are not proof of live backend data. Full-page and hero screenshots are captured; separately inspect rendered screens before calling the work visually complete. For actual market use independently verify public deployment, live conversion routes and human feedback. Apply shared components to future changes; visual quality is iterative, not an artificial launch gate.

## Gulf private-capital edition
Founder-directed art direction: full-bleed photographic hero, deep midnight, restrained champagne accent, editorial hierarchy, global private-market positioning for Gulf investors and family offices. Preserve independent brand, Canadian initial supply corridor and honest product-preview disclosures. Dubai skyline photography is illustrative; no Gulf office, license or partnership implied. This edition supersedes previous landing composition while preserving common product controls and routes.

## P0 investor edition
Full-bleed photography with original REALBRIDGE identity motif; actual links into the existing product; commercial thesis distinguishes proposed revenue from proven results; enquiry form requests consent and stores a server-confirmed receipt through a Vercel-only adapter to isolated Neon project realbridge-market-inquiries. Existing Cloudflare/D1 feedback and product backend remain unchanged. Vercel CSP permits only the specific image/font origins needed. No claims of live offerings, actual returns, licenses or regional offices. Browser CI checks local UI with mocked inquiry receipts; production database receipt must be independently verified. No outreach sent by this release.

## Signature edition / original visual asset
Founder-directed full-screen premium Gulf-investor presentation. Original generated art public/media/realbridge-signature.png is a conceptual depiction of a bridge between the operating economy and a Gulf-inspired financial skyline, not a real project or issuer. No stock city image or decorative orbit in hero. Obsidian throughout, champagne accents, immersive sector photography, actual product tour placed immediately after the introduction, and retained private inquiry/feedback routes. No change to financial or inquiry backend. Browser tests check native-resolution hero and existing conversion flow.
