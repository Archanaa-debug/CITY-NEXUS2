import {
    Activity,
    AlertTriangle,
    BarChart3,
    CloudRain,
    Gauge,
    ShieldAlert,
} from "lucide-react";

import {
    useEffect,
    useState,
} from "react";

import { apiFetch } from "../services/api";

interface WeatherData {
    temperature?: number | null;
    humidity?: number | null;
    rainfall?: number | null;
    windSpeed?: number | null;
}

interface TrafficData {
    averageSpeed?: number | null;
    congestionLevel?: number | null;
    vehicleCount?: number | null;
}

interface AlertData {
    id: string;
    severity: string;
    title: string;
    description: string;
}

interface DashboardData {
    weather?: WeatherData | null;
    traffic?: TrafficData[] | TrafficData | null;

    alerts?: AlertData[];

    risk?: {
        level?: string;
        overallRisk?: string;
        score?: number;
        description?: string;
    } | null;
}

function Analytics() {

    const [data, setData] =
        useState<DashboardData | null>(null);

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState<string | null>(null);

    useEffect(() => {

        async function fetchAnalytics() {

            try {

                setLoading(true);
                setError(null);

                const response = await apiFetch(
                    "/api/dashboard"
                );

                if (!response.ok) {
                    throw new Error(
                        "Unable to load analytics data."
                    );
                }

                const result = await response.json();

                if (!result.success) {
                    throw new Error(
                        result.message ||
                        "Unable to load analytics."
                    );
                }

                setData(result.data);

            } catch (error) {

                console.error(
                    "Analytics loading failed:",
                    error
                );

                setError(
                    error instanceof Error
                        ? error.message
                        : "Unable to load analytics."
                );

            } finally {

                setLoading(false);

            }
        }

        fetchAnalytics();

    }, []);


    const weather = data?.weather;

    const trafficData = data?.traffic;

    const traffic =
        Array.isArray(trafficData)
            ? trafficData[0]
            : trafficData;

    const alerts = data?.alerts ?? [];

    const risk = data?.risk;


    return (
        <section className="dashboard-page">

            <div className="page-heading">

                <div>

                    <p className="eyebrow">
                        URBAN ANALYTICS
                    </p>

                    <h2>
                        City Performance Analytics
                    </h2>

                    <p className="page-description">
                        Analyze current weather, mobility, alerts
                        and urban risk indicators across Coimbatore.
                    </p>

                </div>

                <div className="data-status">

                    <span
                        className={
                            error
                                ? "status-dot error"
                                : "status-dot active"
                        }
                    />

                    <div>

                        <strong>
                            {loading
                                ? "Loading analytics"
                                : error
                                    ? "Analytics unavailable"
                                    : "Analytics updated"}
                        </strong>

                        <span>
                            {loading
                                ? "Collecting urban data..."
                                : error
                                    ? error
                                    : "Live data from City Nexus"}
                        </span>

                    </div>

                </div>

            </div>


            {/* ANALYTICS CARDS */}

            <div className="overview-grid">

                <article className="intelligence-card">

                    <div className="card-icon">
                        <CloudRain size={20} />
                    </div>

                    <div className="card-content">

                        <span className="card-label">
                            Temperature
                        </span>

                        <strong className="card-value">
                            {loading
                                ? "..."
                                : `${weather?.temperature ?? "N/A"} °C`}
                        </strong>

                        <span className="card-description">
                            Current weather reading
                        </span>

                    </div>

                </article>


                <article className="intelligence-card">

                    <div className="card-icon">
                        <Activity size={20} />
                    </div>

                    <div className="card-content">

                        <span className="card-label">
                            Average Speed
                        </span>

                        <strong className="card-value">
                            {loading
                                ? "..."
                                : `${traffic?.averageSpeed ?? "N/A"} km/h`}
                        </strong>

                        <span className="card-description">
                            Current traffic performance
                        </span>

                    </div>

                </article>


                <article className="intelligence-card">

                    <div className="card-icon">
                        <AlertTriangle size={20} />
                    </div>

                    <div className="card-content">

                        <span className="card-label">
                            Active Alerts
                        </span>

                        <strong className="card-value">
                            {loading
                                ? "..."
                                : alerts.length}
                        </strong>

                        <span className="card-description">
                            Current city alerts
                        </span>

                    </div>

                </article>


                <article className="intelligence-card">

                    <div className="card-icon">
                        <ShieldAlert size={20} />
                    </div>

                    <div className="card-content">

                        <span className="card-label">
                            City Risk
                        </span>

                        <strong className="card-value">
                            {loading
                                ? "..."
                                : risk?.level ??
                                  risk?.overallRisk ??
                                  "Normal"}
                        </strong>

                        <span className="card-description">
                            {risk?.description ??
                                "Current risk analysis"}
                        </span>

                    </div>

                </article>

            </div>


            {/* CITY METRICS */}

            <div className="dashboard-main-grid">

                <section className="panel">

                    <div className="panel-header">

                        <div>

                            <p className="panel-eyebrow">
                                WEATHER METRICS
                            </p>

                            <h3>
                                Environmental Conditions
                            </h3>

                        </div>

                        <CloudRain size={20} />

                    </div>

                    <div className="summary-content">

                        <div className="summary-line">

                            <Gauge size={18} />

                            <div>

                                <strong>
                                    Humidity
                                </strong>

                                <p>
                                    {weather?.humidity ?? "N/A"} %
                                </p>

                            </div>

                        </div>

                        <div className="summary-line">

                            <CloudRain size={18} />

                            <div>

                                <strong>
                                    Rainfall
                                </strong>

                                <p>
                                    {weather?.rainfall ?? "N/A"} mm
                                </p>

                            </div>

                        </div>

                        <div className="summary-line">

                            <Activity size={18} />

                            <div>

                                <strong>
                                    Wind Speed
                                </strong>

                                <p>
                                    {weather?.windSpeed ?? "N/A"} m/s
                                </p>

                            </div>

                        </div>

                    </div>

                </section>


                <section className="panel">

                    <div className="panel-header">

                        <div>

                            <p className="panel-eyebrow">
                                MOBILITY METRICS
                            </p>

                            <h3>
                                Traffic Conditions
                            </h3>

                        </div>

                        <BarChart3 size={20} />

                    </div>

                    <div className="summary-content">

                        <div className="summary-line">

                            <Activity size={18} />

                            <div>

                                <strong>
                                    Average Speed
                                </strong>

                                <p>
                                    {traffic?.averageSpeed ?? "N/A"} km/h
                                </p>

                            </div>

                        </div>

                        <div className="summary-line">

                            <Gauge size={18} />

                            <div>

                                <strong>
                                    Congestion Level
                                </strong>

                                <p>
                                    {traffic?.congestionLevel ?? "N/A"}
                                </p>

                            </div>

                        </div>

                        <div className="summary-line">

                            <BarChart3 size={18} />

                            <div>

                                <strong>
                                    Vehicle Count
                                </strong>

                                <p>
                                    {traffic?.vehicleCount ?? "N/A"}
                                </p>

                            </div>

                        </div>

                    </div>

                </section>

            </div>


            {/* ANALYTICS STATUS */}

            <section className="panel intelligence-summary">

                <div className="panel-header">

                    <div>

                        <p className="panel-eyebrow">
                            ANALYTICS STATUS
                        </p>

                        <h3>
                            City Data Summary
                        </h3>

                    </div>

                    <span className="coming-status">
                        Live
                    </span>

                </div>

                <div className="summary-content">

                    {loading && (
                        <p>
                            Processing urban analytics...
                        </p>
                    )}

                    {!loading && error && (
                        <p>
                            Unable to load analytics: {error}
                        </p>
                    )}

                    {!loading && !error && (
                        <p>
                            City Nexus is currently analyzing live
                            weather, traffic, alerts and urban risk
                            conditions for Coimbatore.
                        </p>
                    )}

                </div>

            </section>

        </section>
    );
}

export default Analytics;