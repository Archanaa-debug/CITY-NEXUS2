import express, {
    type NextFunction,
    type Request,
    type Response,
} from "express";

import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";

import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import { env } from "./config/env.js";
import { requireAuth } from "./middleware/authMiddleware.js";
import { getDatabaseReadiness } from "./database/database.js";

import weatherRoutes from "./routes/weatherRoutes.js";
import trafficRoutes from "./routes/trafficRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import cityIntelligenceRoutes from "./routes/cityIntelligenceRoutes.js";
import alertRoutes from "./routes/alertRoutes.js";
import simulationRoutes from "./routes/simulationRoutes.js";
import cityRiskRoutes from "./routes/cityRiskRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import incidentRoutes from "./routes/incidentRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import communityReportRoutes from "./routes/communityReportRoutes.js";

const app = express();

/*
|---------------------------------------------------------------------------
| SECURITY
|---------------------------------------------------------------------------
*/

app.use(helmet());

/*
|---------------------------------------------------------------------------
| CORS
|---------------------------------------------------------------------------
*/

app.use(
    cors({
        origin:
            env.nodeEnv === "development"
                ? [
                    env.corsOrigin,
                    "http://localhost:5173",
                    "http://localhost:5174",
                    "http://localhost:5175",
                ]
                : [env.corsOrigin],
        methods: [
            "GET",
            "POST",
            "PUT",
            "PATCH",
            "DELETE",
            "OPTIONS",
        ],
        credentials: true,
    })
);

/*
|---------------------------------------------------------------------------
| REQUEST ID
|---------------------------------------------------------------------------
*/

app.use(
    (
        _req: Request,
        res: Response,
        next: NextFunction
    ) => {
        const requestId = randomUUID();

        res.locals.requestId = requestId;

        res.setHeader(
            "X-Request-ID",
            requestId
        );

        next();
    }
);

/*
|---------------------------------------------------------------------------
| REQUEST PARSING
|---------------------------------------------------------------------------
*/

app.use(
    express.json({
        limit: "1mb",
    })
);

app.use(
    express.urlencoded({
        extended: true,
        limit: "1mb",
    })
);

/*
|---------------------------------------------------------------------------
| REQUEST LOGGING
|---------------------------------------------------------------------------
*/

app.use(morgan("dev"));

/*
|---------------------------------------------------------------------------
| ROOT
|---------------------------------------------------------------------------
*/

app.get(
    "/",
    (
        _req: Request,
        res: Response
    ) => {
        res.status(200).json({
            success: true,
            service: "City Nexus Backend",
            message:
                "City Nexus Urban Intelligence API is running.",
            version: "2.0.0",
        });
    }
);

/*
|---------------------------------------------------------------------------
| SERVER HEALTH
|---------------------------------------------------------------------------
*/

app.get(
    "/health",
    (
        _req: Request,
        res: Response
    ) => {
        res.status(200).json({
            success: true,
            service: "City Nexus Backend",
            status: "healthy",
            environment: env.nodeEnv,
            timestamp: new Date().toISOString(),
        });
    }
);

app.get(
    "/health/ready",
    async (
        _req: Request,
        res: Response
    ) => {
        try {
            const database =
                await getDatabaseReadiness();

            res.status(200).json({
                success: true,
                service: "City Nexus Backend",
                status: "ready",
                dependencies: {
                    database,
                },
                timestamp: new Date().toISOString(),
            });
        } catch (error) {
            console.error(
                "Readiness check failed:",
                error
            );

            res.status(503).json({
                success: false,
                service: "City Nexus Backend",
                status: "not_ready",
                dependencies: {
                    database: {
                        status: "unavailable",
                    },
                },
                timestamp: new Date().toISOString(),
            });
        }
    }
);

/*
|---------------------------------------------------------------------------
| API INFORMATION
|---------------------------------------------------------------------------
*/

app.get(
    "/api",
    (
        _req: Request,
        res: Response
    ) => {
        res.status(200).json({
            success: true,
            name: "City Nexus",
            description:
                "Real-Time Urban Intelligence and Decision Support Platform",
            version: "2.0.0",
            status: "operational",
        });
    }
);

/*
|---------------------------------------------------------------------------
| API HEALTH
|---------------------------------------------------------------------------
*/

app.get(
    "/api/health",
    (
        _req: Request,
        res: Response
    ) => {
        res.status(200).json({
            success: true,
            api: "City Nexus API",
            status: "healthy",
            timestamp: new Date().toISOString(),
        });
    }
);

app.get(
    "/api/health/ready",
    async (
        _req: Request,
        res: Response
    ) => {
        try {
            const database =
                await getDatabaseReadiness();

            res.status(200).json({
                success: true,
                api: "City Nexus API",
                status: "ready",
                dependencies: {
                    database,
                },
                timestamp: new Date().toISOString(),
            });
        } catch (error) {
            console.error(
                "API readiness check failed:",
                error
            );

            res.status(503).json({
                success: false,
                api: "City Nexus API",
                status: "not_ready",
                dependencies: {
                    database: {
                        status: "unavailable",
                    },
                },
                timestamp: new Date().toISOString(),
            });
        }
    }
);

/*
|---------------------------------------------------------------------------
| AUTHENTICATION API
|---------------------------------------------------------------------------
*/

app.use(
    "/api/auth",
    authRoutes
);

/*
|---------------------------------------------------------------------------
| GEOSPATIAL ROAD NETWORK API
|---------------------------------------------------------------------------
| GET /api/geospatial/roads
|
| Reads the existing Coimbatore OpenStreetMap GeoJSON file.
| Does not download or replace the existing road dataset.
|---------------------------------------------------------------------------
*/

app.get(
    "/api/geospatial/roads",
    requireAuth,
    async (
        _req: Request,
        res: Response
    ) => {
        try {
            const roadsFile = resolve(
                process.cwd(),
                "data",
                "geospatial",
                "coimbatore_roads.geojson.gz"
            );

            const roadsContent =
                gunzipSync(await readFile(roadsFile)).toString("utf8");

            const roadsData: unknown =
                JSON.parse(roadsContent);

            if (
                typeof roadsData !== "object" ||
                roadsData === null ||
                !("type" in roadsData) ||
                !("features" in roadsData) ||
                !Array.isArray(
                    (roadsData as {
                        features: unknown[];
                    }).features
                )
            ) {
                throw new Error(
                    "The road dataset is not a valid GeoJSON FeatureCollection."
                );
            }

            const featureCollection =
                roadsData as {
                    type: string;
                    features: unknown[];
                };

            res.status(200).json({
                success: true,
                source: "OpenStreetMap",
                city: "Coimbatore",
                totalRoads:
                    featureCollection.features.length,
                data: featureCollection,
            });
        } catch (error) {
            console.error(
                "Unable to load Coimbatore road network:",
                error
            );

            res.status(500).json({
                success: false,
                message:
                    "Unable to load Coimbatore road network.",
                details:
                    env.nodeEnv === "development" &&
                    error instanceof Error
                        ? error.message
                        : undefined,
            });
        }
    }
);

/*
|---------------------------------------------------------------------------
| WEATHER API
|---------------------------------------------------------------------------
*/

app.use(
    "/api/weather",
    requireAuth,
    weatherRoutes
);

/*
|---------------------------------------------------------------------------
| TRAFFIC API
|---------------------------------------------------------------------------
*/

app.use(
    "/api/traffic",
    requireAuth,
    trafficRoutes
);

/*
|---------------------------------------------------------------------------
| ANALYTICS API
|---------------------------------------------------------------------------
*/

app.use(
    "/api/analytics",
    requireAuth,
    analyticsRoutes
);

/*
|---------------------------------------------------------------------------
| CITY INTELLIGENCE API
|---------------------------------------------------------------------------
*/

app.use(
    "/api/city-intelligence",
    requireAuth,
    cityIntelligenceRoutes
);

/*
|---------------------------------------------------------------------------
| ALERT API
|---------------------------------------------------------------------------
*/

app.use(
    "/api/alerts",
    requireAuth,
    alertRoutes
);

/*
|---------------------------------------------------------------------------
| INCIDENT API
|---------------------------------------------------------------------------
*/

app.use(
    "/api/incidents",
    requireAuth,
    incidentRoutes
);

/*
|---------------------------------------------------------------------------
| COMMUNITY REPORT API (MongoDB)
|---------------------------------------------------------------------------
*/

app.use(
    "/api/community-reports",
    requireAuth,
    communityReportRoutes
);

/*
|---------------------------------------------------------------------------
| BUTTERFLY EFFECT SIMULATION API
|---------------------------------------------------------------------------
*/

app.use(
    "/api/simulate",
    requireAuth,
    simulationRoutes
);

/*
|---------------------------------------------------------------------------
| CITY RISK API
|---------------------------------------------------------------------------
*/

app.use(
    "/api/city-risk",
    requireAuth,
    cityRiskRoutes
);

/*
|---------------------------------------------------------------------------
| DASHBOARD API
|---------------------------------------------------------------------------
*/

app.use(
    "/api/dashboard",
    requireAuth,
    dashboardRoutes
);

/*
|---------------------------------------------------------------------------
| 404 HANDLER
|---------------------------------------------------------------------------
*/

app.use(
    (
        req: Request,
        res: Response
    ) => {
        res.status(404).json({
            success: false,
            message: "API endpoint not found.",
            path: req.originalUrl,
            requestId: res.locals.requestId,
        });
    }
);

/*
|---------------------------------------------------------------------------
| GLOBAL ERROR HANDLER
|---------------------------------------------------------------------------
*/

app.use(
    (
        error: Error,
        _req: Request,
        res: Response,
        _next: NextFunction
    ) => {
        if (
            "type" in error &&
            error.type === "entity.parse.failed"
        ) {
            res.status(400).json({
                success: false,
                message:
                    "Request body contains invalid JSON.",
                requestId: res.locals.requestId,
            });

            return;
        }

        if (
            "type" in error &&
            error.type === "entity.too.large"
        ) {
            res.status(413).json({
                success: false,
                message: "Request body exceeds the allowed size.",
                requestId: res.locals.requestId,
            });
            return;
        }

        console.error(
            "Unhandled server error:",
            error
        );

        res.status(500).json({
            success: false,
            message:
                env.nodeEnv === "development"
                    ? error.message
                    : "Internal server error.",
            requestId: res.locals.requestId,
        });
    }
);

export default app;
