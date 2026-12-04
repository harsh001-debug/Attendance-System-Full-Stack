# AttendFlow

AttendFlow is an employee attendance management system built for a MERN technical assessment. Employees record attendance and review their hours and deductions. HR sees organization-wide attendance, an employee directory, and monthly reports.

## Assessment requirements

| Requirement | Implementation |
| --- | --- |
| Employee login and registration | Public registration, sign-in, sign-out, and cookie-based session restoration |
| Attendance check-in and check-out | Server-timed actions, one record per business date, and overnight check-out |
| Working hours calculation | Completed minutes stored in MongoDB and shown as hours and minutes |
| Leave deduction calculation | Monthly deductions for completed or derived absences and half days |
| HR dashboard | Live organization metrics, employee directory, attendance filters, and per-employee reports |
| Employee dashboard | Time clock, monthly totals and chart, recent records, and filterable history |
| Attendance status tracking | Recorded and date-derived statuses, late flags, and review flags for older open sessions |

## Stack and architecture

React and Vite provide the browser interface and development server. React Router handles page navigation, Context restores and shares the session, and Axios calls the REST API. Tailwind CSS, Lucide React, and Recharts provide styling, icons, and charts. Express handles HTTP and Mongoose maps the two MongoDB collections. JWT, bcryptjs, Helmet, and rate limiting protect authentication. npm workspaces and concurrently coordinate both apps. ESLint, Vitest, Supertest, and aislop cover linting, tests, and code review.

```mermaid
flowchart LR
  React["React pages and auth context"] -->|"Same-origin /api via Axios"| Express["Express routes"]
  Express --> Middleware["Origin, authentication and roles"]
  Middleware --> Controllers["Controllers"]
  Controllers --> Services["Attendance and reporting services"]
  Controllers --> Models["Mongoose models"]
  Services --> Models
  Models --> Mongo[("MongoDB")]
  Express -->|"Production static files and SPA routes"| React
```

```text
client/
  src/components/          Layout, tables, charts, filters and feedback
  src/pages/               Auth, employee and HR pages
  src/context/             Session provider and hook
  src/services/            Axios API calls
  src/hooks/               Cancellable requests
  src/utils/               Date, time and duration display
server/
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

Use Node.js 22.12+ in the 22.x series or Node.js 24+, npm, and a running MongoDB instance. Install dependencies from the root.

```sh
npm install
```

Copy `server/.env.example` to `server/.env`, then fill in the values below. To generate a JWT secret locally, run `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.

| Variable | Value |
| --- | --- |
| `PORT` | API port, defaults to `5000` |
| `NODE_ENV` | `development` locally. Set `production` behind HTTPS |
| `MONGODB_URI` | Local example `mongodb://127.0.0.1:27017/attendflow` or a MongoDB Atlas URI |
| `JWT_SECRET` | Unique secret with at least 32 bytes |
| `APP_ORIGIN` | Browser origin. Use `http://localhost:5173` for the default Vite server |
| `HR_NAME`, `HR_EMAIL`, `HR_PASSWORD` | Required for the HR seed. Use a fresh email and a strong password of 8 characters or more and at most 72 bytes |
| `TEST_MONGODB_URI` | Optional process variable for database-backed tests. Use a local or dedicated test server |

Run the HR seed, then start the development servers.

```sh
npm run seed
npm run dev
```

Visit `http://localhost:5173`. Register an employee through the sign-in page and sign in with that account. Sign in with the configured email and password to use HR. The seed can be repeated safely. Choose a new email if the address belongs to an existing employee. An existing HR account keeps its original password.

Vite proxies `/api` to `http://localhost:5000`. If you change the API port, set the process variable `ATTENDFLOW_API_TARGET` to the API URL before running Vite.

For local production-build verification, keep `NODE_ENV=development` and set `APP_ORIGIN=http://localhost:5000` in `server/.env`. For a deployed instance, set `NODE_ENV=production` and set `APP_ORIGIN` to the public HTTPS origin. Terminate TLS in front of Express.

```sh
npm run build
npm start
```

Express serves the assets and handles React Router refreshes. API requests continue to use the `/api` namespace.

## Data and authentication

| Collection | Fields and constraints |
| --- | --- |
| Users | Backend-generated unique `employeeId`, `name`, normalized unique `email`, bcrypt `password` hash, `role`, `department`, `designation`, `joiningDate`, timestamps. Passwords are excluded from queries by default and stripped from JSON. |
| Attendances | `employee` (User ObjectId), `date` (business date), `checkIn`, `checkOut`, integer `workingMinutes`, recorded `status`, `isLate`, timestamps. Unique indexes enforce one record per employee/date and one open session per employee. |

A user can have many attendance records. Mongoose connects and creates the required indexes before Express listens. Check-in and check-out use MongoDB Date values for UTC instants.

Registration always creates an `EMPLOYEE`. Login checks the bcrypt hash and sets an eight-hour signed JWT in an HttpOnly, SameSite=Lax cookie with Secure enabled in production. On reload, the app calls `GET /api/auth/me`. The API verifies the token and loads the current database user before applying role checks. Attendance queries use that user's ID. HR endpoints require the HR role. Exact Origin matching protects writes, while Helmet headers and login rate limiting cover common HTTP risks. Logout clears the cookie.

## Attendance policy

Policy lives in `server/config/policy.js`. The default business timezone is Asia/Kolkata. The display shift is 09:00–17:00, Monday–Friday, with a 15-minute arrival grace period.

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
| Week off | Saturday or Sunday | 0 |

The assumed monthly deduction is **absent days + half days × 0.5**. For 18 present days, 2 half days, and 2 absent days, the deduction is 3 days. A missing current workday becomes an absence at the next local midnight. Future dates and dates before joining are excluded.

## API

Success responses use `{ data: ... }`, errors use `{ message: ... }`, and logout returns HTTP 204. Mutations require the configured `Origin` header.

| Method | Endpoint | Access and filters |
| --- | --- | --- |
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/logout` | Clears the session cookie |
| GET | `/api/auth/me` | Signed in |
| POST | `/api/attendance/check-in` | Employee |
| POST | `/api/attendance/check-out` | Employee |
| GET | `/api/attendance/today` | Employee |
| GET | `/api/attendance/history` | Employee, optional `month`, `status` |
| GET | `/api/attendance/summary` | Employee, optional `month` |
| GET | `/api/hr/dashboard` | HR |
| GET | `/api/hr/employees` | HR, optional `employee`, `search` |
| GET | `/api/hr/attendance` | HR, optional `month`, `employee`, `status`, `search` |
| GET | `/api/hr/reports` | HR, optional `month`, `employee`, `search` |
| GET | `/api/health` | Public database connection status |

Months use `YYYY-MM` and default to the current business month. Employee filters use the MongoDB ObjectId. Statuses use their uppercase API names, such as `HALF_DAY`.

## Testing and code quality

```sh
npm run lint
npm test
npm run build
npm run scan
```

`npm test` runs unit and HTTP boundary tests. Set `TEST_MONGODB_URI` in the process environment to run the additional Supertest integration suite. Each integration run uses a fresh database named `attendflow_test_<uuid>` and removes that database during cleanup. Use an account with permission to create and drop databases on a dedicated test instance. The application URI is never used as a test fallback.

The scan script runs the exact local CLI dependency. Set the process variable `AISLOP_NO_TELEMETRY=1` to run with telemetry disabled. [aislop documentation](https://github.com/scanaislop/aislop#installation)

## Assumptions and limitations

- Check-in is available on scheduled weekdays. The system allows check-out on a subsequent day and attributes all elapsed minutes to the check-in date.
- A session measures elapsed time. Break tracking, holidays, variable schedules, and special leave calendars would require additional policy.
- An open older session is flagged for manual review. The employee closes it by checking out.
- HR reads a filtered month into memory and tables paginate in the browser. This suits the assessment's data size. Large deployments would benefit from server-side pagination and aggregated reports.
- Login rate limits are kept in process memory. A copied JWT remains valid until expiry. A production deployment could add shared throttling and session revocation.

## Interview explanation

1. **Why MERN?** One language across the UI and API keeps the project straightforward, and Mongoose adds structure to MongoDB documents.
2. **How is it organized?** Routes define resource paths. Middleware guards them. Controllers manage HTTP, services calculate attendance, and models enforce persistence rules.
3. **How does React talk to Express?** Axios sends relative `/api` requests. Vite forwards them locally and Express serves both the API and built UI in production.
4. **How does JWT authentication work?** A successful password check issues a signed token in an HttpOnly cookie. The guard verifies expiration, issuer, and audience and reads the user from MongoDB.
5. **How do roles differ?** Employee endpoints scope queries to the authenticated employee. HR can view records for all employees. Each API independently checks the role.
6. **How does Mongoose connect?** Startup loads the configured URI, connects, and creates indexes before reporting readiness.
7. **Why use a compound unique index?** MongoDB rejects a second record for the same employee/date pair, even if both requests arrive together.
8. **How are hours calculated?** Subtract UTC timestamps, divide by 60,000, and floor. React only formats the result and shows provisional elapsed time.
9. **How are absences and leave calculated?** Reports fill missing past workdays after joining and sum one day per absence and half a day per half day.
10. **How are duplicate requests handled?** A partial unique index allows only one open session across dates. Check-out uses an atomic update that matches only an open session. Conflicts return HTTP 409.
11. **What could production add?** Add shared rate limiting across instances, server-side report pagination, and operations support for monitored backups and session revocation as deployment needs grow.
