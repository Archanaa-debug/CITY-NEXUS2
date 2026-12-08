import {
    Router,
    type Request,
    type Response,
} from "express";

import {
    generateCityIntelligence,
} from "../engine/cityIntelligenceEngine.js";

const router = Router();

/*
|--------------------------------------------------------------------------
| GET CITY INTELLIGENCE
|--------------------------------------------------------------------------
|
| GET /api/city-intelligence
|
*/

router.get(
    "/",
    async (
        _req: Request,
        res: Response
    ) => {
        try {
            const intelligence =
                await generateCityIntelligence();

            res.status(200).json({
                success: true,
                message:
                    "City intelligence generated successfully.",
                data: intelligence,
            });
        } catch (error) {
            console.error(
                "CITY INTELLIGENCE ERROR:"
            );

            console.error(error);

            const errorMessage =
                error instanceof Error
                    ? error.message
                    : String(error);

            res.status(500).json({
                success: false,
                message:
                    "Failed to generate city intelligence.",
                error: errorMessage,
            });
        }
    }
);

/*
|--------------------------------------------------------------------------
| CITY INTELLIGENCE HEALTH CHECK
|--------------------------------------------------------------------------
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
                "City Nexus Intelligence Engine",
            status: "healthy",
            timestamp:
                new Date().toISOString(),
        });
    }
);

export default router;