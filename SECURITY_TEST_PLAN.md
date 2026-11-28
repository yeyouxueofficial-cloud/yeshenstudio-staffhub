# Staff Hub Security Test Plan

## Purpose

以受控、可重現的方式驗證 Nightgod Staff Hub 對未授權存取、偽造請求、異常輸入及並行操作的防禦能力。此文件是測試計畫，不代表所有項目已完成測試或網站已通過正式滲透測試。

## Authorized scope

- Application: `https://staffhub.yeshenstudio.workers.dev/`
- Repository: `yeyouxueofficial-cloud/yeshenstudio-staffhub`
- Production Worker and its own D1 database only for non-destructive smoke checks.
- Full attack simulations must use a separate staging Worker, isolated test D1 database, and dedicated test Discord accounts.
- Discord API behavior should be mocked in automated tests unless a specific benign OAuth integration check is explicitly scheduled.

## Safety rules

- No denial-of-service, high-volume load, credential stuffing, brute-force, or resource-exhaustion testing against production.
- No testing against Discord infrastructure, other servers, unrelated websites, or third-party services.
- No use of real staff accounts or other members' personal data as attack targets.
- No destructive production writes, bulk deletion, session invalidation, migration rollback, or permission changes during testing.
- Never place tokens, cookies, OAuth codes, API secrets, or personal data in test output, screenshots, issue reports, or commits.
- Stop immediately if a test affects a real account, changes production data unexpectedly, causes repeated 5xx responses, or degrades normal access.

## Test phases

### Phase 1 — Automated isolated tests

Run the repository test suite with in-memory SQLite and mocked Discord responses. This is the default location for malformed inputs, replay attempts, race conditions, permission boundary checks, and simulated rate-limit responses.

### Phase 2 — Staging verification

Use a separate Worker, isolated D1 database, and test accounts representing each Discord staff role. Confirm both allowed and denied behavior. Reset only staging fixtures between test runs.

### Phase 3 — Production safe smoke checks

Only perform low-volume, non-destructive checks: public page availability, expected security headers, unauthenticated API rejection, and a single invalid/missing OAuth callback check. Do not attempt privilege escalation or mutate data on production.

## Test matrix

| Area | Controlled scenarios | Expected defense |
|---|---|---|
| Authentication | Missing, expired, idle, revoked, malformed Session | 401; no protected data returned |
| OAuth | Missing state/code, mismatched state, replayed state, rate-limited login | 400/429; no session issued; state is one-time |
| Authorization | Each test role calls ops-only logs, sessions, sync, simulator and staff functions | 403 where permission is absent; no data mutation |
| CSRF | Missing Origin, foreign Origin, cross-site Fetch Metadata | 403; state unchanged |
| Rate limiting | Mocked login, read and write limiter exhaustion | 429 and Retry-After; no operation performed |
| Input validation | Invalid IDs, wrong JSON types, oversized fields, invalid dates, unknown enum values | 400/404/409 as appropriate; no partial write |
| Injection | SQL metacharacters, HTML/script payloads, CSV formula prefixes and whitespace | Parameterized queries; rendered text remains inert; exported cells neutralized |
| Session concurrency | Revoke during request, expired session during verification, parallel refresh | No stale request is authorized |
| Discord synchronization | Full sync racing with single-member refresh, stale API response, expired lease | Newer state wins; no stale role overwrite |
| Audit and privacy | Unauthorized log reads, exports, session summaries, error details | Ops-only scope; no tokens or secret material exposed |
| Data integrity | Audit insert failure during a mutation, duplicate votes, concurrent state changes | Atomic rollback or conflict response; no unlogged partial mutation |
| Browser security | CSP, HSTS, frame, MIME and referrer headers | Required headers present on API and error responses |

## Evidence format

For each finding record:
1. Test ID and date/time (UTC+8).
2. Environment (CI, staging, or production smoke).
3. Test account role (never a real member identity).
4. Endpoint and HTTP method.
5. Sanitized request description and response status.
6. Expected versus actual behavior.
7. Whether database state changed (before/after fixture values).
8. Severity, reproducibility, and proposed remediation.

Do not attach raw cookies, authorization headers, OAuth query strings, secrets, or real personal data.

## Release gate

A security test release is not a declaration of penetration-test certification. A release may proceed only when CI passes, all discovered high-severity issues are fixed or explicitly blocked from release, production migrations are reviewed as forward-only, and deployment completes successfully. Real mobile browser and Discord login acceptance must be reported separately from CI results.

## Backup boundary

Public CI must never export production D1 data or publish database backups as workflow artifacts. Backup automation belongs in a separately controlled private storage and workflow boundary. Until that boundary is configured and a restore exercise succeeds, continuous offsite backup must be treated as unavailable.
