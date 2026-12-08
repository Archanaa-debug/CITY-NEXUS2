import {
    useEffect,
    useState,
} from "react";

import {
    AlertTriangle,
} from "lucide-react";

import { useLocation } from "react-router-dom";

import { apiFetch } from "../services/api";

interface SimulationEffect {
    system: string;
    impact: string;
    severity: "low" | "medium" | "high";
    change: string;
}

interface SimulationResult {
    scenario: string;
    intensity: string;
    title: string;
    description: string;
    effects: SimulationEffect[];
    sourceIncident?: SimulationIncident;
    futureConsequences: string[];
    impactMetrics?: {
        label: string;
        value: string;
        detail: string;
    }[];
    responseRecommendations?: string[];
    generatedAt: string;
}

interface SimulationIncident {
    code?: string;
    title?: string;
    description?: string;
    severity?: "low" | "medium" | "high";
}

function mapIncidentToScenario(code?: string): string {
    if (code === "heavy_rain" || code === "flooded_traffic_corridor") {
        return "heavy_rain";
    }

    if (code === "heat_wave" || code === "heat_health_stress") {
        return "heat_wave";
    }

    if (code === "large_event") {
        return "large_event";
    }

    return "road_closure";
}

function Simulation() {
    const location = useLocation();
    const incomingIncident =
        (location.state as { incident?: SimulationIncident } | null)
            ?.incident;

    const [activeIncident, setActiveIncident] =
        useState<SimulationIncident | undefined>(
            incomingIncident
        );

    const scenario =
        mapIncidentToScenario(activeIncident?.code);

    const intensity =
        activeIncident?.severity ?? "medium";

    const [simulation, setSimulation] =
        useState<SimulationResult | null>(null);

    const [loading, setLoading] =
        useState(false);

    const [error, setError] =
        useState("");

    useEffect(() => {
        if (incomingIncident || activeIncident) {
            return;
        }

        async function loadLatestIncident() {
            try {
                setError("");

                const response = await apiFetch(
                    "/api/alerts"
                );

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message ||
                        "Unable to load the latest city incident."
                    );
                }

                setActiveIncident(result.data?.[0]);
            } catch (error) {
                console.error(
                    "Automatic incident loading error:",
                    error
                );

                setError(
                    error instanceof Error
                        ? error.message
                        : "Unable to load the latest city incident."
                );
            }
        }

        void loadLatestIncident();
    }, [activeIncident, incomingIncident]);

    useEffect(() => {
        if (!activeIncident) {
            return;
        }

        async function runAutomaticSimulation() {
        try {
            setLoading(true);
            setError("");

                const response = await apiFetch(
                "/api/simulate",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        scenario,
                        intensity,
                            sourceIncident: activeIncident,
                    }),
                }
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message ||
                    "Unable to run automatic simulation."
                );
            }

            setSimulation(result.data);

        } catch (error) {
            console.error(
                "Automatic simulation error:",
                error
            );

            setError(
                error instanceof Error
                    ? error.message
                    : "Unable to run automatic simulation."
            );

        } finally {
            setLoading(false);
        }
    }

        void runAutomaticSimulation();
    }, [activeIncident, intensity, scenario]);

    return (
        <section className="simulation-page">

            <div className="page-heading">

                <div>

                    <p className="eyebrow">
                        URBAN BUTTERFLY EFFECT
                    </p>

                    <h2>
                        Decision Simulation
                    </h2>

                    <p className="page-description">
                            {loading
                                ? " butterfly analysis running"
                                : " butterfly analysis updated automatically"}
                        how its effects cascade across
                        different urban systems.
                    </p>

                </div>

            </div>

            <section className="panel simulation-control-panel">

                <div className="panel-header">

                    <div>

                        <p className="panel-eyebrow">
                            LIVE CITY SIGNAL
                        </p>

                        <h3>
                            Automatic Impact Analysis
                        </h3>

                    </div>

                    <AlertTriangle size={20} />

                </div>

                {activeIncident ? (
                    <div className="simulation-source-incident">
                        <span>AUTOMATIC CITY EVENT</span>
                        <strong>{activeIncident.title}</strong>
                        <p>{activeIncident.description}</p>
                        <small>
                            {scenario.replace(/_/g, " ")} · {intensity} intensity ·
                            butterfly analysis running automatically
                        </small>
                    </div>
                ) : (
                    <div className="simulation-source-incident">
                        <span>WAITING FOR CITY EVENT</span>
                        <strong>Connecting to live incidents</strong>
                        <p>
                            The butterfly effect will start automatically when the
                            city intelligence service provides an incident.
                        </p>
                    </div>
                )}

            </section>

            {error && (

                <section className="simulation-error">

                    <AlertTriangle size={20} />

                    <span>
                        {error}
                    </span>

                </section>

            )}

            {simulation && (

                <section className="panel simulation-results">

                    <div className="panel-header">

                        <div>

                            <p className="panel-eyebrow">
                                SIMULATION RESULT
                            </p>

                            <h3>
                                {simulation.title}
                            </h3>

                        </div>

                        <span className="coming-status">
                            {simulation.intensity}
                        </span>

                    </div>

                    <p className="simulation-description">
                        {simulation.description}
                    </p>

                    <div className="simulation-metrics">
                        {(simulation.impactMetrics ?? []).map((metric) => (
                            <article className="simulation-metric" key={metric.label}>
                                <span>{metric.label}</span>
                                <strong>{metric.value}</strong>
                                <small>{metric.detail}</small>
                            </article>
                        ))}
                    </div>

                    <div className="simulation-effects">

                        {simulation.effects.map(
                            (effect, index) => (

                                <article
                                    className="simulation-effect-card"
                                    key={`${effect.system}-${index}`}
                                >

                                    <div className="effect-number">

                                        {index + 1}

                                    </div>

                                    <div className="effect-content">

                                        <div className="effect-header">

                                            <h4>
                                                {effect.system}
                                            </h4>

                                            <span
                                                className={`severity-badge severity-${effect.severity}`}
                                            >
                                                {effect.severity}
                                            </span>

                                        </div>

                                        <p>
                                            {effect.impact}
                                        </p>

                                        <strong>
                                            Expected Change:
                                        </strong>

                                        <span>
                                            {effect.change}
                                        </span>

                                    </div>

                                </article>

                            )
                        )}

                    </div>

                    <div className="simulation-consequences">
                        <div className="simulation-consequences-heading">
                            <span>01</span>
                            <div>
                                <p className="panel-eyebrow">BUTTERFLY PATH</p>
                                <h4>What happens next</h4>
                            </div>
                        </div>

                        <div className="consequence-timeline">
                            {(simulation.futureConsequences ?? []).map(
                                (consequence, index) => (
                                    <div
                                        className="consequence-step"
                                        key={`${consequence}-${index}`}
                                    >
                                        <span>{index + 1}</span>
                                        <p>{consequence}</p>
                                    </div>
                                )
                            )}
                        </div>
                    </div>

                    <div className="response-recommendations">
                        <p className="panel-eyebrow">RESPONSE PLAN</p>
                        <h4>Recommended next actions</h4>
                        <ul>
                            {(simulation.responseRecommendations ?? []).map(
                                (recommendation) => (
                                    <li key={recommendation}>{recommendation}</li>
                                )
                            )}
                        </ul>
                        <small>Planning guidance based on the current scenario model.</small>
                    </div>

                    <div className="simulation-time">

                        Generated at:{" "}

                        {new Date(
                            simulation.generatedAt
                        ).toLocaleString()}

                    </div>

                </section>

            )}

        </section>
    );
}

export default Simulation;