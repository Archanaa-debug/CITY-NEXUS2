import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import test from "node:test";
import "dotenv/config";

process.env.DATABASE_PASSWORD ??= "test-password";

interface ApiResponse {
    success: boolean;
    message?: string;
    data?: ApiReport[] | ApiReport;
    pagination?: {
        hasMore: boolean;
    };
}

interface ApiReport {
    id: string;
    reportedBy: string;
    title: string;
    status: string;
    latitude: number | null;
    longitude: number | null;
}

function createToken(
    secret: string,
    user: { id: string; email: string; fullName: string; role: string }
): string {
    const payload = Buffer.from(JSON.stringify({
        ...user,
        exp: Math.floor(Date.now() / 1000) + 60 * 60,
    })).toString("base64url");
    const signature = createHmac("sha256", secret)
        .update(payload)
        .digest("base64url");
    return `${payload}.${signature}`;
}

async function readJson(response: Response): Promise<ApiResponse> {
    return response.json() as Promise<ApiResponse>;
}

function validateMongoTestUri(uri: string): string {
    let parsedUri: URL;
    try {
        parsedUri = new URL(uri);
    } catch {
        throw new Error("MONGODB_TEST_URI must be a valid MongoDB URL.");
    }

    const databaseName = parsedUri.pathname.replace(/^\/|\/+$/g, "");
    const isLoopbackHost = [
        "localhost",
        "127.0.0.1",
        "[::1]",
    ].includes(parsedUri.hostname);

    if (
        parsedUri.protocol !== "mongodb:" ||
        !isLoopbackHost ||
        databaseName !== "city_nexus_test"
    ) {
        throw new Error(
            "Refusing MongoDB integration tests unless MONGODB_TEST_URI targets local city_nexus_test."
        );
    }

    return uri;
}

const integrationEnabled =
    process.env.RUN_MONGO_INTEGRATION_TESTS === "true";

test("MongoDB integration accepts only the local test database", () => {
    const localUri = "mongodb://127.0.0.1:27017/city_nexus_test";

    assert.equal(validateMongoTestUri(localUri), localUri);
    assert.throws(
        () => validateMongoTestUri("mongodb://127.0.0.1:27017/city_nexus"),
        /local city_nexus_test/
    );
    assert.throws(
        () => validateMongoTestUri("mongodb://db.example.test/city_nexus_test"),
        /local city_nexus_test/
    );
    assert.throws(
        () => validateMongoTestUri("mongodb+srv://cluster.example.test/city_nexus_test"),
        /local city_nexus_test/
    );
});

test(
    "community report API enforces CRUD ownership and operator workflow",
    { skip: !integrationEnabled },
    async () => {
        const mongoUri = process.env.MONGODB_TEST_URI?.trim() ||
            "mongodb://127.0.0.1:27017/city_nexus_test";
        validateMongoTestUri(mongoUri);

        const secret = process.env.AUTH_SECRET ??
            "city-nexus-development-auth-secret-change-me";
        const ownerId = randomUUID();
        const otherUserId = randomUUID();
        const operatorId = randomUUID();
        const ownerToken = createToken(secret, {
            id: ownerId,
            email: "report-owner@example.test",
            fullName: "Report Owner",
            role: "citizen",
        });
        const otherToken = createToken(secret, {
            id: otherUserId,
            email: "other-user@example.test",
            fullName: "Other User",
            role: "citizen",
        });
        const operatorToken = createToken(secret, {
            id: operatorId,
            email: "operator@example.test",
            fullName: "City Operator",
            role: "operator",
        });

        const { connectMongo, disconnectMongo, getMongoReadiness } =
            await import("../src/database/mongo.js");
        const { CommunityReportModel } =
            await import("../src/models/CommunityReport.js");
        const { default: app } = await import("../src/app.js");
        const createdIds: string[] = [];

        await connectMongo(mongoUri);
        const server = app.listen(0);
        const address = server.address();
        if (!address || typeof address === "string") {
            await disconnectMongo();
            throw new Error("Unable to start community report integration server.");
        }
        const baseUrl = `http://127.0.0.1:${address.port}`;

        try {
            await CommunityReportModel.init();

            const createResponse = await fetch(`${baseUrl}/api/community-reports`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${ownerToken}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    type: "road_damage",
                    title: "Test report",
                    description: "A test-only community report.",
                    severity: "medium",
                    latitude: 11.0168,
                    longitude: 76.9558,
                }),
            });
            const created = await readJson(createResponse);
            assert.equal(createResponse.status, 201);
            assert.equal(created.success, true);
            assert.ok(created.data && !Array.isArray(created.data));
            const createdReport = created.data as Exclude<ApiResponse["data"], undefined | unknown[]>;
            createdIds.push(createdReport.id);
            assert.equal(createdReport.reportedBy, ownerId);
            assert.equal(createdReport.status, "reported");
            assert.equal(createdReport.latitude, 11.0168);
            assert.equal(createdReport.longitude, 76.9558);

            const storedReport = await CommunityReportModel
                .findById(createdReport.id)
                .exec();
            assert.equal(storedReport?.location?.type, "Point");
            assert.deepEqual(
                storedReport?.location?.coordinates,
                [76.9558, 11.0168]
            );

            for (const invalidBody of [
                {
                    type: "unlisted_category",
                    title: "Invalid category",
                    description: "This must be rejected.",
                    severity: "medium",
                },
                {
                    type: "road_damage",
                    title: "Invalid severity",
                    description: "This must be rejected.",
                    severity: "urgent",
                },
                {
                    type: "road_damage",
                    title: "Null severity",
                    description: "This must be rejected.",
                    severity: null,
                },
                {
                    type: "road_damage",
                    title: "Invalid coordinates",
                    description: "This must be rejected.",
                    severity: "medium",
                    latitude: 95,
                    longitude: 200,
                },
                {
                    type: "road_damage",
                    title: "Non-numeric coordinates",
                    description: "This must be rejected.",
                    severity: "medium",
                    latitude: true,
                    longitude: 76.9558,
                },
                {
                    type: "road_damage",
                    title: "Non-decimal coordinates",
                    description: "This must be rejected.",
                    severity: "medium",
                    latitude: "0x10",
                    longitude: 76.9558,
                },
                {
                    type: "road_damage",
                    title: "Partial coordinate pair",
                    description: "This must be rejected.",
                    severity: "medium",
                    latitude: "",
                },
            ]) {
                const invalidCreateResponse = await fetch(
                    `${baseUrl}/api/community-reports`,
                    {
                        method: "POST",
                        headers: {
                            Authorization: `Bearer ${ownerToken}`,
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify(invalidBody),
                    }
                );
                assert.equal(invalidCreateResponse.status, 400);
            }

            const ownerReportsResponse = await fetch(
                `${baseUrl}/api/community-reports/mine`,
                { headers: { Authorization: `Bearer ${ownerToken}` } }
            );
            const ownerReports = await readJson(ownerReportsResponse);
            assert.equal(ownerReportsResponse.status, 200);
            assert.ok(Array.isArray(ownerReports.data));
            assert.ok(ownerReports.data.some((report) => report.id === createdReport.id));

            const singlePageResponse = await fetch(
                `${baseUrl}/api/community-reports/mine?limit=1&offset=0`,
                { headers: { Authorization: `Bearer ${ownerToken}` } }
            );
            const singlePage = await readJson(singlePageResponse);
            assert.equal(singlePageResponse.status, 200);
            assert.ok(Array.isArray(singlePage.data));
            assert.equal(singlePage.data.length, 1);
            assert.equal(singlePage.pagination?.hasMore, false);

            const ownerReadResponse = await fetch(
                `${baseUrl}/api/community-reports/${createdReport.id}`,
                { headers: { Authorization: `Bearer ${ownerToken}` } }
            );
            const ownerRead = await readJson(ownerReadResponse);
            assert.equal(ownerReadResponse.status, 200);
            assert.ok(ownerRead.data && !Array.isArray(ownerRead.data));
            assert.equal(ownerRead.data.id, createdReport.id);

            const otherReportsResponse = await fetch(
                `${baseUrl}/api/community-reports/mine`,
                { headers: { Authorization: `Bearer ${otherToken}` } }
            );
            const otherReports = await readJson(otherReportsResponse);
            assert.equal(otherReportsResponse.status, 200);
            assert.deepEqual(otherReports.data, []);
            assert.equal(otherReports.pagination?.hasMore, false);

            const otherReadResponse = await fetch(
                `${baseUrl}/api/community-reports/${createdReport.id}`,
                { headers: { Authorization: `Bearer ${otherToken}` } }
            );
            assert.equal(otherReadResponse.status, 404);

            const citizenListResponse = await fetch(
                `${baseUrl}/api/community-reports`,
                { headers: { Authorization: `Bearer ${ownerToken}` } }
            );
            assert.equal(citizenListResponse.status, 403);

            const operatorListResponse = await fetch(
                `${baseUrl}/api/community-reports`,
                { headers: { Authorization: `Bearer ${operatorToken}` } }
            );
            const operatorReports = await readJson(operatorListResponse);
            assert.equal(operatorListResponse.status, 200);
            assert.ok(Array.isArray(operatorReports.data));
            assert.ok(
                operatorReports.data.some((report) => report.id === createdReport.id)
            );

            const updateResponse = await fetch(
                `${baseUrl}/api/community-reports/${createdReport.id}`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${ownerToken}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ title: "Updated test report" }),
                }
            );
            assert.equal(updateResponse.status, 200);
            const updated = await readJson(updateResponse);
            assert.ok(updated.data && !Array.isArray(updated.data));
            assert.equal(updated.data.title, "Updated test report");

            for (const partialCoordinates of [
                { latitude: "" },
                { longitude: "" },
                { latitude: 11.0168, longitude: "" },
                { severity: null },
            ]) {
                const invalidUpdateResponse = await fetch(
                    `${baseUrl}/api/community-reports/${createdReport.id}`,
                    {
                        method: "PATCH",
                        headers: {
                            Authorization: `Bearer ${ownerToken}`,
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify(partialCoordinates),
                    }
                );
                assert.equal(invalidUpdateResponse.status, 400);
            }

            const clearLocationResponse = await fetch(
                `${baseUrl}/api/community-reports/${createdReport.id}`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${ownerToken}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ latitude: "", longitude: "" }),
                }
            );
            assert.equal(clearLocationResponse.status, 200);
            const clearedLocation = await readJson(clearLocationResponse);
            assert.ok(clearedLocation.data && !Array.isArray(clearedLocation.data));
            assert.equal(clearedLocation.data.latitude, null);
            assert.equal(clearedLocation.data.longitude, null);
            const storedWithoutLocation = await CommunityReportModel
                .findById(createdReport.id)
                .exec();
            assert.equal(storedWithoutLocation?.location, undefined);

            const statusResponse = await fetch(
                `${baseUrl}/api/community-reports/${createdReport.id}/status`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${operatorToken}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ status: "investigating" }),
                }
            );
            assert.equal(statusResponse.status, 200);
            const statusResult = await readJson(statusResponse);
            assert.ok(statusResult.data && !Array.isArray(statusResult.data));
            assert.equal(statusResult.data.status, "investigating");

            const lockedUpdateResponse = await fetch(
                `${baseUrl}/api/community-reports/${createdReport.id}`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${ownerToken}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ title: "Too late" }),
                }
            );
            assert.equal(lockedUpdateResponse.status, 403);

            const deleteResponse = await fetch(
                `${baseUrl}/api/community-reports/${createdReport.id}`,
                {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${operatorToken}` },
                }
            );
            assert.equal(deleteResponse.status, 200);
            createdIds.length = 0;

            const draftResponse = await fetch(
                `${baseUrl}/api/community-reports`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${ownerToken}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        type: "road_damage",
                        title: "Owner deletable draft",
                        description: "A draft report owned by the test citizen.",
                    }),
                }
            );
            const draft = await readJson(draftResponse);
            assert.equal(draftResponse.status, 201);
            assert.ok(draft.data && !Array.isArray(draft.data));
            const draftReport = draft.data as Exclude<ApiResponse["data"], undefined | unknown[]>;
            createdIds.push(draftReport.id);

            const ownerDeleteResponse = await fetch(
                `${baseUrl}/api/community-reports/${draftReport.id}`,
                {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${ownerToken}` },
                }
            );
            assert.equal(ownerDeleteResponse.status, 200);
            createdIds.length = 0;
        } finally {
            try {
                await new Promise<void>((resolve, reject) => {
                    server.close((error) => error ? reject(error) : resolve());
                });
                if (createdIds.length > 0) {
                    await CommunityReportModel.deleteMany({
                        _id: { $in: createdIds },
                        reportedBy: ownerId,
                    });
                }
            } finally {
                await disconnectMongo();
                assert.deepEqual(getMongoReadiness(), { status: "unavailable" });
            }
        }
    }
);
