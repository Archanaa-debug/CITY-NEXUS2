import {
    generateCityIntelligence,
    type CityInsight,
} from "./cityIntelligenceEngine.js";

/*
|--------------------------------------------------------------------------
| CITY RISK TYPES
|--------------------------------------------------------------------------
*/

export type RiskLevel =
    | "low"
    | "medium"
    | "high"
    | "critical";

export interface RiskFactor {
    source: string;
    risk: string;
    severity: "low" | "medium" | "high";
    score: number;
}

export interface CityRiskResult {
    riskScore: number;
    riskLevel: RiskLevel;
    factors: RiskFactor[];
    generatedAt: string;
}

/*
|--------------------------------------------------------------------------
| GET RISK SCORE FOR SEVERITY
|--------------------------------------------------------------------------
*/

function getSeverityScore(
    severity: "low" | "medium" | "high"
): number {
    switch (severity) {
        case "high":
            return 30;

        case "medium":
            return 15;

        case "low":
        default:
            return 5;
    }
}

/*
|--------------------------------------------------------------------------
| GET OVERALL RISK LEVEL
|--------------------------------------------------------------------------
*/

function getRiskLevel(
    riskScore: number
): RiskLevel {
    if (riskScore >= 80) {
        return "critical";
    }

    if (riskScore >= 50) {
        return "high";
    }

    if (riskScore >= 25) {
        return "medium";
    }

    return "low";
}

/*
|--------------------------------------------------------------------------
| CONVERT INSIGHT TO RISK FACTOR
|--------------------------------------------------------------------------
*/

function createRiskFactor(
    insight: CityInsight
): RiskFactor {
    return {
        source: insight.type,
        risk: insight.title,
        severity: insight.severity,
        score: getSeverityScore(
            insight.severity
        ),
    };
}

/*
|--------------------------------------------------------------------------
| GENERATE CITY RISK
|--------------------------------------------------------------------------
*/

export async function generateCityRisk(): Promise<CityRiskResult> {
    try {
        const intelligence =
            await generateCityIntelligence();

        const factors =
            intelligence.insights.map(
                createRiskFactor
            );

        const totalScore =
            factors.reduce(
                (total, factor) =>
                    total + factor.score,
                0
            );

        /*
        |--------------------------------------------------------------------------
        | LIMIT SCORE TO 100
        |--------------------------------------------------------------------------
        */

        const riskScore =
            Math.min(
                totalScore,
                100
            );

        const riskLevel =
            getRiskLevel(
                riskScore
            );

        return {
            riskScore,
            riskLevel,
            factors,
            generatedAt:
                new Date().toISOString(),
        };
    } catch (error) {
        console.error(
            "Unable to generate city risk:",
            error
        );

        throw error;
    }
}