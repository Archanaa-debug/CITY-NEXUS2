import {
    generateCityIntelligence,
    type CityInsight,
} from "../../engine/cityIntelligenceEngine.js";


/*
|--------------------------------------------------------------------------
| ALERT TYPES
|--------------------------------------------------------------------------
*/

export interface CityAlert {
    id: string;
    code: string;
    type: string;
    severity: "low" | "medium" | "high";
    title: string;
    description: string;
    recommendedAction: string;
    createdAt: string;
}


function getRecommendedAction(
    type: string,
    severity: CityAlert["severity"]
): string {
    if (type === "traffic") {
        return severity === "high"
            ? "Activate traffic response and review diversion routes."
            : "Monitor congestion and adjust signal timing if it persists.";
    }

    if (type === "weather") {
        return severity === "high"
            ? "Deploy field teams and issue a waterlogging precaution."
            : "Continue environmental monitoring and prepare a public advisory.";
    }

    return severity === "high"
        ? "Assign an operations team for immediate review."
        : "Keep the condition under active monitoring.";
}


/*
|--------------------------------------------------------------------------
| GENERATE CITY ALERTS
|--------------------------------------------------------------------------
|
| Converts City Intelligence insights into alerts.
|
*/

export async function getCityAlerts(): Promise<CityAlert[]> {
    try {
        const intelligence =
            await generateCityIntelligence();

        const alerts: CityAlert[] =
            intelligence.insights.map(
                (
                    insight: CityInsight,
                    index: number
                ) => ({
                    id: `${Date.now()}-${index}`,

                    code:
                        insight.code,

                    type:
                        insight.type,

                    severity:
                        insight.severity,

                    title:
                        insight.title,

                    description:
                        insight.description,

                    recommendedAction:
                        getRecommendedAction(
                            insight.type,
                            insight.severity
                        ),

                    createdAt:
                        intelligence.generatedAt,
                })
            );

        return alerts;

    } catch (error) {
        console.error(
            "Unable to generate city alerts:",
            error
        );

        throw error;
    }
}