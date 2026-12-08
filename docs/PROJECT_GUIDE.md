# City Nexus Prototype Guide

## Purpose

City Nexus is a Coimbatore urban decision-support prototype combining:

1. A Digital Twin of monitored roads and live city conditions.
2. A city nervous system that turns weather and traffic signals into intelligence.
3. A Butterfly Effect simulator that estimates cascading system impacts.

## End-to-end demo

1. Start PostgreSQL with PostGIS and apply `backend/src/database/schema.sql`.
2. Load demonstration reports with `scripts/seed-city-nexus-demo.sql`.
3. Start the backend from `backend` with `npm run dev`.
4. Start the frontend from `frontend` with `npm run dev`.
5. Configure `backend/.env` using `backend/.env.example`, set `AUTH_SECRET` to a long random value, and configure `VITE_API_URL` using `frontend/.env.example`, then open the frontend and create an account or sign in.
6. Open Command Centre and confirm weather, mobility, risk, and alert status.
7. Open Incidents and select a report. Use **Show on map** to inspect its location and **Simulate impact** to run the automatic consequence analysis.
8. In Digital Twin, select Traffic, Humidity, Temperature, Flooding, Accident Risk, Road Disruption, Heat Stress, or All Conditions. Road marker colors and popups change with the selected live layer.

For development demonstrations without a working traffic provider, set `TRAFFIC_SIMULATION_ENABLED=true`. The fallback is enabled automatically outside production; production deployments should provide a live traffic source or allow traffic refresh to report unavailable data.

Backend startup applies the project's additive operational schema updates automatically after the base schema is installed. Use `/health` for process liveness and `/health/ready` for PostgreSQL/PostGIS readiness.

To run the PostgreSQL/PostGIS integration test, set `RUN_DB_INTEGRATION_TESTS=true` in the backend test environment and run `npm test` from `backend`.

## Data model

- Live weather and traffic observations are stored in PostgreSQL and refreshed by backend services.
- Derived intelligence alerts are calculated from current observations.
- Community reports are stored in `urban.incidents` with coordinates, severity, lifecycle status, and JSON properties.
- User accounts are stored in `urban.users`; passwords use salted `scrypt` hashes and sessions use expiring signed tokens.
- New accounts receive the `citizen` role by default. Only `operator` and `admin` roles can advance incident statuses or view status history.
- Incident creation and status changes are recorded in `urban.incident_status_history`.
- Simulation results are rule-based estimates and are explicitly presented as planning guidance, not emergency truth.

## Recommended presentation scenario

Use the seeded flooding report near Avinashi Road:

`community report -> PostgreSQL incident -> Digital Twin marker -> affected region popup -> Butterfly Effect timeline -> response recommendations`

This demonstrates the project purpose in one coherent flow.

## Prototype limitations

- External traffic feeds depend on local API configuration. Simulated traffic is intended for development demonstrations and is configurable through `TRAFFIC_SIMULATION_ENABLED`.
- Some weather values describe the current city observation and are projected across monitored road points.
- Simulation metrics are deterministic planning estimates, not a trained predictive model.
- Production deployment should add authentication, audit logging, source verification, privacy review, automated tests, and resilient API fallbacks.
- The included authentication is suitable for this prototype; production should use a managed identity provider, secret rotation, rate limiting, email verification, and role-based authorization.
