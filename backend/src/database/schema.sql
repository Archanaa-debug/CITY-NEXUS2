-- ============================================================
-- CITY NEXUS
-- Real-Time Urban Intelligence Platform
-- Database Schema
-- PostgreSQL + PostGIS
-- ============================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================
-- SCHEMAS
-- ============================================================

CREATE SCHEMA IF NOT EXISTS urban;
CREATE SCHEMA IF NOT EXISTS ingestion;
CREATE SCHEMA IF NOT EXISTS analytics;

-- ============================================================
-- DATA SOURCES
-- Keeps track of where live data comes from
-- ============================================================

CREATE TABLE IF NOT EXISTS ingestion.data_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name VARCHAR(150) NOT NULL,
    provider VARCHAR(150),
    source_type VARCHAR(50) NOT NULL,

    endpoint TEXT,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    last_success_at TIMESTAMPTZ,
    last_failure_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- RAW LIVE DATA
-- Stores incoming source payloads without destroying
-- the original information.
-- ============================================================

CREATE TABLE IF NOT EXISTS ingestion.raw_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    source_id UUID
        REFERENCES ingestion.data_sources(id)
        ON DELETE SET NULL,

    external_id VARCHAR(255),

    event_type VARCHAR(100),

    payload JSONB NOT NULL,

    observed_at TIMESTAMPTZ,

    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    processing_status VARCHAR(30)
        NOT NULL DEFAULT 'pending',

    processing_error TEXT
);

CREATE INDEX IF NOT EXISTS idx_raw_events_source
ON ingestion.raw_events(source_id);

CREATE INDEX IF NOT EXISTS idx_raw_events_observed
ON ingestion.raw_events(observed_at);

CREATE INDEX IF NOT EXISTS idx_raw_events_status
ON ingestion.raw_events(processing_status);

CREATE INDEX IF NOT EXISTS idx_raw_events_payload
ON ingestion.raw_events
USING GIN(payload);

-- ============================================================
-- CITY AREAS
-- ============================================================

CREATE TABLE IF NOT EXISTS urban.areas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name VARCHAR(200) NOT NULL,

    area_type VARCHAR(50),

    boundary GEOMETRY(
        MULTIPOLYGON,
        4326
    ),

    properties JSONB DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_areas_boundary
ON urban.areas
USING GIST(boundary);

-- ============================================================
-- ROAD NETWORK
-- ============================================================

CREATE TABLE IF NOT EXISTS urban.roads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    external_id VARCHAR(255),

    name VARCHAR(255),

    road_type VARCHAR(100),

    lanes INTEGER,

    speed_limit NUMERIC,

    geometry GEOMETRY(
        MULTILINESTRING,
        4326
    ),

    properties JSONB DEFAULT '{}'::jsonb,

    source_id UUID
        REFERENCES ingestion.data_sources(id)
        ON DELETE SET NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_roads_geometry
ON urban.roads
USING GIST(geometry);

CREATE INDEX IF NOT EXISTS idx_roads_external_id
ON urban.roads(external_id);

-- ============================================================
-- TRAFFIC OBSERVATIONS
-- ============================================================

CREATE TABLE IF NOT EXISTS urban.traffic_observations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    observation_key VARCHAR(255),

    road_id UUID
        REFERENCES urban.roads(id)
        ON DELETE SET NULL,

    source_id UUID
        REFERENCES ingestion.data_sources(id)
        ON DELETE SET NULL,

    vehicle_count NUMERIC,

    average_speed NUMERIC,

    congestion_level NUMERIC,

    travel_time_seconds NUMERIC,

    observed_at TIMESTAMPTZ NOT NULL,

    location GEOMETRY(
        POINT,
        4326
    ),

    metadata JSONB DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_traffic_location
ON urban.traffic_observations
USING GIST(location);

CREATE INDEX IF NOT EXISTS idx_traffic_time
ON urban.traffic_observations(observed_at);

CREATE INDEX IF NOT EXISTS idx_traffic_road
ON urban.traffic_observations(road_id);

ALTER TABLE urban.traffic_observations
ADD COLUMN IF NOT EXISTS observation_key VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS idx_traffic_observation_key
ON urban.traffic_observations(observation_key);

-- ============================================================
-- WEATHER OBSERVATIONS
-- ============================================================

CREATE TABLE IF NOT EXISTS urban.weather_observations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    observation_key VARCHAR(255),

    source_id UUID
        REFERENCES ingestion.data_sources(id)
        ON DELETE SET NULL,

    station_id VARCHAR(150),

    temperature_c NUMERIC,

    humidity_percent NUMERIC,

    pressure_hpa NUMERIC,

    wind_speed_mps NUMERIC,

    wind_direction_deg NUMERIC,

    rainfall_mm NUMERIC,

    visibility_km NUMERIC,

    weather_condition VARCHAR(150),

    location GEOMETRY(
        POINT,
        4326
    ),

    observed_at TIMESTAMPTZ NOT NULL,

    metadata JSONB DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_weather_location
ON urban.weather_observations
USING GIST(location);

CREATE INDEX IF NOT EXISTS idx_weather_time
ON urban.weather_observations(observed_at);

ALTER TABLE urban.weather_observations
ADD COLUMN IF NOT EXISTS observation_key VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS idx_weather_observation_key
ON urban.weather_observations(observation_key);

-- ============================================================
-- WEATHER FORECASTS
-- ============================================================

CREATE TABLE IF NOT EXISTS urban.weather_forecasts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    source_id UUID
        REFERENCES ingestion.data_sources(id)
        ON DELETE SET NULL,

    forecast_time TIMESTAMPTZ NOT NULL,

    valid_time TIMESTAMPTZ NOT NULL,

    temperature_c NUMERIC,

    rainfall_probability NUMERIC,

    rainfall_mm NUMERIC,

    wind_speed_mps NUMERIC,

    humidity_percent NUMERIC,

    weather_condition VARCHAR(150),

    location GEOMETRY(
        POINT,
        4326
    ),

    metadata JSONB DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_forecast_location
ON urban.weather_forecasts
USING GIST(location);

CREATE INDEX IF NOT EXISTS idx_forecast_valid_time
ON urban.weather_forecasts(valid_time);

-- ============================================================
-- URBAN INCIDENTS
-- Real incidents received from external/live sources
-- ============================================================

CREATE TABLE IF NOT EXISTS urban.incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    external_id VARCHAR(255),

    source_id UUID
        REFERENCES ingestion.data_sources(id)
        ON DELETE SET NULL,

    incident_type VARCHAR(100) NOT NULL,

    title VARCHAR(255),

    description TEXT,

    severity NUMERIC,

    status VARCHAR(50),

    reported_at TIMESTAMPTZ,

    started_at TIMESTAMPTZ,

    resolved_at TIMESTAMPTZ,

    location GEOMETRY(
        POINT,
        4326
    ),

    affected_area GEOMETRY(
        GEOMETRY,
        4326
    ),

    properties JSONB DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_incidents_location
ON urban.incidents
USING GIST(location);

CREATE INDEX IF NOT EXISTS idx_incidents_area
ON urban.incidents
USING GIST(affected_area);

CREATE INDEX IF NOT EXISTS idx_incidents_type
ON urban.incidents(incident_type);

CREATE INDEX IF NOT EXISTS idx_incidents_status
ON urban.incidents(status);

CREATE INDEX IF NOT EXISTS idx_incidents_reported
ON urban.incidents(reported_at);

CREATE INDEX IF NOT EXISTS idx_incidents_active_recent
ON urban.incidents(status, reported_at DESC, created_at DESC);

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

-- ============================================================
-- CITY NEXUS USERS
-- Authentication identities for operators and report submitters.
-- ============================================================

CREATE TABLE IF NOT EXISTS urban.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    full_name VARCHAR(120) NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'citizen',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email
ON urban.users(email);

-- ============================================================
-- PUBLIC TRANSPORT OBSERVATIONS
-- ============================================================

CREATE TABLE IF NOT EXISTS urban.transport_observations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    source_id UUID
        REFERENCES ingestion.data_sources(id)
        ON DELETE SET NULL,

    vehicle_id VARCHAR(150),

    route_id VARCHAR(150),

    transport_type VARCHAR(100),

    latitude NUMERIC,

    longitude NUMERIC,

    location GEOMETRY(
        POINT,
        4326
    ),

    speed_kmh NUMERIC,

    heading_deg NUMERIC,

    status VARCHAR(100),

    observed_at TIMESTAMPTZ NOT NULL,

    metadata JSONB DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transport_location
ON urban.transport_observations
USING GIST(location);

CREATE INDEX IF NOT EXISTS idx_transport_time
ON urban.transport_observations(observed_at);

-- ============================================================
-- INFRASTRUCTURE ASSETS
-- ============================================================

CREATE TABLE IF NOT EXISTS urban.infrastructure_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    external_id VARCHAR(255),

    asset_type VARCHAR(100) NOT NULL,

    name VARCHAR(255),

    status VARCHAR(100),

    condition_score NUMERIC,

    location GEOMETRY(
        POINT,
        4326
    ),

    properties JSONB DEFAULT '{}'::jsonb,

    source_id UUID
        REFERENCES ingestion.data_sources(id)
        ON DELETE SET NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_infrastructure_location
ON urban.infrastructure_assets
USING GIST(location);

-- ============================================================
-- CITIZEN / EXTERNAL REPORTS
-- ============================================================

CREATE TABLE IF NOT EXISTS urban.citizen_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    source_id UUID
        REFERENCES ingestion.data_sources(id)
        ON DELETE SET NULL,

    category VARCHAR(100),

    title VARCHAR(255),

    description TEXT,

    status VARCHAR(50),

    location GEOMETRY(
        POINT,
        4326
    ),

    reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_citizen_reports_location
ON urban.citizen_reports
USING GIST(location);

-- ============================================================
-- URBAN EVENTS
-- ============================================================

CREATE TABLE IF NOT EXISTS urban.city_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    external_id VARCHAR(255),

    source_id UUID
        REFERENCES ingestion.data_sources(id)
        ON DELETE SET NULL,

    name VARCHAR(255),

    event_type VARCHAR(100),

    description TEXT,

    start_time TIMESTAMPTZ,

    end_time TIMESTAMPTZ,

    location GEOMETRY(
        POINT,
        4326
    ),

    affected_area GEOMETRY(
        GEOMETRY,
        4326
    ),

    expected_attendance INTEGER,

    properties JSONB DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_city_events_location
ON urban.city_events
USING GIST(location);

-- ============================================================
-- ANALYTICS OBSERVATIONS
-- Stores calculated indicators, not fake predictions.
-- ============================================================

CREATE TABLE IF NOT EXISTS analytics.urban_indicators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    indicator_type VARCHAR(100) NOT NULL,

    value NUMERIC,

    confidence NUMERIC,

    unit VARCHAR(50),

    spatial_area GEOMETRY(
        GEOMETRY,
        4326
    ),

    calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    model_name VARCHAR(150),

    model_version VARCHAR(100),

    input_window_start TIMESTAMPTZ,

    input_window_end TIMESTAMPTZ,

    metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_indicators_area
ON analytics.urban_indicators
USING GIST(spatial_area);

CREATE INDEX IF NOT EXISTS idx_indicators_time
ON analytics.urban_indicators(calculated_at);

-- ============================================================
-- AI MODEL EXECUTIONS
-- Keeps AI outputs traceable and reproducible.
-- ============================================================

CREATE TABLE IF NOT EXISTS analytics.model_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    model_name VARCHAR(150) NOT NULL,

    model_version VARCHAR(100),

    execution_type VARCHAR(100),

    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    completed_at TIMESTAMPTZ,

    status VARCHAR(50),

    input_summary JSONB DEFAULT '{}'::jsonb,

    output_summary JSONB DEFAULT '{}'::jsonb,

    metrics JSONB DEFAULT '{}'::jsonb,

    error_message TEXT
);

-- ============================================================
-- PREDICTED / SIMULATED IMPACTS
-- These are outputs from actual models/analysis engines.
-- ============================================================

CREATE TABLE IF NOT EXISTS analytics.impact_predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    model_run_id UUID
        REFERENCES analytics.model_runs(id)
        ON DELETE SET NULL,

    prediction_type VARCHAR(100) NOT NULL,

    target_type VARCHAR(100),

    target_id UUID,

    predicted_value NUMERIC,

    confidence NUMERIC,

    prediction_time TIMESTAMPTZ,

    valid_until TIMESTAMPTZ,

    geometry GEOMETRY(
        GEOMETRY,
        4326
    ),

    explanation JSONB DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_predictions_geometry
ON analytics.impact_predictions
USING GIST(geometry);

CREATE INDEX IF NOT EXISTS idx_predictions_time
ON analytics.impact_predictions(prediction_time);

-- ============================================================
-- UPDATE TIMESTAMP FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION urban.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- ============================================================
-- UPDATED_AT TRIGGERS
-- ============================================================

DROP TRIGGER IF EXISTS trg_roads_updated
ON urban.roads;

CREATE TRIGGER trg_roads_updated
BEFORE UPDATE ON urban.roads
FOR EACH ROW
EXECUTE FUNCTION urban.update_updated_at();


DROP TRIGGER IF EXISTS trg_incidents_updated
ON urban.incidents;

CREATE TRIGGER trg_incidents_updated
BEFORE UPDATE ON urban.incidents
FOR EACH ROW
EXECUTE FUNCTION urban.update_updated_at();


DROP TRIGGER IF EXISTS trg_infrastructure_updated
ON urban.infrastructure_assets;

CREATE TRIGGER trg_infrastructure_updated
BEFORE UPDATE ON urban.infrastructure_assets
FOR EACH ROW
EXECUTE FUNCTION urban.update_updated_at();

-- ============================================================
-- FINAL DATABASE CHECK
-- ============================================================

SELECT
    PostGIS_Version() AS postgis_version;