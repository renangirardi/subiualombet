# Accessibility

Baseline: WCAG AA, as defined in `guilds/ux-frontend.md`, "Accessibility baseline (WCAG AA)".

## Automated audit history

| Date | Routes | Score | Where |
| --- | --- | --- | --- |
| 2026-12-23 | `/` (scaffold placeholder) | 100 | Local Lighthouse run, `next start` |

Not audited yet: every route a later feature adds. On pull requests, the `Accessibility` workflow
audits `/` of the Vercel Preview and keeps the report as an artifact.

## Gate verification

Pending. On the first pull request after Vercel is connected, confirm that the audit runs, that it
fails on a score below 90 and that the pull request is not green before it ends. Record it here.

## Manual keyboard and screen-reader checks

None yet: no interactive pattern exists.
