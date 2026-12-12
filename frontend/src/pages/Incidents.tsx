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

interface CommunityReport {
    id: string;
    reportedBy: string;
    type: string;
    title: string;
    description: string;
    severity: "low" | "medium" | "high";
    status: string;
    latitude: number | null;
    longitude: number | null;
    reportedAt: string;
    createdAt: string;
}

interface ApiListResponse<T> {
    success: boolean;
    message?: string;
    data?: T[];
    pagination?: {
        hasMore: boolean;
    };
}

async function fetchMyCommunityReports(): Promise<CommunityReport[]> {
    const response = await apiFetch("/api/community-reports/mine");
    const result = await response.json() as ApiListResponse<CommunityReport>;
    if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || "Unable to load your community reports.");
    }
    return result.data;
}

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

    const [alerts, setAlerts] =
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

    const [reportLoading, setReportLoading] =
        useState(true);

    const [reportError, setReportError] =
        useState<string | null>(null);

    const [editingReportId, setEditingReportId] =
        useState<string | null>(null);

    const [myReports, setMyReports] =
        useState<CommunityReport[]>([]);

    const [moderationReports, setModerationReports] =
        useState<CommunityReport[]>([]);

    const [moderationOffset, setModerationOffset] =
        useState(0);

    const [moderationHasMore, setModerationHasMore] =
        useState(false);

    const [moderationLoading, setModerationLoading] =
        useState(false);

    const [moderationError, setModerationError] =
        useState<string | null>(null);

    const [moderationUpdatingId, setModerationUpdatingId] =
        useState<string | null>(null);

    useEffect(() => {

        async function fetchIncidents() {
            setLoading(true);
            setError(null);
            const [alertsResult, incidentsResult] = await Promise.allSettled([
                apiFetch("/api/alerts"),
                apiFetch("/api/incidents"),
            ]);
            const failures: string[] = [];

            if (alertsResult.status === "fulfilled") {
                const result = await alertsResult.value.json() as ApiListResponse<CityAlert>;
                if (alertsResult.value.ok && result.success && result.data) {
                    setAlerts(result.data);
                } else {
                    failures.push(result.message || "Unable to load generated city alerts.");
                }
            } else {
                failures.push("Unable to connect to the alert service.");
            }

            if (incidentsResult.status === "fulfilled") {
                const result = await incidentsResult.value.json() as ApiListResponse<CityAlert>;
                if (incidentsResult.value.ok && result.success && result.data) {
                    setIncidents(result.data);
                } else {
                    failures.push(result.message || "Unable to load existing incidents.");
                }
            } else {
                failures.push("Unable to connect to the incident service.");
            }

            setError(failures.length > 0 ? failures.join(" ") : null);
            setLoading(false);
        }

        async function fetchReports() {
            setReportLoading(true);
            setReportError(null);
            try {
                setMyReports(await fetchMyCommunityReports());
            } catch (loadError) {
                setReportError(
                    loadError instanceof Error
                        ? loadError.message
                        : "Unable to load community reports."
                );
            } finally {
                setReportLoading(false);
            }
        }

        void fetchIncidents();
        void fetchReports();
    }, []);

    useEffect(() => {
        if (!canManageIncidents) {
            return;
        }

        let isCurrent = true;

        async function fetchReportsForReview() {
            setModerationLoading(true);
            setModerationError(null);
            try {
                const response = await apiFetch(
                    `/api/community-reports?limit=50&offset=${moderationOffset}`
                );
                const result =
                    await response.json() as ApiListResponse<CommunityReport>;
                if (!response.ok || !result.success || !result.data) {
                    throw new Error(
                        result.message || "Unable to load reports for review."
                    );
                }
                if (isCurrent) {
                    setModerationReports(result.data);
                    setModerationHasMore(result.pagination?.hasMore ?? false);
                }
            } catch (loadError) {
                if (isCurrent) {
                    setModerationError(
                        loadError instanceof Error
                            ? loadError.message
                            : "Unable to load reports for review."
                    );
                }
            } finally {
                if (isCurrent) {
                    setModerationLoading(false);
                }
            }
        }

        void fetchReportsForReview();
        return () => {
            isCurrent = false;
        };
    }, [canManageIncidents, moderationOffset]);

    async function submitReport(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setReportSubmitting(true);
        setReportMessage("");
        const isEditing = editingReportId !== null;

        try {
            const response = await apiFetch(
                editingReportId
                    ? `/api/community-reports/${editingReportId}`
                    : "/api/community-reports",
                {
                    method: editingReportId ? "PATCH" : "POST",
                    headers: {
                        "Content-Type": "application/json",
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

            setReport({
                type: "flooding",
                title: "",
                description: "",
                severity: "medium",
                latitude: "",
                longitude: "",
            });
            setEditingReportId(null);
            setReportMessage(
                isEditing
                    ? "Report updated."
                    : "Report submitted. City operators can now review it."
            );

            try {
                setMyReports(await fetchMyCommunityReports());
                setReportError(null);
            } catch (refreshError) {
                setReportError(
                    refreshError instanceof Error
                        ? `Report saved, but your report list could not be refreshed: ${refreshError.message}`
                        : "Report saved, but your report list could not be refreshed."
                );
            }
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

    function beginEditReport(communityReport: CommunityReport) {
        setEditingReportId(communityReport.id);
        setReport({
            type: communityReport.type,
            title: communityReport.title,
            description: communityReport.description,
            severity: communityReport.severity,
            latitude: communityReport.latitude?.toString() ?? "",
            longitude: communityReport.longitude?.toString() ?? "",
        });
        setReportMessage("");
    }

    async function deleteReport(reportId: string) {
        setReportError(null);
        try {
            const response = await apiFetch(
                `/api/community-reports/${reportId}`,
                { method: "DELETE" }
            );
            const result = await response.json() as { success?: boolean; message?: string };
            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to delete report.");
            }
            setMyReports(await fetchMyCommunityReports());
            if (editingReportId === reportId) {
                setEditingReportId(null);
                setReport({
                    type: "flooding",
                    title: "",
                    description: "",
                    severity: "medium",
                    latitude: "",
                    longitude: "",
                });
            }
        } catch (deleteError) {
            setReportError(
                deleteError instanceof Error
                    ? deleteError.message
                    : "Unable to delete report."
            );
        }
    }

    async function advanceCommunityReportStatus(report: CommunityReport) {
        if (!canManageIncidents) {
            return;
        }

        const statuses = [
            "reported",
            "investigating",
            "response_active",
            "resolved",
        ];
        const currentIndex = statuses.indexOf(report.status);
        const nextStatus = statuses[currentIndex + 1];
        if (nextStatus === undefined) {
            return;
        }

        setModerationUpdatingId(report.id);
        setModerationError(null);
        try {
            const response = await apiFetch(
                `/api/community-reports/${report.id}/status`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ status: nextStatus }),
                }
            );
            const result = await response.json() as {
                success?: boolean;
                message?: string;
                data?: CommunityReport;
            };
            if (!response.ok || !result.success || !result.data) {
                throw new Error(
                    result.message || "Unable to update community report status."
                );
            }
            const updatedReport = result.data;
            setModerationReports((currentReports) =>
                currentReports.map((currentReport) =>
                    currentReport.id === report.id
                        ? updatedReport
                        : currentReport
                )
            );
        } catch (updateError) {
            setModerationError(
                updateError instanceof Error
                    ? updateError.message
                    : "Unable to update community report status."
            );
        } finally {
            setModerationUpdatingId(null);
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
                },
                body: JSON.stringify({ status: nextStatus }),
            }
        );

        const result = await response.json() as { success?: boolean; message?: string };
        if (!response.ok || !result.success) {
            setError(result.message || "Unable to update incident status.");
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
        [...incidents, ...alerts].filter(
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

    const visibleAlerts =
        alerts.filter((alert) => {
            const searchText = incidentSearch.trim().toLowerCase();
            if (searchText === "") {
                return true;
            }
            return [
                alert.title,
                alert.description,
                alert.recommendedAction ?? "",
            ].some((value) => value.toLowerCase().includes(searchText));
        });

    function renderIncident(incident: CityAlert, isPersistentIncident: boolean) {
        const statusIndex = [
            "reported",
            "investigating",
            "response_active",
            "resolved",
        ].indexOf(incident.status ?? "reported");

        return (
            <div className="summary-line" key={incident.id}>
                <AlertTriangle size={20} />
                <div>
                    <strong>{incident.title}</strong>
                    <p>{incident.description}</p>
                    {incident.recommendedAction && (
                        <p>Recommended action: {incident.recommendedAction}</p>
                    )}
                    {isPersistentIncident && incident.status && (
                        <div className="incident-status-row">
                            <span>
                                Status: {incident.status.replace(/_/g, " ")}
                            </span>
                            {canManageIncidents && (
                                <>
                                    <button
                                        type="button"
                                        disabled={statusIndex < 0 || statusIndex >= 3}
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
                    {isPersistentIncident && expandedHistoryId === incident.id && (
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
                            navigate("/simulation", { state: { incident } })
                        }
                    >
                        <Play size={14} />
                        Simulate impact
                    </button>
                    <button
                        type="button"
                        className="incident-map-button"
                        onClick={() =>
                            navigate("/digital-twin", { state: { incident } })
                        }
                    >
                        <MapPin size={14} />
                        Show on map
                    </button>
                    <span>
                        <Clock3 size={14} />
                        {new Date(incident.createdAt).toLocaleString()}
                    </span>
                </div>
            </div>
        );
    }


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
                                : incidents.length + alerts.length}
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
                        <h3>{editingReportId ? "Edit Community Report" : "Report a City Problem"}</h3>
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
                            maxLength={255}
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
                            maxLength={5000}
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
                        {reportSubmitting
                            ? "Saving..."
                            : editingReportId
                                ? "Save changes"
                                : "Submit report"}
                    </button>
                    {editingReportId && (
                        <button
                            type="button"
                            onClick={() => {
                                setEditingReportId(null);
                                setReport({
                                    type: "flooding",
                                    title: "",
                                    description: "",
                                    severity: "medium",
                                    latitude: "",
                                    longitude: "",
                                });
                            }}
                        >
                            Cancel edit
                        </button>
                    )}
                </form>

                {reportMessage && (
                    <p className="community-report-message">{reportMessage}</p>
                )}

                {reportError && (
                    <p className="community-report-message" role="alert">
                        Unable to load or update community reports: {reportError}
                    </p>
                )}

                <div className="community-report-history">
                    <div>
                        <strong>My submitted reports</strong>
                        <span>
                            {reportLoading
                                ? "Loading reports from City Nexus..."
                                : "Reports are saved to your account"}
                        </span>
                    </div>
                    {!reportLoading && !reportError && myReports.length === 0 && (
                        <p>You have not submitted any community reports.</p>
                    )}
                    {myReports.map((myReport) => (
                            <div className="community-report-history__item" key={myReport.id}>
                                <span>{myReport.title}</span>
                                <small>
                                    Ref {myReport.id.slice(0, 8)} · {myReport.status}
                                </small>
                                {myReport.status === "reported" && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => beginEditReport(myReport)}
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => void deleteReport(myReport.id)}
                                        >
                                            Delete
                                        </button>
                                    </>
                                )}
                            </div>
                    ))}
                </div>

                {canManageIncidents && (
                    <div className="community-report-history">
                        <div>
                            <strong>Operator review queue</strong>
                            <span>
                                {moderationLoading
                                    ? "Loading reports for review..."
                                    : "Review submissions and advance their status"}
                            </span>
                        </div>
                        {moderationError && (
                            <p className="community-report-message" role="alert">
                                {moderationError}
                            </p>
                        )}
                        {!moderationLoading &&
                            !moderationError &&
                            moderationReports.length === 0 && (
                                <p>No community reports are waiting for review.</p>
                            )}
                        {moderationReports.map((communityReport) => {
                            const statusIndex = [
                                "reported",
                                "investigating",
                                "response_active",
                                "resolved",
                            ].indexOf(communityReport.status);
                            return (
                                <div
                                    className="community-report-history__item"
                                    key={communityReport.id}
                                >
                                    <span>
                                        <strong>{communityReport.title}</strong>
                                        <br />
                                        {communityReport.description}
                                    </span>
                                    <small>
                                        {communityReport.type.replace(/_/g, " ")} ·{" "}
                                        {communityReport.severity} · Reported by{" "}
                                        {communityReport.reportedBy.slice(0, 8)}
                                    </small>
                                    <small>
                                        Status: {communityReport.status.replace(/_/g, " ")}
                                    </small>
                                    <button
                                        type="button"
                                        disabled={
                                            statusIndex < 0 ||
                                            statusIndex >= 3 ||
                                            moderationUpdatingId === communityReport.id
                                        }
                                        onClick={() =>
                                            void advanceCommunityReportStatus(communityReport)
                                        }
                                    >
                                        {moderationUpdatingId === communityReport.id
                                            ? "Updating..."
                                            : "Advance status"}
                                    </button>
                                </div>
                            );
                        })}
                        <div>
                            <button
                                type="button"
                                disabled={moderationOffset === 0 || moderationLoading}
                                onClick={() =>
                                    setModerationOffset((offset) => Math.max(0, offset - 50))
                                }
                            >
                                Previous reports
                            </button>
                            <button
                                type="button"
                                disabled={!moderationHasMore || moderationLoading}
                                onClick={() => setModerationOffset((offset) => offset + 50)}
                            >
                                Next reports
                            </button>
                        </div>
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
                            : `${incidents.length + alerts.length} Active`}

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

                    {!loading && (
                        <>
                            <h4>Existing incidents (PostgreSQL)</h4>
                            {visibleIncidents.map((incident) =>
                                renderIncident(incident, true)
                            )}
                            {incidents.length === 0 && (
                                <p>No existing database incidents.</p>
                            )}

                            <h4>Generated city alerts</h4>
                            {visibleAlerts.map((alert) =>
                                renderIncident(alert, false)
                            )}
                            {alerts.length === 0 && (
                                <p>No generated city alerts.</p>
                            )}
                            {incidentSearch.trim() !== "" &&
                                visibleIncidents.length + visibleAlerts.length === 0 && (
                                    <p>
                                        No city incidents or alerts match "{incidentSearch}".
                                    </p>
                                )}
                        </>
                    )}

                </div>

            </section>

        </section>
    );
}

export default Incidents;