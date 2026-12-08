import axios, { type AxiosResponse } from "axios";
import { pool } from "../../database/database.js";

const COIMBATORE_LATITUDE = 11.0168;
const COIMBATORE_LONGITUDE = 76.9558;

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";

const WEATHER_CACHE_DURATION = 10 * 60 * 1000;
const WEATHER_FRESHNESS_LIMIT = 30 * 60 * 1000;

export interface RoadWeatherPoint {
    roadId: string;
    latitude: number;
    longitude: number;
}

export interface RoadWeatherResult {
    roadId: string;
    temperature_c: number | null;
    humidity_percent: number | null;
    rainfall_mm: number | null;
    weather_condition: string;
}

interface OpenMeteoResponse {
    latitude: number;
    longitude: number;

    current?: {
        time: string;
        temperature_2m?: number;
        relative_humidity_2m?: number;
        surface_pressure?: number;
        wind_speed_10m?: number;
        wind_direction_10m?: number;
        precipitation?: number;
        rain?: number;
        weather_code?: number;
        visibility?: number;
    };
}

interface WeatherSnapshot {
    temperature: number | null;
    humidity: number | null;
    rainfall: number | null;
    weatherCondition: string;
    observedAt: Date | null;
}

let roadWeatherCache: {
    expiresAt: number;
    weather: WeatherSnapshot;
} | null = null;

function getWeatherCondition(
    weatherCode?: number
): string {
    if (weatherCode === undefined || weatherCode === null) {
        return "unknown";
    }

    if (weatherCode === 0) {
        return "clear";
    }

    if (
        weatherCode === 1 ||
        weatherCode === 2 ||
        weatherCode === 3
    ) {
        return "cloudy";
    }

    if (
        weatherCode === 45 ||
        weatherCode === 48
    ) {
        return "fog";
    }

    if (
        weatherCode >= 51 &&
        weatherCode <= 57
    ) {
        return "drizzle";
    }

    if (
        weatherCode >= 61 &&
        weatherCode <= 67
    ) {
        return "rain";
    }

    if (
        weatherCode >= 71 &&
        weatherCode <= 77
    ) {
        return "snow";
    }

    if (
        weatherCode >= 80 &&
        weatherCode <= 82
    ) {
        return "rain_showers";
    }

    if (weatherCode >= 95) {
        return "thunderstorm";
    }

    return "unknown";
}

async function fetchWeatherProvider(): Promise<
    AxiosResponse<OpenMeteoResponse>
> {
    return axios.get<OpenMeteoResponse>(
        OPEN_METEO_URL,
        {
            params: {
                latitude: COIMBATORE_LATITUDE,
                longitude: COIMBATORE_LONGITUDE,
                current: [
                    "temperature_2m",
                    "relative_humidity_2m",
                    "surface_pressure",
                    "wind_speed_10m",
                    "wind_direction_10m",
                    "precipitation",
                    "rain",
                    "weather_code",
                    "visibility",
                ].join(","),
                timezone: "Asia/Kolkata",
            },
            timeout: 15000,
        }
    );
}

/*
|--------------------------------------------------------------------------
| FETCH LIVE CITY WEATHER
|--------------------------------------------------------------------------
*/

export async function fetchLiveWeather(): Promise<void> {
    console.log("Fetching live Coimbatore weather...");

    try {
        const response = await fetchWeatherProvider();

        const current = response.data.current;

        if (!current) {
            throw new Error(
                "Open-Meteo returned no current weather data."
            );
        }

        const observedAt = new Date(current.time);

        const rainfall =
            current.rain ??
            current.precipitation ??
            0;

        const weatherCondition = getWeatherCondition(
            current.weather_code
        );

        const observationKey =
            `open-meteo-coimbatore:${observedAt.toISOString()}`;

        await pool.query(
            `
            INSERT INTO urban.weather_observations (
                observation_key,
                source_id,
                station_id,
                temperature_c,
                humidity_percent,
                pressure_hpa,
                wind_speed_mps,
                wind_direction_deg,
                rainfall_mm,
                visibility_km,
                weather_condition,
                location,
                observed_at,
                metadata
            )
            VALUES (
                $1,
                (
                    SELECT id
                    FROM ingestion.data_sources
                    WHERE name = 'Open-Meteo'
                    LIMIT 1
                ),
                $2,
                $3,
                $4,
                $5,
                $6,
                $7,
                $8,
                $9,
                $10,
                ST_SetSRID(
                    ST_MakePoint($11, $12),
                    4326
                ),
                $13,
                $14
            )
            ON CONFLICT (observation_key) DO NOTHING;
            `,
            [
                observationKey,
                "open-meteo-coimbatore",
                current.temperature_2m ?? null,
                current.relative_humidity_2m ?? null,
                current.surface_pressure ?? null,
                current.wind_speed_10m ?? null,
                current.wind_direction_10m ?? null,
                rainfall,
                current.visibility !== undefined
                    ? current.visibility / 1000
                    : null,
                weatherCondition,
                COIMBATORE_LONGITUDE,
                COIMBATORE_LATITUDE,
                observedAt,
                JSON.stringify({
                    provider: "Open-Meteo",
                    weatherCode:
                        current.weather_code ?? null,
                    sourceCoordinates: {
                        latitude: response.data.latitude,
                        longitude: response.data.longitude,
                    },
                }),
            ]
        );

        roadWeatherCache = null;

        console.log("Live Coimbatore weather stored successfully.");
        console.log(`Temperature: ${current.temperature_2m ?? "N/A"} °C`);
        console.log(`Humidity: ${current.relative_humidity_2m ?? "N/A"} %`);
        console.log(`Rainfall: ${rainfall} mm`);
        console.log(`Condition: ${weatherCondition}`);
    } catch (error) {
        if (axios.isAxiosError(error)) {
            console.error(
                "Weather provider request failed:",
                error.response?.status ?? error.message,
                error.response?.data ?? ""
            );
        } else {
            console.error("Weather ingestion failed:", error);
        }

        throw error;
    }
}

/*
|--------------------------------------------------------------------------
| GET LATEST STORED WEATHER
|--------------------------------------------------------------------------
*/

export async function getLatestWeather() {
    try {
        const result = await pool.query(`
            SELECT
                id,
                source_id,
                station_id,
                temperature_c,
                humidity_percent,
                pressure_hpa,
                wind_speed_mps,
                wind_direction_deg,
                rainfall_mm,
                visibility_km,
                weather_condition,
                observed_at,
                metadata,
                created_at
            FROM urban.weather_observations
            ORDER BY observed_at DESC
            LIMIT 1;
        `);

        if (result.rows.length === 0) {
            return null;
        }

        const row = result.rows[0];

        return {
            id: row.id,
            sourceId: row.source_id,
            stationId: row.station_id,

            temperature:
                row.temperature_c === null
                    ? null
                    : Number(row.temperature_c),

            humidity:
                row.humidity_percent === null
                    ? null
                    : Number(row.humidity_percent),

            pressure:
                row.pressure_hpa === null
                    ? null
                    : Number(row.pressure_hpa),

            windSpeed:
                row.wind_speed_mps === null
                    ? null
                    : Number(row.wind_speed_mps),

            windDirection:
                row.wind_direction_deg === null
                    ? null
                    : Number(row.wind_direction_deg),

            rainfall:
                row.rainfall_mm === null
                    ? null
                    : Number(row.rainfall_mm),

            visibility:
                row.visibility_km === null
                    ? null
                    : Number(row.visibility_km),

            weatherCondition: row.weather_condition,
            observedAt: row.observed_at,
            metadata: row.metadata,
            createdAt: row.created_at,
        };
    } catch (error) {
        console.error(
            "Unable to retrieve latest weather data:",
            error
        );

        throw error;
    }
}

/*
|--------------------------------------------------------------------------
| GET WEATHER SNAPSHOT FOR ALL ROADS
|--------------------------------------------------------------------------
|
| Open-Meteo is queried once for Coimbatore's reference location.
| That stored city-wide observation is associated with each road.
|
| This avoids making hundreds of external requests for individual roads.
|--------------------------------------------------------------------------
*/

async function getCityWeatherSnapshot(): Promise<WeatherSnapshot> {
    if (
        roadWeatherCache &&
        roadWeatherCache.expiresAt > Date.now()
    ) {
        return roadWeatherCache.weather;
    }

    let latestWeather = await getLatestWeather();

    const observedAt = latestWeather?.observedAt
        ? new Date(latestWeather.observedAt)
        : null;

    const weatherIsFresh =
        observedAt !== null &&
        Date.now() - observedAt.getTime() <=
            WEATHER_FRESHNESS_LIMIT;

    if (!weatherIsFresh) {
        console.log(
            "Stored weather is missing or stale. Attempting one live refresh..."
        );

        try {
            await fetchLiveWeather();

            latestWeather = await getLatestWeather();
        } catch (error) {
            console.error(
                "Live weather refresh failed. Using the latest stored observation if available.",
                error
            );
        }
    }

    const finalObservedAt = latestWeather?.observedAt
        ? new Date(latestWeather.observedAt)
        : null;

    const snapshot: WeatherSnapshot = {
        temperature: latestWeather?.temperature ?? null,
        humidity: latestWeather?.humidity ?? null,
        rainfall: latestWeather?.rainfall ?? null,
        weatherCondition:
            latestWeather?.weatherCondition ?? "unknown",
        observedAt: finalObservedAt,
    };

    roadWeatherCache = {
        expiresAt: Date.now() + WEATHER_CACHE_DURATION,
        weather: snapshot,
    };

    return snapshot;
}

/*
|--------------------------------------------------------------------------
| FETCH ROAD WEATHER
|--------------------------------------------------------------------------
*/

export async function fetchRoadWeather(
    roads: RoadWeatherPoint[]
): Promise<RoadWeatherResult[]> {
    if (roads.length === 0) {
        return [];
    }

    const weather = await getCityWeatherSnapshot();

    const results: RoadWeatherResult[] = roads.map((road) => ({
        roadId: road.roadId,
        temperature_c: weather.temperature,
        humidity_percent: weather.humidity,
        rainfall_mm: weather.rainfall,
        weather_condition: weather.weatherCondition,
    }));

    console.log(
        `Weather status prepared for ${results.length} roads using the latest Coimbatore weather observation.`
    );

    if (weather.observedAt) {
        console.log(
            `Weather observation time: ${weather.observedAt.toISOString()}`
        );
    } else {
        console.warn(
            "No stored weather observation is available. Road weather values are unknown."
        );
    }

    return results;
}