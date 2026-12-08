import {
    Router,
    type Request,
    type Response,
    type NextFunction,
} from "express";

import {
    generateTrafficPrediction,
} from "../analytics/trafficPredictionEngine.js";

const router = Router();


/*
|--------------------------------------------------------------------------
| GET TRAFFIC PREDICTION
|--------------------------------------------------------------------------
|
| GET /api/analytics/traffic-prediction
|
| Generates a prediction for the next 30 minutes
| based on recent traffic observations.
|
*/

router.get(
    "/traffic-prediction",
    async (
        _req: Request,
        res: Response,
        next: NextFunction
    ) => {
        try {

            const predictions =
                await generateTrafficPrediction();


            /*
            |--------------------------------------------------------------------------
            | SUMMARY
            |--------------------------------------------------------------------------
            */

            const highRiskCount =
                predictions.filter(
                    (prediction) =>
                        prediction.riskLevel === "high"
                ).length;


            const mediumRiskCount =
                predictions.filter(
                    (prediction) =>
                        prediction.riskLevel === "medium"
                ).length;


            const lowRiskCount =
                predictions.filter(
                    (prediction) =>
                        prediction.riskLevel === "low"
                ).length;


            const predictedSpeeds =
                predictions
                    .map(
                        (prediction) =>
                            prediction.predictedAverageSpeed
                    )
                    .filter(
                        (speed): speed is number =>
                            speed !== null
                    );


            const averagePredictedSpeed =
                predictedSpeeds.length > 0
                    ? Number(
                        (
                            predictedSpeeds.reduce(
                                (total, speed) =>
                                    total + speed,
                                0
                            ) /
                            predictedSpeeds.length
                        ).toFixed(2)
                    )
                    : null;


            const predictionConfidence =
                predictions.length > 0
                    ? Number(
                        (
                            predictions.reduce(
                                (total, prediction) =>
                                    total + prediction.confidence,
                                0
                            ) /
                            predictions.length
                        ).toFixed(2)
                    )
                    : null;


            /*
            |--------------------------------------------------------------------------
            | RESPONSE
            |--------------------------------------------------------------------------
            */

            res.status(200).json({

                success: true,

                message:
                    "Traffic prediction generated successfully.",

                data: {

                    predictionWindow:
                        "Next 30 minutes",

                    totalRegions:
                        predictions.length,

                    averagePredictedSpeed,

                    predictionConfidence,

                    summary: {

                        highRisk:
                            highRiskCount,

                        mediumRisk:
                            mediumRiskCount,

                        lowRisk:
                            lowRiskCount,

                    },

                    predictions,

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
| ANALYTICS HEALTH CHECK
|--------------------------------------------------------------------------
|
| GET /api/analytics/health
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
                "City Nexus Analytics Service",

            status:
                "healthy",

            timestamp:
                new Date().toISOString(),

        });

    }
);


export default router;