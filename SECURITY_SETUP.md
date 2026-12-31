# MarketFlow security and local setup

## Credential handling

This source archive contains no `.env`, `.env.local`, database password, Firebase Admin service-account JSON, `node_modules`, frontend build output or Maven `target` directory. Keep local environment files and all private credentials outside Git and outside ZIP files.

The existing database owner credential is not used by the application. A dedicated least-privilege Neon role named `marketflow_app` was created for the application, scoped to the `neondb` database and `public` schema with read/write table privileges. Put its one-time password into your local `backend/.env` only; do not paste it into source code.

## Frontend environment

1. Copy `.env.local.example` to `.env.local`.
2. The Firebase Web App values are prefilled for project `erp-gro`; verify them in Firebase Console → Project settings → General → Web app.
3. Set `VITE_API_BASE_URL=http://localhost:8080` for local backend development.
4. Use Node.js 24.12 or later (the locked Firebase/Vite toolchain declares this runtime requirement).
5. Run `npm ci`, `npm run typecheck`, `npm run build`, then `npm run dev`.

Firebase Web App configuration is intended for browser use. Firebase Authentication and server-side authorization remain enforced by Firebase ID-token verification in Spring Boot and role lookup from `public.app_users`.

## Backend environment

1. Copy `backend/.env.example` to `backend/.env`.
2. Put the one-time `marketflow_app` password into `DATABASE_PASSWORD`. The JDBC host and role name are already populated.
3. Set `FIREBASE_PROJECT_ID=erp-gro`.
4. In Firebase Console → Project settings → Service accounts, generate a Firebase Admin SDK private key. Store the downloaded JSON outside this repository, e.g. `C:/secure/keys/erp-gro-firebase-adminsdk.json`, and point `FIREBASE_SERVICE_ACCOUNT_PATH` to it. Do not upload/share/commit the JSON file.
5. Set `APP_CORS_ALLOWED_ORIGINS` to the exact frontend origin(s).
6. From `backend`, run `mvn clean test` and then `mvn spring-boot:run`.

## Preserve the existing Admin account

The live Neon database already contains an active `ADMIN` row. Do not change or recreate it. In Firebase Console → Authentication → Users, verify the UID belonging to the existing Admin email and compare it with `app_users.firebase_uid` in Neon. If they match, leave `MARKETFLOW_BOOTSTRAP_ADMIN_UID` blank. Only use the bootstrap option if the original Admin record is actually absent and the owner has explicitly verified the UID. Clear the variable after successful bootstrap.

## Firebase Auth provider notes

Email/Password is used by the existing MarketFlow sign-in flow. Google provider being enabled in Firebase Console does not, by itself, add Google sign-in UI or backend flow to this application. Employee invitation/setup links are generated for Admin to share privately; the app does not send email unless an email provider is configured separately.

## Live data readiness

The current live database has 100 imported products, but all are inactive and marked `REVIEW_REQUIRED`. They have no HSN, no linked tax-rate classification, no positive selling price and no barcode rows. Do not activate them or permit checkout until an authorized user has validated those product facts. Shop settings, supplier/customer records, stock batches, sales, purchase orders and staff profiles are currently empty. Add only verified store/business records through the UI.

## Operational safeguards

- `spring.jpa.hibernate.ddl-auto=validate`; the application does not create or alter production tables automatically.
- Existing sales, inventory, payment and purchase tables are reused.
- The incompatible legacy loyalty and legacy `/api/v1/returns` JPA modules are disabled by default until their entities are remapped to the canonical Neon tables. The current retail operations API remains separate; do not enable the `legacy-compat` Spring profile against production.
- Use a non-production Firebase project/database for employee provisioning, sale/return, and payment workflow tests before go-live.
