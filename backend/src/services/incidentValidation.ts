export interface ParsedIncidentCoordinates {
    hasLocation: boolean;
    latitude: number | null;
    longitude: number | null;
}

function isMissingCoordinate(value: unknown): boolean {
    return value === undefined ||
        value === null ||
        (typeof value === "string" && value.trim() === "");
}

export function parseGeographicCoordinate(value: unknown): number | undefined {
    if (typeof value === "number") {
        return Number.isFinite(value) ? value : undefined;
    }

    if (
        typeof value !== "string" ||
        !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())
    ) {
        return undefined;
    }

    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
}

export function parseIncidentCoordinates(
    latitudeInput: unknown,
    longitudeInput: unknown
): ParsedIncidentCoordinates | undefined {
    const latitudeMissing = isMissingCoordinate(latitudeInput);
    const longitudeMissing = isMissingCoordinate(longitudeInput);

    if (latitudeMissing !== longitudeMissing) {
        return undefined;
    }

    if (latitudeMissing) {
        return {
            hasLocation: false,
            latitude: null,
            longitude: null,
        };
    }

    const latitude = parseGeographicCoordinate(latitudeInput);
    const longitude = parseGeographicCoordinate(longitudeInput);
    if (
        latitude === undefined ||
        longitude === undefined ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
    ) {
        return undefined;
    }

    return {
        hasLocation: true,
        latitude,
        longitude,
    };
}

export function isValidIncidentId(value: unknown): value is string {
    return typeof value === "string" &&
        /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}
