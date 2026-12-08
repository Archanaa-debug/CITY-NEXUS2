import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_PASSWORD ??= "test-password";

const integrationEnabled =
    process.env.RUN_DB_INTEGRATION_TESTS === "true";

test(
    "PostgreSQL and PostGIS operational schema is available",
    { skip: !integrationEnabled },
    async () => {
        const { pool } = await import("../src/database/database.js");

        try {
            const result = await pool.query<{
                postgis_version: string;
                history_table: string | null;
                traffic_key_column: string | null;
                weather_key_column: string | null;
            }>(`
                SELECT
                    PostGIS_Version() AS postgis_version,
                    to_regclass('urban.incident_status_history')::text AS history_table,
                    EXISTS (
                        SELECT 1
                        FROM information_schema.columns
                        WHERE table_schema = 'urban'
                            AND table_name = 'traffic_observations'
                            AND column_name = 'observation_key'
                    ) AS traffic_key_column,
                    EXISTS (
                        SELECT 1
                        FROM information_schema.columns
                        WHERE table_schema = 'urban'
                            AND table_name = 'weather_observations'
                            AND column_name = 'observation_key'
                    ) AS weather_key_column;
            `);

            const row = result.rows[0];

            assert.ok(row?.postgis_version);
            assert.equal(row?.history_table, "urban.incident_status_history");
            assert.equal(row?.traffic_key_column, true);
            assert.equal(row?.weather_key_column, true);
        } finally {
            await pool.end();
        }
    }
);
