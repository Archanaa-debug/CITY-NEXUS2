const API_BASE_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

const API_TIMEOUT_MS = 15000;

export async function apiFetch(
    input: string,
    init: RequestInit = {}
): Promise<Response> {
    const headers = new Headers(init.headers);

    const token = localStorage.getItem("city-nexus-token");

    headers.set("Content-Type", "application/json");

    if (token) {
        headers.set("Authorization", `Bearer ${token}`);
    }

    const requestUrl = input.startsWith("http")
        ? input
        : `${API_BASE_URL}${input}`;

    const controller = new AbortController();

    const timeout = window.setTimeout(() => {
        controller.abort();
    }, API_TIMEOUT_MS);

    if (init.signal) {
        if (init.signal.aborted) {
            controller.abort();
        } else {
            init.signal.addEventListener(
                "abort",
                () => controller.abort(),
                { once: true }
            );
        }
    }

    const canRetry =
        !init.method ||
        init.method.toUpperCase() === "GET";

    try {
        let response = await fetch(requestUrl, {
            ...init,
            headers,
            signal: controller.signal,
        });

        if (
            canRetry &&
            [502, 503, 504].includes(response.status)
        ) {
            await new Promise(resolve =>
                setTimeout(resolve, 250)
            );

            response = await fetch(requestUrl, {
                ...init,
                headers,
                signal: controller.signal,
            });
        }

        if (
            response.status === 401 &&
            !window.location.pathname.startsWith("/login")
        ) {
            localStorage.removeItem("city-nexus-token");
            localStorage.removeItem("city-nexus-user");

            window.location.assign("/login");
        }

        return response;
    } finally {
        window.clearTimeout(timeout);
    }
}