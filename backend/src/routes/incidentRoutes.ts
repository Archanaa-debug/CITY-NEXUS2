import { Router, type Request, type Response, type NextFunction } from "express";

import { pool } from "../database/database.js";
import {
    requireAuth,
    requireRole,
} from "../middleware/authMiddleware.js";

const router = Router();

const severityValues = ["low", "medium", "high"] as const;
type IncidentSeverity = typeof severityValues[number];

function getSeverityValue(value: unknown): number {
    if (value === "high" || value === 3 || value === "3") {
        return 3;
    }

    if (value === "medium" || value === 2 || value === "2") {
        return 2;
    }

    return 1;
}

function getSeverityLabel(value: number | null): IncidentSeverity {
    if (value !== null && value >= 3) {
        return "high";
    }

    if (value !== null && value >= 2) {
        return "medium";
    }

    return "low";
}

function getPageValue(
    value: unknown,
    fallback: number,
    maximum: number
): number {
    const parsed = Number(value);

    if (!Number.isInteger(parsed) || parsed < 0) {
        return fallback;
    }

    return Math.min(parsed, maximum);
}

router.get(
    "/",
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const limit = getPageValue(req.query.limit, 100, 100);
            const offset = getPageValue(req.query.offset, 0, 10_000);

            const result = await pool.query(`
                SELECT
                    id,
                    incident_type,
                    title,
                    description,
                    severity,
                    status,
                    reported_at,
                    started_at,
                    resolved_at,
                    ST_Y(location) AS latitude,
                    ST_X(location) AS longitude,
                    created_at,
                    updated_at
                FROM urban.incidents
                WHERE COALESCE(status, 'active') NOT IN ('resolved', 'closed')
                ORDER BY COALESCE(reported_at, created_at) DESC
                LIMIT $1 OFFSET $2;
            `, [limit, offset]);

            res.status(200).json({
                success: true,
                pagination: {
                    limit,
                    offset,
                    hasMore: result.rows.length === limit,
                },
                data: result.rows.map((row) => ({
                    id: row.id,
                    type: row.incident_type,
                    title: row.title || "Community reported incident",
                    description: row.description || "No description provided.",
                    severity: getSeverityLabel(
                        row.severity === null ? null : Number(row.severity)
                    ),
                    status: row.status || "reported",
                    latitude: row.latitude === null ? null : Number(row.latitude),
                    longitude: row.longitude === null ? null : Number(row.longitude),
                    reportedAt: row.reported_at || row.created_at,
                    startedAt: row.started_at,
                    resolvedAt: row.resolved_at,
                    updatedAt: row.updated_at,
                })),
            });
        } catch (error) {
            next(error);
        }
    }
);

router.post(
    "/",
    requireAuth,
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const {
                type,
                title,
                description,
                severity,
                latitude,
                longitude,
            } = req.body;

            if (
                typeof type !== "string" ||
                type.trim() === "" ||
                typeof title !== "string" ||
                title.trim() === "" ||
                typeof description !== "string" ||
                description.trim() === ""
            ) {
                res.status(400).json({
                    success: false,
                    message: "Type, title, and description are required.",
                });
                return;
            }

            const hasCoordinateInput =
                latitude !== "" &&
                latitude !== null &&
                latitude !== undefined &&
                longitude !== "" &&
                longitude !== null &&
                longitude !== undefined;
            const latitudeValue = Number(latitude);
            const longitudeValue = Number(longitude);
            const hasLocation =
                hasCoordinateInput &&
                Number.isFinite(latitudeValue) &&
                Number.isFinite(longitudeValue) &&
                latitudeValue >= -90 &&
                latitudeValue <= 90 &&
                longitudeValue >= -180 &&
                longitudeValue <= 180;

            const result = await pool.query(
                `
                    WITH new_incident AS (
                        INSERT INTO urban.incidents (
                            incident_type,
                            title,
                            description,
                            severity,
                            status,
                            reported_at,
                            location,
                            properties
                        ) VALUES (
                            $1, $2, $3, $4, 'reported', NOW(),
                            CASE
                                WHEN $5 THEN ST_SetSRID(ST_MakePoint($6, $7), 4326)
                                ELSE NULL
                            END,
                            $8::jsonb
                        )
                        RETURNING id, created_at
                    ),
                    new_history AS (
                        INSERT INTO urban.incident_status_history (
                            incident_id,
                            previous_status,
                            new_status,
                            changed_by
                        )
                        SELECT id, NULL, 'reported', $9
                        FROM new_incident
                    )
                    SELECT id, created_at FROM new_incident;
                `,
                [
                    type.trim().slice(0, 100),
                    title.trim().slice(0, 255),
                    description.trim(),
                    getSeverityValue(severity),
                    hasLocation,
                    longitudeValue,
                    latitudeValue,
                    JSON.stringify({ source: "community-report" }),
                    req.user?.id ?? null,
                ]
            );

            res.status(201).json({
                success: true,
                message: "Community report submitted for review.",
                data: {
                    id: result.rows[0].id,
                    status: "reported",
                    createdAt: result.rows[0].created_at,
                },
            });
        } catch (error) {
            next(error);
        }
    }
);

router.get(
    "/:id/history",
    requireAuth,
    requireRole("operator", "admin"),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await pool.query(
                `
                    SELECT
                        id,
                        previous_status,
                        new_status,
                        changed_by,
                        users.full_name AS changed_by_name,
                        changed_at
                    FROM urban.incident_status_history
                    LEFT JOIN urban.users
                        ON users.id = incident_status_history.changed_by
                    WHERE incident_id = $1
                    ORDER BY changed_at DESC;
                `,
                [req.params.id]
            );

            res.status(200).json({
                success: true,
                data: result.rows,
            });
        } catch (error) {
            next(error);
        }
    }
);

router.patch(
    "/:id/status",
    requireAuth,
    requireRole("operator", "admin"),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const allowedStatuses = [
                "reported",
                "investigating",
                "response_active",
                "resolved",
            ];

            if (!allowedStatuses.includes(req.body.status)) {
                res.status(400).json({
                    success: false,
                    message: "Invalid incident status.",
                    allowedStatuses,
                });
                return;
            }

            const client = await pool.connect();

            try {
                await client.query("BEGIN");

                const previous = await client.query<{ status: string | null }>(
                    `SELECT status FROM urban.incidents WHERE id = $1 FOR UPDATE`,
                    [req.params.id]
                );

                if (previous.rows.length === 0) {
                    await client.query("ROLLBACK");
                    res.status(404).json({
                        success: false,
                        message: "Incident not found.",
                    });
                    return;
                }

                const previousStatus = previous.rows[0]?.status ?? null;

                const result = await client.query(
                    `
                        UPDATE urban.incidents
                        SET
                            status = $1,
                            resolved_at = CASE
                                WHEN $1 = 'resolved' THEN NOW()
                                ELSE resolved_at
                            END,
                            updated_at = NOW()
                        WHERE id = $2
                        RETURNING id, status, updated_at;
                    `,
                    [req.body.status, req.params.id]
                );

                await client.query(
                    `
                        INSERT INTO urban.incident_status_history (
                            incident_id,
                            previous_status,
                            new_status,
                            changed_by
                        ) VALUES ($1, $2, $3, $4);
                    `,
                    [
                        req.params.id,
                        previousStatus,
                        req.body.status,
                        req.user?.id ?? null,
                    ]
                );

                await client.query("COMMIT");

                res.status(200).json({
                    success: true,
                    data: result.rows[0],
                });
            } catch (error) {
                await client.query("ROLLBACK");
                throw error;
            } finally {
                client.release();
            }
        } catch (error) {
            next(error);
        }
    }
);

export default router;
