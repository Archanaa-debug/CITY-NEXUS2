import mongoose from "mongoose";
import {
    Router,
    type NextFunction,
    type Request,
    type Response,
} from "express";

import { getMongoReadiness } from "../database/mongo.js";
import {
    communityReportSeverities,
    communityReportStatuses,
    communityReportTypes,
    type CommunityReport,
} from "../models/CommunityReport.js";
import {
    CommunityReportNotEditableError,
    CommunityReportNotFoundError,
    createCommunityReport,
    deleteCommunityReport,
    getCommunityReport,
    listCommunityReports,
    listMyCommunityReports,
    updateCommunityReport,
    updateCommunityReportStatus,
} from "../services/communityReportService.js";
import { requireRole } from "../middleware/authMiddleware.js";
import { parseGeographicCoordinate } from "../services/incidentValidation.js";

const router = Router();
const operatorRoles = ["operator", "admin"] as const;
const allowedReportFields = new Set([
    "type",
    "title",
    "description",
    "severity",
    "latitude",
    "longitude",
]);

interface ReportInput {
    type: typeof communityReportTypes[number];
    title: string;
    description: string;
    severity: typeof communityReportSeverities[number];
    location?: CommunityReport["location"];
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCommunityReportType(
    value: string
): value is typeof communityReportTypes[number] {
    return communityReportTypes.some((type) => type === value);
}

function parseReportInput(
    body: unknown,
    partial = false
): { value?: Partial<ReportInput>; error?: string; clearLocation?: boolean } {
    if (!isRecord(body)) {
        return { error: "Request body must be a JSON object." };
    }

    const unexpectedField = Object.keys(body).find(
        (key) => !allowedReportFields.has(key)
    );
    if (unexpectedField) {
        return { error: `Unexpected field: ${unexpectedField}.` };
    }

    const value: Partial<ReportInput> = {};
    for (const field of ["type", "title", "description"] as const) {
        const fieldValue = body[field];
        if (fieldValue === undefined && partial) {
            continue;
        }
        if (
            typeof fieldValue !== "string" ||
            fieldValue.trim() === "" ||
            fieldValue.trim().length > (
                field === "description" ? 5000 : field === "title" ? 255 : 100
            )
        ) {
            return {
                error: `${field} is required and must be within its maximum length.`,
            };
        }
        const normalizedValue = fieldValue.trim();
        if (field === "type") {
            if (!isCommunityReportType(normalizedValue)) {
                return {
                    error: `type must be one of: ${communityReportTypes.join(", ")}.`,
                };
            }
            value.type = normalizedValue;
        } else if (field === "title") {
            value.title = normalizedValue;
        } else {
            value.description = normalizedValue;
        }
    }

    if (body.severity !== undefined || !partial) {
        const severity = body.severity === undefined
            ? "medium"
            : body.severity;
        if (
            typeof severity !== "string" ||
            !communityReportSeverities.includes(
                severity as typeof communityReportSeverities[number]
            )
        ) {
            return {
                error: `severity must be one of: ${communityReportSeverities.join(", ")}.`,
            };
        }
        value.severity = severity as ReportInput["severity"];
    }

    const latitudeProvided = Object.prototype.hasOwnProperty.call(body, "latitude");
    const longitudeProvided = Object.prototype.hasOwnProperty.call(body, "longitude");

    if (latitudeProvided !== longitudeProvided) {
        return { error: "Latitude and longitude must be provided together." };
    }

    if (latitudeProvided && longitudeProvided) {
        const latitudeMissing =
            body.latitude === null ||
            body.latitude === undefined ||
            (typeof body.latitude === "string" && body.latitude.trim() === "");
        const longitudeMissing =
            body.longitude === null ||
            body.longitude === undefined ||
            (typeof body.longitude === "string" && body.longitude.trim() === "");

        if (latitudeMissing !== longitudeMissing) {
            return { error: "Latitude and longitude must be provided together." };
        }

        if (latitudeMissing && partial) {
            return { value, clearLocation: true };
        }

        if (latitudeMissing) {
            return { value };
        }

        const latitude = parseGeographicCoordinate(body.latitude);
        const longitude = parseGeographicCoordinate(body.longitude);
        if (latitude === undefined || longitude === undefined) {
            return { error: "Latitude and longitude must be numeric coordinates." };
        }
        if (
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
        ) {
            return { error: "Latitude or longitude is outside the valid range." };
        }
        value.location = {
            type: "Point",
            coordinates: [longitude, latitude],
        };
    }

    return { value };
}

function serializeReport(report: {
    _id: mongoose.Types.ObjectId;
    reportedBy: string;
    type: string;
    title: string;
    description: string;
    severity: string;
    status: string;
    location?: { coordinates: number[] };
    reportedAt: Date;
    createdAt: Date;
    updatedAt: Date;
}) {
    return {
        id: report._id.toString(),
        reportedBy: report.reportedBy,
        type: report.type,
        title: report.title,
        description: report.description,
        severity: report.severity,
        status: report.status,
        latitude: report.location?.coordinates[1] ?? null,
        longitude: report.location?.coordinates[0] ?? null,
        reportedAt: report.reportedAt,
        createdAt: report.createdAt,
        updatedAt: report.updatedAt,
    };
}

function parsePagination(
    value: unknown,
    fallback: number,
    maximum: number
): number | undefined {
    if (value === undefined) {
        return fallback;
    }
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed >= 0
        ? Math.min(parsed, maximum)
        : undefined;
}

function isMongoUnavailableError(error: Error): boolean {
    return [
        "MongoNetworkError",
        "MongoNetworkTimeoutError",
        "MongoServerSelectionError",
        "MongooseServerSelectionError",
        "MongoNotConnectedError",
    ].includes(error.name);
}

function getReportId(req: Request): string | undefined {
    const id = req.params.id;
    return typeof id === "string" ? id : undefined;
}

router.use((_req, res, next) => {
    if (getMongoReadiness().status !== "ready") {
        res.status(503).json({
            success: false,
            message: "Community report storage is unavailable.",
        });
        return;
    }
    next();
});

router.get("/mine", async (req: Request, res: Response, next: NextFunction) => {
    try {
        const limit = parsePagination(req.query.limit, 50, 100);
        const offset = parsePagination(req.query.offset, 0, 10_000);
        if (limit === undefined || offset === undefined) {
            res.status(400).json({
                success: false,
                message: "limit and offset must be non-negative integers.",
            });
            return;
        }
        const reports = await listMyCommunityReports(
            req.user!.id,
            limit + 1,
            offset
        );
        res.status(200).json({
            success: true,
            pagination: { limit, offset, hasMore: reports.length > limit },
            data: reports.slice(0, limit).map(serializeReport),
        });
    } catch (error) {
        next(error);
    }
});

router.get(
    "/",
    requireRole(...operatorRoles),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const limit = parsePagination(req.query.limit, 50, 100);
            const offset = parsePagination(req.query.offset, 0, 10_000);
            if (limit === undefined || offset === undefined) {
                res.status(400).json({
                    success: false,
                    message: "limit and offset must be non-negative integers.",
                });
                return;
            }
            const reports = await listCommunityReports(limit + 1, offset);
            res.status(200).json({
                success: true,
                pagination: { limit, offset, hasMore: reports.length > limit },
                data: reports.slice(0, limit).map(serializeReport),
            });
        } catch (error) {
            next(error);
        }
    }
);

router.post("/", async (req: Request, res: Response, next: NextFunction) => {
    try {
        const parsed = parseReportInput(req.body);
        if (!parsed.value || parsed.error) {
            res.status(400).json({ success: false, message: parsed.error });
            return;
        }

        const report = await createCommunityReport({
            ...parsed.value as ReportInput,
            reportedBy: req.user!.id,
        });
        res.status(201).json({
            success: true,
            message: "Community report submitted for review.",
            data: serializeReport(report),
        });
    } catch (error) {
        next(error);
    }
});

router.get("/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = getReportId(req);
        if (!id || !mongoose.isValidObjectId(id)) {
            res.status(400).json({ success: false, message: "Invalid report ID." });
            return;
        }
        const report = await getCommunityReport(
            id,
            req.user!.id,
            operatorRoles.includes(req.user!.role as typeof operatorRoles[number])
        );
        res.status(200).json({ success: true, data: serializeReport(report) });
    } catch (error) {
        next(error);
    }
});

router.patch("/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = getReportId(req);
        if (!id || !mongoose.isValidObjectId(id)) {
            res.status(400).json({ success: false, message: "Invalid report ID." });
            return;
        }
        const parsed = parseReportInput(req.body, true);
        if (
            !parsed.value ||
            parsed.error ||
            (Object.keys(parsed.value).length === 0 && !parsed.clearLocation)
        ) {
            res.status(400).json({
                success: false,
                message: parsed.error ?? "At least one editable field is required.",
            });
            return;
        }
        const report = await updateCommunityReport(
            id,
            req.user!.id,
            false,
            parsed.value,
            parsed.clearLocation
        );
        res.status(200).json({ success: true, data: serializeReport(report) });
    } catch (error) {
        next(error);
    }
});

router.patch(
    "/:id/status",
    requireRole(...operatorRoles),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = getReportId(req);
            if (!id || !mongoose.isValidObjectId(id)) {
                res.status(400).json({ success: false, message: "Invalid report ID." });
                return;
            }
            if (
                !isRecord(req.body) ||
                Object.keys(req.body).length !== 1 ||
                !communityReportStatuses.includes(
                    req.body.status as typeof communityReportStatuses[number]
                )
            ) {
                res.status(400).json({
                    success: false,
                    message: `status must be one of: ${communityReportStatuses.join(", ")}.`,
                });
                return;
            }
            const report = await updateCommunityReportStatus(
                id,
                req.body.status as CommunityReport["status"]
            );
            res.status(200).json({ success: true, data: serializeReport(report) });
        } catch (error) {
            next(error);
        }
    }
);

router.delete("/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = getReportId(req);
        if (!id || !mongoose.isValidObjectId(id)) {
            res.status(400).json({ success: false, message: "Invalid report ID." });
            return;
        }
        const canManageAll = operatorRoles.includes(
            req.user!.role as typeof operatorRoles[number]
        );
        await deleteCommunityReport(id, req.user!.id, canManageAll);
        res.status(200).json({
            success: true,
            message: "Community report deleted.",
        });
    } catch (error) {
        next(error);
    }
});

router.use((
    error: Error,
    _req: Request,
    res: Response,
    next: NextFunction
) => {
    if (error instanceof CommunityReportNotFoundError) {
        res.status(404).json({ success: false, message: error.message });
        return;
    }
    if (error instanceof CommunityReportNotEditableError) {
        res.status(403).json({ success: false, message: error.message });
        return;
    }
    if (
        error instanceof mongoose.Error.ValidationError ||
        error instanceof mongoose.Error.CastError
    ) {
        res.status(400).json({
            success: false,
            message: "Community report validation failed.",
            details: error.message,
        });
        return;
    }
    if (isMongoUnavailableError(error)) {
        res.status(503).json({
            success: false,
            message: "Community report storage is unavailable.",
        });
        return;
    }
    next(error);
});

export default router;
