import {
    Router,
    type Request,
    type Response,
    type NextFunction,
} from "express";

import {
    runSimulation,
} from "../simulator/butterflySimulator.js";

import {
    type SimulationScenario,
    type SimulationIntensity,
} from "../types/simulation.js";

const router = Router();

/*
|--------------------------------------------------------------------------
| AVAILABLE SIMULATION SCENARIOS
|--------------------------------------------------------------------------
*/

const validScenarios: SimulationScenario[] = [
    "heavy_rain",
    "road_closure",
    "large_event",
    "heat_wave",
];

/*
|--------------------------------------------------------------------------
| AVAILABLE SIMULATION INTENSITIES
|--------------------------------------------------------------------------
*/

const validIntensities: SimulationIntensity[] = [
    "low",
    "medium",
    "high",
];

/*
|--------------------------------------------------------------------------
| RUN BUTTERFLY EFFECT SIMULATION
|--------------------------------------------------------------------------
|
| POST /api/simulate
|
| Example Body:
|
| {
|     "scenario": "heavy_rain",
|     "intensity": "high"
| }
|
*/

router.post(
    "/",
    (
        req: Request,
        res: Response,
        next: NextFunction
    ) => {
        try {
            const {
                scenario,
                intensity,
                sourceIncident,
            } = req.body;

            /*
            |--------------------------------------------------------------------------
            | VALIDATE SCENARIO
            |--------------------------------------------------------------------------
            */

            if (
                !scenario ||
                !validScenarios.includes(
                    scenario as SimulationScenario
                )
            ) {
                res.status(400).json({
                    success: false,
                    message:
                        "Invalid or missing simulation scenario.",
                    availableScenarios:
                        validScenarios,
                });

                return;
            }

            /*
            |--------------------------------------------------------------------------
            | VALIDATE INTENSITY
            |--------------------------------------------------------------------------
            */

            if (
                intensity !== undefined &&
                !validIntensities.includes(
                    intensity as SimulationIntensity
                )
            ) {
                res.status(400).json({
                    success: false,
                    message:
                        "Invalid simulation intensity.",
                    availableIntensities:
                        validIntensities,
                });

                return;
            }

            /*
            |--------------------------------------------------------------------------
            | RUN SIMULATION
            |--------------------------------------------------------------------------
            */

            const simulation =
                runSimulation(
                    scenario as SimulationScenario,
                    intensity as SimulationIntensity | undefined,
                    sourceIncident
                );

            /*
            |--------------------------------------------------------------------------
            | RESPONSE
            |--------------------------------------------------------------------------
            */

            res.status(200).json({
                success: true,
                message:
                    "Simulation completed successfully.",
                data:
                    simulation,
            });
        } catch (error) {
            next(error);
        }
    }
);

/*
|--------------------------------------------------------------------------
| GET AVAILABLE SIMULATION OPTIONS
|--------------------------------------------------------------------------
|
| GET /api/simulate/scenarios
|
*/

router.get(
    "/scenarios",
    (
        _req: Request,
        res: Response
    ) => {
        res.status(200).json({
            success: true,
            scenarios: [
                {
                    id: "heavy_rain",
                    name: "Heavy Rain",
                },
                {
                    id: "road_closure",
                    name: "Road Closure",
                },
                {
                    id: "large_event",
                    name: "Large Event",
                },
                {
                    id: "heat_wave",
                    name: "Heat Wave",
                },
            ],
            intensities:
                validIntensities,
        });
    }
);

/*
|--------------------------------------------------------------------------
| SIMULATION SERVICE HEALTH CHECK
|--------------------------------------------------------------------------
|
| GET /api/simulate/health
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
                "City Nexus Butterfly Effect Simulator",
            status: "healthy",
            timestamp:
                new Date().toISOString(),
        });
    }
);

export default router;