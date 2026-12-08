import { pool } from "../database/database.js";

/*
|--------------------------------------------------------------------------
| CITY INTELLIGENCE TYPES
|--------------------------------------------------------------------------
*/

interface CityWeatherData {
    temperature: number | null;
    humidity: number | null;
    rainfall: number | null;
    condition: string | null;
    observedAt: Date | null;
}

interface CityTrafficData {
    totalObservations: number;
    averageSpeed: number | null;
    averageCongestion: number | null;
    totalVehicles: number | null;
}

export interface CityInsight {
    code: string;
    type: string;
    severity: "low" | "medium" | "high";
    title: string;
    description: string;
}

export interface CityIntelligenceResult {
    generatedAt: string;
    weather: CityWeatherData | null;
    traffic: CityTrafficData;
    insights: CityInsight[];
}

/*
|--------------------------------------------------------------------------
| GET LATEST WEATHER DATA
|--------------------------------------------------------------------------
*/

async function getLatestWeather(): Promise<CityWeatherData | null> {
    const result = await pool.query(`
        SELECT
            temperature_c,
            humidity_percent,
            rainfall_mm,
            weather_condition,
            observed_at
        FROM urban.weather_observations
        ORDER BY observed_at DESC
        LIMIT 1;
    `);

    if (result.rows.length === 0) {
        return null;
    }

    const row = result.rows[0];

    return {
        temperature:
            row.temperature_c === null
                ? null
                : Number(row.temperature_c),

        humidity:
            row.humidity_percent === null
                ? null
                : Number(row.humidity_percent),

        rainfall:
            row.rainfall_mm === null
                ? null
                : Number(row.rainfall_mm),

        condition:
            row.weather_condition,

        observedAt:
            row.observed_at,
    };
}

/*
|--------------------------------------------------------------------------
| GET TRAFFIC SUMMARY
|--------------------------------------------------------------------------
*/

async function getTrafficSummary(): Promise<CityTrafficData> {
    const result = await pool.query(`
        SELECT
            COUNT(*) AS total_observations,
            AVG(average_speed) AS average_speed,
            AVG(congestion_level) AS average_congestion,
            SUM(vehicle_count) AS total_vehicles
        FROM urban.traffic_observations
        WHERE observed_at >= NOW() - INTERVAL '1 hour';
    `);

    const row = result.rows[0];

    return {
        totalObservations:
            Number(row.total_observations),

        averageSpeed:
            row.average_speed === null
                ? null
                : Number(row.average_speed),

        averageCongestion:
            row.average_congestion === null
                ? null
                : Number(row.average_congestion),

        totalVehicles:
            row.total_vehicles === null
                ? null
                : Number(row.total_vehicles),
    };
}

/*
|--------------------------------------------------------------------------
| ANALYZE CITY CONDITIONS
|--------------------------------------------------------------------------
*/

export function analyzeCityConditions(
    weather: CityWeatherData | null,
    traffic: CityTrafficData
): CityInsight[] {
    const insights: CityInsight[] = [];

    /*
    |--------------------------------------------------------------------------
    | WEATHER ANALYSIS
    |--------------------------------------------------------------------------
    */

    if (weather) {
        if (
            weather.rainfall !== null &&
            weather.rainfall > 20
        ) {
            insights.push({
                code: "heavy_rain",
                type: "weather",
                severity: "high",
                title: "Heavy Rainfall Detected",
                description:
                    "Heavy rainfall may cause waterlogging and traffic disruption.",
            });
        }

        if (
            weather.temperature !== null &&
            weather.temperature > 35
        ) {
            insights.push({
                code: "heat_wave",
                type: "weather",
                severity: "medium",
                title: "High Temperature Alert",
                description:
                    "High temperatures may affect outdoor activities and increase energy demand.",
            });
        }

        if (
            weather.humidity !== null &&
            weather.humidity > 85
        ) {
            insights.push({
                code: "high_humidity",
                type: "weather",
                severity: "low",
                title: "High Humidity Detected",
                description:
                    "High humidity may affect outdoor comfort and visibility.",
            });
        }
    }

    /*
    |--------------------------------------------------------------------------
    | TRAFFIC ANALYSIS
    |--------------------------------------------------------------------------
    */

    if (
        traffic.averageCongestion !== null &&
        traffic.averageCongestion >= 3
    ) {
        insights.push({
            code:
                traffic.averageCongestion >= 3
                    ? "severe_congestion"
                    : "moderate_congestion",
            type: "traffic",
            severity: "high",
            title: "Severe Traffic Congestion",
            description:
                "Traffic congestion is currently at a high level.",
        });
    } else if (
        traffic.averageCongestion !== null &&
        traffic.averageCongestion >= 2
    ) {
        insights.push({
            code: "low_traffic_speed",
            type: "traffic",
            severity: "medium",
            title: "Moderate Traffic Congestion",
            description:
                "Moderate congestion has been detected in the city.",
        });
    }

    if (
        traffic.averageSpeed !== null &&
        traffic.averageSpeed < 20
    ) {
        insights.push({
            code: "low_traffic_speed",
            type: "traffic",
            severity: "high",
            title: "Low Traffic Speed",
            description:
                "Average vehicle speed is very low, indicating possible traffic disruption.",
        });
    }

    if (
        weather?.rainfall !== null &&
        weather?.rainfall !== undefined &&
        weather.rainfall > 20 &&
        traffic.averageSpeed !== null &&
        traffic.averageSpeed < 20
    ) {
        insights.push({
            code: "flooded_traffic_corridor",
            type: "infrastructure",
            severity: "high",
            title: "Flooded Traffic Corridor",
            description:
                "Heavy rain and very low speeds indicate a likely waterlogged traffic corridor requiring route and emergency response planning.",
        });
    }

    if (
        weather?.temperature !== null &&
        weather?.temperature !== undefined &&
        weather.temperature > 35 &&
        weather?.humidity !== null &&
        weather?.humidity !== undefined &&
        weather.humidity > 85
    ) {
        insights.push({
            code: "heat_health_stress",
            type: "public_health",
            severity: "high",
            title: "Heat and Humidity Stress",
            description:
                "High temperature combined with high humidity may increase heat-health risk and cooling demand across the city.",
        });
    }

    if (
        traffic.averageCongestion !== null &&
        traffic.averageCongestion >= 2 &&
        traffic.averageSpeed !== null &&
        traffic.averageSpeed < 25
    ) {
        insights.push({
            code: "mobility_disruption",
            type: "mobility",
            severity:
                traffic.averageCongestion >= 3
                    ? "high"
                    : "medium",
            title: "Mobility Disruption Detected",
            description:
                "Congestion and reduced speeds are affecting city mobility and may spill into alternate routes.",
        });
    }

    if (
        traffic.totalVehicles !== null &&
        traffic.totalVehicles > 500
    ) {
        insights.push({
            code: "transport_pressure",
            type: "traffic",
            severity: "medium",
            title: "Transport Network Under Pressure",
            description:
                "High vehicle volume is placing additional pressure on traffic, parking, and public transport systems.",
        });
    }

    /*
    |--------------------------------------------------------------------------
    | CITY STABLE
    |--------------------------------------------------------------------------
    */

    if (insights.length === 0) {
        insights.push({
            code: "city_stable",
            type: "city",
            severity: "low",
            title: "City Conditions Stable",
            description:
                "No significant weather or traffic problems are currently detected.",
        });
    }

    return insights;
}

/*
|--------------------------------------------------------------------------
| GENERATE CITY INTELLIGENCE
|--------------------------------------------------------------------------
*/

export async function generateCityIntelligence(): Promise<CityIntelligenceResult> {
    const weather =
        await getLatestWeather();

    const traffic =
        await getTrafficSummary();

    const insights =
        analyzeCityConditions(
            weather,
            traffic
        );

    return {
        generatedAt:
            new Date().toISOString(),

        weather,

        traffic,

        insights,
    };
}