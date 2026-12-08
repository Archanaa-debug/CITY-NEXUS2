import {
    Router,
    type Request,
    type Response,
    type NextFunction,
} from "express";

import {
    getLatestWeather,
} from "../services/weather/weatherService.js";

import {
    getLatestTrafficData,
} from "../services/traffic/trafficService.js";

import {
    generateCityIntelligence,
} from "../engine/cityIntelligenceEngine.js";

import {
    getCityAlerts,
} from "../services/alerts/alertService.js";

import {
    generateCityRisk,
} from "../engine/cityRiskEngine.js";

const router = Router();

/*
|--------------------------------------------------------------------------
| CITY NEXUS DASHBOARD
|--------------------------------------------------------------------------
|
| GET /api/dashboard
|
| Returns all important city information
| required by the frontend dashboard.
|
*/

router.get(
    "/",
    async (
        _req: Request,
        res: Response,
        next: NextFunction
    ) => {
        try {
            const [
                weather,
                traffic,
                intelligence,
                alerts,
                risk,
            ] = await Promise.all([
                getLatestWeather(),

                getLatestTrafficData(),

                generateCityIntelligence(),

                getCityAlerts(),

                generateCityRisk(),
            ]);

            res.status(200).json({
                success: true,

                message:
                    "City Nexus dashboard data retrieved successfully.",

                data: {
                    weather,

                    traffic,

                    intelligence,

                    alerts,

                    risk,

                    generatedAt:
                        new Date().toISOString(),
                },
            });
        } catch (error) {
            next(error);
        }
    }
);

/*
|--------------------------------------------------------------------------
| DASHBOARD HEALTH CHECK
|--------------------------------------------------------------------------
|
| GET /api/dashboard/health
|
*/

router.get(
    "/health",
    (
        _req: Request,
        res: Response
    ) => {
        res.status(200).json({
            success: true,

            service:
                "City Nexus Dashboard Service",

            status:
                "healthy",

            timestamp:
                new Date().toISOString(),
        });
    }
);

export default router;