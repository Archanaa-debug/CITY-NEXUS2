import {
    Router,
    type Request,
    type Response,
    type NextFunction,
} from "express";

import { pool } from "../database/database.js";

import {
    getLatestTrafficData,
    refreshTrafficData,
} from "../services/traffic/trafficService.js";

const router = Router();

/*
|--------------------------------------------------------------------------
| GET LATEST TRAFFIC DATA
|--------------------------------------------------------------------------
|
| GET /api/traffic/latest
|
*/

router.get(
    "/latest",
    async (
        _req: Request,
        res: Response,
        next: NextFunction
    ) => {
        try {
            const trafficData =
                await getLatestTrafficData();

            res.status(200).json({
                success: true,
                message:
                    "Latest traffic data retrieved successfully.",
                data: trafficData,
            });
        } catch (error) {
            next(error);
        }
    }
);

/*
|--------------------------------------------------------------------------
| REFRESH TRAFFIC DATA
|--------------------------------------------------------------------------
|
| POST /api/traffic/refresh
|
*/

router.post(
    "/refresh",
    async (
        _req: Request,
        res: Response,
        next: NextFunction
    ) => {
        try {
            const trafficData =
                await refreshTrafficData();

            res.status(200).json({
                success: true,
                message:
                    "Traffic data refreshed successfully.",
                data: trafficData,
            });
        } catch (error) {
            next(error);
        }
    }
);

/*
|--------------------------------------------------------------------------
| TRAFFIC HEALTH CHECK
|--------------------------------------------------------------------------
|
| GET /api/traffic/health
|
*/

router.get(
    "/health",
    async (
        _req: Request,
        res: Response
    ) => {
        try {
            const result = await pool.query<{ observed_at: Date | null }>(`
                SELECT observed_at
                FROM urban.traffic_observations
                ORDER BY observed_at DESC
                LIMIT 1;
            `);
            const observedAt = result.rows[0]?.observed_at ?? null;
            const ageMs = observedAt
                ? Date.now() - new Date(observedAt).getTime()
                : null;
            const healthy = ageMs !== null && ageMs <= 15 * 60 * 1000;

            res.status(healthy ? 200 : 503).json({
                success: healthy,
                service: "City Nexus Traffic Service",
                status: healthy ? "healthy" : "stale",
                lastObservedAt: observedAt,
                timestamp: new Date().toISOString(),
            });
        } catch (error) {
            console.error("Traffic health check failed:", error);
            res.status(503).json({
                success: false,
                service: "City Nexus Traffic Service",
                status: "unavailable",
                timestamp: new Date().toISOString(),
            });
        }
    }
);

export default router;