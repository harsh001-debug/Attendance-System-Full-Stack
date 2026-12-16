# AttendFlow

- Use JavaScript ES modules and the existing npm workspaces. Keep UI in `frontend/src` and HTTP, persistence, and attendance policy in `backend`.
- Keep routes, middleware, controllers, services, and models focused on their own responsibilities. Validate request values before building queries and keep attendance calculations in server services.
- Derive business dates through the policy timezone. Keep UTC timestamps and preserve both uniqueness constraints on Attendance.
- Use relative `/api` calls from React. Keep protected routes and backend role checks aligned.
- Require email verification on signup and allow HR registration only for approved email addresses. Keep OTPs and mail credentials out of API responses and logs.
- From the root, use `npm run dev`, `npm run lint`, `npm test`, `npm run build`, and `npm run scan`. Run the HR seed with `npm run seed`.
- Keep secrets in the environment. Run database integration tests only with a dedicated `TEST_MONGODB_URI`.
