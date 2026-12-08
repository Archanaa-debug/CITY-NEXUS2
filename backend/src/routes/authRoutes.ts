import { Router, type NextFunction, type Request, type Response } from "express";

import {
    loginUser,
    registerUser,
} from "../services/authService.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

const loginAttempts = new Map<string, {
    count: number;
    firstAttemptAt: number;
}>();

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;

function getClientKey(req: Request, email: unknown): string {
    return `${req.ip ?? "unknown"}:${typeof email === "string" ? email.trim().toLowerCase() : "unknown"}`;
}

function isLoginRateLimited(key: string): boolean {
    const attempt = loginAttempts.get(key);

    if (!attempt) {
        return false;
    }

    if (Date.now() - attempt.firstAttemptAt >= LOGIN_WINDOW_MS) {
        loginAttempts.delete(key);
        return false;
    }

    return attempt.count >= MAX_LOGIN_ATTEMPTS;
}

function recordFailedLogin(key: string): void {
    const now = Date.now();

    for (const [storedKey, storedAttempt] of loginAttempts) {
        if (now - storedAttempt.firstAttemptAt >= LOGIN_WINDOW_MS) {
            loginAttempts.delete(storedKey);
        }
    }

    const attempt = loginAttempts.get(key);

    if (!attempt || now - attempt.firstAttemptAt >= LOGIN_WINDOW_MS) {
        loginAttempts.set(key, {
            count: 1,
            firstAttemptAt: now,
        });
        return;
    }

    attempt.count += 1;
}

function isValidEmail(email: unknown): email is string {
    return typeof email === "string" &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidPassword(password: unknown): password is string {
    return typeof password === "string" &&
        password.length >= 8 &&
        /[a-z]/.test(password) &&
        /[A-Z]/.test(password) &&
        /\d/.test(password);
}

router.post(
    "/register",
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            res.setHeader("Cache-Control", "no-store");
            const { email, fullName, password } = req.body;

            if (!isValidEmail(email) || typeof fullName !== "string" ||
                fullName.trim().length < 2 || !isValidPassword(password)) {
                res.status(400).json({
                    success: false,
                    message: "Enter a valid name, email, and password with 8+ characters, uppercase, lowercase, and a number.",
                });
                return;
            }

            const result = await registerUser(email, fullName, password);
            res.status(201).json({ success: true, data: result });
        } catch (error) {
            if (error instanceof Error && "code" in error && error.code === "23505") {
                res.status(409).json({
                    success: false,
                    message: "An account with this email already exists.",
                });
                return;
            }
            next(error);
        }
    }
);

router.post(
    "/login",
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            res.setHeader("Cache-Control", "no-store");
            const { email, password } = req.body;
            const clientKey = getClientKey(req, email);

            if (isLoginRateLimited(clientKey)) {
                res.setHeader("Retry-After", String(LOGIN_WINDOW_MS / 1000));
                res.status(429).json({
                    success: false,
                    message: "Too many login attempts. Try again later.",
                });
                return;
            }

            const result = isValidEmail(email) && typeof password === "string"
                ? await loginUser(email, password)
                : null;

            if (!result) {
                recordFailedLogin(clientKey);
                res.status(401).json({
                    success: false,
                    message: "Email or password is incorrect.",
                });
                return;
            }

            loginAttempts.delete(clientKey);

            res.status(200).json({ success: true, data: result });
        } catch (error) {
            next(error);
        }
    }
);

router.get(
    "/me",
    requireAuth,
    (req: Request, res: Response) => {
        res.setHeader("Cache-Control", "no-store");
        res.status(200).json({ success: true, data: req.user });
    }
);

export default router;
