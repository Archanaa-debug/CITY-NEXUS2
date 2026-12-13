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

export default app;