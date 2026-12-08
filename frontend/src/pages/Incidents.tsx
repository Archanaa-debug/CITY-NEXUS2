import {
    AlertTriangle,
    Bell,
    CheckCircle2,
    Clock3,
    MapPin,
    Play,
    Search,
} from "lucide-react";

import {
    useEffect,
    useState,
} from "react";

import { useNavigate } from "react-router-dom";

import { apiFetch } from "../services/api";

interface CityAlert {
    id: string;
    code?: string;
    type: string;
    severity: "low" | "medium" | "high";
    title: string;
    description: string;
    recommendedAction?: string;
    status?: string;
    createdAt: string;
}

interface StatusHistoryEntry {
    id: string;
    previous_status: string | null;
    new_status: string;
    changed_by: string | null;
    changed_by_name: string | null;
    changed_at: string;
}

const reportHistoryKey = "city-nexus-community-reports";

function Incidents() {

    const navigate = useNavigate();
    const storedUser = localStorage.getItem("city-nexus-user");
    let currentUserRole: string | undefined;

    try {
        currentUserRole = storedUser
            ? (JSON.parse(storedUser) as { role?: string }).role
            : undefined;
    } catch {
        currentUserRole = undefined;
    }

    const canManageIncidents =
        currentUserRole === "operator" || currentUserRole === "admin";

    const [incidents, setIncidents] =
        useState<CityAlert[]>([]);

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState<string | null>(null);

    const [incidentSearch, setIncidentSearch] =
        useState("");

    const [expandedHistoryId, setExpandedHistoryId] =
        useState<string | null>(null);

    const [historyByIncident, setHistoryByIncident] =
        useState<Record<string, StatusHistoryEntry[]>>({});

    const [report, setReport] = useState({
        type: "flooding",
        title: "",
        description: "",
        severity: "medium",
        latitude: "",
        longitude: "",
    });

    const [reportMessage, setReportMessage] =
        useState("");

    const [reportSubmitting, setReportSubmitting] =
        useState(false);

    const [myReports, setMyReports] =
        useState<CityAlert[]>(() => {
            try {
                const savedReports = localStorage.getItem(reportHistoryKey);
                return savedReports ? JSON.parse(savedReports) : [];
            } catch {
                return [];
            }
        });

    useEffect(() => {
        localStorage.setItem(
            reportHistoryKey,
            JSON.stringify(myReports)
        );
    }, [myReports]);

    useEffect(() => {

        async function fetchIncidents() {

            try {

                setLoading(true);
                setError(null);

                const [alertsResponse, incidentsResponse] =
                    await Promise.all([
                        apiFetch("/api/alerts"),
                        apiFetch("/api/incidents"),
                    ]);

                if (!alertsResponse.ok) {
                    throw new Error(
                        "Unable to connect to the alert service."
                    );
                }

                const alertsResult = await alertsResponse.json();
                const incidentsResult = incidentsResponse.ok
                    ? await incidentsResponse.json()
                    : { data: [] };

                if (!alertsResult.success) {
                    throw new Error(
                        alertsResult.message ||
                        "Unable to load city alerts."
                    );
                }

                setIncidents(
                    [
                        ...(incidentsResult.data ?? []),
                        ...(alertsResult.data ?? []),
                    ]
                );

            } catch (error) {

                console.error(
                    "Unable to load incidents:",
                    error
                );

                setError(
                    error instanceof Error
                        ? error.message
                        : "Unable to load incidents."
                );

            } finally {

                setLoading(false);

            }
        }

        fetchIncidents();

    }, []);

    async function submitReport(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setReportSubmitting(true);
        setReportMessage("");

        try {
            const response = await apiFetch(
                "/api/incidents",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${localStorage.getItem("city-nexus-token") ?? ""}`,
                    },
                    body: JSON.stringify(report),
                }
            );
            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Unable to submit report."
                );
            }

            const storedReport: CityAlert = {
                id: result.data.id,
                type: report.type,
                title: report.title,
                description: report.description,
                severity: report.severity as CityAlert["severity"],
                status: "reported",
                createdAt: result.data.createdAt,
            };

            setMyReports((currentReports) => [
                storedReport,
                ...currentReports,
            ]);
            setIncidents((currentIncidents) => [
                storedReport,
                ...currentIncidents,
            ]);

            setReport({
                type: "flooding",
                title: "",
                description: "",
                severity: "medium",
                latitude: "",
                longitude: "",
            });
            setReportMessage(
                "Report submitted. City operators can now review it."
            );
        } catch (error) {
            setReportMessage(
                error instanceof Error
                    ? error.message
                    : "Unable to submit report."
            );
        } finally {
            setReportSubmitting(false);
        }
    }

    async function advanceIncident(incident: CityAlert) {
        const statuses = [
            "reported",
            "investigating",
            "response_active",
            "resolved",
        ];
        const currentIndex = statuses.indexOf(
            incident.status ?? "reported"
        );
        const nextStatus =
            statuses[(currentIndex + 1) % statuses.length];

        const response = await apiFetch(
            `/api/incidents/${incident.id}/status`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${localStorage.getItem("city-nexus-token") ?? ""}`,
                },
                body: JSON.stringify({ status: nextStatus }),
            }
        );

        if (!response.ok) {
            return;
        }

        setIncidents((currentIncidents) =>
            currentIncidents.map((currentIncident) =>
                currentIncident.id === incident.id
                    ? { ...currentIncident, status: nextStatus }
                    : currentIncident
            )
        );
    }

    async function toggleStatusHistory(incidentId: string) {
        if (!canManageIncidents) {
            return;
        }

        if (expandedHistoryId === incidentId) {
            setExpandedHistoryId(null);
            return;
        }

        try {
            const response = await apiFetch(
                `/api/incidents/${incidentId}/history`
            );
            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Unable to load incident history."
                );
            }

            setHistoryByIncident((currentHistory) => ({
                ...currentHistory,
                [incidentId]: result.data ?? [],
            }));
            setExpandedHistoryId(incidentId);
        } catch (historyError) {
            setError(
                historyError instanceof Error
                    ? historyError.message
                    : "Unable to load incident history."
            );
        }
    }


    const highPriorityCount =
        incidents.filter(
            (incident) =>
                incident.severity === "high"
        ).length;


    const visibleIncidents =
        incidents.filter(
            (incident) => {
                const searchText =
                    incidentSearch.trim().toLowerCase();

                if (searchText === "") {
                    return true;
                }

                return [
                    incident.title,
                    incident.description,
                    incident.recommendedAction ?? "",
                ].some(
                    (value) =>
                        value.toLowerCase().includes(searchText)
                );
            }
        );


    return (
        <section className="dashboard-page">

            <div className="page-heading">

                <div>

                    <p className="eyebrow">
                        INCIDENT MANAGEMENT
                    </p>

                    <h2>
                        City Incidents
                    </h2>

                    <p className="page-description">
                        Monitor active alerts and unusual
                        conditions across Coimbatore.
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
                                ? "Loading incidents"
                                : error
                                    ? "Incident service unavailable"
                                    : "Incident monitoring active"}
                        </strong>

                        <span>
                            {loading
                                ? "Connecting to City Nexus alerts..."
                                : error
                                    ? error
                                    : "Live city intelligence monitoring"}
                        </span>

                    </div>

                </div>

            </div>


            <div className="overview-grid">

                <article className="intelligence-card">

                    <div className="card-icon">
                        <Bell size={20} />
                    </div>

                    <div className="card-content">

                        <span className="card-label">
                            Active Alerts
                        </span>

                        <strong className="card-value">
                            {loading
                                ? "..."
                                : incidents.length}
                        </strong>

                        <span className="card-description">
                            Currently monitored alerts
                        </span>

                    </div>

                </article>


                <article className="intelligence-card">

                    <div className="card-icon">
                        <AlertTriangle size={20} />
                    </div>

                    <div className="card-content">

                        <span className="card-label">
                            High Priority
                        </span>

                        <strong className="card-value">
                            {loading
                                ? "..."
                                : highPriorityCount}
                        </strong>

                        <span className="card-description">
                            Critical city conditions
                        </span>

                    </div>

                </article>


                <article className="intelligence-card">

                    <div className="card-icon">
                        <CheckCircle2 size={20} />
                    </div>

                    <div className="card-content">

                        <span className="card-label">
                            System Status
                        </span>

                        <strong className="card-value">
                            {loading
                                ? "Checking"
                                : highPriorityCount > 0
                                    ? "Attention"
                                    : "Stable"}
                        </strong>

                        <span className="card-description">
                            Current operational status
                        </span>

                    </div>

                </article>

            </div>

            <section className="panel community-report-panel">
                <div className="panel-header">
                    <div>
                        <p className="panel-eyebrow">COMMUNITY SIGNAL</p>
                        <h3>Report a City Problem</h3>
                    </div>
                    <span className="coming-status">Operator review</span>
                </div>

                <form className="community-report-form" onSubmit={submitReport}>
                    <label>
                        Issue type
                        <select
                            value={report.type}
                            onChange={(event) =>
                                setReport({ ...report, type: event.target.value })
                            }
                        >
                            <option value="flooding">Flooding</option>
                            <option value="road_damage">Road damage</option>
                            <option value="accident">Accident</option>
                            <option value="streetlight">Streetlight</option>
                            <option value="pollution">Pollution</option>
                            <option value="water_shortage">Water shortage</option>
                        </select>
                    </label>

                    <label>
                        Title
                        <input
                            required
                            value={report.title}
                            placeholder="Short description of the issue"
                            onChange={(event) =>
                                setReport({ ...report, title: event.target.value })
                            }
                        />
                    </label>

                    <label className="community-report-form__wide">
                        Details
                        <textarea
                            required
                            value={report.description}
                            placeholder="What is happening and who may be affected?"
                            onChange={(event) =>
                                setReport({ ...report, description: event.target.value })
                            }
                        />
                    </label>

                    <label>
                        Severity
                        <select
                            value={report.severity}
                            onChange={(event) =>
                                setReport({ ...report, severity: event.target.value })
                            }
                        >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                        </select>
                    </label>

                    <label>
                        Latitude <span>(optional)</span>
                        <input
                            type="number"
                            step="any"
                            value={report.latitude}
                            onChange={(event) =>
                                setReport({ ...report, latitude: event.target.value })
                            }
                        />
                    </label>

                    <label>
                        Longitude <span>(optional)</span>
                        <input
                            type="number"
                            step="any"
                            value={report.longitude}
                            onChange={(event) =>
                                setReport({ ...report, longitude: event.target.value })
                            }
                        />
                    </label>

                    <button
                        type="submit"
                        className="run-simulation-button"
                        disabled={reportSubmitting}
                    >
                        {reportSubmitting ? "Submitting..." : "Submit report"}
                    </button>
                </form>

                {reportMessage && (
                    <p className="community-report-message">{reportMessage}</p>
                )}

                {myReports.length > 0 && (
                    <div className="community-report-history">
                        <div>
                            <strong>My submitted reports</strong>
                            <span>Stored locally and tracked by City Nexus</span>
                        </div>
                        {myReports.slice(0, 3).map((myReport) => (
                            <div className="community-report-history__item" key={myReport.id}>
                                <span>{myReport.title}</span>
                                <small>
                                    Ref {myReport.id.slice(0, 8)} · {myReport.status}
                                </small>
                            </div>
                        ))}
                    </div>
                )}
            </section>


            <section className="panel incident-rules-panel">

                <div className="panel-header">

                    <div>

                        <p className="panel-eyebrow">
                            DETECTION RULES
                        </p>

                        <h3>
                            When incidents are created
                        </h3>

                    </div>

                    <span className="coming-status">
                        Live thresholds
                    </span>

                </div>

                <div className="incident-rules-grid">

                    <div className="incident-rule">
                        <strong>Heavy rainfall</strong>
                        <span>Rainfall above 20 mm</span>
                    </div>

                    <div className="incident-rule">
                        <strong>High temperature</strong>
                        <span>Temperature above 35 C</span>
                    </div>

                    <div className="incident-rule">
                        <strong>High humidity</strong>
                        <span>Humidity above 85%</span>
                    </div>

                    <div className="incident-rule">
                        <strong>Severe congestion</strong>
                        <span>Congestion level 3 or higher</span>
                    </div>

                    <div className="incident-rule">
                        <strong>Moderate congestion</strong>
                        <span>Congestion level 2</span>
                    </div>

                    <div className="incident-rule">
                        <strong>Low traffic speed</strong>
                        <span>Average speed below 20 km/h</span>
                    </div>

                </div>

            </section>


            <section className="panel intelligence-summary">

                <div className="panel-header">

                    <div>

                        <p className="panel-eyebrow">
                            LIVE INCIDENTS
                        </p>

                        <h3>
                            Active Incidents
                        </h3>

                    </div>

                    <label className="region-search">

                        <Search size={17} />

                        <input
                            type="search"
                            placeholder="Search incidents"
                            list="incident-search-options"
                            value={incidentSearch}
                            onChange={(event) =>
                                setIncidentSearch(
                                    event.target.value
                                )
                            }
                        />

                        <datalist id="incident-search-options">
                            <option value="Heavy Rainfall Detected" />
                            <option value="High Temperature Alert" />
                            <option value="High Humidity Detected" />
                            <option value="Severe Traffic Congestion" />
                            <option value="Moderate Traffic Congestion" />
                            <option value="Low Traffic Speed" />
                            <option value="City Conditions Stable" />
                            <option value="traffic" />
                            <option value="congestion" />
                            <option value="rain" />
                            <option value="temperature" />
                            <option value="humidity" />
                            <option value="waterlogging" />
                        </datalist>

                    </label>

                    <span className="coming-status">

                        {loading
                            ? "Loading"
                            : `${incidents.length} Active`}

                    </span>

                </div>


                <div className="summary-content">

                    {loading && (

                        <p>
                            Loading live city incidents...
                        </p>

                    )}

                    {!loading && error && (

                        <p>
                            Unable to load incidents: {error}
                        </p>

                    )}

                    {!loading &&
                        !error &&
                        incidents.length === 0 && (

                        <p>
                            No active incidents detected.
                        </p>

                    )}

                    {!loading &&
                        !error &&
                        incidents.length > 0 &&
                        visibleIncidents.length === 0 && (

                        <p>
                            No active incident matches "{incidentSearch}".
                        </p>

                    )}

                    {!loading &&
                        !error &&
                        incidentSearch.trim() !== "" &&
                        visibleIncidents.length > 0 && (

                        <p className="region-search-status region-search-status--problem">
                            {visibleIncidents.length} active incident{visibleIncidents.length === 1 ? "" : "s"} found.
                        </p>

                    )}

                    {!loading &&
                        !error &&
                        visibleIncidents.map((incident) => (

                            <div
                                className="summary-line"
                                key={incident.id}
                            >

                                <AlertTriangle size={20} />

                                <div>

                                    <strong>
                                        {incident.title}
                                    </strong>

                                    <p>
                                        {incident.description}
                                    </p>

                                    {incident.recommendedAction && (

                                        <p>
                                            Recommended action: {incident.recommendedAction}
                                        </p>

                                    )}

                                    {incident.status && (
                                        <div className="incident-status-row">
                                            <span>
                                                Status: {incident.status.replace(/_/g, " ")}
                                            </span>
                                            {canManageIncidents && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => void advanceIncident(incident)}
                                                    >
                                                        Advance status
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => void toggleStatusHistory(incident.id)}
                                                    >
                                                        {expandedHistoryId === incident.id
                                                            ? "Hide history"
                                                            : "View history"}
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    )}

                                    {expandedHistoryId === incident.id && (
                                        <div className="incident-history">
                                            {(historyByIncident[incident.id] ?? []).length === 0
                                                ? "No status changes recorded."
                                                : historyByIncident[incident.id].map((entry) => (
                                                    <p key={entry.id}>
                                                        <Clock3 size={14} />
                                                        {entry.previous_status ?? "created"}
                                                        {" -> "}
                                                        {entry.new_status}
                                                        {" "}
                                                        {entry.changed_by_name
                                                            ? `by ${entry.changed_by_name} `
                                                            : ""}
                                                        {new Date(entry.changed_at).toLocaleString()}
                                                    </p>
                                                ))}
                                        </div>
                                    )}

                                    <button
                                        type="button"
                                        className="incident-simulation-button"
                                        onClick={() =>
                                            navigate("/simulation", {
                                                state: {
                                                    incident,
                                                },
                                            })
                                        }
                                    >
                                        <Play size={14} />
                                        Simulate impact
                                    </button>

                                    <button
                                        type="button"
                                        className="incident-map-button"
                                        onClick={() =>
                                            navigate("/digital-twin", {
                                                state: {
                                                    incident,
                                                },
                                            })
                                        }
                                    >
                                        <MapPin size={14} />
                                        Show on map
                                    </button>

                                    <span>
                                        <Clock3 size={14} />

                                        {new Date(
                                            incident.createdAt
                                        ).toLocaleString()}
                                    </span>

                                </div>

                            </div>

                        ))}

                </div>

            </section>

        </section>
    );
}

export default Incidents;