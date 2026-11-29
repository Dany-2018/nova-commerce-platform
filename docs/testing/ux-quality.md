# Checkout UX quality

The NOVA storefront uses a responsive grid and a native modal dialog. This revision adds a checkout progress indicator, a masked card illustration, validation on blur and submit, accessible descriptions, focus on the first invalid field, a sticky action area, and reduced-motion styling. All business rules, API contracts, payment tokenization, session recovery and inventory operations remain server-authoritative. The card preview never renders the complete PAN or CVC; the entered card data remains in component memory until cleared. Only the configured fictional Sandbox cards may be submitted. Mastercard detection is illustrative; this does not add new accepted payment test cards.

## Acceptance checklist (manual; not yet certified)

- Chrome, Safari and Firefox: verify the product grid, images, modal, keyboard navigation, focus restoration, Escape and scroll.
- 320, 375, 390, 768 and 1440 CSS-pixel viewports: verify no horizontal scroll, reachable controls, readable field errors and visible payment total.
- Invalid card, expiry, CVC, name, email, phone, address, city and department: no summary request; correct each field and retry.
- Both consents are mandatory; test approved and declined Sandbox transactions using only fictional data and confirm stock and delivery effects.
- Refresh a pending checkout: no duplicate charge; test network failure and reconciliation.
- Check browser accessibility tools and reduced-motion mode. Automated component tests are not a substitute for device or WCAG certification.

## Regression gate

From `apps/frontend`, run `npm run build`, `npm run test:cov` and `npm audit --omit=dev`. Preserve the original 81% coverage gate for all four metrics. Report actual output, not projected coverage. No new dependencies or backend changes are needed for this UX revision.
