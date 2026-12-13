import mongoose from "mongoose";

export async function connectMongo(uri: string): Promise<void> {
    await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 5_000,
    });

    console.log(
        `MongoDB connected to database "${mongoose.connection.name}".`
    );
}

export function getMongoReadiness():
    | { status: "ready"; database: string }
    | { status: "unavailable" } {
    if (
        mongoose.connection.readyState !== 1 ||
        !mongoose.connection.name
    ) {
        return { status: "unavailable" };
    }

    return {
        status: "ready",
        database: mongoose.connection.name,
    };
}

export async function disconnectMongo(): Promise<void> {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
        console.log("MongoDB connection closed.");
    }
}
