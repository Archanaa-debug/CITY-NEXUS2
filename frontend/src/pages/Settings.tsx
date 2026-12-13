import {
    Database,
    MapPin,
    Radio,
    ShieldCheck,
} from "lucide-react";

function Settings() {
    return (
        <section className="dashboard-page">

            <div className="page-heading">

                <div>

                    <p className="eyebrow">
                        SYSTEM SETTINGS
                    </p>

                    <h2>
                        Platform Configuration
                    </h2>

                    <p className="page-description">
                        Review the platform configuration and
                        responsibilities of its data services.
                    </p>

                </div>

            </div>

            <div className="dashboard-main-grid">

                <section className="panel">

                    <div className="panel-header">

                        <div>

                            <p className="panel-eyebrow">
                                CITY CONFIGURATION
                            </p>

                            <h3>
                                Active City
                            </h3>

                        </div>

                        <MapPin size={20} />

                    </div>

                    <div className="summary-content">

                        <p>
                            <strong>City:</strong> Coimbatore
                        </p>

                        <p>
                            <strong>Latitude:</strong> 11.0168
                        </p>

                        <p>
                            <strong>Longitude:</strong> 76.9558
                        </p>

                    </div>

                </section>

                <section className="panel">

                    <div className="panel-header">

                        <div>

                            <p className="panel-eyebrow">
                                DATA SERVICES
                            </p>

                            <h3>
                                Service Responsibilities
                            </h3>

                        </div>

                        <Radio size={20} />

                    </div>

                    <div className="summary-content">

                        <p>
                            Weather and traffic observations feed
                            urban intelligence and incident detection.
                        </p>

                        <p>
                            Generated alerts are derived from
                            observation data.
                        </p>

                        <p>
                            Community Reports use a separate
                            review workflow.
                        </p>

                    </div>

                </section>

            </div>

            <div className="dashboard-main-grid">

                <section className="panel">

                    <div className="panel-header">

                        <div>

                            <p className="panel-eyebrow">
                                DATABASE
                            </p>

                            <h3>
                                Data Stores
                            </h3>

                        </div>

                        <Database size={20} />

                    </div>

                    <div className="summary-content">

                        <p>
                            PostgreSQL/PostGIS stores urban
                            observations, incidents, analytics,
                            and geospatial data.
                        </p>

                        <p>
                            MongoDB stores user-submitted
                            Community Reports only.
                        </p>

                    </div>

                </section>

                <section className="panel">

                    <div className="panel-header">

                        <div>

                            <p className="panel-eyebrow">
                                PLATFORM STATUS
                            </p>

                            <h3>
                                Access Control
                            </h3>

                        </div>

                        <ShieldCheck size={20} />

                    </div>

                    <div className="summary-content">

                        <p>
                            New accounts receive the citizen role.
                        </p>

                        <p>
                            Operator/admin permissions gate report
                            moderation and incident status changes.
                        </p>

                        <p>
                            Platform Version: 2.0
                        </p>

                    </div>

                </section>

            </div>

        </section>
    );
}

export default Settings;