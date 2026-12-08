import { Router, type Request, type Response } from "express";

import { pool } from "../database/database.js";
import {
    fetchLiveWeather,
    fetchRoadWeather,
} from "../services/weather/weatherService.js";

const router = Router();

/*
|--------------------------------------------------------------------------
| Fetch latest live weather from provider
|--------------------------------------------------------------------------
*/

router.post(
    "/refresh",
    async (_req: Request, res: Response) => {
        try {
            await fetchLiveWeather();

            res.status(200).json({
                success: true,
                message: "Live weather data refreshed successfully.",
            });
        } catch (error) {
            console.error(
                "Weather refresh failed:",
                error
            );

            res.status(502).json({
                success: false,
                message: "Unable to refresh live weather data.",
            });
        }
    }
);

/*
|--------------------------------------------------------------------------
| Get latest stored weather
|--------------------------------------------------------------------------
*/

router.get(
    "/current",
    async (_req: Request, res: Response) => {
        try {
            const result = await pool.query(`
                SELECT
                    id,
                    temperature_c,
                    humidity_percent,
                    pressure_hpa,
                    wind_speed_mps,
                    wind_direction_deg,
                    rainfall_mm,
                    visibility_km,
                    weather_condition,
                    ST_Y(location) AS latitude,
                    ST_X(location) AS longitude,
                    observed_at,
                    metadata
                FROM urban.weather_observations
                ORDER BY observed_at DESC
                LIMIT 1;
            `);

            const weather = result.rows[0];

            if (!weather) {
                res.status(404).json({
                    success: false,
                    message: "No weather observations available.",
                });

                return;
            }

            res.status(200).json({
                success: true,
                data: weather,
            });
        } catch (error) {
            console.error(
                "Unable to retrieve weather:",
                error
            );

            res.status(500).json({
                success: false,
                message: "Unable to retrieve weather data.",
            });
        }
    }
);

router.get(
    "/roads",
    async (_req: Request, res: Response) => {
        try {
            const result = await pool.query(`
                SELECT
                    id AS road_id,
                    ST_Y(ST_PointOnSurface(geometry)) AS latitude,
                    ST_X(ST_PointOnSurface(geometry)) AS longitude
                FROM urban.roads
                WHERE name IS NOT NULL
                    AND geometry IS NOT NULL;
            `);

            const roads = result.rows.map((row) => ({
                roadId: row.road_id,
                latitude: Number(row.latitude),
                longitude: Number(row.longitude),
            }));
            const data = await fetchRoadWeather(roads);

            res.status(200).json({
                success: true,
                data,
            });
        } catch (error) {
            console.error("Unable to retrieve road weather:", error);
            res.status(502).json({
                success: false,
                message: "Unable to retrieve live road weather data.",
            });
        }
    }
);

router.get(
    "/health",
    async (
        _req: Request,
        res: Response
    ) => {
        try {
            const result = await pool.query<{ observed_at: Date | null }>(`
                SELECT observed_at
                FROM urban.weather_observations
                ORDER BY observed_at DESC
                LIMIT 1;
            `);
            const observedAt = result.rows[0]?.observed_at ?? null;
            const ageMs = observedAt
                ? Date.now() - new Date(observedAt).getTime()
                : null;
            const healthy = ageMs !== null && ageMs <= 30 * 60 * 1000;

            res.status(healthy ? 200 : 503).json({
                success: healthy,
                service: "City Nexus Weather Service",
                status: healthy ? "healthy" : "stale",
                lastObservedAt: observedAt,
                timestamp: new Date().toISOString(),
            });
        } catch (error) {
            console.error("Weather health check failed:", error);
            res.status(503).json({
                success: false,
                service: "City Nexus Weather Service",
                status: "unavailable",
                timestamp: new Date().toISOString(),
            });
        }
    }
);

export default router;