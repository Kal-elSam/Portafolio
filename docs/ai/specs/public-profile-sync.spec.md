# Public profile data synchronization

Status: candidate; implementation isolated for validation, not deployed.

## Objective

Use the versioned public data from Kal-elSam/Kal-elSam for the existing portfolio home contribution count, career calendar and Kairo npm evidence. Preserve visual structure, motion, navigation and the existing case studies.

## Scope and design

- Next.js Pages Router getStaticProps with hourly ISR. Both public JSON requests run in parallel with a four-second request timeout, no credentials and fixed URLs.
- Validate versioned schemas, date continuity, exact counts and npm package identity. Never infer missing counts.
- Use the latest checked-in, dated public snapshot as fallback per source; reject upstream data older than that fallback. If the upstream becomes unavailable, the site can show the bundled dated snapshot rather than the most recent ISR result; dates remain explicit. A durable last-known-good cache across cold starts is outside this change.
- Both the hero and career graph receive the same snapshot and report the same rolling period, not a fixed calendar year. The graph handles variable column counts.
- The Kairo section shows the published npm tag, dated downloads and the automated-install caveat.
- No dependencies, API endpoint, credentials, database, deployment settings or private data added. The existing design and case studies stay unchanged.

## Acceptance and tests

1. Unit tests reject malformed/missing/older data and exercise fallback and independent successes.
2. Typecheck, lint, formatting checks and full build using the existing locked monorepo.
3. Review rendered homepage at desktop/mobile, check the same count in both locations and npm link/period, test upstream unavailability and ensure no UI layout regression.
4. Human review and approval before committing to the application repository or deploying.

## Risk

ISR is best-effort on the hosting platform. The GitHub calendar source is not a stable API; the profile pipeline preserves its last valid snapshot. No user-facing claim of live data is made.

## Browser verification

Use the already declared Playwright dependency in an isolated production build. Verify both viewport sizes, identical totals, dated npm evidence and graph bounds. Capture screenshots for review. No production credentials, new package dependencies or deployment changes.
