import { createHash } from "node:crypto";

import { Router, type NextFunction, type Request, type Response } from "express";

import {
    loginUser,
    registerUser,
} from "../services/authService.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { LoginRateLimiter } from "../services/loginRateLimiter.js";

const router = Router();

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const loginRateLimiter = new LoginRateLimiter(
    10_000,
    LOGIN_WINDOW_MS,
    5
);
const MAX_PASSWORD_LENGTH = 1024;

function getClientKey(req: Request): string {
    return req.ip ?? "unknown";
}

function getEmailKey(email: unknown): string {
    const normalizedEmail =
        typeof email === "string" ? email.trim().toLowerCase() : "";
    return createHash("sha256").update(normalizedEmail).digest("hex");
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidEmail(email: unknown): email is string {
    if (typeof email !== "string") {
        return false;
    }

    const normalizedEmail = email.trim();
    return normalizedEmail.length <= 255 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
}

function isValidPassword(password: unknown): password is string {
    return typeof password === "string" &&
        password.length >= 8 &&
        password.length <= MAX_PASSWORD_LENGTH &&
        /[a-z]/.test(password) &&
        /[A-Z]/.test(password) &&
        /\d/.test(password);
}

router.post(
    "/register",
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            res.setHeader("Cache-Control", "no-store");
            if (!isRecord(req.body)) {
                res.status(400).json({
                    success: false,
                    message: "Request body must be a JSON object.",
                });
                return;
            }
            const { email, fullName, password } = req.body;

            if (!isValidEmail(email) || typeof fullName !== "string" ||
                fullName.trim().length < 2 ||
                fullName.trim().length > 120 ||
                !isValidPassword(password)) {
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
            if (!isRecord(req.body)) {
                res.status(400).json({
                    success: false,
                    message: "Request body must be a JSON object.",
                });
                return;
            }
            const { email, password } = req.body;
            const clientKey = getClientKey(req);
            const emailKey = getEmailKey(email);

            if (loginRateLimiter.isLimited(clientKey)) {
                res.setHeader("Retry-After", String(LOGIN_WINDOW_MS / 1000));
                res.status(429).json({
                    success: false,
                    message: "Too many login attempts. Try again later.",
                });
                return;
            }

            const result = isValidEmail(email) &&
                typeof password === "string" &&
                password.length <= MAX_PASSWORD_LENGTH
                ? await loginUser(email, password)
                : null;

            if (!result) {
                loginRateLimiter.recordFailure(clientKey, emailKey);
                res.status(401).json({
                    success: false,
                    message: "Email or password is incorrect.",
                });
                return;
            }

            loginRateLimiter.clear(clientKey, emailKey);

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
