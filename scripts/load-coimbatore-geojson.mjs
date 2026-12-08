import fs from "node:fs/promises";
import { readFileSync } from "node:fs";
import pg from "../backend/node_modules/pg/lib/index.js";

const [areasFile, roadsFile] = process.argv.slice(2);
const { Pool } = pg;

function readEnv() {
    return Object.fromEntries(
        requireEnvFile().map((line) => {
            const match = line.match(/^\s*([^#=]+?)\s*=\s*(.*)\s*$/);
            if (!match) return [];
            return [match[1].trim(), match[2].trim().replace(/^['"]|['"]$/g, "")];
        }).filter((entry) => entry.length > 0)
    );
}

function requireEnvFile() {
    return readFileSync(
        new URL("../backend/.env", import.meta.url),
        "utf8"
    ).split(/\r?\n/);
}

async function readFeatures(file) {
    const collection = JSON.parse(await fs.readFile(file, "utf8"));
    return collection.features ?? [];
}

const env = readEnv();
const pool = new Pool({
    host: env.DATABASE_HOST ?? "localhost",
    port: Number(env.DATABASE_PORT ?? 5432),
    database: env.DATABASE_NAME,
    user: env.DATABASE_USER,
    password: env.DATABASE_PASSWORD,
});

const client = await pool.connect();

try {
    const areas = await readFeatures(areasFile);
    const roads = await readFeatures(roadsFile);

    await client.query("BEGIN");

    for (const feature of areas) {
        const properties = feature.properties ?? {};
        if (!properties.name || !feature.geometry) continue;

        await client.query(
                 `INSERT INTO urban.areas (name, area_type, boundary, properties)
                  SELECT $1::text, COALESCE(NULLIF($2::text, ''), NULLIF($3::text, ''), 'locality'),
                      ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON($4::json), 4326)),
                      jsonb_build_object('source', 'openstreetmap', 'osm_id', $5::text)
             WHERE NOT EXISTS (
                 SELECT 1 FROM urban.areas
                   WHERE name = $1::text AND properties->>'source' = 'openstreetmap'
             )`,
            [
                properties.name,
                properties.place ?? "",
                properties.boundary ?? "",
                JSON.stringify(feature.geometry),
                properties.osm_id ?? null,
            ]
        );
    }

    for (const feature of roads) {
        const properties = feature.properties ?? {};
        if (!properties.name || !feature.geometry) continue;

        await client.query(
                 `INSERT INTO urban.roads (external_id, name, road_type, geometry, properties)
                  SELECT $1::text, $2::text, $3::text,
                      ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON($4::json), 4326)),
                      jsonb_build_object('source', 'openstreetmap', 'osm_id', $1::text)
             WHERE NOT EXISTS (
                 SELECT 1 FROM urban.roads
                   WHERE external_id = $1::text AND properties->>'source' = 'openstreetmap'
             )`,
            [
                properties.osm_id ?? null,
                properties.name,
                properties.highway ?? null,
                JSON.stringify(feature.geometry),
            ]
        );
    }

    await client.query("COMMIT");
    console.log(`Imported ${areas.length} locality features and ${roads.length} road features.`);
} catch (error) {
    await client.query("ROLLBACK");
    console.error("Database import failed:", error.message);
    process.exitCode = 1;
} finally {
    client.release();
    await pool.end();
}
