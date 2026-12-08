import {
    Router,
    type Request,
    type Response,
    type NextFunction,
} from "express";

import {
    getCityAlerts,
} from "../services/alerts/alertService.js";

const router = Router();

/*
|--------------------------------------------------------------------------
| GET CITY ALERTS
|--------------------------------------------------------------------------
|
| GET /api/alerts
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
            const alerts =
                await getCityAlerts();

            res.status(200).json({
                success: true,
                message:
                    "City alerts retrieved successfully.",
                count:
                    alerts.length,
                data:
                    alerts,
            });
        } catch (error) {
            next(error);
        }
    }
);

/*
|--------------------------------------------------------------------------
| ALERT SERVICE HEALTH CHECK
|--------------------------------------------------------------------------
|
| GET /api/alerts/health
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
                "City Nexus Alert Service",
            status:
                "healthy",
            timestamp:
                new Date().toISOString(),
        });
    }
);

export default router;