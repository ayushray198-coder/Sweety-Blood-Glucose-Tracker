# Sweety – Blood Glucose Tracker

Sweety is a personal glucose reading tracker built for the Kenpath Junior Full Stack Developer assignment. Patients can keep four readings per day, review their history and view daily or monthly summaries. Assigned doctors have a read-only report view.

The app is a modular monolith: one Express API, one separately started BullMQ worker, PostgreSQL for durable data, and Redis for report caching and jobs.

## Features

- Patient and doctor registration, sign in, sign out, and cookie-based session restoration.
- Email OTP signup with short-lived, single-use verification codes before account creation.
- Self-reported doctor registration details; Sweety does not verify medical credentials.
- Patient-owned glucose reading create, read, update, and delete operations.
- Four ordered daily slots, integer values from 40 through 600 mg/dl, and future-date validation.
- Database-enforced duplicate-slot prevention and a maximum of four readings per patient per day.
- Database-level pagination and date/time-slot filters.
- Daily, month-to-date, and previous-complete-month reports with actual reading charts.
- Patient-issued, expiring, single-use doctor invitations; codes are hashed at rest and redemption is rate limited.
- Patient-managed doctor assignments and read-only reports for assigned patients only.
- Versioned Redis report caching and a PostgreSQL fallback when Redis is unavailable.
- A separately started, scheduled reminder worker that emails each patient once per day when fewer than four readings have been logged.
- Responsive landing, authentication, patient dashboard, history, reports, and doctor views.
- Integration and UI tests, Docker Compose services, and GitHub Actions CI.

## Technology

**Frontend:** React 19, Vite, React Router, Redux Toolkit, TanStack Query, Axios, Tailwind CSS 4, Recharts, Lucide React, Vitest, and React Testing Library.

**Backend:** Node.js ES modules, Express 5, PostgreSQL with `pg`, Redis with ioredis, BullMQ, Nodemailer, Zod, bcrypt, JWT, Helmet, and Vitest/Supertest.

## Architecture

```text
Browser
  └── React app ── /api (Vite proxy in development)
                     └── Express API
                          ├── auth, users, readings, reports, doctor modules
                          ├── PostgreSQL pool and SQL migrations
                          └── Redis report cache

BullMQ worker ──────────── Redis queue
     └──────────────────── PostgreSQL reminder log
```

Backend feature modules keep route, validator, controller, service, repository, and model responsibilities together. Services own application rules, repositories own parameterized SQL, and SQL migrations are the schema source of truth. The shared time-slot definition is in `shared/time-slots.mjs` and is imported by both apps.

```text
BGT-BE/src/
  config/ constants/ database/ middleware/ modules/ routes/ jobs/ utils/ validators/
  app.js  server.js  worker.js

BGT-FE/src/
  app/ assets/ components/ features/ hooks/ layouts/ pages/ routes/ services/ tests/ utils/
```

### Data model

```mermaid
erDiagram
  USERS ||--o{ READINGS : records
  USERS ||--o{ DOCTOR_PATIENT_ASSIGNMENTS : doctor
  USERS ||--o{ DOCTOR_PATIENT_ASSIGNMENTS : patient
  USERS ||--o{ REMINDER_LOGS : receives_log
  USERS ||--o| DOCTOR_PROFILES : has
  USERS ||--o{ DOCTOR_INVITATION_CODES : issues

  USERS {
    uuid id PK
    varchar name
    varchar email UK
    text password_hash
    text role
    bigint readings_version
    timestamptz created_at
    timestamptz updated_at
  }
  DOCTOR_PROFILES {
    uuid user_id PK,FK
    varchar medical_registration_number UK
    varchar specialization
    boolean self_reported
  }
  READINGS {
    uuid id PK
    uuid user_id FK
    date reading_date
    text time_slot
    integer glucose_value
    timestamptz created_at
    timestamptz updated_at
  }
  DOCTOR_PATIENT_ASSIGNMENTS {
    uuid id PK
    uuid doctor_id FK
    uuid patient_id FK
    timestamptz created_at
  }
  DOCTOR_INVITATION_CODES {
    uuid id PK
    uuid patient_id FK
    char code_hash UK
    timestamptz expires_at
    timestamptz used_at
    timestamptz revoked_at
  }
  REMINDER_LOGS {
    uuid id PK
    uuid user_id FK
    date reminder_date
    timestamptz created_at
  }
```

## Requirements

- Node.js 24 or a compatible current Node release.
- Docker Desktop for the PostgreSQL and Redis services, or compatible local services.
- PostgreSQL 17 and Redis 7 are used by the provided Compose configuration.

The existing Compose service names, container names, host ports, and named data volumes are preserved. Starting the infrastructure does not remove or reset database volumes.

## Environment

The backend reads `BGT-BE/.env`; `BGT-BE/.env.example` documents every supported setting. The frontend reads `BGT-FE/.env`; `BGT-FE/.env.example` uses the same-origin `/api` URL. Keep an existing `.env` file and its values. Private environment files are ignored by Git. Compose optionally loads `BGT-BE/.env` into the API and worker containers at runtime; the file is not copied into the image.

Backend settings include `NODE_ENV`, `PORT`, `CLIENT_ORIGIN`, `DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `REDIS_URL`, `REDIS_ENABLED`, `REPORT_CACHE_TTL`, `APP_TIMEZONE`, `REMINDER_CRON`, `WORKER_ENABLED`, SMTP settings `EMAIL_USER`, `EMAIL_PASS`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_REQUIRE_TLS`, `EMAIL_FROM_NAME`, signup OTP controls `SIGNUP_OTP_TTL_MINUTES`, `SIGNUP_OTP_MAX_ATTEMPTS`, and `SIGNUP_OTP_RESEND_COOLDOWN_SECONDS`, and `DOCTOR_INVITATION_TTL_MINUTES`.

For Gmail SMTP, use a Google App Password in `EMAIL_PASS` (not the account password), keep the existing sender address in `EMAIL_USER`, and use the SMTP defaults shown in `.env.example`. The worker verifies SMTP at startup and retries failed reminders up to five times. Delivery state and a stable message ID help prevent repeat sends on queue retries. The email does not include glucose values.

The default local database URL matches the existing Compose service. Production deployments must supply a private `JWT_SECRET`, HTTPS origin, and suitable production connection URLs.

## Local development (PowerShell)

Start PostgreSQL and Redis. This keeps their named volumes and does not reset data:

```powershell
docker compose up -d postgres redis
```

Run migrations and add fictional demo data once (both commands are safe to repeat):

```powershell
Set-Location BGT-BE
npm run db:migrate
npm run db:seed
```

Start the API in one terminal:

```powershell
Set-Location BGT-BE
npm run dev
```

Start the frontend in a second terminal:

```powershell
Set-Location BGT-FE
npm run dev
```

The Vite development server is at `http://localhost:5173` and proxies `/api` to the API on port 5000. The API health check is available at `http://localhost:5000/health` and `http://localhost:5000/api/health`.

The reminder worker is optional during normal UI development. Start it in a third terminal to run the configured daily schedule:

```powershell
Set-Location BGT-BE
npm run worker
```

### Demo accounts

The idempotent development seed creates fictional accounts only when their email addresses are absent. Existing passwords are not changed.

| Role | Email | Development password |
| --- | --- | --- |
| Patient | `patient@sweety.local` | `SweetyDemo!2026` |
| Patient | `mira@sweety.local` | `MiraDemo!2026` |
| Doctor | `doctor@sweety.local` | `DoctorDemo!2026` |

These credentials are for local development only. The demo doctor is assigned to the primary demo patient. Publicly registered doctors start with no assigned patients. Patients issue invitation codes from **My Doctors**; doctors add a patient by redeeming that code.

## Database and tests

Apply schema migrations with `npm run db:migrate`. Demo seed data can only run when `NODE_ENV` is `development` or `test` and never deletes user data or readings.

Backend integration tests are guarded to use only `sweety_test_db`. The setup script creates that database if it is missing and refuses a URL pointing at the development database:

```powershell
Set-Location BGT-BE
npm run db:test:ensure
npm run lint
npm run test
```

The test suite truncates tables only in the checked `sweety_test_db`. It never runs destructive setup against `sweety_db`.

Frontend checks:

```powershell
Set-Location BGT-FE
npm run lint
npm run test
npm run build
npm run preview
```

## API

Base URL: `http://localhost:5000/api`. Success responses use `{ success, message, data }`; errors use `{ success: false, message, code, errors }`.

Registration uses `POST /auth/register` with `role` set to `PATIENT` or `DOCTOR`, plus `name`, `email`, `password`, and `confirmPassword`. Doctor signup also requires `medicalRegistrationNumber` and `specialization`. The API rejects other roles and mismatched passwords; email OTP verification creates the selected account type. Omitting `role` defaults to `PATIENT` for backward compatibility.

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/auth/register` | Public; request signup OTP |
| `POST` | `/auth/register/verify` | Public; verify OTP and create a patient or doctor account |
| `POST` | `/auth/register/resend` | Public; resend a pending signup OTP |
| `POST` | `/auth/login` | Public, rate limited |
| `POST` | `/auth/logout` | Session cookie and allowed origin |
| `GET` | `/auth/me` | Authenticated |
| `GET` | `/users/profile` | Authenticated |
| `POST` | `/readings` | Patient |
| `GET` | `/readings?page=1&limit=20&from=YYYY-MM-DD&to=YYYY-MM-DD&timeSlot=AFTER_LUNCH` | Patient |
| `GET` | `/readings/:id` | Owning patient |
| `PATCH` | `/readings/:id` | Owning patient |
| `DELETE` | `/readings/:id` | Owning patient |
| `GET` | `/reports/daily?date=YYYY-MM-DD` | Patient |
| `GET` | `/reports/mtd?date=YYYY-MM-DD` | Patient |
| `GET` | `/reports/monthly?date=YYYY-MM-DD` | Patient |
| `GET` | `/doctor/patients` | Doctor |
| `POST` | `/doctor/patients/invitations/redeem` | Doctor; rate limited, single-use patient invitation code |
| `GET` | `/doctor/patients/:patientId/reports/{daily,mtd,monthly}?date=YYYY-MM-DD` | Assigned doctor |
| `GET` | `/patient/doctors` | Patient; list assigned doctors |
| `POST` | `/patient/doctors/invitations` | Patient; create an expiring one-time code |
| `DELETE` | `/patient/doctors/:doctorId` | Patient; revoke doctor access |
| `GET` | `/ai/conversations` | Patient or doctor; own conversation history only |
| `POST` | `/ai/conversations` | Patient or doctor; doctor may select one assigned patient |
| `GET` | `/ai/conversations/:conversationId` | Conversation owner; doctor assignment is rechecked |
| `DELETE` | `/ai/conversations/:conversationId` | Conversation owner |
| `POST` | `/ai/conversations/:conversationId/messages` | Conversation owner; rate limited |
| `POST` | `/ai/conversations/:conversationId/messages/stream` | Conversation owner; streamed Server-Sent Events, rate limited |
| `POST` | `/ai/conversations/:conversationId/messages/:messageId/regenerate` | Conversation owner; rate limited |
| `POST` | `/ai/conversations/:conversationId/messages/:messageId/regenerate/stream` | Conversation owner; streamed Server-Sent Events, rate limited |
| `GET` | `/health` | Public |

Mutating requests must send the configured `Origin`; the browser does this for the app. Reading request fields are `readingDate`, `timeSlot`, and `glucoseValue`. The four slot IDs and display ordering are defined in the shared module.

Patient invitation codes are returned once, stored only as SHA-256 hashes, expire after `DOCTOR_INVITATION_TTL_MINUTES`, and can create one doctor-patient assignment. Doctor redemption is limited to eight attempts per IP per 15 minutes. Assigned doctors can only read patient reports; reading routes remain patient-only. Patients can revoke an assignment at any time.

Reading list pagination defaults to 20 rows and caps at 100. It returns `items` plus `page`, `limit`, `total`, `totalPages`, `hasNextPage`, and `hasPreviousPage`.

## Full-stack Docker Compose

The infrastructure-only command above remains available. To build and start the app and worker as well:

```powershell
$env:JWT_SECRET = 'choose-a-private-local-secret-with-at-least-32-characters'
docker compose --profile fullstack up --build -d
```

The API serves the built frontend on `http://localhost:5000`; the worker is a separate container. To stop the containers without deleting stored data:

```powershell
docker compose --profile fullstack down
```

Do not use `docker compose down -v` unless you deliberately intend to remove the named data volumes.

## Security and privacy decisions

- Passwords are bcrypt-hashed; public user representations never include hashes.
- JWTs are stored in HTTP-only, same-site cookies, never browser local storage. Production cookies are secure over HTTPS.
- Mutations validate the request origin. Authentication endpoints are rate limited, JSON bodies are capped, and Helmet is enabled.
- Zod validators reject unknown mutation fields. PostgreSQL queries are parameterized, and private reading queries include the authenticated user ID.
- Doctor authorization is checked against the assignment table on every report request, before the report cache is read.
- Report cache keys include patient ID, that patient’s readings version, type, and date. A reading mutation increments the version in its database transaction; old versions cannot be used by later report requests.
- No real health records, SMS, medical recommendations, or diagnostic classifications are included. Reminder emails only ask patients to update their log and do not include glucose values.

## Notes and limitations

- **Timezone:** Reading future-date validation and reminder scheduling use `Asia/Kolkata` by default; `APP_TIMEZONE` is configurable.
- **Monthly report:** “Monthly” means the previous complete calendar month. Month-to-date is a separate report.
- **Duplicate prevention:** A unique `(user_id, reading_date, time_slot)` constraint is the final duplicate guard. Four allowed slot values plus this constraint cap each patient at four readings per date.
- **Cache consistency:** Reads use patient-specific versioned keys. Bounded Redis `SCAN`/`UNLINK` cleanup is best effort; old keys expire by TTL. Core CRUD does not depend on Redis availability.
- **Doctor assignments:** A patient-issued invitation is required to create an assignment. Invitation hashes, expiry, and single-use state are stored in PostgreSQL; redemption runs in a transaction and is rate limited. Patients can revoke an assignment, after which doctor report requests are denied.
- **Doctor registration:** Registration numbers and specializations are self-reported and are not verified by Sweety. New doctor accounts have no patient assignments until a patient shares a valid invitation code.
- **Sweety AI:** The role-aware assistant is an additional feature beyond the original Kenpath requirements. A floating private quick-chat panel opens from patient and doctor areas, with a dedicated full-page chat for history and controls. Patients can ask for their own daily, month-to-date, and monthly summaries, compare periods, identify missing slots, and get app or education help. Doctors can select an assigned patient, review report summaries, compare periods, identify missing dates, and prepare clinician-reviewed draft explanations. The assistant cannot alter readings or assignments.
- **AI provider:** The built-in assistant works with `AI_ENABLED=false`. Set `AI_ENABLED=true`, `AI_PROVIDER=openai`, `AI_MODEL`, and server-only `AI_API_KEY` to enable the configured provider. Consented provider answers stream with a 12-second timeout, bounded output, and a stop control. Only non-record educational or general questions can be sent, and only when a user checks the per-message consent box. The app does not send its glucose summaries or stored identifiers to the provider; user names, the selected patient name, email addresses, and phone-like strings are redacted from message context. Record summaries and all glucose calculations remain deterministic on the Sweety server. If the provider is unavailable, the assistant uses the built-in response path.
- **Assistant privacy and safety:** Conversations are private to the authenticated owner. Doctor conversation records cascade away when a patient revokes that doctor assignment, and assignment access is checked again on every request. Conversation deletion removes its messages. User messages are untrusted; no arbitrary SQL or database tools are exposed. The assistant is not a medical professional, does not diagnose, and does not prescribe or adjust treatment. Urgent symptoms are directed to prompt professional or emergency care. AI-created doctor communication is marked as a draft for clinician review.
- **Assistant environment variables:** `AI_ENABLED` defaults to `false`; `AI_PROVIDER` defaults to `openai`; `AI_MODEL` defaults to `gpt-4o-mini`; `AI_API_KEY` is empty by default and stays server-side. A paid provider is optional; deterministic summaries, comparison cards, missing-slot details, and core app behavior remain available without it.
- **Architecture choice:** A modular monolith keeps deployment simple while retaining module boundaries that can be extracted later if actual scale or ownership needs justify it.
- **Reminder behavior:** The BullMQ worker sends at most one daily reminder per patient while fewer than four readings are logged. SMTP must be configured for the worker to start.
- **Known limitations:** There is no password reset or account self-service, no external medical-registration verification, and no SMS provider. The 24-hour session has no refresh-token flow.
- **Future improvements:** Add broader end-to-end browser coverage, operational metrics, and deployment-specific secret management after product requirements are defined.

## Screenshots

Captured from the running Docker Compose application with Playwright and the fictional development accounts. Layout overflow was checked at 360, 390, 768, 1024, and 1440px.

- [Landing page, desktop](docs/screenshots/landing-desktop.png)
- [Landing page, mobile](docs/screenshots/landing-mobile.png)
- [Login](docs/screenshots/login-desktop.png)
- [Registration](docs/screenshots/register-desktop.png)
- [Patient dashboard](docs/screenshots/patient-dashboard-desktop.png)
- [Reading history](docs/screenshots/readings-desktop.png)
- [Reports](docs/screenshots/reports-desktop.png)
- [Doctor dashboard](docs/screenshots/doctor-dashboard-desktop.png)
- [Sweety AI, patient desktop](docs/screenshots/ai-assistant-patient-desktop.png)
- [Sweety AI, patient mobile](docs/screenshots/ai-assistant-patient-mobile.png)
- [Sweety AI, doctor desktop](docs/screenshots/ai-assistant-doctor-desktop.png)
- [Sweety AI quick chat panel](docs/screenshots/ai-assistant-quick-panel-desktop.png)

![Sweety landing page](docs/screenshots/landing-desktop.png)

![Patient dashboard](docs/screenshots/patient-dashboard-desktop.png)

![Reports](docs/screenshots/reports-desktop.png)

![Doctor dashboard](docs/screenshots/doctor-dashboard-desktop.png)

![Sweety AI patient assistant](docs/screenshots/ai-assistant-patient-desktop.png)

![Sweety AI doctor assistant](docs/screenshots/ai-assistant-doctor-desktop.png)

![Sweety AI quick chat panel](docs/screenshots/ai-assistant-quick-panel-desktop.png)

## GitHub

This project is published on the personal GitHub repository [ayushray198-coder/Sweety-Blood-Glucose-Tracker](https://github.com/ayushray198-coder/Sweety-Blood-Glucose-Tracker). Its `main` branch contains the implementation checkpoints. Private `.env` files are gitignored; only `.env.example` templates are tracked.
