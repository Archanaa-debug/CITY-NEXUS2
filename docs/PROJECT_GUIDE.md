# City Nexus Prototype Guide

## Purpose

City Nexus is a Coimbatore urban decision-support prototype combining:

1. A Digital Twin of monitored roads and live city conditions.
2. A city nervous system that turns weather and traffic signals into intelligence.
3. A Butterfly Effect simulator that estimates cascading system impacts.

## End-to-end demo

1. Start PostgreSQL with PostGIS and apply `backend/src/database/schema.sql`.
2. Start MongoDB locally or provide a MongoDB Atlas URI for community reports.
3. Use Node.js `>=20.19` for the backend and Node.js `^20.19.0 || >=22.12.0` for the Vite frontend. Configure `backend/.env` from `backend/.env.example` without overwriting an existing local file. Set PostgreSQL credentials, `MONGODB_URI`, and a long random `AUTH_SECRET`; configure `VITE_API_URL` from `frontend/.env.example`.
4. Optionally load the PostgreSQL demonstration incidents with `scripts/seed-city-nexus-demo.sql` on a disposable development database only. The script replaces rows tagged with `properties->>'source' = 'city-nexus-demo'`; inspect it before running and never use it against production or shared data.
5. Start the backend from `backend` with `npm run dev` and the frontend from `frontend` with `npm run dev`.
6. Open the frontend and create an account or sign in. Open Command Centre and confirm weather, mobility, risk, and alert status.
7. Open Incidents. Submit a community report and confirm it appears in **My submitted reports**; it is stored in MongoDB and associated with the signed-in account. An operator/admin account can review all reports in the operator review queue and advance their statuses. Existing PostgreSQL incidents and generated city alerts are shown in separate groups.
8. Select an existing PostgreSQL incident and use **Show on map** or **Simulate impact**. In Digital Twin, select Traffic, Humidity, Temperature, Flooding, Accident Risk, Road Disruption, Heat Stress, or All Conditions.

For development demonstrations without a working traffic provider, set `TRAFFIC_SIMULATION_ENABLED=true`. The fallback is enabled automatically outside production; production deployments should provide a live traffic source or allow traffic refresh to report unavailable data.

Backend startup applies the project's additive PostgreSQL operational schema updates automatically after the base schema is installed. MongoDB connects independently; if it is unavailable, PostgreSQL-backed City Nexus services can still start, while community-report endpoints return `503`. Use `/health` for process liveness and `/health/ready` for PostgreSQL/PostGIS readiness.

Run the backend unit and HTTP tests with `npm test` from `backend`. The opt-in `npm run test:integration` runs the PostgreSQL/PostGIS and MongoDB integration tests. PostgreSQL integration uses only `DATABASE_TEST_HOST`, `DATABASE_TEST_PORT`, `DATABASE_TEST_NAME`, `DATABASE_TEST_USER`, and `DATABASE_TEST_PASSWORD`; it requires a loopback host, the exact `city_nexus_test` database, and a non-superuser role. Create a dedicated test database and non-superuser role, apply the base schema and operational schema updates, then provide the test credentials through local ignored configuration or process environment variables. Do not reuse production credentials or database names. MongoDB integration uses `MONGODB_TEST_URI`; its default is `mongodb://127.0.0.1:27017/city_nexus_test`. The MongoDB test also requires a loopback host and the exact `city_nexus_test` database and removes only documents created by that test. Never point either integration suite at a production or shared application database.

## Data model

- Live weather and traffic observations are stored in PostgreSQL and refreshed by backend services.
- Derived intelligence alerts are calculated from current observations.
- Existing city incidents and their status history remain in PostgreSQL/PostGIS (`urban.incidents` and `urban.incident_status_history`).
- User-submitted community reports are stored separately in MongoDB by the Mongoose `CommunityReport` model. `reportedBy` contains the authenticated PostgreSQL user UUID as a string; owners can list their reports at `GET /api/community-reports/mine`, and can edit/delete only while a report is in `reported` status.
- Community-report routes are under `/api/community-reports`: authenticated users can create reports in the supported categories (`flooding`, `road_damage`, `accident`, `streetlight`, `pollution`, and `water_shortage`) and retrieve their own; operators/admins can list all reports and change report status. Optional coordinates must be supplied as a valid latitude/longitude pair and are stored as GeoJSON Points in `[longitude, latitude]` order with a 2dsphere index.
- Generated city alerts are calculated from current observations and are not persisted as community reports.
- User accounts are stored in `urban.users`; passwords use salted `scrypt` hashes and sessions use expiring signed tokens.
- New accounts receive the `citizen` role by default. Only `operator` and `admin` roles can advance incident statuses or view status history.
- Incident creation and status changes are recorded in `urban.incident_status_history`.
- Simulation results are rule-based estimates and are explicitly presented as planning guidance, not emergency truth.

## Recommended presentation scenario

Use the seeded PostgreSQL flooding incident near Avinashi Road:

`community-submitted MongoDB report -> owner-scoped report history`

`seeded PostgreSQL incident -> Digital Twin marker -> affected region popup -> Butterfly Effect timeline -> response recommendations`

These separate flows demonstrate the community-report module alongside the existing City Nexus feature path.

## Prototype limitations

- External traffic feeds depend on local API configuration. Simulated traffic is intended for development demonstrations and is configurable through `TRAFFIC_SIMULATION_ENABLED`.
- Some weather values describe the current city observation and are projected across monitored road points.
- Simulation metrics are deterministic planning estimates, not a trained predictive model.
- Production deployment should add authentication, audit logging, source verification, privacy review, automated tests, and resilient API fallbacks.
- The included authentication is suitable for this prototype; production should use a managed identity provider, secret rotation, rate limiting, email verification, and role-based authorization.
