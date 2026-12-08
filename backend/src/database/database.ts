import pg from "pg";

import { env } from "../config/env.js";

const { Pool } = pg;

export const pool = new Pool({
    host: env.databaseHost,

    port: env.databasePort,

    database: env.databaseName,

    user: env.databaseUser,

    password: env.databasePassword,

    max: 10,

    idleTimeoutMillis: 30_000,

    connectionTimeoutMillis: 5_000,
});

/*
|--------------------------------------------------------------------------
| Database Error Listener
|--------------------------------------------------------------------------
*/

pool.on(
    "error",
    (error) => {
        console.error(
            "Unexpected PostgreSQL pool error:",
            error
        );
    }
);

/*
|--------------------------------------------------------------------------
| Test Database Connection
|--------------------------------------------------------------------------
*/

export async function testDatabaseConnection(): Promise<void> {
    const client = await pool.connect();

    try {
        const result = await client.query<{
            current_database: string;
            current_user: string;
            postgis_version: string;
        }>(`
            SELECT
                current_database(),
                current_user,
                PostGIS_Version() AS postgis_version;
        `);

        const row = result.rows[0];

        console.log(
            "=========================================="
        );

        console.log(
            "🗄️  DATABASE CONNECTION"
        );

        console.log(
            "=========================================="
        );

        console.log(
            `Database: ${row?.current_database}`
        );

        console.log(
            `User: ${row?.current_user}`
        );

        console.log(
            `PostGIS: ${row?.postgis_version}`
        );

        console.log(
            "=========================================="
        );
    } finally {
        client.release();
    }
}

/*
|--------------------------------------------------------------------------
| Graceful Database Shutdown
|--------------------------------------------------------------------------
*/

export async function closeDatabase(): Promise<void> {
    await pool.end();

    console.log(
        "PostgreSQL connection pool closed."
    );
}

export async function getDatabaseReadiness(): Promise<{
    status: "ready";
    database: string;
    postgis: string;
}> {
    const result = await pool.query<{
        current_database: string;
        postgis_version: string;
    }>(`
        SELECT
            current_database(),
            PostGIS_Version() AS postgis_version;
    `);

    const row = result.rows[0];

    if (!row) {
        throw new Error("Database readiness query returned no result.");
    }

    return {
        status: "ready",
        database: row.current_database,
        postgis: row.postgis_version,
    };
}

export async function ensureOperationalSchema(): Promise<void> {
    await pool.query(`
        ALTER TABLE urban.traffic_observations
        ADD COLUMN IF NOT EXISTS observation_key VARCHAR(255);

        CREATE UNIQUE INDEX IF NOT EXISTS idx_traffic_observation_key
        ON urban.traffic_observations(observation_key);

        ALTER TABLE urban.weather_observations
        ADD COLUMN IF NOT EXISTS observation_key VARCHAR(255);

        CREATE UNIQUE INDEX IF NOT EXISTS idx_weather_observation_key
        ON urban.weather_observations(observation_key);

        CREATE TABLE IF NOT EXISTS urban.incident_status_history (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            incident_id UUID NOT NULL
                REFERENCES urban.incidents(id)
                ON DELETE CASCADE,
            previous_status VARCHAR(50),
            new_status VARCHAR(50) NOT NULL,
            changed_by UUID,
            changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_incident_status_history_incident
        ON urban.incident_status_history(incident_id, changed_at DESC);

        CREATE INDEX IF NOT EXISTS idx_incidents_active_recent
        ON urban.incidents(status, reported_at DESC, created_at DESC);
    `);
}