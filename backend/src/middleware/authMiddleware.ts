import type { NextFunction, Request, Response } from "express";

import { authenticateToken, type AuthUser } from "../services/authService.js";

declare global {
    namespace Express {
        interface Request {
            user?: AuthUser;
        }
    }
}

export function requireAuth(
    req: Request,
    res: Response,
    next: NextFunction
): void {
    const authorization = req.header("authorization");
    const token = authorization?.startsWith("Bearer ")
        ? authorization.slice(7)
        : undefined;
    const user = authenticateToken(token);

    if (!user) {
        res.status(401).json({
            success: false,
            message: "Authentication required.",
        });
        return;
    }

    req.user = user;
    next();
}

export function requireRole(
    ...allowedRoles: string[]
): (req: Request, res: Response, next: NextFunction) => void {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            res.status(403).json({
                success: false,
                message: "You do not have permission to perform this action.",
            });
            return;
        }

        next();
    };
}
