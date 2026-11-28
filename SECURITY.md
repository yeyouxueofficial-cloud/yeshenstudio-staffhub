# Security Operations Guide

This repository contains the 夜神教 Staff Hub Worker. This document records the minimum operational security baseline. It does not claim that Cloudflare account-level controls have already been enabled.

## Application controls currently in code

- Discord OAuth 2.0 login with one-time, expiring state.
- Server-side session tokens are random; only SHA-256 token hashes are stored.
- Session idle timeout: 30 minutes. Absolute lifetime: 12 hours.
- HttpOnly, Secure (HTTPS), SameSite=Strict session cookie.
- Server-side permission checks; the frontend is not an authorization boundary.
- CSRF checks for write requests using Origin and Fetch Metadata.
- Separate edge rate limits for login, writes, and authenticated API reads.
- Security response headers including CSP, HSTS, frame denial, and cross-origin isolation.
- Security events and administrative actions are logged without storing session tokens.

## Cloudflare platform controls — account owner action required

The production hostname currently uses `staffhub.yeshenstudio.workers.dev`. Cloudflare recommends using a Workers route or Custom Domain for production rather than relying on a `workers.dev` hostname. Zone-level WAF controls require a hostname in a Cloudflare zone that the account manages. Do not assume a WAF rule has been applied to this shared `workers.dev` hostname.

When an owned domain is available:

1. Attach a dedicated subdomain to the Worker using **Workers & Pages → staffhub → Settings → Domains & Routes → Add → Custom Domain**.
2. In the zone's **Security → Settings**, review the available managed protections. On Free plans, the Free Managed Ruleset is available; the broader Cloudflare Managed Ruleset and OWASP Core Ruleset require a paid plan.
3. Review **Security → Security rules** and configure a rate-limit rule for authentication paths after observing legitimate traffic. Start with a conservative threshold and verify Discord OAuth before increasing enforcement.
4. Enable Bot Fight Mode only after testing. It applies broadly and can challenge legitimate API or mobile traffic; it does not support custom exceptions. If that creates false positives, disable it or use a plan with more granular bot controls.
5. Review Security Events after rollout and tune false positives before using more aggressive block actions.

Cloudflare DDoS protection is provided at the edge; review the zone's security analytics and events rather than creating duplicate rules without evidence.

## Worker Preview exposure

- Worker Previews use a dedicated D1 database and separate rate-limit namespaces; they do not inherit production secrets.
- Cloudflare Worker Preview URLs are public by default. Do not place production records, credentials, or private staff information in Preview.
- The Preview OAuth smoke test verifies that the isolated D1 OAuth-state write and Discord authorization redirect work. It does not prove the OAuth callback or Discord API integration is functional without separately configured Preview secrets.
- Cloudflare Access has not been enabled for these Preview URLs. Before sharing Preview links outside the development team, configure an Access application and an allow policy for approved identities.
- The repository workflow explicitly enables workers.dev Preview URLs and deploys them for non-main branches. Treat every branch Preview as externally reachable until Access is verified.

## Identity and privileged accounts

- Require MFA on the Cloudflare account, GitHub account, and Discord accounts with privileged server roles.
- Use phishing-resistant passkeys/security keys where supported.
- Use separate GitHub Actions credentials with the narrowest supported scope:
  - CLOUDFLARE_WORKER_DEPLOY_TOKEN: Workers Editor for the existing staffhub Worker. Add Workers Routes Write only if a deployment must change a route or custom domain.
  - CLOUDFLARE_D1_MIGRATION_TOKEN: D1 Write for the production database migrations.
  - CLOUDFLARE_D1_BACKUP_TOKEN: dedicated D1 Write token for the backup export workflow. Cloudflare requires D1 Write for D1 export because export locks the database, even though the workflow does not intentionally modify rows.
  - R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY: Object Read & Write only for the dedicated private backup bucket.
   Production deployment requires the dedicated `CLOUDFLARE_WORKER_DEPLOY_TOKEN` and `CLOUDFLARE_D1_MIGRATION_TOKEN`; there is no fallback to the legacy shared `CLOUDFLARE_D1_API_TOKEN`. If either dedicated secret is missing or invalid, deployment must fail closed. After confirming the dedicated credentials work, revoke the legacy shared token. The backup token and R2 credentials are separate prerequisites for enabling the backup workflow. Never paste tokens into issues, chat, source files, or logs.
  References: [Workers roles](https://developers.cloudflare.com/workers/authorization/workers/), [D1 export permission requirement](https://developers.cloudflare.com/d1/observability/debug-d1/), [R2 S3 credentials](https://developers.cloudflare.com/r2/get-started/s3/).
- Rotate a token immediately if exposure is suspected; update the corresponding GitHub Actions secret and revoke the old token.
- Review members and roles with account-level access at least quarterly.

The application uses Discord OAuth and does not receive a trustworthy signal that proves whether a Discord user has MFA enabled. Therefore, the Worker cannot honestly enforce Discord MFA by inspecting the OAuth profile; MFA must be required by account/server administration policy.

## GitHub release tag protection

- The post-deployment release workflow creates a version tag only when that tag does not already exist; it exits without moving or replacing an existing tag.
- This workflow behavior does not make Git tags immutable against manual repository administration. A repository tag ruleset covering `refs/tags/v*` with update and deletion restrictions has not been configured by this repository workflow and must be verified separately in GitHub repository settings.
- The GitHub Release created by the workflow is not marked as an immutable release by GitHub. Do not describe it as immutable unless the repository's release immutability controls are enabled and verified.

## Release and incident procedure

- Every change must pass syntax checks, the full test suite, and Wrangler dry-run before merge.
- Production deployment must succeed and the deployed commit must match the production branch before a version is called released.
- Never reset or recreate the production D1 database to fix a migration.
- On suspected account compromise: revoke the user's sessions from the operations log page, remove/review the user's Discord roles, inspect audit and activity logs, then rotate any potentially exposed credentials.
- Preserve relevant logs for investigation; do not add raw session tokens, OAuth codes, bot tokens, client secrets, or full request cookies to logs.

## Known limitations

- Browser-delivered HTML, CSS, and JavaScript can be inspected by visitors. Secrets and authorization logic must remain server-side.
- Worker-native rate limits are approximate and per Cloudflare location, not a strict global quota.
- Platform-level WAF/Bot settings and account MFA cannot be verified or changed by this repository's deployment workflow.
