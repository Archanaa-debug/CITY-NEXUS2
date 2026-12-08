import {
    Activity,
    AlertTriangle,
    ArrowUpRight,
    CloudRain,
    Droplets,
    MapPinned,
    Radio,
    ShieldCheck,
    Siren,
    Wind,
} from "lucide-react";

import {
    useEffect,
    useState,
} from "react";

import { useNavigate } from "react-router-dom";

import { apiFetch } from "../services/api";

interface WeatherData {
    temperature?: number | null;
    humidity?: number | null;
    windSpeed?: number | null;
    rainfall?: number | null;
    weatherCondition?: string | null;
}


interface TrafficData {
    averageSpeed?: number | null;
    congestionLevel?: number | null;
    vehicleCount?: number | null;
}


interface Insight {
    id?: string;
    type?: string;
    severity?: string;
    title?: string;
    description?: string;
}


interface Alert {
    id: string;
    type: string;
    severity: string;
    title: string;
    description: string;
    createdAt: string;
}


interface DashboardData {
    weather?: WeatherData | null;

    traffic?: TrafficData[] | TrafficData | null;

    intelligence?: {
        insights?: Insight[];
        generatedAt?: string;
    } | null;

    alerts?: Alert[];

    risk?: {
        overallRisk?: string | number;
        level?: string;
        score?: number;
        description?: string;
    } | null;

    generatedAt?: string;
}


function Dashboard() {
    const navigate = useNavigate();

    const [dashboardData, setDashboardData] =
        useState<DashboardData | null>(null);


    const [loading, setLoading] =
        useState(true);


    const [error, setError] =
        useState<string | null>(null);


    /*
    |----------------------------------------------------------
    | FETCH DASHBOARD DATA
    |----------------------------------------------------------
    */

    useEffect(() => {

        let isMounted = true;


        async function fetchDashboardData(
            showLoading = false
        ) {

            try {

                /*
                |--------------------------------------------------
                | Show loading only during first load
                |--------------------------------------------------
                */

                if (showLoading && isMounted) {
                    setLoading(true);
                }


                if (isMounted) {
                    setError(null);
                }


                /*
                |--------------------------------------------------
                | Fetch dashboard data
                |--------------------------------------------------
                */

                const response = await apiFetch(
                    "/api/dashboard"
                );


                if (!response.ok) {
                    throw new Error(
                        "Unable to connect to City Nexus backend."
                    );
                }


                const result = await response.json();


                if (!result.success) {
                    throw new Error(
                        result.message ||
                        "Unable to load dashboard data."
                    );
                }


                /*
                |--------------------------------------------------
                | Update dashboard
                |--------------------------------------------------
                */

                if (isMounted) {

                    setDashboardData(
                        result.data
                    );

                }


            } catch (error) {

                console.error(
                    "Dashboard data loading failed:",
                    error
                );


                if (isMounted) {

                    setError(
                        error instanceof Error
                            ? error.message
                            : "Something went wrong."
                    );

                }


            } finally {

                /*
                |--------------------------------------------------
                | Stop loading after initial fetch
                |--------------------------------------------------
                */

                if (
                    isMounted &&
                    showLoading
                ) {

                    setLoading(false);

                }

            }
        }


        /*
        |----------------------------------------------------------
        | INITIAL LOAD
        |----------------------------------------------------------
        */

        fetchDashboardData(true);


        /*
        |----------------------------------------------------------
        | AUTO REFRESH EVERY 30 SECONDS
        |----------------------------------------------------------
        */

        const refreshInterval =
            setInterval(
                () => {

                    fetchDashboardData(false);

                },
                30000
            );


        /*
        |----------------------------------------------------------
        | CLEANUP
        |----------------------------------------------------------
        */

        return () => {

            isMounted = false;

            clearInterval(
                refreshInterval
            );

        };

    }, []);


    /*
    |----------------------------------------------------------
    | EXTRACT DASHBOARD DATA
    |----------------------------------------------------------
    */

    const weather =
        dashboardData?.weather;


    const trafficData =
        dashboardData?.traffic;


    const traffic =
        Array.isArray(trafficData)
            ? trafficData[0]
            : trafficData;


    const alerts =
        dashboardData?.alerts ?? [];


    const insights =
        dashboardData?.intelligence?.insights ?? [];


    const risk =
        dashboardData?.risk;


    /*
    |----------------------------------------------------------
    | OVERVIEW CARDS
    |----------------------------------------------------------
    */

    const overviewCards = [

        {
            label: "Weather",

            value: loading
                ? "Loading..."
                : weather?.temperature !== null &&
                  weather?.temperature !== undefined
                    ? `${weather.temperature} °C`
                    : "No Data",

            description:
                weather?.weatherCondition ??
                "Live weather service",

            icon: CloudRain,
        },


        {
            label: "Mobility",

            value: loading
                ? "Loading..."
                : traffic?.averageSpeed !== null &&
                  traffic?.averageSpeed !== undefined
                    ? `${traffic.averageSpeed} km/h`
                    : "No Data",

            description:
                traffic?.congestionLevel !== null &&
                traffic?.congestionLevel !== undefined
                    ? `Congestion: ${traffic.congestionLevel}`
                    : "Live traffic service",

            icon: Activity,
        },


        {
            label: "City Risk",

            value: loading
                ? "Loading..."
                : risk?.level ??
                  risk?.overallRisk ??
                  "Normal",

            description:
                risk?.description ??
                "Current urban risk analysis",

            icon: Wind,
        },


        {
            label: "Alerts",

            value: loading
                ? "Loading..."
                : `${alerts.length}`,

            description:
                alerts.length === 1
                    ? "Active city alert"
                    : "Active city alerts",

            icon: Radio,
        },

    ];

    const highPriorityAlerts = alerts.filter(
        (alert) => alert.severity === "high"
    ).length;

    const responseReadiness =
        highPriorityAlerts > 0
            ? "Immediate attention"
            : alerts.length > 0
                ? "Monitor closely"
                : "Ready for routine operations";

    const trafficReadiness =
        traffic?.congestionLevel !== null &&
        traffic?.congestionLevel !== undefined
            ? traffic.congestionLevel >= 3
                ? "High pressure"
                : traffic.congestionLevel === 2
                    ? "Watch routes"
                    : "Moving normally"
            : "Awaiting traffic data";


    return (

        <section className="dashboard-page">


            {/* PAGE HEADER */}

            <div className="page-heading">

                <div>

                    <p className="eyebrow">
                        URBAN COMMAND CENTER
                    </p>


                    <h2>
                        City Intelligence
                    </h2>


                    <p className="page-description">
                        A unified view of current urban conditions,
                        live data and city intelligence.
                    </p>

                </div>


                <div className="data-status">

                    <span
                        className={
                            loading
                                ? "status-dot"
                                : error
                                    ? "status-dot error"
                                    : "status-dot active"
                        }
                    />


                    <div>

                        <strong>

                            {loading
                                ? "Connecting to data services"
                                : error
                                    ? "Data connection failed"
                                    : "Live data connected"}

                        </strong>


                        <span>

                            {loading
                                ? "Loading City Nexus intelligence..."
                                : error
                                    ? error
                                    : "Auto-refreshing every 30 seconds"}

                        </span>

                    </div>

                </div>

            </div>


            {/* OVERVIEW CARDS */}

            <div className="overview-grid">

                {overviewCards.map((card) => {

                    const Icon = card.icon;


                    return (

                        <article
                            className="intelligence-card"
                            key={card.label}
                        >

                            <div className="card-icon">

                                <Icon size={20} />

                            </div>


                            <div className="card-content">

                                <span className="card-label">
                                    {card.label}
                                </span>


                                <strong className="card-value">
                                    {card.value}
                                </strong>


                                <span className="card-description">
                                    {card.description}
                                </span>

                            </div>

                        </article>

                    );

                })}

            </div>


            {/* MAIN DASHBOARD GRID */}

            <div className="dashboard-main-grid">


                {/* CITY CONDITIONS */}

                <section className="panel city-condition-panel">

                    <div className="panel-header">

                        <div>

                            <p className="panel-eyebrow">
                                CITY STATUS
                            </p>


                            <h3>
                                Urban Conditions
                            </h3>

                        </div>


                        <Droplets size={20} />

                    </div>


                    <div className="condition-empty-state">

                        <div className="empty-state-icon">

                            <CloudRain size={22} />

                        </div>


                        <h4>

                            {weather?.weatherCondition ??
                                "Waiting for weather data"}

                        </h4>


                        <p>

                            Temperature:{" "}

                            {weather?.temperature ?? "N/A"} °C

                        </p>


                        <p>

                            Humidity:{" "}

                            {weather?.humidity ?? "N/A"} %

                        </p>


                        <p>

                            Rainfall:{" "}

                            {weather?.rainfall ?? "N/A"} mm

                        </p>


                        <p>

                            Wind Speed:{" "}

                            {weather?.windSpeed ?? "N/A"} m/s

                        </p>

                    </div>

                </section>

                <section className="panel command-operations-panel">
                    <div className="panel-header">
                        <div>
                            <p className="panel-eyebrow">OPERATIONS HUB</p>
                            <h3>Response Readiness</h3>
                        </div>
                        <ShieldCheck size={20} />
                    </div>

                    <div className="readiness-list">
                        <div className="readiness-item">
                            <span className="readiness-icon readiness-icon--alert">
                                <Siren size={17} />
                            </span>
                            <div>
                                <strong>Incident response</strong>
                                <span>{responseReadiness}</span>
                            </div>
                            <b>{highPriorityAlerts}</b>
                        </div>

                        <div className="readiness-item">
                            <span className="readiness-icon readiness-icon--traffic">
                                <Activity size={17} />
                            </span>
                            <div>
                                <strong>Mobility network</strong>
                                <span>{trafficReadiness}</span>
                            </div>
                            <b>{traffic?.averageSpeed ?? "--"}</b>
                        </div>

                        <div className="readiness-item">
                            <span className="readiness-icon readiness-icon--weather">
                                <CloudRain size={17} />
                            </span>
                            <div>
                                <strong>Environment watch</strong>
                                <span>{weather?.weatherCondition ?? "Awaiting data"}</span>
                            </div>
                            <b>{weather?.temperature ?? "--"}°</b>
                        </div>
                    </div>

                    <div className="command-actions">
                        <button type="button" onClick={() => navigate("/digital-twin")}>
                            <MapPinned size={16} />
                            Open live map
                            <ArrowUpRight size={15} />
                        </button>
                        <button type="button" onClick={() => navigate("/incidents")}>
                            <Siren size={16} />
                            Review incidents
                            <ArrowUpRight size={15} />
                        </button>
                        <button type="button" onClick={() => navigate("/simulation")}>
                            <Radio size={16} />
                            Run impact analysis
                            <ArrowUpRight size={15} />
                        </button>
                    </div>
                </section>

            </div>


            {/* CITY INTELLIGENCE */}

            <section className="panel intelligence-summary">

                <div className="panel-header">

                    <div>

                        <p className="panel-eyebrow">
                            INTELLIGENCE
                        </p>


                        <h3>
                            Current Situation
                        </h3>

                    </div>


                    <span className="coming-status">

                        {loading
                            ? "Loading"
                            : `${insights.length} Insights`}

                    </span>

                </div>


                <div className="summary-content">

                    {loading && (

                        <p>
                            Generating city intelligence...
                        </p>

                    )}


                    {!loading &&
                        !error &&
                        insights.length === 0 && (

                            <p>
                                No critical intelligence insights
                                generated at the moment.
                            </p>

                        )}


                    {insights.map((insight, index) => (

                        <div
                            className="summary-line"
                            key={
                                insight.id ??
                                `${insight.title}-${index}`
                            }
                        >

                            <AlertTriangle size={18} />


                            <div>

                                <strong>

                                    {insight.title ??
                                        "City Insight"}

                                </strong>


                                <p>

                                    {insight.description ??
                                        "No additional information available."}

                                </p>

                            </div>

                        </div>

                    ))}

                </div>

            </section>


            {/* ALERT CENTER */}

            <section className="panel intelligence-summary">

                <div className="panel-header">

                    <div>

                        <p className="panel-eyebrow">
                            ALERT CENTER
                        </p>


                        <h3>
                            Active City Alerts
                        </h3>

                    </div>


                    <span className="coming-status">

                        {alerts.length} Active

                    </span>

                </div>


                <div className="summary-content">

                    {alerts.length === 0 ? (

                        <p>
                            No active city alerts.
                        </p>

                    ) : (

                        alerts.map((alert) => (

                            <div
                                className="summary-line"
                                key={alert.id}
                            >

                                <AlertTriangle size={18} />


                                <div>

                                    <strong>
                                        {alert.title}
                                    </strong>


                                    <p>
                                        {alert.description}
                                    </p>

                                </div>

                            </div>

                        ))

                    )}

                </div>

            </section>


        </section>

    );
}


export default Dashboard;