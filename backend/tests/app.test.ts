import "dotenv/config";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { Writable } from "node:stream";
import test from "node:test";
import express from "express";
import morgan from "morgan";
import { gzipSync } from "node:zlib";

process.env.DATABASE_PASSWORD ??= "test-password";

const { default: app } = await import("../src/app.js");

const server = app.listen(0);
const address = server.address();

if (!address || typeof address === "string") {
    throw new Error("Unable to start test server.");
}

const baseUrl = `http://127.0.0.1:${address.port}`;

function createToken(role: string): string {
    const payload = Buffer.from(JSON.stringify({
        id: randomUUID(),
        email: `${role}@example.test`,
        fullName: "Test User",
        role,
        exp: Math.floor(Date.now() / 1000) + 60 * 60,
    })).toString("base64url");
    const secret = process.env.AUTH_SECRET ??
        "city-nexus-development-auth-secret-change-me";
    const signature = createHmac("sha256", secret)
        .update(payload)
        .digest("base64url");
    return `${payload}.${signature}`;
}

test.after(() => {
    server.close();
});

test("health endpoint returns a request correlation ID", async () => {
    const response = await fetch(`${baseUrl}/health`);
    const body = await response.json() as {
        success: boolean;
        status: string;
    };

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.status, "healthy");
    assert.match(response.headers.get("x-request-id") ?? "", /^[0-9a-f-]{36}$/);
});

test("unknown endpoints return the standard JSON error contract", async () => {
    const response = await fetch(`${baseUrl}/does-not-exist`);
    const body = await response.json() as {
        success: boolean;
        message: string;
        path: string;
    };

    assert.equal(response.status, 404);
    assert.equal(body.success, false);
    assert.equal(body.message, "API endpoint not found.");
    assert.equal(body.path, "/does-not-exist");
});

test("malformed JSON returns a client error with a request ID", async () => {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: "{",
    });
    const body = await response.json() as {
        success: boolean;
        message: string;
        requestId: string;
    };

    assert.equal(response.status, 400);
    assert.equal(body.success, false);
    assert.equal(body.message, "Request body contains invalid JSON.");
    assert.equal(body.requestId, response.headers.get("x-request-id"));
});

test("oversized JSON requests return 413 with a request ID", async () => {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: "x".repeat(1_100_000) }),
    });
    const body = await response.json() as {
        success: boolean;
        message: string;
        requestId: string;
    };

    assert.equal(response.status, 413);
    assert.equal(body.success, false);
    assert.equal(body.message, "Request body exceeds the allowed size.");
    assert.equal(body.requestId, response.headers.get("x-request-id"));
});

test("compressed JSON request bodies are parsed before authentication", async () => {
    const response = await fetch(`${baseUrl}/api/community-reports`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Content-Encoding": "gzip",
        },
        body: new Uint8Array(gzipSync(Buffer.from(JSON.stringify({
            title: "Compressed request parsing check",
        })))),
    });

    assert.equal(response.status, 401);
});

test("Morgan escapes control characters and quotes in log fields", async () => {
    const loggedLines: string[] = [];
    const logStream = new Writable({
        write(chunk, _encoding, callback) {
            loggedLines.push(chunk.toString());
            callback();
        },
    });
    const loggingApp = express();

    morgan.token("assessment-test-field", () => "line\u2028\"quoted");
    loggingApp.use(
        morgan(":assessment-test-field", {
            stream: logStream,
        })
    );
    loggingApp.get("/", (_req, res) => {
        res.sendStatus(204);
    });

    const loggingServer = loggingApp.listen(0);

    try {
        const address = loggingServer.address();
        assert.ok(address && typeof address !== "string");

        const response = await fetch(`http://127.0.0.1:${address.port}/`);
        assert.equal(response.status, 204);

        const logLine = loggedLines.join("");
        assert.ok(logLine.includes("\\u2028"));
        assert.ok(logLine.includes("\\\""));
        assert.equal(logLine.includes("\u2028"), false);
    } finally {
        await new Promise<void>((resolve, reject) => {
            loggingServer.close((error) => {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            });
        });
        logStream.end();
    }
});

test("community report API requires authentication", async () => {
    const response = await fetch(`${baseUrl}/api/community-reports/mine`);
    const body = await response.json() as {
        success: boolean;
        message: string;
    };

    assert.equal(response.status, 401);
    assert.equal(body.success, false);
    assert.equal(body.message, "Authentication required.");
});

test("malformed JWT signatures return 401 rather than an internal error", async () => {
    const payload = Buffer.from(JSON.stringify({
        id: randomUUID(),
        email: "malformed-token@example.test",
        fullName: "Malformed Token",
        role: "citizen",
        exp: Math.floor(Date.now() / 1000) + 60 * 60,
    })).toString("base64url");
    const malformedTokens = [
        `${payload}.${"é".repeat(43)}`,
        `${payload}.${"a".repeat(43)}.extra`,
    ];

    for (const token of malformedTokens) {
        const response = await fetch(`${baseUrl}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert.equal(response.status, 401);
    }
});

test("authentication routes reject non-object request bodies", async () => {
    for (const endpoint of ["login", "register"]) {
        const response = await fetch(`${baseUrl}/api/auth/${endpoint}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "null",
        });
        assert.equal(response.status, 400);
    }
});

test("login attempts with different emails share the bounded client limit", async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
        const response = await fetch(`${baseUrl}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: `invalid-email-${attempt}`,
                password: "incorrect",
            }),
        });
        assert.equal(response.status, 401);
    }

    const limitedResponse = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            email: "another-invalid-email",
            password: "incorrect",
        }),
    });

    assert.equal(limitedResponse.status, 429);
    assert.equal(limitedResponse.headers.get("retry-after"), "900");
});

test("incident creation rejects malformed or partial coordinate pairs", async () => {
    const token = createToken("citizen");
    const invalidCoordinates = [
        { latitude: "north", longitude: 76.9558 },
        { latitude: 11.0168, longitude: "east" },
        { latitude: 91, longitude: 76.9558 },
        { latitude: 11.0168, longitude: 181 },
        { latitude: 11.0168 },
        { longitude: 76.9558 },
    ];

    for (const coordinates of invalidCoordinates) {
        const response = await fetch(`${baseUrl}/api/incidents`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                type: "road_damage",
                title: "Coordinate validation test",
                description: "This request must not reach PostgreSQL.",
                ...coordinates,
            }),
        });
        assert.equal(response.status, 400);
    }
});

test("incident status endpoints reject malformed UUIDs as client errors", async () => {
    const token = createToken("operator");
    const headers = { Authorization: `Bearer ${token}` };

    const historyResponse = await fetch(
        `${baseUrl}/api/incidents/not-a-uuid/history`,
        { headers }
    );
    const statusResponse = await fetch(
        `${baseUrl}/api/incidents/not-a-uuid/status`,
        {
            method: "PATCH",
            headers: {
                ...headers,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ status: "investigating" }),
        }
    );

    assert.equal(historyResponse.status, 400);
    assert.equal(statusResponse.status, 400);
});

test("incident endpoints reject non-object request bodies", async () => {
    const citizenToken = createToken("citizen");
    const operatorToken = createToken("operator");

    const createResponse = await fetch(`${baseUrl}/api/incidents`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${citizenToken}`,
            "Content-Type": "application/json",
        },
        body: "null",
    });
    const statusResponse = await fetch(
        `${baseUrl}/api/incidents/123e4567-e89b-12d3-a456-426614174000/status`,
        {
            method: "PATCH",
            headers: {
                Authorization: `Bearer ${operatorToken}`,
                "Content-Type": "application/json",
            },
            body: "null",
        }
    );

    assert.equal(createResponse.status, 400);
    assert.equal(statusResponse.status, 400);
});
