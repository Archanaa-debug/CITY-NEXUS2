/*
|--------------------------------------------------------------------------
| SIMULATION TYPES
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| AVAILABLE SCENARIOS
|--------------------------------------------------------------------------
*/

export type SimulationScenario =
    | "heavy_rain"
    | "road_closure"
    | "large_event"
    | "heat_wave";


/*
|--------------------------------------------------------------------------
| EVENT INTENSITY
|--------------------------------------------------------------------------
*/

export type SimulationIntensity =
    | "low"
    | "medium"
    | "high";


/*
|--------------------------------------------------------------------------
| SIMULATION REQUEST
|--------------------------------------------------------------------------
*/

export interface SimulationRequest {
    scenario: SimulationScenario;
    intensity?: SimulationIntensity;
    sourceIncident?: SimulationIncident;
}

export interface SimulationIncident {
    code?: string;
    title?: string;
    description?: string;
    severity?: "low" | "medium" | "high";
}


/*
|--------------------------------------------------------------------------
| SIMULATION EFFECT
|--------------------------------------------------------------------------
*/

export interface SimulationEffect {
    system: string;
    impact: string;
    severity: "low" | "medium" | "high";
    change: string;
}

export interface SimulationMetric {
    label: string;
    value: string;
    detail: string;
}


/*
|--------------------------------------------------------------------------
| SIMULATION RESULT
|--------------------------------------------------------------------------
*/

export interface SimulationResult {
    scenario: SimulationScenario;

    intensity: SimulationIntensity;

    title: string;

    description: string;

    effects: SimulationEffect[];

    sourceIncident?: SimulationIncident;

    futureConsequences?: string[];

    impactMetrics?: SimulationMetric[];
        responseRecommendations?: string[];

    generatedAt: string;
}