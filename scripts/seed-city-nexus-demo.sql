-- City Nexus demonstration dataset.
-- Run after backend/src/database/schema.sql with a PostgreSQL/PostGIS client.

BEGIN;

DELETE FROM urban.incidents
WHERE properties->>'source' = 'city-nexus-demo';

INSERT INTO urban.incidents (
    incident_type,
    title,
    description,
    severity,
    status,
    reported_at,
    started_at,
    location,
    properties
) VALUES
(
    'flooding',
    'Waterlogging near Avinashi Road',
    'Heavy rainfall has reduced road capacity and may delay public transport.',
    3,
    'investigating',
    NOW() - INTERVAL '18 minutes',
    NOW() - INTERVAL '25 minutes',
    ST_SetSRID(ST_MakePoint(76.9618, 11.0202), 4326),
    '{"source":"city-nexus-demo","recommendedDepartment":"Stormwater response"}'::jsonb
),
(
    'accident',
    'Two-wheeler accident near Gandhipuram',
    'An accident is affecting one lane and may create secondary congestion.',
    2,
    'response_active',
    NOW() - INTERVAL '12 minutes',
    NOW() - INTERVAL '12 minutes',
    ST_SetSRID(ST_MakePoint(76.9675, 11.0183), 4326),
    '{"source":"city-nexus-demo","recommendedDepartment":"Traffic police"}'::jsonb
),
(
    'congestion',
    'Traffic build-up on Trichy Road',
    'Slow traffic is spreading toward nearby junctions during peak movement.',
    2,
    'reported',
    NOW() - INTERVAL '9 minutes',
    NOW() - INTERVAL '9 minutes',
    ST_SetSRID(ST_MakePoint(76.9842, 10.9936), 4326),
    '{"source":"city-nexus-demo","recommendedDepartment":"Traffic management"}'::jsonb
),
(
    'road_damage',
    'Damaged surface on Mettupalayam Road',
    'A damaged road surface may increase braking risk and reduce lane capacity.',
    1,
    'reported',
    NOW() - INTERVAL '32 minutes',
    NOW() - INTERVAL '32 minutes',
    ST_SetSRID(ST_MakePoint(76.9406, 11.0457), 4326),
    '{"source":"city-nexus-demo","recommendedDepartment":"Road maintenance"}'::jsonb
),
(
    'high_temperature',
    'Heat stress advisory for central Coimbatore',
    'High temperature may affect vulnerable residents and increase cooling demand.',
    2,
    'investigating',
    NOW() - INTERVAL '42 minutes',
    NOW() - INTERVAL '42 minutes',
    ST_SetSRID(ST_MakePoint(76.9558, 11.0168), 4326),
    '{"source":"city-nexus-demo","recommendedDepartment":"Public health"}'::jsonb
),
(
    'pollution',
    'Air-quality concern near Ukkadam',
    'Residents have reported reduced air quality near a busy transport corridor.',
    1,
    'reported',
    NOW() - INTERVAL '55 minutes',
    NOW() - INTERVAL '55 minutes',
    ST_SetSRID(ST_MakePoint(76.9520, 10.9865), 4326),
    '{"source":"city-nexus-demo","recommendedDepartment":"Environment cell"}'::jsonb
);

COMMIT;
