import {
    Router,
    type Request,
    type Response,
    type NextFunction,
} from "express";

import {
    generateCityRisk,
} from "../engine/cityRiskEngine.js";

const router = Router();

/*
|--------------------------------------------------------------------------
| GET CITY RISK ANALYSIS
|--------------------------------------------------------------------------
|
| GET /api/city-risk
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
            const cityRisk =
                await generateCityRisk();

            res.status(200).json({
                success: true,
                message:
                    "City risk analysis generated successfully.",
                data: cityRisk,
            });
        } catch (error) {
            next(error);
        }
    }
);

/*
|--------------------------------------------------------------------------
| CITY RISK SERVICE HEALTH CHECK
|--------------------------------------------------------------------------
|
| GET /api/city-risk/health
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
                "City Nexus City Risk Engine",
            status: "healthy",
            timestamp:
                new Date().toISOString(),
        });
    }
);

export default router;