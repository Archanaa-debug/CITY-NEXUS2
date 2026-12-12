import mongoose, { Schema } from "mongoose";

export const communityReportSeverities = [
    "low",
    "medium",
    "high",
] as const;

export const communityReportTypes = [
    "flooding",
    "road_damage",
    "accident",
    "streetlight",
    "pollution",
    "water_shortage",
] as const;

export const communityReportStatuses = [
    "reported",
    "investigating",
    "response_active",
    "resolved",
] as const;

export interface CommunityReport {
    reportedBy: string;
    type: typeof communityReportTypes[number];
    title: string;
    description: string;
    severity: typeof communityReportSeverities[number];
    status: typeof communityReportStatuses[number];
    location?: {
        type: "Point";
        coordinates: [number, number];
    };
    reportedAt: Date;
    createdAt: Date;
    updatedAt: Date;
}

const communityReportLocationSchema = new Schema(
    {
        type: {
            type: String,
            enum: ["Point"],
            required: true,
        },
        coordinates: {
            type: [Number],
            required: true,
            validate: {
                validator: (coordinates: number[]) => {
                    if (!Array.isArray(coordinates) || coordinates.length !== 2) {
                        return false;
                    }
                    const [longitude, latitude] = coordinates;
                    return longitude !== undefined &&
                        latitude !== undefined &&
                        Number.isFinite(longitude) &&
                        Number.isFinite(latitude) &&
                        longitude >= -180 &&
                        longitude <= 180 &&
                        latitude >= -90 &&
                        latitude <= 90;
                },
                message: "Location must contain valid longitude and latitude.",
            },
        },
    },
    { _id: false }
);

const communityReportSchema = new Schema<CommunityReport>(
    {
        reportedBy: {
            type: String,
            required: true,
            maxlength: 64,
        },
        type: {
            type: String,
            enum: communityReportTypes,
            required: true,
            trim: true,
            maxlength: 100,
        },
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 255,
        },
        description: {
            type: String,
            required: true,
            trim: true,
            maxlength: 5000,
        },
        severity: {
            type: String,
            enum: communityReportSeverities,
            required: true,
            default: "medium",
        },
        status: {
            type: String,
            enum: communityReportStatuses,
            required: true,
            default: "reported",
        },
        location: {
            type: communityReportLocationSchema,
            required: false,
        },
        reportedAt: {
            type: Date,
            required: true,
            default: Date.now,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

communityReportSchema.index({ reportedBy: 1, createdAt: -1 });
communityReportSchema.index({ location: "2dsphere" }, { sparse: true });

export const CommunityReportModel =
    (mongoose.models.CommunityReport as mongoose.Model<CommunityReport> | undefined) ??
    mongoose.model<CommunityReport>(
        "CommunityReport",
        communityReportSchema
    );
