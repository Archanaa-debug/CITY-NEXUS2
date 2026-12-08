import { NavLink, Outlet } from "react-router-dom";

import {
    Activity,
    BarChart3,
    Bell,
    Building2,
    Map,
    Menu,
    Play,
    Settings,
    ShieldCheck,
    X,
} from "lucide-react";

import { useState } from "react";

const navigationItems = [
    {
        label: "Command Center",
        path: "/dashboard",
        icon: Activity,
    },
    {
        label: "Digital Twin",
        path: "/digital-twin",
        icon: Map,
    },
    {
        label: "Incidents",
        path: "/incidents",
        icon: Bell,
    },
    {
        label: "Urban Analytics",
        path: "/analytics",
        icon: BarChart3,
    },
    {
        label: "Decision Simulation",
        path: "/simulation",
        icon: Play,
    },
];

function AppLayout() {
    const [mobileMenuOpen, setMobileMenuOpen] =
        useState(false);

    return (
        <div className="app-shell">

            {/* Mobile Overlay */}

            {mobileMenuOpen && (
                <button
                    type="button"
                    className="mobile-overlay"
                    aria-label="Close navigation"
                    onClick={() =>
                        setMobileMenuOpen(false)
                    }
                />
            )}

            {/* Sidebar */}

            <aside
                className={`app-sidebar ${
                    mobileMenuOpen
                        ? "app-sidebar--open"
                        : ""
                }`}
            >

                {/* Brand */}

                <div className="sidebar-header">

                    <div className="brand-mark">
                        <Building2
                            size={22}
                            strokeWidth={2.2}
                        />
                    </div>

                    <div className="brand-content">
                        <h1>City Nexus</h1>
                        <span>Urban Intelligence</span>
                    </div>

                    <button
                        type="button"
                        className="mobile-close-button"
                        onClick={() =>
                            setMobileMenuOpen(false)
                        }
                        aria-label="Close menu"
                    >
                        <X size={20} />
                    </button>

                </div>

                {/* System Status */}

                <div className="sidebar-status">

                    <span className="status-dot" />

                    <div>
                        <strong>
                            System Online
                        </strong>

                        <span>
                            Live data services
                        </span>
                    </div>

                </div>

                {/* Navigation */}

                <nav className="main-navigation">

                    <p className="navigation-label">
                        PLATFORM
                    </p>

                    {navigationItems.map((item) => {
                        const Icon = item.icon;

                        return (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                className={({ isActive }) =>
                                    `navigation-link ${
                                        isActive
                                            ? "navigation-link--active"
                                            : ""
                                    }`
                                }
                                onClick={() =>
                                    setMobileMenuOpen(false)
                                }
                            >
                                <Icon size={19} />

                                <span>
                                    {item.label}
                                </span>

                            </NavLink>
                        );
                    })}

                    {/* System Section */}

                    <p className="navigation-label navigation-label--secondary">
                        SYSTEM
                    </p>

                    <NavLink
                        to="/settings"
                        className={({ isActive }) =>
                            `navigation-link ${
                                isActive
                                    ? "navigation-link--active"
                                    : ""
                            }`
                        }
                        onClick={() =>
                            setMobileMenuOpen(false)
                        }
                    >
                        <Settings size={19} />

                        <span>
                            Settings
                        </span>

                    </NavLink>

                </nav>

                {/* Sidebar Footer */}

                <div className="sidebar-footer">

                    <div className="security-indicator">

                        <ShieldCheck size={18} />

                        <div>

                            <strong>
                                Secure Platform
                            </strong>

                            <span>
                                City Nexus v2.0
                            </span>

                        </div>

                    </div>

                </div>

            </aside>

            {/* Main Application */}

            <div className="app-main">

                {/* Topbar */}

                <header className="topbar">

                    <button
                        type="button"
                        className="mobile-menu-button"
                        onClick={() =>
                            setMobileMenuOpen(true)
                        }
                        aria-label="Open navigation"
                    >
                        <Menu size={22} />
                    </button>

                    <div className="topbar-location">

                        <span className="location-label">
                            CITY
                        </span>

                        <strong>
                            Coimbatore
                        </strong>

                    </div>

                    <div className="topbar-actions">

                        <div className="live-indicator">

                            <span className="live-dot" />

                            <span>
                                Live
                            </span>

                        </div>

                        <span className="topbar-divider" />

                        <span className="topbar-time">
                            Urban Operations
                        </span>

                        <button
                            type="button"
                            className="logout-button"
                            onClick={() => {
                                localStorage.removeItem("city-nexus-token");
                                localStorage.removeItem("city-nexus-user");
                                window.location.href = "/login";
                            }}
                        >
                            Sign out
                        </button>

                    </div>

                </header>

                {/* Page Content */}

                <main className="app-content">
                    <Outlet />
                </main>

            </div>

        </div>
    );
}

export default AppLayout;