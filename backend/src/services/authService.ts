import {
    createHmac,
    randomBytes,
    scrypt as scryptCallback,
    timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

import { pool } from "../database/database.js";
import { env } from "../config/env.js";

const scrypt = promisify(scryptCallback);
const tokenLifetimeSeconds = 60 * 60 * 8;

export async function ensureAuthSchema(): Promise<void> {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS urban.users (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            email VARCHAR(255) NOT NULL UNIQUE,
            full_name VARCHAR(120) NOT NULL,
            password_hash TEXT NOT NULL,
            role VARCHAR(50) NOT NULL DEFAULT 'citizen',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_users_email
        ON urban.users(email);
    `);
}

export interface AuthUser {
    id: string;
    email: string;
    fullName: string;
    role: string;
}

interface TokenPayload extends AuthUser {
    exp: number;
}

function normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
}

async function hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString("hex");
    const derivedKey = await scrypt(password, salt, 64) as Buffer;
    return `${salt}:${derivedKey.toString("hex")}`;
}

let dummyPasswordHash: Promise<string> | undefined;

async function verifyPassword(
    password: string,
    storedHash: string
): Promise<boolean> {
    const [salt, keyHex] = storedHash.split(":");

    if (
        !salt ||
        !keyHex ||
        !/^[a-f0-9]{32}$/i.test(salt) ||
        !/^[a-f0-9]{128}$/i.test(keyHex)
    ) {
        return false;
    }

    const expectedKey = Buffer.from(keyHex, "hex");
    const actualKey = await scrypt(password, salt, expectedKey.length) as Buffer;

    return expectedKey.length === actualKey.length &&
        timingSafeEqual(expectedKey, actualKey);
}

function signPayload(payload: TokenPayload): string {
    const encodedPayload = Buffer.from(
        JSON.stringify(payload)
    ).toString("base64url");
    const signature = createHmac(
        "sha256",
        env.authSecret
    )
        .update(encodedPayload)
        .digest("base64url");

    return `${encodedPayload}.${signature}`;
}

function readToken(token: string): TokenPayload | null {
    const parts = token.split(".");
    if (parts.length !== 2) {
        return null;
    }

    const [encodedPayload, signature] = parts;

    if (
        !encodedPayload ||
        !signature ||
        !/^[A-Za-z0-9_-]+$/.test(encodedPayload) ||
        !/^[A-Za-z0-9_-]+$/.test(signature)
    ) {
        return null;
    }

    const expectedSignature = createHmac(
        "sha256",
        env.authSecret
    )
        .update(encodedPayload)
        .digest("base64url");

    const providedSignature = Buffer.from(signature);
    const expectedSignatureBuffer = Buffer.from(expectedSignature);
    if (providedSignature.length !== expectedSignatureBuffer.length ||
        !timingSafeEqual(
            providedSignature,
            expectedSignatureBuffer
        )) {
        return null;
    }

    try {
        const payload = JSON.parse(
            Buffer.from(encodedPayload, "base64url").toString("utf8")
        ) as TokenPayload;

        if (
            typeof payload.id !== "string" ||
            typeof payload.email !== "string" ||
            typeof payload.fullName !== "string" ||
            typeof payload.role !== "string" ||
            typeof payload.exp !== "number" ||
            !Number.isFinite(payload.exp)
        ) {
            return null;
        }

        return payload.exp > Math.floor(Date.now() / 1000)
            ? payload
            : null;
    } catch {
        return null;
    }
}

function createToken(user: AuthUser): string {
    return signPayload({
        ...user,
        exp: Math.floor(Date.now() / 1000) + tokenLifetimeSeconds,
    });
}

function toUser(row: Record<string, string>): AuthUser {
    return {
        id: String(row.id),
        email: String(row.email),
        fullName: String(row.full_name),
        role: String(row.role),
    };
}

export async function registerUser(
    email: string,
    fullName: string,
    password: string
): Promise<{ user: AuthUser; token: string }> {
    const normalizedEmail = normalizeEmail(email);
    const passwordHash = await hashPassword(password);
    const result = await pool.query(
        `
            INSERT INTO urban.users (email, full_name, password_hash)
            VALUES ($1, $2, $3)
            RETURNING id, email, full_name, role;
        `,
        [normalizedEmail, fullName.trim(), passwordHash]
    );
    const user = toUser(result.rows[0]);

    return { user, token: createToken(user) };
}

export async function loginUser(
    email: string,
    password: string
): Promise<{ user: AuthUser; token: string } | null> {
    const result = await pool.query(
        `
            SELECT id, email, full_name, password_hash, role
            FROM urban.users
            WHERE email = $1
            LIMIT 1;
        `,
        [normalizeEmail(email)]
    );

    const row = result.rows[0];

    if (!row) {
        dummyPasswordHash ??= hashPassword(
            "city-nexus-unknown-account-password"
        );
        await verifyPassword(password, await dummyPasswordHash);
        return null;
    }

    if (!(await verifyPassword(password, row.password_hash))) {
        return null;
    }

    const user = toUser(row);
    return { user, token: createToken(user) };
}

export function authenticateToken(
    token: string | undefined
): AuthUser | null {
    if (!token) {
        return null;
    }

    const payload = readToken(token);

    if (!payload) {
        return null;
    }

    return {
        id: payload.id,
        email: payload.email,
        fullName: payload.fullName,
        role: payload.role,
    };
}
