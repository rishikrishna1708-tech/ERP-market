# Deploy MarketFlow to Render from GitHub

## Safety gate

Do not deploy with the current Neon `production` branch. The configured database
endpoint belongs to branch `br-broad-moon-bira83od`, named
`[default] production`.

Before deployment:

1. Create or confirm a Neon branch named `test`.
2. Put the test branch JDBC URL and dedicated test-role credentials in the
   Render environment. Never commit them.
3. Set exact frontend CORS origin(s) in `APP_CORS_ALLOWED_ORIGINS`.
4. Use a Firebase project and service account appropriate for staging.
5. Complete migrations and smoke tests on the test branch only.

## GitHub

The workspace is not currently a Git repository. Publish this source to a
private GitHub repository, then add it to Render.

## Render blueprint

At repository root, the `render.yaml` blueprint creates:

- `marketflow-api`: Docker web service for Spring Boot
- `marketflow-web`: Static frontend service
- `/api/v1/health` backend health check
- SPA fallback routing

The API is configured for Render's free instance to avoid unexpected charges.
Free instances can spin down when idle, so the first request after inactivity
may take longer. Change the API plan only after choosing a paid plan in Render.

In Render Dashboard:

1. Create a new Blueprint from the GitHub repository.
2. Approve service names or change them consistently in `render.yaml`.
3. Enter secret environment values marked `sync: false`.
4. Set `VITE_API_BASE_URL` to the final API HTTPS URL.
5. Set `APP_CORS_ALLOWED_ORIGINS` to the final exact static-site HTTPS URL.
6. Deploy only after the Neon test branch and Firebase staging settings are
   confirmed.

## Required secrets

- `DATABASE_URL`
- `DATABASE_USERNAME`
- `DATABASE_PASSWORD`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_SERVICE_ACCOUNT_PATH`
- `MARKETFLOW_BOOTSTRAP_ADMIN_UID`
- Firebase browser SDK values prefixed with `VITE_FIREBASE_`
