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
2. Copy [`backend/.env.example`](backend/.env.example) to `backend/.env`. Set `MONGODB_URI` and a `JWT_SECRET` of at least 32 bytes. For signup email, add the [EmailJS settings](#signup-email).
3. Run `npm run dev` and open [localhost:5173](http://localhost:5173).

To create an HR account locally, set `HR_NAME`, `HR_EMAIL`, and `HR_PASSWORD`, then run `npm run seed`.

## Deploy to Render

1. In Render, choose **New → Blueprint** and select this repository. The [Blueprint](render.yaml) builds the frontend and serves it alongside the API.
2. Set `MONGODB_URI` and add the Render service’s outbound IP ranges to your MongoDB Atlas access list. Render generates `JWT_SECRET`.
3. In Render’s **Environment** settings, add the [EmailJS settings](#signup-email). Add approved HR emails to `HR_SIGNUP_EMAILS` to enable HR signup.
4. Redeploy, confirm that `/api/health` returns HTTP 200, and request a signup code.

## Signup email

1. Connect your Gmail account in EmailJS under **Email Services**. [Connect an email service](https://www.emailjs.com/docs/user-guide/connecting-email-services/)
2. Create a template with **To Email** set to `{{to_email}}`, **Subject** to `{{subject}}`, and **Content** to `{{text}}`. Use the email service’s default sender and set **From Name** to `AttendFlow`. [Create a template](https://www.emailjs.com/docs/tutorial/creating-email-template/)
3. Under **Account → Security**, set API access to **Server-side**. Set `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY`, and `EMAILJS_PRIVATE_KEY` together in your backend environment. [EmailJS server-side setup](https://www.emailjs.com/docs/examples/nodejs/)

EmailJS takes priority when configured. The backend also supports Resend (`RESEND_API_KEY` and `RESEND_FROM`) or the `SMTP_*` settings in the example file. EmailJS Free includes 200 requests per month. [EmailJS plans](https://www.emailjs.com/pricing/)

## Checks

Run `npm run lint`, `npm test`, and `npm run build` from the project root.
