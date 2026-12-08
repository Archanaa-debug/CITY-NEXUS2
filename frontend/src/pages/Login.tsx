import { useState } from "react";
import type { FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";

import { apiFetch } from "../services/api";

function Login() {
    const navigate = useNavigate();
    const [registerMode, setRegisterMode] = useState(false);
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    if (localStorage.getItem("city-nexus-token")) {
        return <Navigate to="/dashboard" replace />;
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setLoading(true);
        setError("");

        try {
            const response = await apiFetch(
                `/api/auth/${registerMode ? "register" : "login"}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        ...(registerMode ? { fullName } : {}),
                        email,
                        password,
                    }),
                }
            );
            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to authenticate.");
            }

            localStorage.setItem("city-nexus-token", result.data.token);
            localStorage.setItem("city-nexus-user", JSON.stringify(result.data.user));
            navigate("/dashboard", { replace: true });
        } catch (submissionError) {
            setError(
                submissionError instanceof Error
                    ? submissionError.message
                    : "Unable to authenticate."
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="auth-page">
            <section className="auth-panel">
                <div className="auth-brand-mark">CN</div>
                <p className="eyebrow">CITY NEXUS</p>
                <h1>{registerMode ? "Create your account" : "Welcome back"}</h1>
                <p className="auth-intro">
                    Secure access to live urban intelligence and civic response tools.
                </p>

                <form onSubmit={submit} className="auth-form">
                    {registerMode && (
                        <label>
                            Full name
                            <input
                                required
                                value={fullName}
                                onChange={(event) => setFullName(event.target.value)}
                                autoComplete="name"
                            />
                        </label>
                    )}
                    <label>
                        Email
                        <input
                            required
                            type="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            autoComplete="email"
                        />
                    </label>
                    <label>
                        Password
                        <input
                            required
                            {...(registerMode
                                ? {
                                    minLength: 8,
                                    pattern: "(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}",
                                }
                                : {})}
                            type="password"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            autoComplete={registerMode ? "new-password" : "current-password"}
                        />
                    </label>
                    {error && <p className="auth-error">{error}</p>}
                    <button type="submit" disabled={loading}>
                        {loading
                            ? "Connecting..."
                            : registerMode
                                ? "Create account"
                                : "Sign in"}
                    </button>
                </form>

                <button
                    type="button"
                    className="auth-switch"
                    onClick={() => {
                        setRegisterMode(!registerMode);
                        setError("");
                    }}
                >
                    {registerMode
                        ? "Already have an account? Sign in"
                        : "New to City Nexus? Create an account"}
                </button>
            </section>
        </main>
    );
}

export default Login;
