import assert from "node:assert/strict";
import test from "node:test";
import pg from "pg";
import "dotenv/config";

const integrationEnabled =
    process.env.RUN_DB_INTEGRATION_TESTS === "true";

test(
    "dedicated PostgreSQL test database has the PostGIS operational schema",
    { skip: !integrationEnabled },
    async () => {
        const testDatabaseName = getTestDatabaseName();

        const { Pool } = pg;
        const pool = new Pool({
            host: getTestHost(),
            port: getTestPort(),
            database: testDatabaseName,
            user: getRequiredTestSetting("DATABASE_TEST_USER"),
            password: getRequiredTestSetting("DATABASE_TEST_PASSWORD"),
            connectionTimeoutMillis: 5_000,
        });

        try {
            const result = await pool.query<{
                database_name: string;
                current_user_is_superuser: boolean;
                postgis_version: string;
                history_table: string | null;
                traffic_key_column: string | null;
                weather_key_column: string | null;
                sample_srid: number;
                sample_intersects: boolean;
                sample_distance: number;
                sample_geojson: string;
            }>(`
                WITH sample_geometry AS (
                    SELECT ST_SetSRID(
                        ST_MakePoint(76.9558, 11.0168),
                        4326
                    ) AS point
                )
                SELECT
                    current_database() AS database_name,
                    (
                        SELECT rolsuper
                        FROM pg_roles
                        WHERE rolname = current_user
                    ) AS current_user_is_superuser,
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
                    ) AS weather_key_column,
                    ST_SRID(point) AS sample_srid,
                    ST_Intersects(point, point) AS sample_intersects,
                    ST_Distance(point, point) AS sample_distance,
                    ST_AsGeoJSON(point) AS sample_geojson
                FROM sample_geometry;
            `);

            const row = result.rows[0];

            assert.equal(row?.database_name, testDatabaseName);
            assert.equal(row?.current_user_is_superuser, false);
            assert.ok(row?.postgis_version);
            assert.equal(row?.history_table, "urban.incident_status_history");
            assert.equal(row?.traffic_key_column, true);
            assert.equal(row?.weather_key_column, true);
            assert.equal(row?.sample_srid, 4326);
            assert.equal(row?.sample_intersects, true);
            assert.equal(row?.sample_distance, 0);

            const geoJson = JSON.parse(row?.sample_geojson ?? "null") as {
                type?: string;
                coordinates?: number[];
            } | null;

            assert.equal(geoJson?.type, "Point");
            assert.deepEqual(geoJson?.coordinates, [76.9558, 11.0168]);
        } finally {
            await pool.end();
        }
    }
);

test("PostgreSQL integration only accepts city_nexus_test", () => {
    assert.throws(
        () => validateTestDatabaseName("city_nexus"),
        /exactly city_nexus_test/
    );
    assert.throws(
        () => validateTestDatabaseName("city_nexus_test_backup"),
        /exactly city_nexus_test/
    );
    assert.throws(
        () => validateTestDatabaseName("other_test"),
        /exactly city_nexus_test/
    );
    assert.equal(
        validateTestDatabaseName("city_nexus_test"),
        "city_nexus_test"
    );
});

test("PostgreSQL integration only accepts loopback hosts", () => {
    assert.equal(validateTestHost("localhost"), "localhost");
    assert.equal(validateTestHost("127.0.0.1"), "127.0.0.1");
    assert.equal(validateTestHost("::1"), "::1");
    assert.throws(
        () => validateTestHost("db.example.test"),
        /loopback host/
    );
});

function getTestDatabaseName(): string {
    return validateTestDatabaseName(
        getRequiredTestSetting("DATABASE_TEST_NAME")
    );
}

function getTestHost(): string {
    return validateTestHost(getRequiredTestSetting("DATABASE_TEST_HOST"));
}

function validateTestHost(host: string): string {
    if (!["localhost", "127.0.0.1", "::1"].includes(host.toLowerCase())) {
        throw new Error(
            "DATABASE_TEST_HOST must be a loopback host to prevent connecting to a production database."
        );
    }

    return host;
}

function validateTestDatabaseName(name: string): string {
    if (
        name !== "city_nexus_test" ||
        !name.endsWith("_test") ||
        name.length > 63
    ) {
        throw new Error(
            "DATABASE_TEST_NAME must be exactly city_nexus_test and end in _test."
        );
    }

    return name;
}

function getRequiredTestSetting(name: string): string {
    const value = process.env[name];

    if (value === undefined || value.trim() === "") {
        throw new Error(`${name} must be configured for PostgreSQL integration tests.`);
    }

    return value;
}

function getTestPort(): number {
    const portValue = getRequiredTestSetting("DATABASE_TEST_PORT");
    const port = Number(portValue);

    if (!Number.isInteger(port) || port < 1 || port > 65_535) {
        throw new Error("DATABASE_TEST_PORT must be a valid TCP port.");
    }

    return port;
}
