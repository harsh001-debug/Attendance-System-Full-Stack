# AttendFlow

AttendFlow is an employee attendance and HR reporting app.

- Employees can check in and out, see their hours, and review attendance history.
- HR can review attendance, manage the work calendar, and adjust leave deductions.

## Project layout

| Path | Purpose |
| --- | --- |
| `frontend/` | React and Vite web app |
| `backend/` | Express API and MongoDB models |
| `render.yaml` | Render deployment settings |

## Run locally

Use Node.js 22.12 or later in the 22.x series, or Node.js 24.x. You also need MongoDB.

1. Run `npm ci` from the project root.
2. Copy [`backend/.env.example`](backend/.env.example) to `backend/.env`. Set `MONGODB_URI` and a `JWT_SECRET` of at least 32 bytes. Fill in the `SMTP_*` values to enable signup codes.
3. Run `npm run dev` and open [localhost:5173](http://localhost:5173).

To create an HR account locally, set `HR_NAME`, `HR_EMAIL`, and `HR_PASSWORD`, then run `npm run seed`.

## Deploy to Render

1. In Render, choose **New → Blueprint** and select this repository. The [Blueprint](render.yaml) builds the frontend and serves it alongside the API.
2. Set `MONGODB_URI` and add the Render service’s outbound IP ranges to your MongoDB Atlas access list. Render generates `JWT_SECRET`.
3. For email signup on Render Free, set the `SMTP_*` credentials for a provider that supports STARTTLS on port `2525`. Add approved HR emails to `HR_SIGNUP_EMAILS` to enable HR signup.
4. Open the deployed site and confirm that `/api/health` returns HTTP 200.

## Checks

Run `npm run lint`, `npm test`, and `npm run build` from the project root.
