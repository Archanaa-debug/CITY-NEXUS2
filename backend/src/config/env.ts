import "dotenv/config";

function getEnv(
    name: string,
    defaultValue?: string
): string {
    const value =
        process.env[name] ?? defaultValue;

    if (
        value === undefined ||
        value.trim() === ""
    ) {
        throw new Error(
            `Missing required environment variable: ${name}`
        );
    }

    return value;
}

function getBooleanEnv(
    name: string,
    defaultValue: boolean
): boolean {
    const value = process.env[name];

    if (value === undefined) {
        return defaultValue;
    }

    return value.toLowerCase() === "true";
}

function getPositiveIntegerEnv(
    name: string,
    defaultValue: string
): number {
    const value = Number(getEnv(name, defaultValue));

    if (!Number.isInteger(value) || value <= 0) {
        throw new Error(
            `${name} must be a positive integer.`
        );
    }

    return value;
}

const nodeEnv = getEnv(
    "NODE_ENV",
    "development"
);

const authSecret = getEnv(
    "AUTH_SECRET",
    "city-nexus-development-auth-secret-change-me"
);

const corsOrigin = getEnv(
    "CORS_ORIGIN",
    "http://localhost:5173"
);

const mongoUri = process.env.MONGODB_URI?.trim() || undefined;

if (mongoUri) {
    try {
        const parsedMongoUri = new URL(mongoUri);

        if (
            !["mongodb:", "mongodb+srv:"].includes(parsedMongoUri.protocol) ||
            parsedMongoUri.hostname === ""
        ) {
            throw new Error();
        }
    } catch {
        throw new Error(
            "MONGODB_URI must be a valid mongodb or mongodb+srv connection URL."
        );
    }
}

try {
    const parsedOrigin = new URL(corsOrigin);

    if (![
        "http:",
        "https:",
    ].includes(parsedOrigin.protocol)) {
        throw new Error();
    }
} catch {
    throw new Error(
        "CORS_ORIGIN must be a valid http or https URL."
    );
}

if (nodeEnv === "production" &&
    authSecret === "city-nexus-development-auth-secret-change-me") {
    throw new Error(
        "AUTH_SECRET must be configured with a unique value in production."
    );
}

if (nodeEnv === "production" && authSecret.length < 32) {
    throw new Error(
        "AUTH_SECRET must contain at least 32 characters in production."
    );
}

export const env = {
    nodeEnv,

    port: getPositiveIntegerEnv("PORT", "5000"),

    corsOrigin,

    databaseHost: getEnv(
        "DATABASE_HOST",
        "localhost"
    ),

    databasePort: getPositiveIntegerEnv("DATABASE_PORT", "5432"),

    databaseName: getEnv(
        "DATABASE_NAME",
        "city_nexus"
    ),

    databaseUser: getEnv(
        "DATABASE_USER",
        "postgres"
    ),

    databasePassword: getEnv(
        "DATABASE_PASSWORD"
    ),

    mongoUri,

    authSecret,

    trafficApiUrl:
        process.env.TRAFFIC_API_URL,

    trafficApiKey:
        process.env.TRAFFIC_API_KEY,

    trafficSimulationEnabled: getBooleanEnv(
        "TRAFFIC_SIMULATION_ENABLED",
        process.env.NODE_ENV !== "production"
    ),
} as const;