import "dotenv/config";
import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_PASSWORD ??= "test-password";

const { requireAuth, requireRole } =
    await import("../src/middleware/authMiddleware.js");

function createResponse() {
    const response = {
        statusCode: 200,
        body: undefined as unknown,
        status(code: number) {
            response.statusCode = code;
            return response;
        },
        json(value: unknown) {
            response.body = value;
            return response;
        },
    };

    return response;
}

test("rejects requests without a valid authentication token", () => {
    const response = createResponse();
    let nextCalled = false;

    requireAuth(
        { header: () => undefined } as never,
        response as never,
        () => {
            nextCalled = true;
        }
    );

    assert.equal(response.statusCode, 401);
    assert.equal(nextCalled, false);
});

test("rejects citizens from operator-only actions", () => {
    const response = createResponse();
    let nextCalled = false;

    requireRole("operator", "admin")(
        { user: { role: "citizen" } } as never,
        response as never,
        () => {
            nextCalled = true;
        }
    );

    assert.equal(response.statusCode, 403);
    assert.equal(nextCalled, false);
});

test("allows operators to perform operator-only actions", () => {
    const response = createResponse();
    let nextCalled = false;

    requireRole("operator", "admin")(
        { user: { role: "operator" } } as never,
        response as never,
        () => {
            nextCalled = true;
        }
    );

    assert.equal(response.statusCode, 200);
    assert.equal(nextCalled, true);
});
