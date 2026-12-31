# Phase 1 — Critical Fixes & Authentication Hardening

## Scope completed in this increment

- Kept Firebase Authentication as the identity provider and resolves the application role from the verified Firebase UID in `public.app_users`.
- Retained `GET /api/v1/auth/me` as the authoritative profile, role and permission response.
- Retained `POST /api/v1/auth/validate-workspace`; a mismatched requested workspace is rejected with HTTP 403 and an audit event. The normal login screen does not ask the user to choose a role.
- Added server-managed session tracking using the existing `app_user_sessions` table. Session identity is derived from the verified Firebase UID and Firebase `auth_time`; no client-supplied session identity is trusted.
- Added a 30-minute idle timeout and 12-hour absolute session lifetime. Protected API requests touch an active session; expired or ended sessions are rejected and must sign in again.
- Added `POST /api/v1/auth/logout` and wired the UI to end the backend session before Firebase sign-out. Firebase local sign-out still completes if the API is unavailable. Logout does not call workspace validation and cannot create a role-mismatch event.
- Added backend-observed invalid/revoked Firebase ID-token monitoring in the existing `auth_login_attempts` table. The event source is `BACKEND_TOKEN_VERIFICATION`; raw tokens are never stored.
- Added Admin-only `GET /api/v1/auth/activity` and a dedicated Employee Login Activity page. It is separate from Risk & Fraud Analysis. Full login activity is restricted to ADMIN in both UI access policy and backend authorization.
- Added `GET /api/v1/stores`, which reads the single configured store from `shop_settings` and never invents store records or supports multi-store switching.

## Important authentication monitoring boundary

A failed email/password attempt is rejected inside Firebase Authentication before the browser receives an ID token. The MarketFlow backend cannot independently verify that password failure from an untrusted browser report. Therefore, this implementation records only backend-observed invalid/revoked ID-token requests as failed authentication events. It does not label browser-reported password failures as verified events. Capturing Firebase-side password failures requires a separately configured trusted Firebase/Google Cloud audit-log export or equivalent server-side event integration.

## Store configuration finding

The live production `shop_settings` table exists but currently has no row with `id = 1`. The store endpoint therefore returns HTTP 404 until the actual store details are configured. The UI displays a setup-required state instead of fabricating a `Main Store` record. No production row was inserted or changed.

## Database and migration impact

No schema migration is required. The implementation reuses existing `app_users`, `app_user_sessions`, `auth_login_attempts`, `audit_logs` and `shop_settings` structures. No business tables, indexes, columns or business records were changed. A least-privilege `marketflow_app` PostgreSQL login role was created separately for the application connection.

## Verification status

- Frontend TypeScript check: not verified in the current runtime because `npm ci` timed out and React/Firebase/Vite dependencies are incomplete.
- Frontend production build: blocked because the archived dependencies contain Windows-only Rolldown binaries and this Linux runtime has no Linux native binding. `npm ci` also did not complete within the available install window; retry on the Windows development machine using the repository lockfile and supported Node version.
- Backend Maven tests: not run because Maven is not installed in this runtime. Run `mvn.cmd clean test` from `backend` on the Windows development machine.
- Live Neon schema/data inspection: completed read-only against the existing production branch. No business-row DML or schema migrations were executed; only the dedicated database login role was created.
- Firebase end-to-end verification: not performed; it requires the user's Firebase Admin service-account credential configured locally and the running backend.
