# Public visual review — 1 December 2026

Local review URL: http://127.0.0.1:3117/design-review

## What changed

Kept the existing warm linen, sand, olive and charcoal palette. Added a scoped public visual layer with consistent button heights, rounded cards, campaign product layouts, readable policy text, keyboard focus indicators and reduced-motion support. No external fonts, tracking or generated stock images were added.

A reusable PublicPageIntro now supplies the same eyebrow, heading scale, spacing and reading width to How It Works, FAQ, Why Factory Direct and all PolicyPage consumers. FAQ uses a quieter divided layout. Order lookup and appointments share an introduction style. The existing Standard and homepage retain their editorial composition and inherit the shared public presentation/chrome. Corrected the appointment contact mailto to hello@samasama.sg and the nonexistent /products link to the existing homepage batches anchor. Removed duplicate repeated policy titles in the renderer without rewriting policy terms.

The development-only review gallery covers fourteen pages: homepage, campaign preview, How It Works, Standard, FAQ, Why Factory Direct, collection/delivery, campaign offer terms, privacy, general terms, refunds/replacements, referrals, order lookup and appointments. Desktop/mobile controls set the embedded viewport width. Frame scripts, forms and popup permissions are absent; allow-same-origin permits the development stylesheets to load. Use direct /campaign-preview separately for browser-only campaign interaction. The gallery itself is not an end-to-end form test.

Both review routes return notFound outside development. No preview access switch, coming-soon setting, authentication, SQL, checkout rules, email workers, fees or production deployment changed. The normal / still redirects to /coming-soon locally. The homepage review reads existing public product/batch listings; it does not create sample orders or mutate records.

Admin workspaces and private balance/collection pages intentionally retain their existing layouts and are excluded from the public style scope. This pass is not a claim that all authenticated or token-specific states have had a fresh visual review. Transactional error/success states still need the planned controlled journey check before buying opens.

## Validation

- All fourteen preview destinations plus the gallery returned HTTP 200 locally without a server error document. The normal homepage redirected to coming-soon.
- Visually inspected the homepage and How It Works at desktop width and the collection/delivery policy at 390px embedded mobile width. Inspected campaign desktop and mobile product-card layouts and verified the gallery selector and device toggle update the embedded page.
- All 148 existing local tests passed with outbound fetch/socket access blocked. ESLint and TypeScript passed; git diff whitespace checks passed.
- Webpack production build passed; generated review-route HTML contains the 404 fallback outside development. The default Turbopack build stalled locally without an error and was stopped; no dependency/configuration changes were made to work around it.
- Saved desktop and mobile review screenshots in the thread's visualization directory.
- No forms were submitted, emails sent, customer records changed, or production settings modified for this visual pass.

## Copy/launch issues found, not silently changed

1. Collection/delivery policy currently says 14-day cancellation/forfeiture. Reconcile with the approved seven-day free period, S$10 per subsequent seven-day period, discretionary waivers and review after a further two weeks. Do not publish conflicting commercial terms.
2. That policy says self-collection balance is paid when confirming a slot. How It Works also has blanket balance-payment wording. Align with on-site verified collection payment versus delivery balance requests.
3. FAQ states a usual 3–4-week fulfilment estimate and PayNow-specific refunds. Confirm these against the actual batch promises and approved original-payment-method refund wording.
4. Existing homepage/footer newsletter controls include placeholder behavior. Implement a real consent-aware signup or remove those controls before public launch; visual polish is not implementation of a subscription backend.
5. Homepage currently shows an existing batch labelled Testing integrations. Review public batch visibility/content before removing the homepage blocker; no batch status or data was changed here.
6. Appointments may still show its not-configured fallback. Confirm real booking configuration, collection location and available slots separately.
7. Existing homepage tier milestone presentation contains placeholder threshold logic. Confirm it uses the actual configured per-product tiers before buying opens; not changed by this visual pass.
8. A read-only `npm audit --omit=dev` confirmed one critical affected dependency: the installed Next.js package (16.4.0). The registry lists multiple advisories, including image optimization, Server Actions and cache-related issues. Package-level findings do not prove each affected feature is reachable in this app. Upgrade to a supported patched release and rerun checks before public launch; no dependency upgrade was performed as part of styling. Audit output is saved locally at /tmp/samasama-public-visual-dependency-audit.json.

Review the gallery first. Public deployment and removing COMING_SOON_MODE remain separate owner-approved actions. No SQL migration or new production environment variable is required for these presentation changes.
