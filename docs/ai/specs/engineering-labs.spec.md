# Engineering labs — interactive demonstrations

Status: proposed, isolated candidate. No deployment or production changes.

## Objective

Extend the existing case studies with a single interactive lab page, preserving their design system and existing animations. Demonstrate engineering decisions, not claimed production behavior.

## Scope

- Kairo: deterministic, illustrative selection of a builder and independent reviewer from synthetic candidates, based on quality thresholds, eligibility, known remaining capacity and role costs. Rank feasible pairs by total cost; unknown quota cannot authorize execution. If no pair is feasible, block with an explanation.
- ARI: finite-state booking example. Show explicit confirmation before a simulated write, duplicate event handling, unavailable slot, and handoff. All actions are local and synthetic.
- Private Income Lab: synthetic ledger in integer minor units, show opening balance, income, expenses and ending balance with arithmetic reconciliation. No financial account, live data, advice, or investment recommendations.
- Dedicated /work/engineering-labs route using CaseShell and CSS variables already in the case design; add links from existing Kairo and ARI cases.
- Pure TypeScript domain functions, React presentation, no external APIs, tracking, new dependencies or credentials. No reuse of private source code.

## Acceptance

1. Test first: reject invalid quotas and ledger entries, preserve role independence, block infeasible assignments; require booking confirmation, reject duplicates and unavailable slots; verify ledger reconciliation.
2. Format candidate, typecheck, lint changed files, build entire monorepo.
3. Chromium: exercise each interactive scenario at desktop and mobile widths, assert outcomes and no horizontal overflow, capture screenshots.
4. Publish exact tested files for review before transferring to application branch; no automatic merge or deployment.

## Risks

The policies and example figures are fictional and intentionally simpler than the real projects. Label every lab accordingly. A successful demo is not a benchmark, security certification, financial recommendation or production integration. Keep PR #27 independent; the files in this change do not overlap with it.
