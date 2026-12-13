import mongoose from "mongoose";

import {
    CommunityReportModel,
    type CommunityReport,
} from "../models/CommunityReport.js";

export class CommunityReportNotFoundError extends Error {
    constructor() {
        super("Community report not found.");
        this.name = "CommunityReportNotFoundError";
    }
}

export class CommunityReportNotEditableError extends Error {
    constructor() {
        super("Only reports in reported status can be edited by their owner.");
        this.name = "CommunityReportNotEditableError";
    }
}

export async function createCommunityReport(
    input: Pick<CommunityReport, "reportedBy" | "type" | "title" | "description" | "severity" | "location">
) {
    return CommunityReportModel.create(input);
}

export async function listMyCommunityReports(
    reportedBy: string,
    limit: number,
    offset: number
) {
    return CommunityReportModel.find({ reportedBy })
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(limit)
        .exec();
}

export async function listCommunityReports(
    limit: number,
    offset: number
) {
    return CommunityReportModel.find()
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(limit)
        .exec();
}

export async function getCommunityReport(
    id: string,
    reportedBy: string,
    canManageAll: boolean
) {
    const report = await CommunityReportModel.findById(id).exec();

    if (!report || (!canManageAll && report.reportedBy !== reportedBy)) {
        throw new CommunityReportNotFoundError();
    }

    return report;
}

export async function updateCommunityReport(
    id: string,
    reportedBy: string,
    canManageAll: boolean,
    updates: Partial<Pick<CommunityReport, "type" | "title" | "description" | "severity" | "location">>,
    clearLocation = false
) {
    const report = await getCommunityReport(id, reportedBy, canManageAll);

    if (!canManageAll && report.status !== "reported") {
        throw new CommunityReportNotEditableError();
    }

    const filter = canManageAll
        ? { _id: new mongoose.Types.ObjectId(id) }
        : {
            _id: new mongoose.Types.ObjectId(id),
            reportedBy,
            status: "reported" as const,
        };
    const update: {
        $set: typeof updates;
        $unset?: { location: 1 };
    } = { $set: updates };
    if (clearLocation) {
        update.$unset = { location: 1 };
    }

    const result = await CommunityReportModel.updateOne(
        filter,
        update,
        { runValidators: true }
    ).exec();

    if (result.matchedCount === 0) {
        const latest = await getCommunityReport(id, reportedBy, canManageAll);
        if (!canManageAll && latest.status !== "reported") {
            throw new CommunityReportNotEditableError();
        }
        throw new CommunityReportNotFoundError();
    }

    return getCommunityReport(id, reportedBy, canManageAll);
}

export async function updateCommunityReportStatus(
    id: string,
    status: CommunityReport["status"]
) {
    const report = await CommunityReportModel.findById(id).exec();

    if (!report) {
        throw new CommunityReportNotFoundError();
    }

    report.status = status;
    await report.save();
    return report;
}

export async function deleteCommunityReport(
    id: string,
    reportedBy: string,
    canManageAll: boolean
): Promise<void> {
    const report = await getCommunityReport(id, reportedBy, canManageAll);

    if (!canManageAll && report.status !== "reported") {
        throw new CommunityReportNotEditableError();
    }

    const filter = canManageAll
        ? { _id: new mongoose.Types.ObjectId(id) }
        : {
            _id: new mongoose.Types.ObjectId(id),
            reportedBy,
            status: "reported" as const,
        };
    const result = await CommunityReportModel.deleteOne(filter).exec();

    if (result.deletedCount === 0) {
        const latest = await getCommunityReport(id, reportedBy, canManageAll);
        if (!canManageAll && latest.status !== "reported") {
            throw new CommunityReportNotEditableError();
        }
        throw new CommunityReportNotFoundError();
    }
}
