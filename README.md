# AttendFlow

AttendFlow is an employee attendance management system built for a MERN technical assessment. Employees record attendance and review their hours and deductions. HR sees organization-wide attendance, an employee directory, and monthly reports.

## Assessment requirements

| Requirement | Implementation |
| --- | --- |
| Account registration and login | Employee or HR workspace selection, email verification on signup, and cookie-based sessions |
| Attendance check-in and check-out | Server-timed actions, one record per business date, and overnight check-out |
| Working hours calculation | Completed minutes stored in MongoDB and shown as hours and minutes |
| Leave deduction calculation | Monthly deductions from attendance and HR-set half-day or full-day leave |
| Work calendar | Shared work schedule with organization-wide date changes managed by HR |
| HR dashboard | Live organization metrics, employee directory, attendance filters, and per-employee reports |
| Employee dashboard | Time clock, monthly totals and chart, recent records, and filterable history |
| Performance | Weekly and monthly work-hours rankings in both workspaces, with monthly employee recognition |
| Attendance status tracking | Recorded and date-derived statuses, late flags, and review flags for older open sessions |

## Stack and architecture

React and Vite provide the browser interface and development server. React Router handles page navigation, Context restores and shares the session, and Axios calls the REST API. Tailwind CSS, Lucide React, and Recharts provide styling, icons, and charts. Express handles HTTP, Mongoose persists data, and Nodemailer sends signup codes through SMTP. JWT, bcryptjs, Helmet, and rate limiting protect authentication. npm workspaces and concurrently coordinate both apps. ESLint, Vitest, Supertest, and aislop cover linting, tests, and code review.

```mermaid
flowchart LR
  React["React pages and auth context"] -->|"Same-origin /api via Axios"| Express["Express routes"]
  Express --> Middleware["Origin, authentication and roles"]
  Middleware --> Controllers["Controllers"]
  Controllers --> Services["Attendance and reporting services"]
  Controllers --> Signup["Signup verification"]
  Signup --> SMTP["SMTP provider"]
  Signup --> Models
  Controllers --> Models["Mongoose models"]
  Services --> Models
  Models --> Mongo[("MongoDB")]
  Express -->|"Production static files and SPA routes"| React
```

```text
frontend/
  src/components/          Layout, tables, charts, filters and feedback
  src/pages/               Auth, employee and HR pages
  src/context/             Session provider and hook
  src/services/            Axios API calls
  src/hooks/               Cancellable requests
  src/utils/               Date, time and duration display
backend/
  config/                  Environment, MongoDB and attendance policy
  models/                  User and Attendance schemas
  controllers/             HTTP request handlers
  routes/                  API paths and route guards
  middleware/              Cookie, JWT, origin and role checks
  services/                Attendance actions and report calculations
  utils/                   Request validation and error responses
  scripts/                 HR seed
  tests/                   Policy and HTTP tests
  app.js, server.js        Express app and process entry point
```

## Getting started

Use Node.js 22.12+ in the 22.x series or Node.js 24.x, npm, and a running MongoDB instance. Install dependencies from the root.

```sh
npm ci
```

Copy `backend/.env.example` to `backend/.env`, then fill in the values below. To generate a JWT secret locally, run `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.

| Variable | Value |
| --- | --- |
| `PORT` | API port, defaults to `5000` |
| `NODE_ENV` | `development` locally. Set `production` behind HTTPS |
| `MONGODB_URI` | Local example `mongodb://127.0.0.1:27017/attendflow` or a MongoDB Atlas URI |
| `JWT_SECRET` | Unique secret with at least 32 bytes |
| `APP_ORIGIN` | Browser origin. Use `http://localhost:5173` for the default Vite server. On Render it defaults to the assigned public HTTPS URL. |
| `HR_NAME`, `HR_EMAIL`, `HR_PASSWORD` | Required for the HR seed. Use a fresh email and a strong password of 8 characters or more and at most 72 bytes |
| `HR_SIGNUP_EMAILS` | Comma-separated list of work emails authorized to create HR accounts. An empty list disables HR signup. |
| `SMTP_HOST`, `SMTP_PORT` | SMTP provider hostname and port. Defaults to 587 with required STARTTLS. Port 465 uses TLS from the start. |
| `SMTP_USER`, `SMTP_PASSWORD` | SMTP username and provider-issued SMTP or app password |
| `SMTP_FROM` | Provider-authorized sender address. Defaults to `SMTP_USER` if it is an email address. |
| `TEST_MONGODB_URI` | Optional process variable for database-backed tests. Use a local or dedicated test server |

Start development. If you want to bootstrap an HR account with the configured HR seed values, run `npm run seed` first.

```sh
npm run dev
```

Visit `http://localhost:5173` and choose Employee or HR. For a new account, request a code, enter the six-digit code from your inbox, and complete your profile. AttendFlow shows your employee ID after registration. Use your work email or employee ID with your AttendFlow password to sign in. HR signup requires an email in `HR_SIGNUP_EMAILS`. An existing account can sign in through its matching workspace while SMTP is offline or unconfigured. The optional HR seed can be repeated safely and preserves the password of an existing HR account.

For Atlas, set `MONGODB_URI` to the cluster connection string with the database name and authorize the application host in Atlas. Changing the URI switches the database. If you need existing local attendance and accounts in Atlas, migrate that data separately. Keep local database and SMTP credentials in `backend/.env` and restart the API after updating it.

Vite proxies `/api` to `http://localhost:5000`. If you change the API port, set the process variable `ATTENDFLOW_API_TARGET` to the API URL before running Vite.

For local production-build verification, keep `NODE_ENV=development` and set `APP_ORIGIN=http://localhost:5000` in `backend/.env`. For production outside Render, set `NODE_ENV=production`, set `APP_ORIGIN` to the public HTTPS origin, and terminate TLS in front of Express.

```sh
npm run build
npm start
```

Express serves the assets and handles React Router refreshes. API requests continue to use the `/api` namespace.

## Deploy to Render

React and Express run on one Render Web Service. Express serves `frontend/dist` alongside `/api`, so the browser can use the same HTTPS origin for the site and its session cookie. [Render Web Services](https://render.com/docs/web-services)

1. Create a MongoDB Atlas cluster and a database user with `readWrite` access to the application database. Copy its connection string with the database name included, such as `attendflow`. [Atlas connection guide](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/)
2. Commit and push the project so `render.yaml`, `package.json`, and `package-lock.json` are at the Git repository root. `node_modules`, `dist`, coverage, logs, and `backend/.env` are ignored. In Render, select **New → Blueprint**, connect the repository, and enter the Atlas connection string as `MONGODB_URI`. The Blueprint creates a Free Node Web Service and generates `JWT_SECRET`. [Render Blueprints](https://render.com/docs/infrastructure-as-code)
3. In the service, open **Connect → Outbound** and add the displayed IP ranges to the Atlas project’s IP access list. Redeploy if the first start ran before Atlas allowed the connection. Keep the connection string and other secrets in Render’s **Environment** settings. [Render outbound IPs](https://render.com/docs/outbound-ip-addresses) · [Atlas IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/)
4. For signup codes, add `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` for your SMTP provider. The Blueprint uses port `2525`, so choose a provider that supports STARTTLS on that port, such as Mailgun. Render Free blocks outbound ports `25`, `465`, and `587`. If your provider requires `465` or `587`, set a paid plan and the provider’s `SMTP_PORT` in `render.yaml` before syncing. To enable HR self-registration, add approved email addresses to `HR_SIGNUP_EMAILS`. [Render SMTP limits](https://render.com/docs/free#other-limitations) · [Mailgun SMTP settings](https://documentation.mailgun.com/docs/mailgun/user-manual/sending-messages/send-smtp)
5. Open the service HTTPS URL and confirm `/api/health` returns HTTP 200. Request a signup code to check email delivery. Render supplies `PORT`, and the application uses `RENDER_EXTERNAL_URL` as its default browser origin. If you use a custom domain, set `APP_ORIGIN` to its exact HTTPS origin and open the site at that address. [Render environment variables](https://render.com/docs/environment-variables)

To create the service manually, use these settings. Supply `MONGODB_URI`, `NODE_ENV=production`, and a `JWT_SECRET` of at least 32 bytes. For signup, supply your SMTP settings, including `SMTP_PORT=2525` for the Free plan.

| Setting | Value |
| --- | --- |
| Service type and runtime | Web Service, Node |
| Root Directory | Leave blank to use the Git repository root |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |

The Free plan spins the service down after inactivity. The next request can take longer while the service starts. [Render Free plan](https://render.com/docs/free)

## Data and authentication

| Collection | Fields and constraints |
| --- | --- |
| Users | Backend-generated unique `employeeId`, `name`, normalized unique `email`, bcrypt `password` hash, `role`, `department`, `designation`, `joiningDate`, timestamps. Passwords are excluded from queries by default and stripped from JSON. |
| Attendances | `employee` (User ObjectId), `date` (business date), `checkIn`, `checkOut`, integer `workingMinutes`, recorded `status`, `isLate`, timestamps. Unique indexes enforce one record per employee/date and one open session per employee. |
| Signup challenges | One pending verification per normalized email. The record holds a role, random challenge ID, keyed code digest, attempt count, resend time, and expiry. A TTL index removes expired challenges. |
| Sessions | One active session per signed cookie, linked to its account. Logout removes that session and a TTL index removes expired sessions. |
| Leave deductions | One manual deduction per employee and business date. Stores the half-day or full-day selection, the HR user who last set it, and timestamps. |
| Workday overrides | One organization-wide setting per business date. Stores the schedule, optional reason, importance timestamp, the HR user who last set it, and timestamps. |

A user can have many attendance records. Mongoose connects and creates the required indexes before Express listens. Check-in and check-out use MongoDB Date values for UTC instants.

Signup requires a single-use, role-bound email code that expires after ten minutes. An atomic delete consumes a correct code, wrong guesses are capped at five, and the API enforces a 60-second resend window. The signup code request uses the same response for existing and new accounts. Account existence is checked after email verification. HR email approval is checked before sending the code and again before creating the account. Login checks the bcrypt hash and the selected workspace, then issues an eight-hour signed JWT in an HttpOnly, SameSite=Lax cookie with Secure enabled in production. On reload, the API verifies the token and active server-side session, then loads the current user through `GET /api/auth/me`. Employee attendance is scoped to that user's ID and HR endpoints require the HR role. Exact Origin matching protects writes, while Helmet headers and rate limiting cover common HTTP risks. Logout revokes the current session and clears the cookie.

## Attendance policy

Policy lives in `backend/config/policy.js`. The default business timezone is Asia/Kolkata. The default workweek is Monday–Friday, with a 09:00–17:00 shift and a 15-minute arrival grace period.

HR can open **Work calendar**, select a date, and save **Working day** or **Day off** for the organization. **Use default schedule** restores the weekday rule for that date. Employees can view the shared calendar in their workspace. Select a date to read its reason. Today’s reason also appears in the time clock. The time clock, attendance reports, and automatic leave calculations follow the effective schedule. A day off with no attendance record has zero automatic deduction. Schedule edits preserve recorded hours, allow open sessions to be checked out, and preserve any manual leave deductions already set by HR.

HR can add a reason of up to 240 characters and select **Mark as important** when saving a working day or day off. The notification bell shows the 20 latest important calendar updates and links to their dates. Read status belongs to the signed-in account. Clearing importance or restoring the default schedule removes the date’s notification.

**Performance** ranks employees by completed attendance minutes across Monday–Sunday weeks or calendar months in the business timezone. An overnight shift counts toward its check-in date. Once a month ends and its open sessions are checked out, the next employee notification refresh publishes recognition for everyone tied for the most hours. Employees receive the announcement in the notification bell, and each winner sees a congratulatory dialog until they dismiss it.

1. Check-in uses the server's current instant, records the local business date, and marks late arrivals after 09:15:00. An existing same-day record or an open session causes a conflict.
2. Check-out finds the open session even after midnight. A conditional update requires the same session to remain open and the new timestamp to be later than check-in. Hours are `Math.floor((checkOut - checkIn) / 60000)` completed minutes.
3. A monthly report joins stored records with business dates from the employee's joining date through today. Weekend entries and missing-workday statuses are derived on request.

| Status | Rule | Leave deduction |
| --- | --- | --- |
| Present | At least 480 completed minutes | 0 |
| Half day | 240–479 completed minutes | 0.5 |
| Absent | Under 240 completed minutes, or a past working day with no record | 1 |
| In progress | An open session. Earlier dates are flagged for review | Pending |
| Not marked | Today's working day with no record | Pending |
| Day off | A scheduled day off with no attendance record | 0 |

The automatic monthly deduction is **absent days + half days × 0.5**. For 18 present days, 2 half days, and 2 absent days, the deduction is 3 days. A missing current workday becomes an absence at the next local midnight. Future dates and dates before joining are excluded.

HR can open **Attendance records**, find an employee and date, and choose **Set** in the Leave deduction column. A half day deducts 0.5 days and a full day deducts 1 day. The HR value replaces the automatic value for that date while preserving hours and attendance status. **Use automatic deduction** removes the override. HR can set deductions on any date from the employee's joining date through today, including weekends. Both roles see the effective monthly total, and attendance history labels each manual deduction **Set by HR**.

Choose **Set for all employees** on **Attendance records** to apply one half-day or full-day deduction for a single date. The batch applies to employees who had joined by that date, regardless of table filters. It replaces existing deductions on that date and shows the number of eligible employees. Retrying the same date and amount updates the same records without creating duplicates.

## API

Success responses use `{ data: ... }`, errors use `{ message: ... }`, and logout returns HTTP 204. Mutations require the configured `Origin` header.

| Method | Endpoint | Access and filters |
| --- | --- | --- |
| POST | `/api/auth/register/code` | Requests an email code for the selected role. HR email must be approved. |
| POST | `/api/auth/register` | Creates an account using a valid challenge ID and email code |
| POST | `/api/auth/login` | Checks the work email or employee ID, password, and selected workspace |
| POST | `/api/auth/logout` | Revokes the current session and clears its cookie |
| GET | `/api/auth/me` | Signed in |
| GET | `/api/work-calendar` | Signed in, optional `month` |
| GET | `/api/performance` | Signed in, optional `period` (`week` or `month`) and `date` (`YYYY-MM-DD` within the period) |
| GET | `/api/notifications` | Signed in, returns calendar updates and, for employees, monthly recognition and any pending congratulation |
| PUT | `/api/notifications/read` | Signed in, marks updates published through the supplied `through` timestamp in epoch milliseconds as read |
| PUT | `/api/notifications/recognition/:month` | Employee, dismisses their congratulatory dialog for the given `YYYY-MM` |
| POST | `/api/attendance/check-in` | Employee |
| POST | `/api/attendance/check-out` | Employee |
| GET | `/api/attendance/today` | Employee |
| GET | `/api/attendance/history` | Employee, optional `month`, `status` |
| GET | `/api/attendance/summary` | Employee, optional `month` |
| GET | `/api/hr/dashboard` | HR |
| GET | `/api/hr/employees` | HR, optional `employee`, `search` |
| GET | `/api/hr/attendance` | HR, optional `month`, `employee`, `status`, `search` |
| GET | `/api/hr/reports` | HR, optional `month`, `employee`, `search` |
| PUT | `/api/hr/work-calendar/:date` | HR, sets `workingDay` for one date and accepts optional `reason` and `important` fields |
| DELETE | `/api/hr/work-calendar/:date` | HR, restores the default schedule for the date |
| PUT | `/api/hr/leave-deductions/bulk` | HR, applies `HALF_DAY` or `FULL_DAY` to all eligible employees for one `date` |
| PUT | `/api/hr/leave-deductions/:employee/:date` | HR, sets `type` to `HALF_DAY` or `FULL_DAY`, returns 204 |
| DELETE | `/api/hr/leave-deductions/:employee/:date` | HR, restores the automatic deduction for the date, returns 204 |
| GET | `/api/health` | Public database connection status |

Months use `YYYY-MM` and default to the current business month. Employee filters use the MongoDB ObjectId. Statuses use their uppercase API names, such as `HALF_DAY`.

## Testing and code quality

```sh
npm run lint
npm test
npm run build
npm run scan
```

`npm test` runs unit and HTTP boundary tests. Set `TEST_MONGODB_URI` in the process environment to run the additional Supertest integration suite. Each integration run uses a fresh database named `attendflow_test_<uuid>` and removes that database during cleanup. Use an account with permission to create and drop databases on a dedicated test instance. The application URI is never used as a test fallback. OTP tests use a test-only mailer so they can verify code behavior without sending real email.

The scan script runs the exact local CLI dependency. Set the process variable `AISLOP_NO_TELEMETRY=1` to run with telemetry disabled. [aislop documentation](https://github.com/scanaislop/aislop#installation)

## Assumptions and limitations

- Check-in is available on scheduled working days. The system allows check-out on a subsequent day and attributes all elapsed minutes to the check-in date.
- A session measures elapsed time. Break tracking, holidays, variable schedules, and special leave calendars would require additional policy.
- An open older session is flagged for manual review. The employee closes it by checking out.
- HR reads a filtered month into memory and tables paginate in the browser. This suits the assessment's data size. Large deployments would benefit from server-side pagination and aggregated reports.
- Login rate limits are kept in process memory. Multiple server instances can use a shared rate-limit store.

## Interview explanation

1. **Why MERN?** One language across the UI and API keeps the project straightforward, and Mongoose adds structure to MongoDB documents.
2. **How is it organized?** Routes define resource paths. Middleware guards them. Controllers manage HTTP, services calculate attendance, and models enforce persistence rules.
3. **How does React talk to Express?** Axios sends relative `/api` requests. Vite forwards them locally and Express serves both the API and built UI in production.
4. **How does JWT authentication work?** A successful password check issues a signed token in an HttpOnly cookie. The guard verifies expiration, issuer, and audience and checks the active session and user in MongoDB.
5. **How do roles differ?** Employee endpoints scope queries to the authenticated employee. HR can view records for all employees. Each API independently checks the role.
6. **How does Mongoose connect?** Startup loads the configured URI, connects, and creates indexes before reporting readiness.
7. **Why use a compound unique index?** MongoDB rejects a second record for the same employee/date pair, even if both requests arrive together.
8. **How are hours calculated?** Subtract UTC timestamps, divide by 60,000, and floor. React only formats the result and shows provisional elapsed time.
9. **How are absences and leave calculated?** Reports fill missing past workdays after joining and sum the deduction for each date. An HR-set value takes precedence over that date's automatic deduction.
10. **How are duplicate requests handled?** A partial unique index allows only one open session across dates. Check-out uses an atomic update that matches only an open session. Conflicts return HTTP 409.
11. **What could production add?** Add shared rate limiting across instances, server-side report pagination, and operations support for monitored backups as deployment needs grow.
