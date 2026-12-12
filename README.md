# City Nexus

City Nexus is a Coimbatore urban intelligence prototype with a React/Vite
frontend and an Express/TypeScript backend. PostgreSQL/PostGIS remains the
source for urban observations, incidents, analytics, maps, and simulations.
MongoDB/Mongoose stores Community Reports only; reports are separate from
PostgreSQL incidents and generated alerts.

## Requirements

- Node.js `>=20.19` for the backend.
- Node.js `^20.19.0 || >=22.12.0` for the Vite frontend.
- PostgreSQL with PostGIS and a local MongoDB instance.

## Local development

1. Apply [`backend/src/database/schema.sql`](backend/src/database/schema.sql)
   to the development PostgreSQL database.
2. Start MongoDB locally.
3. Configure `backend/.env` from
   [`backend/.env.example`](backend/.env.example), without overwriting an
   existing local file. Set local database credentials, `MONGODB_URI`, and a
   long random `AUTH_SECRET`. Set `VITE_API_URL` using
   [`frontend/.env.example`](frontend/.env.example).
4. In one terminal, start the backend:

   ```powershell
   Set-Location backend
   npm ci
   npm run dev
   ```

5. In another terminal, start the frontend:

   ```powershell
   Set-Location frontend
   npm ci
   npm run dev
   ```

Open the Vite URL shown in the frontend terminal, create an account, and sign
in. New accounts are citizens. Only operator/admin accounts can review all
community reports and advance report or incident statuses.

For an optional demo dataset, run
[`scripts/seed-city-nexus-demo.sql`](scripts/seed-city-nexus-demo.sql) only
against a disposable development database. It replaces rows tagged with
`properties->>'source' = 'city-nexus-demo'`; inspect the script before using it
on any database, and never run it against production or shared data.

## Validation

Run backend tests, typecheck, and build from `backend`:

```powershell
npm test
npm run test:integration
npm run typecheck
npm run build
npm audit
```

Run frontend lint, production build, and dependency audit from `frontend`:

```powershell
npm run lint
npm run build
npm audit
```

Integration tests are restricted to loopback services and the dedicated
`city_nexus_test` databases. They never target the development or production
databases. See [`docs/PROJECT_GUIDE.md`](docs/PROJECT_GUIDE.md) for the data
model, complete setup guidance, and demo workflow.
