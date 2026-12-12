import "dotenv/config";
import assert from "node:assert/strict";
import test from "node:test";

import { runSimulation } from "../src/simulator/butterflySimulator.js";

process.env.DATABASE_PASSWORD ??= "test-password";

const { analyzeCityConditions } =
    await import("../src/engine/cityIntelligenceEngine.js");

test("runs every supported scenario with a consequence path", () => {
    const scenarios = [
        "heavy_rain",
        "road_closure",
        "large_event",
        "heat_wave",
    ] as const;

    for (const scenario of scenarios) {
        const result = runSimulation(scenario, "medium");

        assert.equal(result.scenario, scenario);
        assert.equal(result.intensity, "medium");
        assert.ok(result.effects.length >= 2);
        assert.ok((result.futureConsequences?.length ?? 0) >= 4);
        assert.ok((result.impactMetrics?.length ?? 0) >= 4);
        assert.ok((result.responseRecommendations?.length ?? 0) >= 2);
    }
});

test("preserves incident context in an automatic simulation", () => {
    const result = runSimulation(
        "heavy_rain",
        "high",
        {
            code: "flooded_traffic_corridor",
            title: "Waterlogging near Avinashi Road",
            description: "Road capacity is reduced.",
            severity: "high",
        }
    );

    assert.equal(result.sourceIncident?.code, "flooded_traffic_corridor");
    assert.match(result.futureConsequences?.[0] ?? "", /15 min/);
    assert.match(result.responseRecommendations?.[0] ?? "", /drains|route/i);
});

test("scales high-intensity impact metrics above low intensity", () => {
    const low = runSimulation("road_closure", "low");
    const high = runSimulation("road_closure", "high");

    const lowDelay = Number.parseInt(
        low.impactMetrics?.find((metric) => metric.label === "Travel delay")?.value ?? "0",
        10
    );
    const highDelay = Number.parseInt(
        high.impactMetrics?.find((metric) => metric.label === "Travel delay")?.value ?? "0",
        10
    );

    assert.ok(highDelay > lowDelay);
});

test("detects combined city conditions with stable incident codes", () => {
    const insights = analyzeCityConditions(
        {
            temperature: 38,
            humidity: 90,
            rainfall: 32,
            condition: "rain",
            observedAt: new Date(),
        },
        {
            totalObservations: 12,
            averageSpeed: 14,
            averageCongestion: 3,
            totalVehicles: 650,
        }
    );

    const codes = insights.map((insight) => insight.code);

    assert.ok(codes.includes("flooded_traffic_corridor"));
    assert.ok(codes.includes("heat_health_stress"));
    assert.ok(codes.includes("mobility_disruption"));
    assert.ok(codes.includes("transport_pressure"));
});
