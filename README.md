# Sweety – Blood Glucose Tracker

Sweety is a personal glucose reading tracker built for the Kenpath Junior Full Stack Developer assignment. Patients can keep four readings per day, review their history and view daily or monthly summaries. Assigned doctors have a read-only report view.

The app is a modular monolith: one Express API, one separately started BullMQ worker, PostgreSQL for durable data, and Redis for report caching and jobs.

## Features

- Patient registration, sign in, sign out, and cookie-based session restoration.
- Patient-owned glucose reading create, read, update, and delete operations.
- Four ordered daily slots, integer values from 40 through 600 mg/dl, and future-date validation.
- Database-enforced duplicate-slot prevention and a maximum of four readings per patient per day.
- Database-level pagination and date/time-slot filters.
- Daily, month-to-date, and previous-complete-month reports with actual reading charts.
- Assigned doctor patient lists and read-only patient reports.
- Versioned Redis report caching and a PostgreSQL fallback when Redis is unavailable.
- A separately started, scheduled reminder worker that records one minimal daily reminder event for each patient with fewer than four readings.
- Responsive landing, authentication, patient dashboard, history, reports, and doctor views.
- Integration and UI tests, Docker Compose services, and GitHub Actions CI.

## Technology

**Frontend:** React 19, Vite, React Router, Redux Toolkit, TanStack Query, Axios, Tailwind CSS 4, Recharts, Lucide React, Vitest, and React Testing Library.

**Backend:** Node.js ES modules, Express 5, PostgreSQL with `pg`, Redis with ioredis, BullMQ, Zod, bcrypt, JWT, Helmet, and Vitest/Supertest.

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

The backend reads `BGT-BE/.env`; `BGT-BE/.env.example` documents every supported setting. The frontend reads `BGT-FE/.env`; `BGT-FE/.env.example` uses the same-origin `/api` URL. Keep an existing `.env` file and its values. Private environment files are ignored by Git and Docker.

Backend settings include `NODE_ENV`, `PORT`, `CLIENT_ORIGIN`, `DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `REDIS_URL`, `REDIS_ENABLED`, `REPORT_CACHE_TTL`, `APP_TIMEZONE`, `REMINDER_CRON`, and `WORKER_ENABLED`.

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

These credentials are for local development only. The doctor is assigned to the primary demo patient only. Public registration always creates a patient.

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

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/auth/register` | Public; patient role only |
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
| `GET` | `/doctor/patients/:patientId/reports/{daily,mtd,monthly}?date=YYYY-MM-DD` | Assigned doctor |
| `GET` | `/health` | Public |

Mutating requests must send the configured `Origin`; the browser does this for the app. Reading request fields are `readingDate`, `timeSlot`, and `glucoseValue`. The four slot IDs and display ordering are defined in the shared module.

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
- No real health records, email delivery, SMS, medical recommendations, or diagnostic classifications are included.

## Notes and limitations

- **Timezone:** Reading future-date validation and reminder scheduling use `Asia/Kolkata` by default; `APP_TIMEZONE` is configurable.
- **Monthly report:** “Monthly” means the previous complete calendar month. Month-to-date is a separate report.
- **Duplicate prevention:** A unique `(user_id, reading_date, time_slot)` constraint is the final duplicate guard. Four allowed slot values plus this constraint cap each patient at four readings per date.
- **Cache consistency:** Reads use patient-specific versioned keys. Bounded Redis `SCAN`/`UNLINK` cleanup is best effort; old keys expire by TTL. Core CRUD does not depend on Redis availability.
- **Doctor assignments:** The development seed provisions one doctor assignment. Assignment management is not exposed as a public endpoint.
- **Architecture choice:** A modular monolith keeps deployment simple while retaining module boundaries that can be extracted later if actual scale or ownership needs justify it.
- **Reminder behavior:** The BullMQ worker records idempotent reminder events only. It does not send messages.
- **Known limitations:** There is no password reset or account self-service, no public doctor onboarding, and no outbound notification provider. The 24-hour session has no refresh-token flow.
- **Future improvements:** Add administrative assignment management, broader end-to-end browser coverage, operational metrics, and deployment-specific secret management after product requirements are defined.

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

![Sweety landing page](docs/screenshots/landing-desktop.png)

![Patient dashboard](docs/screenshots/patient-dashboard-desktop.png)

![Reports](docs/screenshots/reports-desktop.png)

![Doctor dashboard](docs/screenshots/doctor-dashboard-desktop.png)

## GitHub

This project is published on the personal GitHub repository [ayushray198-coder/Sweety-Blood-Glucose-Tracker](https://github.com/ayushray198-coder/Sweety-Blood-Glucose-Tracker). Its `main` branch contains the implementation checkpoints. Private `.env` files are gitignored; only `.env.example` templates are tracked.
