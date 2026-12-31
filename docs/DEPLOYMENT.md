# MarketFlow deployment preparation

## Safe branch rule

No deployment or database action is allowed until the Neon branch identity is
independently confirmed as `test`. Production credentials must never be placed
in repository files or in a Docker build context.

## Staging

1. Create a Neon `test` branch and record the exact branch ID/host.
2. Copy `backend/.env.staging.example` to an environment file outside source
   control and replace placeholders.
3. Build the backend and frontend:

   ```powershell
   mvn -f backend/pom.xml clean package
   docker compose build
   docker compose up
   ```

4. Verify `http://localhost:8080/api/v1/health` for backend container health.
5. Verify the frontend through `http://localhost:5173`.

## HTTPS and CORS

Terminate HTTPS at the reverse proxy or hosting platform. Set
`APP_CORS_ALLOWED_ORIGINS` to the exact staging or production HTTPS origin(s),
separated by commas. Do not use `*` when credentials are expected.

## Monitoring and rollback

- Enable `/actuator/health/liveness` and `/actuator/health/readiness` probes if
  the platform supports them.
- Retain application logs with request IDs and audit events.
- Deploy immutable container images; retain the previous image digest.
- Roll back by restoring the previous image and restoring the previous
  database-compatible migration state only after confirming a backup.

## Database safety

Schema changes must be additive Flyway migrations. Do not run live migrations
from an unconfirmed branch. Run migrations only in a confirmed staging/test
branch, run the test suite, back up the database, then execute the reviewed
rollback plan.
