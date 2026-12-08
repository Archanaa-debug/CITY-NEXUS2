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
                        View the current City Nexus platform
                        configuration and connected services.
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
                                Connected Services
                            </h3>

                        </div>

                        <Radio size={20} />

                    </div>

                    <div className="summary-content">

                        <p>
                            Weather Service: Active
                        </p>

                        <p>
                            Traffic Service: Active
                        </p>

                        <p>
                            City Intelligence: Active
                        </p>

                        <p>
                            Alert System: Active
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
                                Data Platform
                            </h3>

                        </div>

                        <Database size={20} />

                    </div>

                    <div className="summary-content">

                        <p>
                            PostgreSQL database connected.
                        </p>

                        <p>
                            PostGIS geospatial capabilities enabled.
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
                                Security
                            </h3>

                        </div>

                        <ShieldCheck size={20} />

                    </div>

                    <div className="summary-content">

                        <p>
                            City Nexus Backend: Operational
                        </p>

                        <p>
                            API Services: Healthy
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