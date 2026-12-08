import {
    Activity,
    AlertTriangle,
    BrainCircuit,
    CloudRain,
    Gauge,
    LoaderCircle,
    MapPin,
    Search,
    TrendingUp,
} from "lucide-react";

import {
    useEffect,
    useState,
} from "react";

import { apiFetch } from "../services/api";


interface WeatherData {
    temperature: number | null;
    humidity: number | null;
    rainfall: number | null;
    windSpeed: number | null;
    weatherCondition: string | null;
}


interface TrafficData {
    averageSpeed: number | null;
    congestionLevel: number | null;
    vehicleCount: number | null;
}


interface RiskData {
    level?: string;
    riskLevel?: string;
    status?: string;
}


interface IntelligenceInsight {
    id?: string;
    type: string;
    severity: string;
    title: string;
    description: string;
}


interface IntelligenceData {
    insights?: IntelligenceInsight[];
}


interface AlertData {
    id?: string;
    type?: string;
    severity?: string;
    title?: string;
    description?: string;
}


interface DashboardResponse {
    success: boolean;

    data: {
        weather: WeatherData | null;
        traffic: TrafficData[] | null;
        intelligence: IntelligenceData | null;
        alerts: AlertData[] | null;
        risk: RiskData | null;
        generatedAt?: string;
    };
}


/*
|--------------------------------------------------------------------------
| TRAFFIC PREDICTION TYPES
|--------------------------------------------------------------------------
*/


interface PredictedRegion {
    region?: string;
    regionName?: string;
    roadName?: string;
    roadId?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    predictedCongestion?: string;
    predictedCongestionLevel?: string;
    congestionLevel?: string;
    predictedSpeed?: number | null;
    predictedAverageSpeed?: number | null;
    averageSpeed?: number | null;
    risk?: string;
    riskLevel?: string;
    confidence?: number | null;
    explanation?: string;
    factors?: string[];
}


interface TrafficPredictionData {
    predictionWindow?: string;
    predictedAt?: string;
    averagePredictedSpeed?: number | null;
    predictionConfidence?: number | null;
    highRiskRegions?: number | null;
    mediumRiskRegions?: number | null;
    lowRiskRegions?: number | null;
    regions?: PredictedRegion[];
    predictions?: PredictedRegion[];
}


interface TrafficPredictionResponse {
    success: boolean;
    message?: string;
    data: TrafficPredictionData;
}


/*
|--------------------------------------------------------------------------
| API URL
|--------------------------------------------------------------------------
*/


const predictionRoadNames = [
    "Avinashi Road",
    "Trichy Road",
    "Sathy Road",
    "Mettupalayam Road",
    "Thadagam Road",
    "Palakkad Road",
    "Pollachi Road",
    "Ukkadam Road",
    "NSR Road",
    "DB Road",
    "Race Course Road",
    "Perur Road",
    "Gandhipuram Main Road",
    "Dr Nanjappa Road",
    "Ramanathapuram Road",
    "Saravanampatti Road",
    "Vilankurichi Road",
    "Ondipudur Road",
    "Sundakkamuthur Road",
    "Marudamalai Road",
];


/*
|--------------------------------------------------------------------------
| CONGESTION HELPER
|--------------------------------------------------------------------------
*/


function getCongestionText(
    congestionLevel: number | null
): string {
    if (congestionLevel === null) {
        return "No Data";
    }

    if (congestionLevel === 1) {
        return "Low";
    }

    if (congestionLevel === 2) {
        return "Moderate";
    }

    if (congestionLevel === 3) {
        return "High";
    }

    return "Unknown";
}


/*
|--------------------------------------------------------------------------
| WEATHER HELPER
|--------------------------------------------------------------------------
*/


function formatWeatherCondition(
    condition: string | null
): string {
    if (!condition) {
        return "No Data";
    }

    return condition
        .replace(/_/g, " ")
        .replace(
            /\b\w/g,
            (character) => character.toUpperCase()
        );
}


/*
|--------------------------------------------------------------------------
| RISK HELPER
|--------------------------------------------------------------------------
*/


function getRiskLevel(
    risk: RiskData | null
): string {
    if (!risk) {
        return "No Data";
    }

    return (
        risk.level ??
        risk.riskLevel ??
        risk.status ??
        "Normal"
    );
}


/*
|--------------------------------------------------------------------------
| PREDICTION SEVERITY HELPER
|--------------------------------------------------------------------------
*/


function getPredictionSeverity(
    region: PredictedRegion
): string {
    const value =
        region.predictedCongestion ??
        region.predictedCongestionLevel ??
        region.congestionLevel ??
        region.riskLevel ??
        region.risk ??
        "Unknown";

    return value.toLowerCase();
}


function getPredictionRegionName(
    region: PredictedRegion,
    index: number
): string {
    return (
        region.roadName ??
        predictionRoadNames[
            index % predictionRoadNames.length
        ]
    );
}


/*
|--------------------------------------------------------------------------
| URBAN ANALYTICS COMPONENT
|--------------------------------------------------------------------------
*/


function UrbanAnalytics() {

    const [weather, setWeather] =
        useState<WeatherData | null>(null);

    const [traffic, setTraffic] =
        useState<TrafficData[]>([]);

    const [risk, setRisk] =
        useState<RiskData | null>(null);

    const [intelligence, setIntelligence] =
        useState<IntelligenceData | null>(null);

    const [alerts, setAlerts] =
        useState<AlertData[]>([]);

    const [prediction, setPrediction] =
        useState<TrafficPredictionData | null>(null);

    const [loading, setLoading] =
        useState(true);

    const [predictionLoading, setPredictionLoading] =
        useState(true);

    const [error, setError] =
        useState<string | null>(null);

    const [predictionError, setPredictionError] =
        useState<string | null>(null);

    const [regionSearch, setRegionSearch] =
        useState("");


    /*
    |--------------------------------------------------------------------------
    | FETCH DASHBOARD ANALYTICS
    |--------------------------------------------------------------------------
    */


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
                        "Unable to connect to City Nexus backend."
                    );
                }

                const result: DashboardResponse =
                    await response.json();

                if (!result.success) {
                    throw new Error(
                        "Dashboard API returned an unsuccessful response."
                    );
                }

                setWeather(
                    result.data.weather
                );

                setTraffic(
                    Array.isArray(result.data.traffic)
                        ? result.data.traffic
                        : []
                );

                setRisk(
                    result.data.risk
                );

                setIntelligence(
                    result.data.intelligence
                );

                setAlerts(
                    Array.isArray(result.data.alerts)
                        ? result.data.alerts
                        : []
                );

            } catch (error) {

                console.error(
                    "Unable to load urban analytics:",
                    error
                );

                setError(
                    "Unable to load live analytics data."
                );

            } finally {

                setLoading(false);

            }
        }

        fetchAnalytics();

    }, []);


    /*
    |--------------------------------------------------------------------------
    | FETCH TRAFFIC PREDICTION
    |--------------------------------------------------------------------------
    */


    useEffect(() => {

        async function fetchTrafficPrediction() {

            try {

                setPredictionLoading(true);
                setPredictionError(null);

                const response = await apiFetch(
                    "/api/analytics/traffic-prediction"
                );

                if (!response.ok) {
                    throw new Error(
                        "Unable to load traffic prediction."
                    );
                }

                const result: TrafficPredictionResponse =
                    await response.json();

                if (!result.success) {
                    throw new Error(
                        result.message ??
                        "Traffic prediction failed."
                    );
                }

                setPrediction(
                    result.data
                );

            } catch (error) {

                console.error(
                    "Unable to load traffic prediction:",
                    error
                );

                setPredictionError(
                    "Traffic prediction is currently unavailable."
                );

            } finally {

                setPredictionLoading(false);

            }
        }

        fetchTrafficPrediction();

    }, []);


    /*
    |--------------------------------------------------------------------------
    | LIVE TRAFFIC VALUES
    |--------------------------------------------------------------------------
    */


    const latestTraffic =
        traffic.length > 0
            ? traffic[0]
            : null;

    const averageSpeed =
        latestTraffic?.averageSpeed ?? null;

    const congestionLevel =
        latestTraffic?.congestionLevel ?? null;

    const vehicleCount =
        latestTraffic?.vehicleCount ?? null;

    const insights =
        intelligence?.insights ?? [];


    /*
    |--------------------------------------------------------------------------
    | PREDICTION VALUES
    |--------------------------------------------------------------------------
    */


    const predictedRegions =
        prediction?.regions ??
        prediction?.predictions ??
        [];


    const searchMatches =
        regionSearch.trim() === ""
            ? []
            : predictedRegions.filter(
                (region, index) =>
                    getPredictionRegionName(
                        region,
                        index
                    )
                        .toLowerCase()
                        .includes(
                            regionSearch.trim().toLowerCase()
                        )
            );


    const searchedRegions =
        new Set(searchMatches);


    const predictionGroups = [
        {
            key: "high",
            title: "High Risk Regions",
            regions: predictedRegions.filter(
                (region) => {
                    const severity =
                        getPredictionSeverity(region);

                    return (
                        !searchedRegions.has(region) &&
                        severity === "high" ||
                        !searchedRegions.has(region) &&
                        severity === "severe" ||
                        !searchedRegions.has(region) &&
                        severity === "critical"
                    );
                }
            ),
        },
        {
            key: "medium",
            title: "Medium Risk Regions",
            regions: predictedRegions.filter(
                (region) => {
                    const severity =
                        getPredictionSeverity(region);

                    return (
                        !searchedRegions.has(region) &&
                        severity === "medium" ||
                        !searchedRegions.has(region) &&
                        severity === "moderate"
                    );
                }
            ),
        },
        {
            key: "low",
            title: "Low Risk Regions",
            regions: predictedRegions.filter(
                (region) =>
                    !searchedRegions.has(region) &&
                    getPredictionSeverity(region) === "low"
            ),
        },
    ];


    const displayGroups =
        searchMatches.length > 0
            ? [
                {
                    key: "search",
                    title: `Search Results for "${regionSearch.trim()}"`,
                    regions: searchMatches,
                },
                ...predictionGroups,
            ]
            : predictionGroups;


    const highRiskCount =
        prediction?.highRiskRegions ??
        predictedRegions.filter(
            (region) => {
                const severity =
                    getPredictionSeverity(region);

                return (
                    severity === "high" ||
                    severity === "severe" ||
                    severity === "critical"
                );
            }
        ).length;


    const mediumRiskCount =
        prediction?.mediumRiskRegions ??
        predictedRegions.filter(
            (region) => {
                const severity =
                    getPredictionSeverity(region);

                return (
                    severity === "medium" ||
                    severity === "moderate"
                );
            }
        ).length;


    const lowRiskCount =
        prediction?.lowRiskRegions ??
        predictedRegions.filter(
            (region) => {
                const severity =
                    getPredictionSeverity(region);

                return severity === "low";
            }
        ).length;


    return (

        <section className="dashboard-page urban-analytics-page">

            {/* PAGE HEADER */}

            <div className="page-heading">

                <div>

                    <p className="eyebrow">
                        URBAN ANALYTICS
                    </p>

                    <h2>
                        City Performance Analytics
                    </h2>

                    <p className="page-description">
                        Analyze live weather, traffic, risk,
                        urban intelligence, and predicted
                        traffic conditions for Coimbatore.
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
                                    ? "Connection issue"
                                    : "Analytics Active"}
                        </strong>

                        <span>
                            {loading
                                ? "Connecting to City Nexus backend"
                                : error
                                    ? error
                                    : "Live urban data connected"}
                        </span>

                    </div>

                </div>

            </div>


            {/* LOADING STATE */}

            {loading && (

                <section className="panel">

                    <div className="condition-empty-state">

                        <div className="empty-state-icon">
                            <LoaderCircle size={24} />
                        </div>

                        <h4>
                            Loading Urban Analytics
                        </h4>

                        <p>
                            Retrieving live data from the
                            City Nexus backend.
                        </p>

                    </div>

                </section>

            )}


            {/* ERROR STATE */}

            {!loading && error && (

                <section className="panel">

                    <div className="condition-empty-state">

                        <div className="empty-state-icon">
                            <AlertTriangle size={24} />
                        </div>

                        <h4>
                            Analytics Unavailable
                        </h4>

                        <p>
                            {error}
                        </p>

                    </div>

                </section>

            )}


            {/* ANALYTICS CONTENT */}

            {!loading && !error && (

                <>

                    {/* OVERVIEW CARDS */}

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
                                    {weather?.temperature !== null &&
                                    weather?.temperature !== undefined
                                        ? `${weather.temperature} °C`
                                        : "No Data"}
                                </strong>

                                <span className="card-description">
                                    {formatWeatherCondition(
                                        weather?.weatherCondition ?? null
                                    )}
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
                                    {averageSpeed !== null
                                        ? `${averageSpeed} km/h`
                                        : "No Data"}
                                </strong>

                                <span className="card-description">
                                    Congestion:{" "}
                                    {getCongestionText(
                                        congestionLevel
                                    )}
                                </span>

                            </div>

                        </article>


                        <article className="intelligence-card">

                            <div className="card-icon">
                                <Gauge size={20} />
                            </div>

                            <div className="card-content">

                                <span className="card-label">
                                    City Risk
                                </span>

                                <strong className="card-value">
                                    {getRiskLevel(risk)}
                                </strong>

                                <span className="card-description">
                                    Current urban risk assessment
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
                                    {alerts.length}
                                </strong>

                                <span className="card-description">
                                    City alerts generated
                                </span>

                            </div>

                        </article>

                    </div>


                    {/* LIVE WEATHER AND TRAFFIC */}

                    <div className="dashboard-main-grid">

                        <section className="panel">

                            <div className="panel-header">

                                <div>

                                    <p className="panel-eyebrow">
                                        WEATHER ANALYSIS
                                    </p>

                                    <h3>
                                        Environmental Conditions
                                    </h3>

                                </div>

                                <CloudRain size={20} />

                            </div>


                            <div className="summary-content">

                                <p>
                                    <strong>
                                        Temperature:
                                    </strong>{" "}
                                    {weather?.temperature ?? "No Data"} °C
                                </p>

                                <p>
                                    <strong>
                                        Humidity:
                                    </strong>{" "}
                                    {weather?.humidity ?? "No Data"} %
                                </p>

                                <p>
                                    <strong>
                                        Rainfall:
                                    </strong>{" "}
                                    {weather?.rainfall ?? "No Data"} mm
                                </p>

                                <p>
                                    <strong>
                                        Wind Speed:
                                    </strong>{" "}
                                    {weather?.windSpeed ?? "No Data"} m/s
                                </p>

                            </div>

                        </section>


                        <section className="panel">

                            <div className="panel-header">

                                <div>

                                    <p className="panel-eyebrow">
                                        TRAFFIC ANALYSIS
                                    </p>

                                    <h3>
                                        Mobility Conditions
                                    </h3>

                                </div>

                                <TrendingUp size={20} />

                            </div>


                            <div className="summary-content">

                                <p>
                                    <strong>
                                        Average Speed:
                                    </strong>{" "}
                                    {averageSpeed ?? "No Data"} km/h
                                </p>

                                <p>
                                    <strong>
                                        Vehicle Count:
                                    </strong>{" "}
                                    {vehicleCount ?? "No Data"}
                                </p>

                                <p>
                                    <strong>
                                        Congestion:
                                    </strong>{" "}
                                    {getCongestionText(
                                        congestionLevel
                                    )}
                                </p>

                                <p>
                                    <strong>
                                        Traffic Observations:
                                    </strong>{" "}
                                    {traffic.length}
                                </p>

                            </div>

                        </section>

                    </div>


                    {/* AI TRAFFIC PREDICTION */}

                    <section className="panel intelligence-summary">

                        <div className="panel-header">

                            <div>

                                <p className="panel-eyebrow">
                                    AI TRAFFIC PREDICTION
                                </p>

                                <h3>
                                    Predicted Traffic Conditions
                                </h3>

                            </div>


                            <span className="coming-status">

                                {predictionLoading
                                    ? "Predicting"
                                    : prediction
                                        ? prediction.predictionWindow ??
                                          "Prediction Ready"
                                        : "Unavailable"}

                            </span>

                        </div>


                        {predictionLoading && (

                            <div className="condition-empty-state">

                                <div className="empty-state-icon">
                                    <LoaderCircle size={24} />
                                </div>

                                <h4>
                                    Generating Traffic Prediction
                                </h4>

                                <p>
                                    City Nexus is analyzing current
                                    traffic conditions and generating
                                    predicted urban mobility patterns.
                                </p>

                            </div>

                        )}


                        {!predictionLoading &&
                            predictionError && (

                            <div className="condition-empty-state">

                                <div className="empty-state-icon">
                                    <AlertTriangle size={24} />
                                </div>

                                <h4>
                                    Prediction Unavailable
                                </h4>

                                <p>
                                    {predictionError}
                                </p>

                            </div>

                        )}


                        {!predictionLoading &&
                            !predictionError &&
                            prediction && (

                            <>

                                {/* PREDICTION SUMMARY */}

                                <div className="overview-grid">

                                    <article className="intelligence-card">

                                        <div className="card-icon">
                                            <TrendingUp size={20} />
                                        </div>

                                        <div className="card-content">

                                            <span className="card-label">
                                                Predicted Speed
                                            </span>

                                            <strong className="card-value">

                                                {prediction.averagePredictedSpeed !==
                                                null &&
                                                prediction.averagePredictedSpeed !==
                                                undefined
                                                    ? `${prediction.averagePredictedSpeed} km/h`
                                                    : "No Data"}

                                            </strong>

                                            <span className="card-description">
                                                Expected average mobility speed
                                            </span>

                                        </div>

                                    </article>


                                    <article className="intelligence-card">

                                        <div className="card-icon">
                                            <AlertTriangle size={20} />
                                        </div>

                                        <div className="card-content">

                                            <span className="card-label">
                                                High Risk Regions
                                            </span>

                                            <strong className="card-value">
                                                {highRiskCount}
                                            </strong>

                                            <span className="card-description">
                                                Potential severe congestion
                                            </span>

                                        </div>

                                    </article>


                                    <article className="intelligence-card">

                                        <div className="card-icon">
                                            <Activity size={20} />
                                        </div>

                                        <div className="card-content">

                                            <span className="card-label">
                                                Medium Risk Regions
                                            </span>

                                            <strong className="card-value">
                                                {mediumRiskCount}
                                            </strong>

                                            <span className="card-description">
                                                Moderate traffic impact
                                            </span>

                                        </div>

                                    </article>


                                    {/* LOW RISK REGIONS - ADDED */}

                                    <article className="intelligence-card">

                                        <div className="card-icon">
                                            <Gauge size={20} />
                                        </div>

                                        <div className="card-content">

                                            <span className="card-label">
                                                Low Risk Regions
                                            </span>

                                            <strong className="card-value">
                                                {lowRiskCount}
                                            </strong>

                                            <span className="card-description">
                                                Normal traffic conditions
                                            </span>

                                        </div>

                                    </article>


                                    <article className="intelligence-card">

                                        <div className="card-icon">
                                            <BrainCircuit size={20} />
                                        </div>

                                        <div className="card-content">

                                            <span className="card-label">
                                                Prediction Confidence
                                            </span>

                                            <strong className="card-value">

                                                {prediction.predictionConfidence !==
                                                null &&
                                                prediction.predictionConfidence !==
                                                undefined
                                                    ? `${prediction.predictionConfidence}%`
                                                    : "Available"}

                                            </strong>

                                            <span className="card-description">
                                                AI prediction confidence level
                                            </span>

                                        </div>

                                    </article>

                                </div>


                                {/* PREDICTED REGIONS */}

                                <div className="prediction-regions">

                                    <div className="prediction-regions-toolbar">

                                        <h4>
                                            Predicted Affected Regions
                                        </h4>

                                        <label className="region-search">

                                            <Search size={17} />

                                            <input
                                                type="search"
                                                placeholder="Search a region"
                                                value={regionSearch}
                                                onChange={(event) =>
                                                    setRegionSearch(
                                                        event.target.value
                                                    )
                                                }
                                            />

                                        </label>

                                    </div>

                                    {regionSearch.trim() !== "" && (

                                        <div
                                            className={
                                                `region-search-status ${
                                                    searchMatches.length === 0
                                                        ? "region-search-status--empty"
                                                        : searchMatches.every(
                                                            (region) =>
                                                                getPredictionSeverity(region) === "low"
                                                        )
                                                            ? "region-search-status--clear"
                                                            : "region-search-status--problem"
                                                }`
                                            }
                                        >
                                            {searchMatches.length === 0
                                                ? `No traffic data found for "${regionSearch.trim()}".`
                                                : searchMatches.every(
                                                    (region) =>
                                                        getPredictionSeverity(region) === "low"
                                                )
                                                    ? `No active traffic problem detected in ${regionSearch.trim()}.`
                                                    : `Traffic problem detected in ${regionSearch.trim()}. Review the risk cards below.`}
                                        </div>

                                    )}


                                    {predictedRegions.length === 0 ? (

                                        <p>
                                            No region-level prediction data
                                            is currently available.
                                        </p>

                                    ) : (

                                        <div className="prediction-groups">

                                            {displayGroups.map(
                                                (group) => (

                                                    <section
                                                        className={
                                                            `prediction-group prediction-group-${group.key}`
                                                        }
                                                        key={group.key}
                                                    >

                                                        <h5>
                                                            {group.title} ({group.regions.length})
                                                        </h5>

                                                        {group.regions.length === 0 ? (

                                                            <p>
                                                                No regions in this category.
                                                            </p>

                                                        ) : (

                                                            <div className="prediction-group-grid">

                                                                {group.regions.map(
                                                                    (region) => {

                                                                        const index =
                                                                            predictedRegions.indexOf(region);

                                                const severity =
                                                    getPredictionSeverity(
                                                        region
                                                    );

                                                const regionName =
                                                    getPredictionRegionName(
                                                        region,
                                                        index
                                                    );

                                                const speed =
                                                    region.predictedSpeed ??
                                                    region.predictedAverageSpeed ??
                                                    region.averageSpeed;

                                                                        return (

                                                    <article
                                                        className={
                                                            `prediction-region-card prediction-${severity}`
                                                        }
                                                        key={
                                                            `${regionName}-${index}`
                                                        }
                                                    >

                                                        <div className="prediction-region-icon">

                                                            <MapPin
                                                                size={20}
                                                            />

                                                        </div>


                                                        <div className="prediction-region-content">

                                                            <div className="prediction-region-header">

                                                                <h4>
                                                                    {regionName}
                                                                </h4>

                                                                <span
                                                                    className={
                                                                        `severity-badge severity-${severity}`
                                                                    }
                                                                >
                                                                    {severity}
                                                                </span>

                                                            </div>


                                                            {speed !== null &&
                                                                speed !== undefined && (

                                                                <p>
                                                                    <strong>
                                                                        Predicted Speed:
                                                                    </strong>{" "}
                                                                    {speed} km/h
                                                                </p>

                                                            )}


                                                            {region.confidence !==
                                                                null &&
                                                                region.confidence !==
                                                                undefined && (

                                                                <p>
                                                                    <strong>
                                                                        Confidence:
                                                                    </strong>{" "}
                                                                    {region.confidence}%
                                                                </p>

                                                            )}


                                                            {region.explanation && (

                                                                <p>
                                                                    <strong>
                                                                        AI Explanation:
                                                                    </strong>{" "}
                                                                    {region.explanation}
                                                                </p>

                                                            )}


                                                            {region.factors &&
                                                                region.factors.length > 0 && (

                                                                <div className="prediction-factors">

                                                                    <strong>
                                                                        Influencing Factors:
                                                                    </strong>

                                                                    <ul>

                                                                        {region.factors.map(
                                                                            (
                                                                                factor,
                                                                                factorIndex
                                                                            ) => (

                                                                                <li
                                                                                    key={
                                                                                        `${factor}-${factorIndex}`
                                                                                    }
                                                                                >
                                                                                    {factor}
                                                                                </li>

                                                                            )
                                                                        )}

                                                                    </ul>

                                                                </div>

                                                            )}

                                                        </div>

                                                    </article>

                                                                        );
                                                                    }
                                                                )}

                                                            </div>

                                                        )}

                                                    </section>

                                                )
                                            )}

                                        </div>

                                    )}

                                </div>


                                <div className="simulation-time">

                                    Prediction generated:{" "}

                                    {prediction.predictedAt
                                        ? new Date(
                                            prediction.predictedAt
                                        ).toLocaleString()
                                        : "Current analysis"}

                                </div>

                            </>

                        )}

                    </section>


                    {/* URBAN INTELLIGENCE */}

                    <section className="panel intelligence-summary">

                        <div className="panel-header">

                            <div>

                                <p className="panel-eyebrow">
                                    DATA INSIGHTS
                                </p>

                                <h3>
                                    Urban Intelligence
                                </h3>

                            </div>


                            <span className="coming-status">
                                {insights.length} Insights
                            </span>

                        </div>


                        <div className="summary-content">

                            {insights.length === 0 ? (

                                <p>
                                    No intelligence insights are
                                    currently available.
                                </p>

                            ) : (

                                insights.map(
                                    (insight, index) => (

                                        <div
                                            className="summary-line"
                                            key={
                                                insight.id ??
                                                index
                                            }
                                        >

                                            <TrendingUp size={20} />

                                            <div>

                                                <strong>
                                                    {insight.title}
                                                </strong>

                                                <p>
                                                    {insight.description}
                                                </p>

                                            </div>

                                        </div>

                                    )
                                )

                            )}

                        </div>

                    </section>

                </>

            )}

        </section>

    );
}


export default UrbanAnalytics;