import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_PASSWORD ??= "test-password";

const { default: app } = await import("../src/app.js");

const server = app.listen(0);
const address = server.address();

if (!address || typeof address === "string") {
    throw new Error("Unable to start test server.");
}

const baseUrl = `http://127.0.0.1:${address.port}`;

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
