import {
    BrowserRouter,
    Navigate,
    Route,
    Routes,
} from "react-router-dom";

import { useEffect, useState } from "react";

import AppLayout from "./layouts/AppLayout";

import Dashboard from "./pages/Dashboard";
import DigitalTwin from "./pages/DigitalTwin";
import Incidents from "./pages/Incidents";
import UrbanAnalytics from "./pages/UrbanAnalytics";
import Simulation from "./pages/Simulation";
import Settings from "./pages/Settings";
import Login from "./pages/Login";

import { apiFetch } from "./services/api";

function ProtectedLayout() {
    const token = localStorage.getItem("city-nexus-token");

    const [sessionValid, setSessionValid] =
        useState<boolean | null>(token ? null : false);

    useEffect(() => {
        if (!token) {
            setSessionValid(false);
            return;
        }

        let active = true;

        async function validateSession() {
            try {
                const response = await apiFetch("/api/auth/me");

                const result = await response.json();

                if (
                    !response.ok ||
                    !result.success ||
                    !result.data
                ) {
                    throw new Error("Session validation failed.");
                }

                localStorage.setItem(
                    "city-nexus-user",
                    JSON.stringify(result.data)
                );

                if (active) {
                    setSessionValid(true);
                }
            } catch {
                if (active) {
                    localStorage.removeItem("city-nexus-token");
                    localStorage.removeItem("city-nexus-user");
                    setSessionValid(false);
                }
            }
        }

        void validateSession();

        return () => {
            active = false;
        };
    }, [token]);

    if (sessionValid === null) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <div className="text-center">
                    <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />

                    <p className="mt-3 text-sm text-slate-600">
                        Validating session...
                    </p>
                </div>
            </div>
        );
    }

    return sessionValid ? (
        <AppLayout />
    ) : (
        <Navigate to="/login" replace />
    );
}

function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route
                    path="/login"
                    element={<Login />}
                />

                <Route element={<ProtectedLayout />}>
                    <Route
                        path="/"
                        element={
                            <Navigate
                                to="/dashboard"
                                replace
                            />
                        }
                    />

                    <Route
                        path="/dashboard"
                        element={<Dashboard />}
                    />

                    <Route
                        path="/digital-twin"
                        element={<DigitalTwin />}
                    />

                    <Route
                        path="/incidents"
                        element={<Incidents />}
                    />

                    <Route
                        path="/analytics"
                        element={<UrbanAnalytics />}
                    />

                    <Route
                        path="/simulation"
                        element={<Simulation />}
                    />

                    <Route
                        path="/settings"
                        element={<Settings />}
                    />
                </Route>

                <Route
                    path="*"
                    element={
                        <Navigate
                            to="/dashboard"
                            replace
                        />
                    }
                />
            </Routes>
        </BrowserRouter>
    );
}

export default App;

