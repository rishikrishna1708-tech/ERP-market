# MarketFlow Firebase Authentication Setup

MarketFlow already contains the Firebase Web SDK sign-in flow and Firebase Admin SDK integration. This guide connects those existing components to the same Firebase project. Firebase handles identity; Neon PostgreSQL remains the source of truth for MarketFlow roles, employee profiles, permissions, and ERP activity.

## 1. Firebase project

Use the existing Firebase project ID: **`erp-gro`**. Do not create a second project for the same application.

In the Firebase Console for `erp-gro`:

1. The project owner has confirmed **Email/Password** and **Google** providers are enabled. The current MarketFlow sign-in UI implements Email/Password; Google being enabled in Firebase Console does not automatically implement Google sign-in in this app.
2. Open **Authentication → Settings → Authorized domains** and add `localhost` for development plus the exact production frontend hostname when deployed.
3. Open **Project settings → General → Your apps**. Register a Web app for MarketFlow if one does not already exist.
4. Copy the Web app configuration values into the frontend environment file as shown below. These browser configuration values identify the project; they are not Admin credentials.
5. Open **Project settings → Service accounts** and create/download a Firebase Admin SDK service-account key. Store it outside this repository, for example `C:\secure\keys\erp-gro-firebase-adminsdk.json`. Never add the JSON to the ZIP, Git, frontend, or chat.

## 2. Frontend configuration

From the `MarketFlow-Supermarket-ERP` project root, copy `.env.local.example` to `.env.local`, then replace every `YOUR_*` placeholder with the exact Web SDK values from Firebase Console for `erp-gro`. Set `VITE_API_BASE_URL` to the port where the local Spring Boot API is listening:

```dotenv
VITE_FIREBASE_API_KEY=your_web_app_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project_auth_domain
VITE_FIREBASE_PROJECT_ID=erp-gro
VITE_FIREBASE_STORAGE_BUCKET=your_project_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_web_app_id
# Optional; only needed for Firebase Analytics
VITE_FIREBASE_MEASUREMENT_ID=your_measurement_id
VITE_API_BASE_URL=http://localhost:8080
```

Use the exact values shown by Firebase Console; do not guess the auth domain, bucket, sender ID, or app ID. Restart Vite after changing `.env.local`.

## 3. Backend configuration

Copy `backend/.env.example` to `backend/.env`. Keep the Neon connection values from your secure local configuration and set the Firebase values:

```dotenv
FIREBASE_PROJECT_ID=erp-gro
FIREBASE_SERVICE_ACCOUNT_PATH=C:/secure/keys/erp-gro-firebase-adminsdk.json
MARKETFLOW_BOOTSTRAP_ADMIN_UID=
```

The `backend/.env.example` file already contains the Neon host and dedicated `marketflow_app` role name. Paste the one-time role password supplied separately into `DATABASE_PASSWORD`. Leave the bootstrap UID blank by default because the live Neon database already contains an active Admin row.

The service-account JSON must belong to **the same `erp-gro` project** used by the frontend. The backend now fails at startup with a direct configuration message if the project ID or Admin credentials are missing/unreadable. Application Default Credentials may be used instead of a JSON path when configured on the host.

Set `APP_CORS_ALLOWED_ORIGINS` to the exact frontend origin. Keep `backend/.env` private and out of source control.

## 4. Verify the existing administrator mapping

1. In Firebase Console → Authentication → Users, locate the existing Admin account and copy its Firebase UID.
2. Compare it with `public.app_users.firebase_uid` for the existing `ADMIN` row in Neon.
3. If the values match, leave `MARKETFLOW_BOOTSTRAP_ADMIN_UID` blank.
4. Only if the existing Admin row truly has no corresponding UID and the owner verifies the exact Firebase identity should the restricted bootstrap variable be temporarily used. Clear it after the record is provisioned. Never use this mechanism for an employee.

## 5. Employee accounts

Admin → **User Management** creates a separate Firebase Authentication identity for each employee and stores its Firebase UID, role, and profile in Neon. Each employee uses a unique email address. Firebase generates an account-specific password setup/reset link; the employee chooses their own password. The application does not send invitation emails automatically, so share the link privately.

Existing Firebase identities are intentionally not silently linked to another employee. Do not share passwords or Firebase UIDs between staff.

## 6. Verify the integration

1. Start the backend and confirm `GET http://localhost:8080/api/v1/health` returns `status: UP`. This is an API health check, not a Firebase sign-in test.
2. Start the frontend and sign in with the intended Firebase account.
3. Confirm the backend accepts the Firebase ID token and returns the matching MarketFlow role from Neon.
4. In Admin → User Management, create a test employee using a separate email and verify that the new account appears in Firebase Authentication and Neon with a different UID.
5. Test password reset and deactivation using a non-production test account.

## Security model

- The browser uses Firebase Authentication email/password sign-in.
- Spring Boot verifies Firebase ID tokens, including revocation checks.
- Neon `app_users` is authoritative for role and active status; frontend role values are never trusted.
- Employee provisioning uses Firebase Admin SDK on the backend. Service-account credentials never belong in the frontend.
- Backend APIs enforce role permissions; hiding a page in React is not the security boundary.
- Rotate any database credential that has ever been included in an archive or shared outside the trusted environment.
