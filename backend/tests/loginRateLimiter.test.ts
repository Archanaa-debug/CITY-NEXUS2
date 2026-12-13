import assert from "node:assert/strict";
import test from "node:test";

import { LoginRateLimiter } from "../src/services/loginRateLimiter.js";

test("login limiter bounds tracked clients and rejects new clients at capacity", () => {
    const limiter = new LoginRateLimiter(2, 1_000, 2);

    limiter.recordFailure("client-one", "email-one", 0);
    limiter.recordFailure("client-two", "email-two", 0);
    limiter.recordFailure("client-three", "email-three", 0);

    assert.equal(limiter.size, 2);
    assert.equal(limiter.trackedEmailKeys, 2);
    assert.equal(limiter.isLimited("client-three", 1), true);
    assert.equal(limiter.isLimited("client-one", 1), false);
});

test("login limiter expires oldest entries without scanning active entries", () => {
    const limiter = new LoginRateLimiter(3, 1_000, 2);

    limiter.recordFailure("expired-client", "expired-email", 0);
    limiter.recordFailure("active-client", "active-email", 500);

    assert.equal(limiter.isLimited("new-client", 1_000), false);
    assert.equal(limiter.size, 1);

    limiter.recordFailure("new-client", "new-email", 1_000);
    assert.equal(limiter.size, 2);
});

test("login limiter clears only the successful account's failures for that client", () => {
    const limiter = new LoginRateLimiter(10, 1_000, 3);

    limiter.recordFailure("client-one", "email-one", 0);
    limiter.recordFailure("client-one", "email-two", 1);
    assert.equal(limiter.isLimited("client-one", 2), false);

    limiter.clear("client-one", "email-one");
    assert.equal(limiter.isLimited("client-one", 3), false);
    assert.equal(limiter.trackedEmailKeys, 1);

    limiter.recordFailure("client-one", "email-two", 3);
    limiter.recordFailure("client-one", "email-two", 4);
    assert.equal(limiter.isLimited("client-one", 4), true);
    assert.equal(limiter.isLimited("client-two", 4), false);

    limiter.clear("client-one", "email-two");
    assert.equal(limiter.isLimited("client-one", 5), false);
});
