# FixedForReal API

FixedForReal keeps a clear record of public tap and street light problems. A report stays open until the resident who reported it confirms that the repair works.

This is a JSON REST API built with Node.js, Express, and MySQL/MariaDB for XAMPP. It has no web page. Use Postman or another HTTP client to call it.

## Requirements

- XAMPP with MySQL started (the API connects to port `3306` by default; Apache is not needed)
- Node.js 20 or newer
- npm

## Local setup

1. In phpMyAdmin, create a database named `fixedforreal`, then import `database/schema.sql` followed by `database/seed.sql`.
2. Copy `.env.example` to `.env`. Set a private `JWT_SECRET` and update the database settings if your XAMPP configuration differs.
3. Install packages with `npm install`.
4. Start the API with `npm run dev` (or `npm start`).
5. Check `GET http://localhost:3000/api/health`.

The Postman request collection is in `postman/FixedForReal.postman_collection.json`. Set `baseUrl` to `http://localhost:3000/api`, then use the bearer token and IDs returned by the requests when completing the workflow.

The seed script creates `leader@example.com` and `worker@example.com`, both with the local demo password `password`. Change these credentials before sharing the API outside your own machine.

## Production deployment

The API supports PostgreSQL for hosting while keeping MySQL as the default local XAMPP database. Create a PostgreSQL database, run `database/postgres/schema.sql` and `database/postgres/seed.sql`, then deploy the repository to Render using `render.yaml`. Set `DATABASE_URL` to the database's pooled connection string in Render; the blueprint generates `JWT_SECRET` and selects PostgreSQL. Never put production secrets in Git.

The database schema is kept in sync between `database/schema.sql` (XAMPP MySQL/MariaDB) and `database/postgres/` (hosted PostgreSQL).

## API

All endpoints start with `/api`. Register and login are public; all other endpoints require `Authorization: Bearer <token>`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Create a resident account |
| POST | `/auth/login` | Public | Log in and receive a one-day token |
| POST | `/auth/change-password` | Signed in | Change your password (`currentPassword`, `newPassword`) |
| GET | `/users/workers` | Leader | List workers for assignment |
| POST | `/problems` | Resident | Report a problem |
| GET | `/problems` | Signed in | List reports; supports `status` and `category` filters |
| GET | `/problems/:id` | Signed in | View one report and its action history |
| PATCH | `/problems/:id` | Reporter, while open | Edit report details |
| DELETE | `/problems/:id` | Reporter while open, or leader | Delete a report |
| PATCH | `/problems/:id/assign` | Leader | Assign the report to a worker (`workerId`) |
| PATCH | `/problems/:id/repair` | Assigned worker | Mark it repaired (optional `note`) |
| POST | `/problems/:id/confirm` | Reporter | Confirm or reject repair (`works`, optional `note`) |

Problem states follow `open -> assigned -> repaired -> closed`. A rejected repair returns to `assigned`. Errors use a JSON body such as `{ "success": false, "message": "..." }` and the status codes in the requirements (400, 401, 403, 404, 409, 429, 500).

## Project layout

```text
src/
  config/       Database connection
  controllers/  Request handlers
  middleware/   Authentication, roles, validation and errors
  routes/       API routes
  app.js
  server.js
database/
  schema.sql
  seed.sql
```

Never commit `.env`. Public registration always creates resident accounts; create leader and worker accounts in advance.
