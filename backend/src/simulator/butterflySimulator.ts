import {
    type SimulationEffect,
    type SimulationIntensity,
    type SimulationIncident,
    type SimulationMetric,
    type SimulationResult,
    type SimulationScenario,
} from "../types/simulation.js";

/*
|--------------------------------------------------------------------------
| BUTTERFLY EFFECT SIMULATOR
|--------------------------------------------------------------------------
|
| Simulates how one urban event creates cascading effects
| across multiple city systems.
|
*/

/*
|--------------------------------------------------------------------------
| HELPER: GET INTENSITY
|--------------------------------------------------------------------------
*/

function getIntensity(
    intensity?: SimulationIntensity
): SimulationIntensity {
    return intensity ?? "medium";
}

function getFutureConsequences(
    scenario: SimulationScenario,
    intensity: SimulationIntensity
): string[] {
    const intensityLabel =
        intensity === "high" ? "strong" : intensity;

    const consequences: Record<SimulationScenario, string[]> = {
        heavy_rain: [
            `[15 min] ${intensityLabel} rainfall pressure can begin reducing road capacity.`,
            "[1 hour] Reduced capacity can delay public transport and emergency movement.",
            "[6 hours] Longer journeys can increase fuel demand and pressure on alternate corridors.",
        ],
        road_closure: [
            `[15 min] A ${intensityLabel} closure redirects demand to nearby roads.`,
            "[1 hour] Diversions can increase congestion, travel time, and bus delays.",
            "[6 hours] Persistent disruption can slow emergency response and affect local commerce.",
        ],
        large_event: [
            `[15 min] ${intensityLabel} demand can begin filling nearby roads and parking.`,
            "[1 hour] Crowding can increase public transport demand and emergency monitoring needs.",
            "[6 hours] Extended pressure can change travel patterns across the wider city network.",
        ],
        heat_wave: [
            `[15 min] ${intensityLabel} heat can begin raising cooling and water demand.`,
            "[1 hour] Higher demand can place pressure on energy and water supply systems.",
            "[6 hours] Prolonged exposure can increase public-health and emergency-service workload.",
        ],
    };

    consequences[scenario].push(
        "City operations can use the Digital Twin to monitor the affected systems and adapt response plans."
    );

    return consequences[scenario];
}

function getImpactMetrics(
    scenario: SimulationScenario,
    intensity: SimulationIntensity
): SimulationMetric[] {
    const multiplier =
        intensity === "high" ? 1.5 : intensity === "low" ? 0.6 : 1;

    const metrics: Record<SimulationScenario, SimulationMetric[]> = {
        heavy_rain: [
            { label: "Road capacity", value: `${Math.round(25 * multiplier)}%`, detail: "potential reduction" },
            { label: "Travel delay", value: `${Math.round(35 * multiplier)} min`, detail: "average corridor delay" },
            { label: "Response pressure", value: `${Math.round(60 * multiplier)}%`, detail: "route disruption exposure" },
        ],
        road_closure: [
            { label: "Traffic diversion", value: `${Math.round(40 * multiplier)}%`, detail: "nearby route pressure" },
            { label: "Travel delay", value: `${Math.round(28 * multiplier)} min`, detail: "average additional time" },
            { label: "Emergency access", value: `${Math.round(55 * multiplier)}%`, detail: "route recalculation pressure" },
        ],
        large_event: [
            { label: "Traffic demand", value: `+${Math.round(30 * multiplier)}%`, detail: "near-event demand" },
            { label: "Parking pressure", value: `${Math.round(70 * multiplier)}%`, detail: "capacity pressure" },
            { label: "Transit demand", value: `+${Math.round(25 * multiplier)}%`, detail: "expected passenger load" },
        ],
        heat_wave: [
            { label: "Energy demand", value: `+${Math.round(22 * multiplier)}%`, detail: "cooling demand" },
            { label: "Water demand", value: `+${Math.round(18 * multiplier)}%`, detail: "estimated pressure" },
            { label: "Health pressure", value: `${Math.round(45 * multiplier)}%`, detail: "vulnerability exposure" },
        ],
    };

    return [
        ...metrics[scenario],
        {
            label: "Model confidence",
            value: "78%",
            detail: "rule-based estimate",
        },
    ];
}

    function getResponseRecommendations(
        scenario: SimulationScenario
    ): string[] {
        const recommendations: Record<SimulationScenario, string[]> = {
            heavy_rain: [
                "Inspect low-lying drains and issue route advisories.",
                "Keep emergency corridors clear and stage water-response teams.",
            ],
            road_closure: [
                "Publish diversion routes and retime signals on alternate corridors.",
                "Notify public transport and emergency services before peak spillover.",
            ],
            large_event: [
                "Stage traffic marshals and reserve emergency access lanes.",
                "Coordinate additional public transport capacity and parking guidance.",
            ],
            heat_wave: [
                "Open cooling and hydration support for vulnerable residents.",
                "Monitor energy and water demand and issue heat-safety guidance.",
            ],
        };

        return recommendations[scenario];
    }
/*
|--------------------------------------------------------------------------
| HEAVY RAIN SIMULATION
|--------------------------------------------------------------------------
*/

function simulateHeavyRain(
    intensity: SimulationIntensity
): SimulationResult {
    let effects: SimulationEffect[];

    switch (intensity) {
        case "low":
            effects = [
                {
                    system: "Road Network",
                    impact:
                        "Minor wet-road conditions may occur.",
                    severity: "low",
                    change:
                        "Road accessibility remains mostly normal.",
                },
                {
                    system: "Traffic",
                    impact:
                        "Vehicles may move slightly slower.",
                    severity: "low",
                    change:
                        "Average traffic speed may decrease by 5-10%.",
                },
            ];
            break;

        case "high":
            effects = [
                {
                    system: "Road Network",
                    impact:
                        "Severe waterlogging may affect major roads.",
                    severity: "high",
                    change:
                        "Several roads may become partially inaccessible.",
                },
                {
                    system: "Traffic",
                    impact:
                        "Vehicle movement may slow significantly.",
                    severity: "high",
                    change:
                        "Average traffic speed may decrease by 30-50%.",
                },
                {
                    system: "Public Transport",
                    impact:
                        "Bus routes may face major delays or diversions.",
                    severity: "high",
                    change:
                        "Travel time may increase significantly.",
                },
                {
                    system: "Emergency Services",
                    impact:
                        "Emergency routes may be disrupted.",
                    severity: "high",
                    change:
                        "Emergency response time may increase.",
                },
            ];
            break;

        case "medium":
        default:
            effects = [
                {
                    system: "Road Network",
                    impact:
                        "Waterlogging may occur on low-lying roads.",
                    severity: "medium",
                    change:
                        "Road accessibility may decrease.",
                },
                {
                    system: "Traffic",
                    impact:
                        "Vehicle movement slows because of wet roads.",
                    severity: "medium",
                    change:
                        "Average traffic speed may decrease by 15-25%.",
                },
                {
                    system: "Public Transport",
                    impact:
                        "Public transport schedules may be delayed.",
                    severity: "medium",
                    change:
                        "Travel time may increase.",
                },
            ];
    }

    return {
        scenario: "heavy_rain",
        intensity,
        title: "Heavy Rain Impact Simulation",
        description:
            `Simulates the cascading impact of ${intensity} intensity rainfall across city systems.`,
        effects,
        generatedAt:
            new Date().toISOString(),
    };
}

/*
|--------------------------------------------------------------------------
| ROAD CLOSURE SIMULATION
|--------------------------------------------------------------------------
*/

function simulateRoadClosure(
    intensity: SimulationIntensity
): SimulationResult {
    let effects: SimulationEffect[];

    switch (intensity) {
        case "low":
            effects = [
                {
                    system: "Traffic",
                    impact:
                        "A minor route is temporarily closed.",
                    severity: "low",
                    change:
                        "Traffic is redirected to nearby roads.",
                },
                {
                    system: "Travel Time",
                    impact:
                        "Drivers may take short alternate routes.",
                    severity: "low",
                    change:
                        "Travel time may increase slightly.",
                },
            ];
            break;

        case "high":
            effects = [
                {
                    system: "Traffic",
                    impact:
                        "A major road closure forces large-scale rerouting.",
                    severity: "high",
                    change:
                        "Congestion may increase significantly on alternate routes.",
                },
                {
                    system: "Travel Time",
                    impact:
                        "Drivers must use longer alternate routes.",
                    severity: "high",
                    change:
                        "Average travel time may increase significantly.",
                },
                {
                    system: "Public Transport",
                    impact:
                        "Multiple bus routes may require diversion.",
                    severity: "high",
                    change:
                        "Public transport schedules may face major delays.",
                },
                {
                    system: "Emergency Services",
                    impact:
                        "Emergency routes may need to be recalculated.",
                    severity: "high",
                    change:
                        "Response times may be affected.",
                },
            ];
            break;

        case "medium":
        default:
            effects = [
                {
                    system: "Traffic",
                    impact:
                        "Vehicles are redirected to nearby roads.",
                    severity: "medium",
                    change:
                        "Congestion may increase on alternate routes.",
                },
                {
                    system: "Travel Time",
                    impact:
                        "Drivers may need to take longer routes.",
                    severity: "medium",
                    change:
                        "Average travel time may increase.",
                },
                {
                    system: "Public Transport",
                    impact:
                        "Bus routes may require diversion.",
                    severity: "medium",
                    change:
                        "Arrival times may be delayed.",
                },
            ];
    }

    return {
        scenario: "road_closure",
        intensity,
        title: "Road Closure Impact Simulation",
        description:
            `Simulates the cascading impact of a ${intensity} intensity road closure.`,
        effects,
        generatedAt:
            new Date().toISOString(),
    };
}

/*
|--------------------------------------------------------------------------
| LARGE EVENT SIMULATION
|--------------------------------------------------------------------------
*/

function simulateLargeEvent(
    intensity: SimulationIntensity
): SimulationResult {
    let effects: SimulationEffect[];

    switch (intensity) {
        case "low":
            effects = [
                {
                    system: "Traffic",
                    impact:
                        "A small increase in vehicle movement is expected.",
                    severity: "low",
                    change:
                        "Minor congestion may occur near the event.",
                },
                {
                    system: "Parking",
                    impact:
                        "Parking demand increases slightly.",
                    severity: "low",
                    change:
                        "Some nearby parking spaces may fill faster.",
                },
            ];
            break;

        case "high":
            effects = [
                {
                    system: "Traffic",
                    impact:
                        "Large visitor volumes may cause severe congestion.",
                    severity: "high",
                    change:
                        "Traffic near the event location may increase significantly.",
                },
                {
                    system: "Parking",
                    impact:
                        "Parking demand may exceed available capacity.",
                    severity: "high",
                    change:
                        "Parking availability may become critically low.",
                },
                {
                    system: "Public Transport",
                    impact:
                        "Passenger demand may increase significantly.",
                    severity: "high",
                    change:
                        "Additional transport capacity may be required.",
                },
                {
                    system: "Emergency Services",
                    impact:
                        "Large crowds require increased monitoring.",
                    severity: "high",
                    change:
                        "Emergency resources may need to be positioned nearby.",
                },
            ];
            break;

        case "medium":
        default:
            effects = [
                {
                    system: "Traffic",
                    impact:
                        "Visitor traffic may increase around the event area.",
                    severity: "medium",
                    change:
                        "Moderate congestion may occur.",
                },
                {
                    system: "Parking",
                    impact:
                        "Parking demand increases.",
                    severity: "medium",
                    change:
                        "Available parking spaces may decrease.",
                },
                {
                    system: "Public Transport",
                    impact:
                        "Passenger demand increases.",
                    severity: "medium",
                    change:
                        "Additional capacity may be required.",
                },
            ];
    }

    return {
        scenario: "large_event",
        intensity,
        title: "Large Event Impact Simulation",
        description:
            `Simulates the cascading impact of a ${intensity} intensity public event.`,
        effects,
        generatedAt:
            new Date().toISOString(),
    };
}

/*
|--------------------------------------------------------------------------
| HEAT WAVE SIMULATION
|--------------------------------------------------------------------------
*/

function simulateHeatWave(
    intensity: SimulationIntensity
): SimulationResult {
    let effects: SimulationEffect[];

    switch (intensity) {
        case "low":
            effects = [
                {
                    system: "Energy",
                    impact:
                        "Cooling demand may increase slightly.",
                    severity: "low",
                    change:
                        "Electricity consumption may rise moderately.",
                },
                {
                    system: "Water Supply",
                    impact:
                        "Water consumption may increase.",
                    severity: "low",
                    change:
                        "Slight additional demand is expected.",
                },
            ];
            break;

        case "high":
            effects = [
                {
                    system: "Energy",
                    impact:
                        "Cooling demand may increase significantly.",
                    severity: "high",
                    change:
                        "Electricity demand may reach critical levels.",
                },
                {
                    system: "Water Supply",
                    impact:
                        "High temperatures may significantly increase water consumption.",
                    severity: "high",
                    change:
                        "Water demand may place pressure on supply systems.",
                },
                {
                    system: "Public Health",
                    impact:
                        "Extreme heat may affect vulnerable populations.",
                    severity: "high",
                    change:
                        "Heat-related emergency demand may increase.",
                },
                {
                    system: "Infrastructure",
                    impact:
                        "Extreme temperatures may affect urban infrastructure.",
                    severity: "medium",
                    change:
                        "Additional monitoring may be required.",
                },
            ];
            break;

        case "medium":
        default:
            effects = [
                {
                    system: "Energy",
                    impact:
                        "Air-conditioner usage increases.",
                    severity: "medium",
                    change:
                        "Electricity demand may increase.",
                },
                {
                    system: "Water Supply",
                    impact:
                        "Water consumption increases.",
                    severity: "medium",
                    change:
                        "Water demand may increase.",
                },
                {
                    system: "Public Health",
                    impact:
                        "High temperatures may affect vulnerable populations.",
                    severity: "medium",
                    change:
                        "Heat-related emergency demand may increase.",
                },
            ];
    }

    return {
        scenario: "heat_wave",
        intensity,
        title: "Heat Wave Impact Simulation",
        description:
            `Simulates the cascading impact of a ${intensity} intensity heat wave.`,
        effects,
        generatedAt:
            new Date().toISOString(),
    };
}

/*
|--------------------------------------------------------------------------
| RUN SIMULATION
|--------------------------------------------------------------------------
*/

export function runSimulation(
    scenario: SimulationScenario,
    intensity?: SimulationIntensity,
    sourceIncident?: SimulationIncident
): SimulationResult {
    const selectedIntensity =
        getIntensity(intensity);

    let result: SimulationResult;

    switch (scenario) {
        case "heavy_rain":
            result = simulateHeavyRain(
                selectedIntensity
            );
            break;

        case "road_closure":
            result = simulateRoadClosure(
                selectedIntensity
            );
            break;

        case "large_event":
            result = simulateLargeEvent(
                selectedIntensity
            );
            break;

        case "heat_wave":
            result = simulateHeatWave(
                selectedIntensity
            );
            break;

        default:
            throw new Error(
                "Unsupported simulation scenario."
            );
    }

    return {
        ...result,
        sourceIncident,
        futureConsequences:
            getFutureConsequences(
                scenario,
                selectedIntensity
            ),
        impactMetrics:
            getImpactMetrics(
                scenario,
                selectedIntensity
            ),
            responseRecommendations:
                getResponseRecommendations(scenario),
    };
}