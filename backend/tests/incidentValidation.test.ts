import assert from "node:assert/strict";
import test from "node:test";

import {
    isValidIncidentId,
    parseIncidentCoordinates,
} from "../src/services/incidentValidation.js";

test("incident coordinates allow a completely locationless incident", () => {
    assert.deepEqual(parseIncidentCoordinates(undefined, undefined), {
        hasLocation: false,
        latitude: null,
        longitude: null,
    });
    assert.deepEqual(parseIncidentCoordinates("", ""), {
        hasLocation: false,
        latitude: null,
        longitude: null,
    });
});

test("incident coordinates require numeric values in geographic ranges as a pair", () => {
    assert.deepEqual(parseIncidentCoordinates("11.0168", "76.9558"), {
        hasLocation: true,
        latitude: 11.0168,
        longitude: 76.9558,
    });
    for (const coordinates of [
        ["north", "76.9558"],
        [11, undefined],
        ["", 76.9558],
        [91, 76.9558],
        [11, 181],
        ["0x10", "76.9558"],
    ]) {
        assert.equal(
            parseIncidentCoordinates(coordinates[0], coordinates[1]),
            undefined
        );
    }
});

test("incident IDs must use the PostgreSQL UUID format", () => {
    assert.equal(
        isValidIncidentId("123e4567-e89b-12d3-a456-426614174000"),
        true
    );
    assert.equal(isValidIncidentId("not-a-uuid"), false);
});
