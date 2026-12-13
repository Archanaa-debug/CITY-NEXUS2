import {
    startDataScheduler,
    stopDataScheduler,
} from "./services/scheduler.js";

import app from "./app.js";
import { env } from "./config/env.js";

import {
    testDatabaseConnection,
    ensureOperationalSchema,
    closeDatabase,
} from "./database/database.js";

import {
    connectMongo,
    disconnectMongo,
} from "./database/mongo.js";

import { ensureAuthSchema } from "./services/authService.js";


async function startServer(): Promise<void> {
    try {
        /*
        |--------------------------------------------------------------------------
        | Test PostgreSQL + PostGIS
        |--------------------------------------------------------------------------
        */

        await testDatabaseConnection();

        await ensureOperationalSchema();

        await ensureAuthSchema();


        /*
        |--------------------------------------------------------------------------
        | Connect MongoDB
        |--------------------------------------------------------------------------
        */

        if (env.mongoUri) {
            try {
                await connectMongo(env.mongoUri);
            } catch (error) {
                console.error(
                    "MongoDB connection unavailable; community report services will be unavailable.",
                    error instanceof Error
                        ? {
                            name: error.name,
                            message: error.message,
                        }
                        : error
                );
            }
        } else {
            console.warn(
                "MONGODB_URI is not configured; community report services will be unavailable."
            );
        }


        /*
        |--------------------------------------------------------------------------
        | Start Data Scheduler
        |--------------------------------------------------------------------------
        */

        await startDataScheduler();


        /*
        |--------------------------------------------------------------------------
        | Start Express Server
        |--------------------------------------------------------------------------
        */

        const server = app.listen(
            env.port,
            () => {
                console.log("");

                console.log(
                    "=========================================="
                );

                console.log(
                    "🏙️  CITY NEXUS BACKEND"
                );

                console.log(
                    "=========================================="
                );

                console.log(
                    `🚀 Server: http://localhost:${env.port}`
                );

                console.log(
                    `❤️  Health: http://localhost:${env.port}/health`
                );

                console.log(
                    `🔌 API: http://localhost:${env.port}/api`
                );

                console.log(
                    `🌍 Environment: ${env.nodeEnv}`
                );

                console.log(
                    "=========================================="
                );

                console.log("");
            }
        );


        /*
        |--------------------------------------------------------------------------
        | Graceful Shutdown
        |--------------------------------------------------------------------------
        */

        const shutdown = (
            signal: string
        ): void => {
            if (shuttingDown) {
                return;
            }

            shuttingDown = true;

            console.log("");

            console.log(
                `${signal} received.`
            );

            console.log(
                "Shutting down City Nexus..."
            );


            /*
            |--------------------------------------------------------------------------
            | Stop Data Scheduler
            |--------------------------------------------------------------------------
            */

            stopDataScheduler();

            const shutdownTimeout = setTimeout(
                () => {
                    console.error(
                        "Forced shutdown after timeout."
                    );

                    process.exit(1);
                },
                10_000
            );

            shutdownTimeout.unref();


            /*
            |--------------------------------------------------------------------------
            | Close Express Server
            |--------------------------------------------------------------------------
            */

            server.close(
                async () => {
                    clearTimeout(shutdownTimeout);

                    const closeResults = await Promise.allSettled([
                        closeDatabase(),
                        disconnectMongo(),
                    ]);

                    for (const result of closeResults) {
                        if (result.status === "rejected") {
                            console.error(
                                "Unable to close a database connection cleanly:",
                                result.reason
                            );
                        }
                    }

                    console.log(
                        "City Nexus stopped successfully."
                    );

                    process.exit(
                        closeResults.some(
                            (result) => result.status === "rejected"
                        )
                            ? 1
                            : 0
                    );
                }
            );
        };

        let shuttingDown = false;


        process.on(
            "SIGINT",
            () => shutdown("SIGINT")
        );

        process.on(
            "SIGTERM",
            () => shutdown("SIGTERM")
        );


    } catch (error) {
        console.error("");

        console.error(
            "❌ Failed to start City Nexus."
        );

        if (
            error instanceof Error &&
            "code" in error &&
            error.code === "28P01"
        ) {
            console.error(
                "PostgreSQL authentication failed. Check DATABASE_USER and DATABASE_PASSWORD in backend/.env."
            );
        }

        console.error(error);


        /*
        |--------------------------------------------------------------------------
        | Stop Scheduler if Startup Fails
        |--------------------------------------------------------------------------
        */

        stopDataScheduler();

        const closeResults = await Promise.allSettled([
            closeDatabase(),
            disconnectMongo(),
        ]);

        for (const result of closeResults) {
            if (result.status === "rejected") {
                console.error(
                    "Unable to close a database connection cleanly:",
                    result.reason
                );
            }
        }

        process.exit(1);
    }
}


startServer();