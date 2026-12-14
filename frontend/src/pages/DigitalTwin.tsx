import React, {
useCallback,
useEffect,
useMemo,
useRef,
useState,
} from "react";

import {
Activity,
AlertTriangle,
Car,
Cloud,
Droplets,
Gauge,
MapPin,
RefreshCw,
Thermometer,
Wind,
} from "lucide-react";

import {
CircleMarker,
GeoJSON,
MapContainer,
Popup,
TileLayer,
useMap,
} from "react-leaflet";

import type {
Feature,
FeatureCollection,
Geometry,
} from "geojson";
import type { Layer, LatLngExpression } from "leaflet";

import "leaflet/dist/leaflet.css";

const CITY_CENTER: [number, number] = [11.0168, 76.9558];

const DEFAULT_API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000";

type MapView =
| "traffic"
| "temperature"
| "humidity"
| "flooding"
| "accident";
type SelectedMapView = MapView | "all";

const SCENARIO_VIEWS: MapView[] = [
    "traffic",
    "temperature",
    "humidity",
    "flooding",
    "accident",
];

const SCENARIO_LABELS: Record<MapView, string> = {
    traffic: "Traffic",
    temperature: "Temperature",
    humidity: "Humidity",
    flooding: "Flooding",
    accident: "Accident Risk",
};

type Severity = "low" | "medium" | "high";

interface MapBounds {
    north: number;
    south: number;
    east: number;
    west: number;
}

function isValidMapCoordinate(value: unknown): value is number[] {
    if (!Array.isArray(value)) return false;
    const [longitude, latitude] = value;
    return typeof longitude === "number" &&
        typeof latitude === "number" &&
        Number.isFinite(longitude) &&
        Number.isFinite(latitude) &&
        Math.abs(longitude) <= 180 &&
        Math.abs(latitude) <= 90;
}

async function fetchCurrentTraffic(
    apiBaseUrl: string,
    allowRefresh: boolean
): Promise<TrafficData[]> {
    let rows = extractRows<TrafficData>(
        await fetchApi(apiBaseUrl, "/api/traffic/latest")
    );

    const usableReadings = rows.filter(
        (item) =>
            getNumber(item, ["congestionLevel"], null) !== null ||
            getNumber(item, ["averageSpeed"], null) !== null
    ).length;

    if (allowRefresh && usableReadings < 10) {
        await fetchApi(apiBaseUrl, "/api/traffic/refresh", "POST");
        rows = extractRows<TrafficData>(
            await fetchApi(apiBaseUrl, "/api/traffic/latest")
        );
    }

    return rows;
}

interface WeatherData {
temperature_c: number | null;
humidity_percent: number | null;
wind_speed_mps: number | null;
rainfall_mm: number | null;
weather_condition: string;
}

interface TrafficData {
id: string;
roadId?: string | null;
vehicleCount?: number | null;
regionName?: string;
averageSpeed?: number | null;
congestionLevel?: number | null;
observedAt?: string;
latitude?: number | null;
longitude?: number | null;
geometry?: {
    type: string;
    coordinates: unknown;
} | null;
}

interface IncidentData {
id: string;
type: string;
title: string;
description?: string;
severity: string;
status?: string;
latitude: number | null;
longitude: number | null;
}

interface DigitalTwinProps {
apiBaseUrl?: string;
}

interface RoadMarker {
id: string;
scenario: MapView;
name: string;
nameIsEstimated: boolean;
position: [number, number];
severity: Severity | "unknown";
value: number | null;
unit: string;
valueSource: string;
incidentCount: number;
trafficEstimateDistanceMeters: number | null;
}

interface RoadMarkerGroup {
    id: string;
    name: string;
    latitudeTotal: number;
    longitudeTotal: number;
    positionCount: number;
    properties: Record<string, unknown>;
    trafficItem?: TrafficData;
}

interface RoadEdge {
    from: string;
    to: string;
    length: number;
    coordinates: number[][];
    midpoint: [number, number];
    oneWay: boolean;
    name: string;
}

interface RouteQueueEntry {
    node: string;
    distance: number;
}

interface RouteStep {
    node: string;
    edge: RoadEdge;
    from: string;
}

const EMPTY_ROADS: FeatureCollection = {
type: "FeatureCollection",
features: [],
};

const ROAD_MARKER_LIMIT = 500;
const ROAD_NAME_GRID_SIZE = 0.0025;
const ROAD_NAME_MATCH_LIMIT_METERS = 150;
const MAIN_ROAD_TYPES = new Set([
    "motorway",
    "motorway_link",
    "primary",
    "primary_link",
    "secondary",
    "secondary_link",
    "tertiary",
    "tertiary_link",
    "trunk",
    "trunk_link",
]);
const COIMBATORE_BOUNDS = {
    north: 11.3,
    south: 10.75,
    east: 77.3,
    west: 76.65,
};

function getToken(): string {
return localStorage.getItem("city-nexus-token") ?? "";
}

async function fetchApi(
apiBaseUrl: string,
endpoint: string,
method = "GET"
): Promise<unknown> {
const token = getToken();


const response = await fetch(
    `${apiBaseUrl}${endpoint}`,
    {
        method,
        headers: {
            "Content-Type": "application/json",
            ...(token
                ? { Authorization: `Bearer ${token}` }
                : {}),
        },
        signal: AbortSignal.timeout(30000),
    }
);

if (!response.ok) {
    throw new Error(
        `${endpoint}: ${response.status} ${response.statusText}`
    );
}

return response.json();


}

function asRecord(value: unknown): Record<string, unknown> | null {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? value as Record<string, unknown>
        : null;
}

function extractRows<T>(result: unknown): T[] {
    if (Array.isArray(result)) return result as T[];

    const root = asRecord(result);
    const data = asRecord(root?.data);
    const candidates = [
        root?.data,
        data?.rows,
        root?.rows,
        data?.data,
    ];

    for (const candidate of candidates) {
        if (Array.isArray(candidate)) return candidate as T[];
    }

    return [];
}

function isRoadFeature(value: unknown): value is Feature {
    const feature = asRecord(value);
    const geometry = asRecord(feature?.geometry);
    return feature?.type === "Feature" &&
        geometry !== null &&
        Array.isArray(geometry.coordinates) &&
        (geometry.type === "LineString" ||
            geometry.type === "MultiLineString");
}

function extractRoads(result: unknown): FeatureCollection {
    const root = asRecord(result);
    const data = asRecord(root?.data);
    const nestedData = asRecord(data?.data);
    const possibleValues = [
        nestedData,
        root?.data,
        root?.roads,
        data?.roads,
        root,
    ];

    for (const value of possibleValues) {
        const collection = asRecord(value);
        if (!collection || !Array.isArray(collection.features)) continue;

        return {
            type: "FeatureCollection",
            features: collection.features.filter(isRoadFeature),
        };
    }

    return EMPTY_ROADS;
}

function extractWeather(result: unknown): WeatherData {
    const root = asRecord(result);
    const nestedData = asRecord(asRecord(root?.data)?.data);
    const data = nestedData ?? asRecord(root?.data) ?? root;
    const condition = data?.weather_condition ?? data?.weatherCondition;

    return {
    temperature_c: getNumber(
        data,
        ["temperature_c", "temperature"],
        null
    ),

    humidity_percent: getNumber(
        data,
        ["humidity_percent", "humidity"],
        null
    ),

    wind_speed_mps: getNumber(
        data,
        ["wind_speed_mps", "windSpeed"],
        null
    ),

    rainfall_mm: getNumber(
        data,
        ["rainfall_mm", "rainfall"],
        null
    ),

    weather_condition: typeof condition === "string"
        ? condition
        : "Weather unavailable",
};


}

async function fetchCurrentWeather(apiBaseUrl: string): Promise<WeatherData> {
    let weather: WeatherData;
    try {
        weather = extractWeather(
            await fetchApi(apiBaseUrl, "/api/weather/current")
        );
    } catch (error) {
        if (!(error instanceof Error) || !error.message.includes("404")) {
            throw error;
        }

        await fetchApi(apiBaseUrl, "/api/weather/refresh", "POST");
        weather = extractWeather(
            await fetchApi(apiBaseUrl, "/api/weather/current")
        );
    }

    if (
        weather.temperature_c === null ||
        weather.humidity_percent === null ||
        weather.rainfall_mm === null
    ) {
        await fetchApi(apiBaseUrl, "/api/weather/refresh", "POST");
        weather = extractWeather(
            await fetchApi(apiBaseUrl, "/api/weather/current")
        );
    }

    if (
        weather.temperature_c === null &&
        weather.humidity_percent === null &&
        weather.rainfall_mm === null
    ) {
        throw new Error(
            "Weather API returned no temperature, humidity, or rainfall readings."
        );
    }

    return weather;
}

function getNumber(
properties: unknown,
keys: readonly string[],
fallback: number | null
): number | null {
const record = asRecord(properties);
if (!record) return fallback;

for (const key of keys) {
const value = record[key];

    const numberValue =
        typeof value === "number"
            ? value
            : typeof value === "string" && value.trim() !== ""
                ? Number(value)
                : Number.NaN;

    if (
        Number.isFinite(numberValue)
    ) {
        return numberValue;
    }
}

return fallback;


}

function classify(
value: number | null,
lowLimit: number,
mediumLimit: number
): Severity | "unknown" {
if (value === null || !Number.isFinite(value)) {
return "unknown";
}


if (value <= lowLimit) return "low";
if (value <= mediumLimit) return "medium";

return "high";


}

function getTrafficRiskLevel(
    trafficItem: TrafficData | undefined,
    properties: Record<string, unknown>
): number | null {
    const congestion =
        getNumber(trafficItem, ["congestionLevel"], null) ??
        getNumber(properties, ["congestionLevel", "congestion_level"], null);
    if (congestion !== null) return congestion;

    const speed = getNumber(trafficItem, ["averageSpeed"], null);
    if (speed === null) return null;
    if (speed < 20) return 3;
    if (speed < 40) return 2;
    return 1;
}

function getSeverity(
properties: unknown,
view: MapView,
weather: WeatherData,
trafficItem?: TrafficData
): Severity | "unknown" {
const roadProperties = asRecord(properties) ?? {};
if (view === "temperature") {
const value = getNumber(
roadProperties,
["temperature_c", "temperature", "temp"],
weather.temperature_c
);


    return classify(value, 30, 35);
}

if (view === "humidity") {
    const value = getNumber(
        roadProperties,
        ["humidity_percent", "humidity"],
        weather.humidity_percent
    );

    return classify(value, 60, 75);
}

if (view === "flooding") {
    const value = getNumber(
        roadProperties,
        ["rainfall_mm", "rainfall", "precipitation"],
        weather.rainfall_mm
    );

    return classify(value, 2, 10);
}

const congestion = getTrafficRiskLevel(trafficItem, roadProperties);

return classify(congestion, 1, 2);


}

function getColor(severity: Severity): string {
if (severity === "high") return "#ef4444";
if (severity === "medium") return "#f59e0b";


return "#22c55e";


}

function getMarkerColor(severity: Severity | "unknown"): string {
    return severity === "unknown" ? "#64748b" : getColor(severity);
}

function getScenarioColor(scenario: MapView): string {
    switch (scenario) {
        case "traffic":
            return "#2563eb";
        case "temperature":
            return "#dc2626";
        case "humidity":
            return "#0891b2";
        case "flooding":
            return "#7c3aed";
        case "accident":
            return "#c2410c";
    }
}

function distanceMeters(
    first: [number, number],
    second: [number, number]
): number {
    const radians = (degrees: number) => degrees * Math.PI / 180;
    const latitudeDelta = radians(second[0] - first[0]);
    const longitudeDelta = radians(second[1] - first[1]);
    const value =
        Math.sin(latitudeDelta / 2) ** 2 +
        Math.cos(radians(first[0])) *
            Math.cos(radians(second[0])) *
            Math.sin(longitudeDelta / 2) ** 2;

    return 6_371_000 * 2 * Math.atan2(
        Math.sqrt(value),
        Math.sqrt(1 - value)
    );
}

function getTrafficPosition(item: TrafficData): [number, number] | null {
    const latitude = Number(item.latitude);
    const longitude = Number(item.longitude);
    if (
        Number.isFinite(latitude) &&
        Number.isFinite(longitude) &&
        Math.abs(latitude) <= 90 &&
        Math.abs(longitude) <= 180
    ) {
        return [latitude, longitude];
    }

    const geometry = item.geometry;
    if (!geometry) return null;

    const lineCoordinates: unknown[] = [];
    if (geometry.type === "LineString" && Array.isArray(geometry.coordinates)) {
        lineCoordinates.push(...geometry.coordinates);
    } else if (
        geometry.type === "MultiLineString" &&
        Array.isArray(geometry.coordinates)
    ) {
        for (const line of geometry.coordinates) {
            if (Array.isArray(line)) lineCoordinates.push(...line);
        }
    } else {
        return null;
    }

    const validCoordinates = lineCoordinates.filter(isValidMapCoordinate);
    if (validCoordinates.length === 0) return null;

    const midpoint = validCoordinates[Math.floor(validCoordinates.length / 2)];
    if (!midpoint || midpoint[0] === undefined || midpoint[1] === undefined) {
        return null;
    }
    return [midpoint[1], midpoint[0]];
}

function getNearestTrafficItem(
    position: [number, number],
    traffic: TrafficData[]
): { item: TrafficData; distanceMeters: number } | undefined {
    let nearest: TrafficData | undefined;
    let nearestDistance = Infinity;

    for (const item of traffic) {
        if (
            getTrafficRiskLevel(item, {}) === null ||
            (
                item.observedAt &&
                Date.now() - new Date(item.observedAt).getTime() >
                    2 * 60 * 60 * 1000
            )
        ) {
            continue;
        }
        const trafficPosition = getTrafficPosition(item);
        if (!trafficPosition) continue;

        const distance = distanceMeters(position, trafficPosition);
        if (distance < nearestDistance) {
            nearest = item;
            nearestDistance = distance;
        }
    }

    return nearest
        ? { item: nearest, distanceMeters: nearestDistance }
        : undefined;
}

function getAccidentRisk(
    position: [number, number],
    incidents: IncidentData[],
    incidentsAvailable: boolean
): { severity: Severity | "unknown"; count: number } {
    if (!incidentsAvailable) {
        return { severity: "unknown", count: 0 };
    }

    const nearby = incidents
        .map((incident) => ({
            incident,
            distance: distanceMeters(
                position,
                [Number(incident.latitude), Number(incident.longitude)]
            ),
        }))
        .filter(({ distance }) => distance <= 750);

    if (nearby.length === 0) {
        return { severity: "low", count: 0 };
    }

    const closest = nearby.reduce((best, current) =>
        current.distance < best.distance ? current : best
    );
    const incidentSeverity = getIncidentSeverity(closest.incident.severity);

    if (closest.distance <= 250) {
        return { severity: incidentSeverity, count: nearby.length };
    }

    return {
        severity: incidentSeverity === "high" ? "high" : "medium",
        count: nearby.length,
    };
}

function geometryCoordinates(geometry: Geometry): number[][] {
    if (geometry.type === "LineString") {
        return geometry.coordinates.filter(
            (point): point is [number, number] =>
                Number.isFinite(point[0]) && Number.isFinite(point[1])
        );
    }

    if (geometry.type === "MultiLineString") {
        return geometry.coordinates.flat().filter(
            (point): point is [number, number] =>
                Number.isFinite(point[0]) && Number.isFinite(point[1])
        );
    }

    return [];
}

function bindAlternativeRoutePopup(feature: Feature, layer: Layer): void {
    if (!feature.geometry) return;

    const properties = feature.properties ?? {};
    const coordinates = geometryCoordinates(feature.geometry);
    const geometryDistance = coordinates.slice(1).reduce(
        (total, point, index) =>
            total + distanceMeters(
                [coordinates[index][1], coordinates[index][0]],
                [point[1], point[0]]
            ),
        0
    );
    const alternativeDistance =
        getNumber(properties, ["alternativeDistanceMeters"], null) ??
        geometryDistance;
    const originalDistance = getNumber(
        properties,
        ["originalDistanceMeters"],
        null
    );
    const difference = getNumber(
        properties,
        ["distanceDifferenceMeters"],
        originalDistance === null
            ? null
            : alternativeDistance - originalDistance
    );
    const destination =
        properties.destination ??
        (coordinates.length
            ? `${coordinates[coordinates.length - 1][1].toFixed(5)}, ${
                coordinates[coordinates.length - 1][0].toFixed(5)
            }`
            : "Unavailable");
    const content = document.createElement("div");
    const heading = document.createElement("strong");
    heading.textContent = String(
        properties.name ?? "Alternative road route"
    );
    content.append(heading);

    const details: Array<[string, string]> = [
        [
            "Affected road",
            String(properties.affectedRoad ?? "Not specified"),
        ],
        [
            "Alternative route distance",
            `${(alternativeDistance / 1000).toFixed(2)} km`,
        ],
        [
            "Normal road distance",
            originalDistance === null
                ? "Not available"
                : `${(originalDistance / 1000).toFixed(2)} km`,
        ],
        [
            "Distance difference",
            difference === null
                ? "Not available"
                : `${difference >= 0 ? "+" : ""}${(difference / 1000).toFixed(2)} km`,
        ],
        ["Destination", String(destination)],
    ];

    details.forEach(([label, value]) => {
        const row = document.createElement("div");
        row.textContent = `${label}: ${value}`;
        content.append(row);
    });

    layer.bindPopup(content);
}

function pushRouteQueue(
    queue: RouteQueueEntry[],
    entry: RouteQueueEntry
): void {
    queue.push(entry);
    let index = queue.length - 1;
    while (index > 0) {
        const parent = Math.floor((index - 1) / 2);
        if (queue[parent].distance <= entry.distance) break;
        queue[index] = queue[parent];
        index = parent;
    }
    queue[index] = entry;
}

function popRouteQueue(queue: RouteQueueEntry[]): RouteQueueEntry | undefined {
    const first = queue[0];
    const last = queue.pop();
    if (!first || !last || queue.length === 0) return first;

    let index = 0;
    while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        if (left >= queue.length) break;
        const child =
            right < queue.length &&
            queue[right].distance < queue[left].distance
                ? right
                : left;
        if (queue[child].distance >= last.distance) break;
        queue[index] = queue[child];
        index = child;
    }
    queue[index] = last;
    return first;
}

function buildAlternativeRoutes(
    roads: FeatureCollection,
    riskyMarkers: RoadMarker[],
    bounds: MapBounds
): FeatureCollection {
    const riskTargets = riskyMarkers
        .filter((marker) => marker.severity === "high")
        .slice(0, 5);

    if (riskTargets.length === 0) return EMPTY_ROADS;

    const margin = 0.025;
    const edges: RoadEdge[] = [];

    roads.features.forEach((feature) => {
        if (!feature.geometry || feature.geometry.type !== "LineString") return;
        const properties = feature.properties ?? {};
        const coordinates = geometryCoordinates(feature.geometry);
        const from = properties.u;
        const to = properties.v;
        if (
            from === undefined ||
            to === undefined ||
            coordinates.length < 2
        ) {
            return;
        }

        const midpoint = getRoadMidpoint(feature.geometry);
        if (
            !midpoint ||
            midpoint[0] < bounds.south - margin ||
            midpoint[0] > bounds.north + margin ||
            midpoint[1] < bounds.west - margin ||
            midpoint[1] > bounds.east + margin
        ) {
            return;
        }

        edges.push({
            from: String(from),
            to: String(to),
            length: getNumber(properties, ["length"], null) ??
                distanceMeters(
                    [coordinates[0][1], coordinates[0][0]],
                    [
                        coordinates[coordinates.length - 1][1],
                        coordinates[coordinates.length - 1][0],
                    ]
                ),
            coordinates,
            midpoint,
            oneWay:
                properties.oneway === true ||
                properties.oneway === 1 ||
                String(properties.oneway).toLowerCase() === "true",
            name: String(
                properties.name ??
                properties.road_name ??
                properties.ref ??
                "Road segment"
            ),
        });
    });

    const adjacency = new Map<string, Array<{ edge: RoadEdge; node: string }>>();
    for (const edge of edges) {
        const fromEdges = adjacency.get(edge.from) ?? [];
        fromEdges.push({ edge, node: edge.to });
        adjacency.set(edge.from, fromEdges);

        if (!edge.oneWay) {
            const toEdges = adjacency.get(edge.to) ?? [];
            toEdges.push({ edge, node: edge.from });
            adjacency.set(edge.to, toEdges);
        }
    }

    const features: Feature[] = [];
    const usedRiskEdges = new Set<RoadEdge>();
    for (const target of riskTargets) {
        let riskyEdge: RoadEdge | undefined;
        let nearestDistance = Infinity;

        for (const edge of edges) {
            const distance = distanceMeters(target.position, edge.midpoint);
            if (distance < nearestDistance) {
                nearestDistance = distance;
                riskyEdge = edge;
            }
        }

        if (
            !riskyEdge ||
            nearestDistance > 1000 ||
            usedRiskEdges.has(riskyEdge)
        ) {
            continue;
        }
        usedRiskEdges.add(riskyEdge);

        const distances = new Map<string, number>([[riskyEdge.from, 0]]);
        const previous = new Map<string, RouteStep>();
        const pending: RouteQueueEntry[] = [];
        pushRouteQueue(pending, {
            node: riskyEdge.from,
            distance: 0,
        });

        while (pending.length > 0) {
            const current = popRouteQueue(pending);
            if (!current) break;
            const currentNode = current.node;
            const currentDistance = current.distance;
            if (currentDistance !== distances.get(currentNode)) continue;
            if (currentNode === riskyEdge.to) break;

            for (const next of adjacency.get(currentNode) ?? []) {
                if (next.edge === riskyEdge) continue;
                const candidateDistance =
                    currentDistance + Math.max(next.edge.length, 1);
                if (
                    candidateDistance <
                    (distances.get(next.node) ?? Infinity)
                ) {
                    distances.set(next.node, candidateDistance);
                    previous.set(next.node, {
                        node: currentNode,
                        edge: next.edge,
                        from: currentNode,
                    });
                    pushRouteQueue(pending, {
                        node: next.node,
                        distance: candidateDistance,
                    });
                }
            }
        }

        if (!previous.has(riskyEdge.to)) continue;

        const path: RouteStep[] = [];
        let node = riskyEdge.to;
        while (node !== riskyEdge.from) {
            const step = previous.get(node);
            if (!step) {
                path.length = 0;
                break;
            }
            path.unshift(step);
            node = step.node;
        }
        if (path.length === 0) continue;

        const coordinates = path.flatMap((step, index) => {
            const segment = step.from === step.edge.from
                ? step.edge.coordinates
                : [...step.edge.coordinates].reverse();
            return index === 0 ? segment : segment.slice(1);
        });

        if (coordinates.length < 2) continue;
        const alternativeDistanceMeters = path.reduce(
            (total, step) => total + step.edge.length,
            0
        );
        const originalDistanceMeters = riskyEdge.length;
        const destination = coordinates[coordinates.length - 1];
        features.push({
            type: "Feature",
            properties: {
                name: `Suggested detour near ${target.name}`,
                isSuggestedAlternative: true,
                affectedRoad: riskyEdge.name,
                destination: `${destination[1].toFixed(5)}, ${destination[0].toFixed(5)}`,
                alternativeDistanceMeters,
                originalDistanceMeters,
                distanceDifferenceMeters:
                    alternativeDistanceMeters - originalDistanceMeters,
            },
            geometry: {
                type: "LineString",
                coordinates,
            },
        });
    }

    return {
        type: "FeatureCollection",
        features,
    };
}

function getMetricDetails(
    properties: Record<string, unknown>,
    view: MapView,
    weather: WeatherData
): { value: number | null; unit: string; valueSource: string } {
    if (view === "temperature") {
        const roadValue = getNumber(
            properties,
            ["temperature_c", "temperature", "temp"],
            null
        );
        return {
            value: roadValue ?? weather.temperature_c,
            unit: "°C",
            valueSource: roadValue !== null
                ? "Road reading"
                : weather.temperature_c !== null
                    ? "City-wide estimate"
                    : "No reading",
        };
    }

    if (view === "humidity") {
        const roadValue = getNumber(
            properties,
            ["humidity_percent", "humidity"],
            null
        );
        return {
            value: roadValue ?? weather.humidity_percent,
            unit: "%",
            valueSource: roadValue !== null
                ? "Road reading"
                : weather.humidity_percent !== null
                    ? "City-wide estimate"
                    : "No reading",
        };
    }

    const roadValue = getNumber(
        properties,
        ["rainfall_mm", "rainfall", "precipitation"],
        null
    );
    return {
        value: roadValue ?? weather.rainfall_mm,
        unit: "mm",
        valueSource: roadValue !== null
            ? "Road reading"
            : weather.rainfall_mm !== null
                ? "City-wide estimate"
                : "No reading",
    };
}

function getIncidentSeverity(severity: string): Severity {
    const normalized = String(severity ?? "").toLowerCase();
    if (normalized === "high" || normalized === "critical") return "high";
    if (normalized === "medium" || normalized === "moderate") return "medium";
    return "low";
}

function getRoadId(properties: unknown): string | null {
    const record = asRecord(properties);
    const value =
        record?.roadId ??
        record?.road_id ??
        record?.id ??
        record?.osm_id ??
        record?.osmid;

    return value === undefined || value === null
        ? null
        : String(value);
}

function getRoadName(feature: Feature): string {
    const properties = asRecord(feature.properties) ?? {};
    const nameKeys = [
        "name",
        "name:en",
        "official_name",
        "loc_name",
        "alt_name",
        "short_name",
        "road_name",
        "roadName",
        "ref",
    ];
    const nonNameValues = new Set([
        "construction",
        "cycleway",
        "footway",
        "living_street",
        "motorway",
        "motorway_link",
        "path",
        "pedestrian",
        "primary",
        "primary_link",
        "residential",
        "road",
        "secondary",
        "secondary_link",
        "service",
        "steps",
        "tertiary",
        "tertiary_link",
        "trunk",
        "trunk_link",
        "unclassified",
        "unknown",
    ]);

    for (const key of nameKeys) {
        const value = properties[key];
        if (
            (typeof value === "string" || typeof value === "number") &&
            String(value).trim() &&
            !nonNameValues.has(String(value).trim().toLowerCase())
        ) {
            return String(value).trim();
        }
    }

    const roadId = getRoadId(properties);
    return roadId ? `Unnamed road (OSM ${roadId})` : "Unnamed road";
}

function getRoadMidpoint(
geometry: Geometry
): [number, number] | null {
    let coordinates: unknown[];
    if (geometry.type === "LineString") {
        coordinates = geometry.coordinates;
    } else if (geometry.type === "MultiLineString") {
        coordinates = geometry.coordinates.flat();
    } else {
        return null;
    }

    const validCoordinates = coordinates.filter(isValidMapCoordinate);

    if (validCoordinates.length === 0) {
        return null;
    }

    const middle = validCoordinates[
        Math.floor(validCoordinates.length / 2)
    ];
    if (!middle || middle[0] === undefined || middle[1] === undefined) {
        return null;
    }

    return [middle[1], middle[0]];
}

function isAlternativeRoad(properties: unknown): boolean {
    const record = asRecord(properties);
    const value =
        record?.isAlternative ??
        record?.is_alternative ??
        record?.alternative ??
        record?.route_type;

    return (
        value === true ||
        value === 1 ||
        value === "true" ||
        String(value).toLowerCase() === "alternative"
    );
}

function MapResizer() {
const map = useMap();

useEffect(() => {
    const timer = window.setTimeout(() => {
        map.invalidateSize();
    }, 300);

    return () => window.clearTimeout(timer);
}, [map]);

return null;


}

function MapBoundsReporter({
    onBoundsChange,
}: {
    onBoundsChange: (bounds: MapBounds) => void;
}) {
    const map = useMap();

    useEffect(() => {
        const reportBounds = () => {
            const bounds = map.getBounds();
            onBoundsChange({
                north: bounds.getNorth(),
                south: bounds.getSouth(),
                east: bounds.getEast(),
                west: bounds.getWest(),
            });
        };

        reportBounds();
        map.on("moveend", reportBounds);
        return () => {
            map.off("moveend", reportBounds);
        };
    }, [map, onBoundsChange]);

    return null;
}

function Legend({ view }: { view: SelectedMapView }) {
const title =
view === "all"
? "All Scenarios"
: view === "temperature"
? "Temperature"
: view === "humidity"
? "Humidity"
: view === "flooding"
? "Flooding Risk"
: view === "accident"
? "Accident Risk"
: "Traffic Condition";


return (
    <div
        style={{
            position: "absolute",
            right: 15,
            bottom: 25,
            zIndex: 1000,
            background: "white",
            padding: "15px 17px",
            borderRadius: 12,
            boxShadow: "0 2px 12px rgba(0,0,0,0.2)",
            minWidth: 145,
            fontSize: 13,
        }}
    >
        <strong>{title}</strong>

        {view === "all" && SCENARIO_VIEWS.map((scenario) => (
            <div
                key={scenario}
                style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 9,
                    marginTop: 10,
                }}
            >
                <span
                    style={{
                        height: 13,
                        width: 13,
                        borderRadius: "50%",
                        background: "white",
                        border: `3px solid ${getScenarioColor(scenario)}`,
                    }}
                />
                {SCENARIO_LABELS[scenario]}
            </div>
        ))}

        {view === "all" && (
            <div style={{ marginTop: 10, borderTop: "1px solid #e2e8f0" }} />
        )}

        {[
            { color: "#22c55e", label: "Low" },
            { color: "#f59e0b", label: "Medium" },
            { color: "#ef4444", label: "High" },
        ].map((item) => (
            <div
                key={item.label}
                style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 9,
                    marginTop: 10,
                }}
            >
                <span
                    style={{
                        height: 13,
                        width: 13,
                        borderRadius: "50%",
                        background: item.color,
                        border: "2px solid white",
                        boxShadow: "0 0 0 1px #94a3b8",
                    }}
                />

                {item.label}
            </div>
        ))}

        <div
            style={{
                display: "flex",
                alignItems: "center",
                gap: 9,
                marginTop: 10,
            }}
        >
            <span
                style={{
                    height: 13,
                    width: 13,
                    borderRadius: "50%",
                    background: "#64748b",
                    border: "2px solid white",
                    boxShadow: "0 0 0 1px #94a3b8",
                }}
            />
            No data
        </div>

        {(view === "all" || view === "traffic" || view === "accident") && (
            <div
                style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 9,
                    marginTop: 10,
                }}
            >
                <span
                    style={{
                        width: 22,
                        borderTop: "3px dashed #8b5cf6",
                    }}
                />
                Suggested alternative path
            </div>
        )}
    </div>
);

}

function ScenarioMarkersLayer({
    markers,
    view,
}: {
    markers: RoadMarker[];
    view: SelectedMapView;
}) {
    const map = useMap();

    return (
        <>
            {markers.map((marker) => {
                let position: LatLngExpression = marker.position;
                if (view === "all") {
                    const scenarioIndex = SCENARIO_VIEWS.indexOf(marker.scenario);
                    const angle = (2 * Math.PI * scenarioIndex) / SCENARIO_VIEWS.length;
                    const projected = map.project(marker.position, map.getZoom());
                    position = map.unproject(
                        [
                            projected.x + Math.cos(angle) * 12,
                            projected.y + Math.sin(angle) * 12,
                        ],
                        map.getZoom()
                    );
                }

                return (
                    <CircleMarker
                        key={marker.id}
                        center={position}
                        radius={view === "all" ? 7 : 9}
                        pathOptions={{
                            color: view === "all"
                                ? getScenarioColor(marker.scenario)
                                : "#ffffff",
                            weight: view === "all" ? 3 : 2,
                            fillColor: getMarkerColor(marker.severity),
                            fillOpacity: 0.95,
                        }}
                    >
                        <Popup>
                            <strong>{marker.name}</strong>
                            {marker.nameIsEstimated && (
                                <>
                                    <br />
                                    Estimated from a named road of the same type within 150 m.
                                </>
                            )}
                            <br />
                            Scenario: {SCENARIO_LABELS[marker.scenario]}
                            <br />
                            {marker.scenario === "traffic"
                                ? "Congestion"
                                : SCENARIO_LABELS[marker.scenario]}:{" "}
                            {marker.value === null
                                ? "Unavailable"
                                : `${marker.value} ${marker.unit}`}
                            <br />
                            Data: {marker.valueSource}
                            <br />
                            {marker.trafficEstimateDistanceMeters !== null && (
                                <>
                                    Nearest traffic reading:{" "}
                                    {(marker.trafficEstimateDistanceMeters / 1000).toFixed(1)} km away
                                    <br />
                                </>
                            )}
                            Risk:{" "}
                            <strong>
                                {marker.severity === "unknown"
                                    ? "NO DATA"
                                    : marker.severity.toUpperCase()}
                            </strong>
                            {marker.scenario === "accident" && (
                                <>
                                    <br />
                                    Nearby reported accidents: {marker.incidentCount}
                                </>
                            )}
                        </Popup>
                    </CircleMarker>
                );
            })}
        </>
    );
}

export default function DigitalTwin({
apiBaseUrl = DEFAULT_API_URL,
}: DigitalTwinProps) {
const [roads, setRoads] =
useState<FeatureCollection>(EMPTY_ROADS);


const [weather, setWeather] =
    useState<WeatherData>({
        temperature_c: null,
        humidity_percent: null,
        wind_speed_mps: null,
        rainfall_mm: null,
        weather_condition: "Loading...",
    });

const [traffic, setTraffic] =
    useState<TrafficData[]>([]);

const [incidents, setIncidents] =
    useState<IncidentData[]>([]);
const [incidentFeedAvailable, setIncidentFeedAvailable] = useState(false);

const [view, setView] =
    useState<SelectedMapView>("all");

const [mapBounds, setMapBounds] = useState<MapBounds>({
    north: CITY_CENTER[0] + 0.08,
    south: CITY_CENTER[0] - 0.08,
    east: CITY_CENTER[1] + 0.12,
    west: CITY_CENTER[1] - 0.12,
});

const [loading, setLoading] = useState(true);
const [refreshing, setRefreshing] = useState(false);
const [error, setError] = useState("");
const [lastUpdated, setLastUpdated] =
    useState<Date | null>(null);

const [connectedServices, setConnectedServices] =
    useState(0);

const requestInProgress = useRef(false);
const lastTrafficRefreshAttempt = useRef(0);

const loadData = useCallback(async () => {
    if (requestInProgress.current) return;

    requestInProgress.current = true;
    setRefreshing(true);
    setError("");

    try {
        const shouldRefreshTraffic =
            Date.now() - lastTrafficRefreshAttempt.current >=
            10 * 60 * 1000;
        if (shouldRefreshTraffic) {
            lastTrafficRefreshAttempt.current = Date.now();
        }

        const requests = await Promise.allSettled([
            fetchApi(apiBaseUrl, "/api/geospatial/roads"),
            fetchCurrentWeather(apiBaseUrl),
            fetchCurrentTraffic(apiBaseUrl, shouldRefreshTraffic),
            fetchApi(apiBaseUrl, "/api/incidents"),
        ]);

        let successfulServices = 0;
        const loadErrors: string[] = [];

        if (requests[0].status === "fulfilled") {
            const roadData = extractRoads(requests[0].value);
            setRoads(roadData);
            successfulServices++;

            if (roadData.features.length === 0) {
                loadErrors.push(
                    "The roads API responded, but no valid road features were found."
                );
            }
        } else {
            loadErrors.push(
                String(
                    requests[0].reason?.message ??
                    "Road network failed to load."
                )
            );
        }

        if (requests[1].status === "fulfilled") {
            setWeather(requests[1].value);
            successfulServices++;
        } else {
            loadErrors.push(
                `Weather data failed to load: ${String(
                    requests[1].reason?.message ?? "No weather readings are available."
                )}`
            );
        }

        if (requests[2].status === "fulfilled") {
            setTraffic(requests[2].value);
            successfulServices++;
        } else {
            setTraffic([]);
            loadErrors.push(
                `Traffic data failed to load: ${String(
                    requests[2].reason?.message ?? "No traffic observations are available."
                )}`
            );
        }

        if (requests[3].status === "fulfilled") {
            setIncidents(
                extractRows<IncidentData>(requests[3].value)
            );
            setIncidentFeedAvailable(true);
            successfulServices++;
        } else {
            setIncidentFeedAvailable(false);
            loadErrors.push(
                `Accident-risk data failed to load: ${String(
                    requests[3].reason?.message ?? "Incident feed unavailable."
                )}`
            );
        }

        setConnectedServices(successfulServices);
        setLastUpdated(new Date());
        setError(loadErrors.join(" "));
    } catch (err) {
        setError(
            err instanceof Error
                ? err.message
                : "Unable to load Digital Twin data."
        );
    } finally {
        setLoading(false);
        setRefreshing(false);
        requestInProgress.current = false;
    }
}, [apiBaseUrl]);

useEffect(() => {
    void loadData();

    const interval = window.setInterval(() => {
        void loadData();
    }, 60000);

    return () => window.clearInterval(interval);
}, [loadData]);

const trafficByRoad = useMemo(() => {
    const map = new Map<string, TrafficData>();

    traffic.forEach((item) => {
        if (item.roadId !== null && item.roadId !== undefined) {
            map.set(String(item.roadId), item);
        }
    });

    return map;
}, [traffic]);

const activeIncidents = useMemo(() => {
    return incidents.filter((incident) => {
        const latitude = Number(incident.latitude);
        const longitude = Number(incident.longitude);
        return (
            incident.latitude !== null &&
            incident.longitude !== null &&
            Number.isFinite(latitude) &&
            Number.isFinite(longitude) &&
            Math.abs(latitude) <= 90 &&
            Math.abs(longitude) <= 180
        );
    });
}, [incidents]);

const accidentIncidents = useMemo(
    () =>
        activeIncidents.filter((incident) =>
            /accident|collision|crash/i.test(
                `${incident.type} ${incident.title} ${incident.description ?? ""}`
            )
        ),
    [activeIncidents]
);

const roadMarkers = useMemo<RoadMarker[]>(() => {
    const scenarioViews = view === "all" ? SCENARIO_VIEWS : [view];
    return scenarioViews.flatMap((scenarioView) => {
    const groups = new Map<string, RoadMarkerGroup>();
    const namedRoadCandidates: Array<{
        name: string;
        position: [number, number];
        roadType: string;
    }> = [];

    roads.features.forEach((feature, index) => {
        if (!feature.geometry) return;

        const properties = asRecord(feature.properties) ?? {};
        if (scenarioView === "traffic" && isAlternativeRoad(properties)) return;

        const position = getRoadMidpoint(feature.geometry);

        if (!position) return;
        if (
            position[0] < COIMBATORE_BOUNDS.south ||
            position[0] > COIMBATORE_BOUNDS.north ||
            position[1] < COIMBATORE_BOUNDS.west ||
            position[1] > COIMBATORE_BOUNDS.east
        ) {
            return;
        }

        const roadId = getRoadId(properties);
        const roadName = getRoadName(feature);
        const hasRoadName = !roadName.startsWith("Unnamed road");
        if (hasRoadName) {
            namedRoadCandidates.push({
                name: roadName,
                position,
                roadType: String(properties.highway ?? "").toLowerCase(),
            });
        }
        const groupId = hasRoadName
            ? `name:${roadName.toLocaleLowerCase()}`
            : roadId
                ? `id:${roadId}`
                : `feature:${index}`;
        const trafficItem = roadId
            ? trafficByRoad.get(roadId)
            : undefined;
        const existing = groups.get(groupId);

        if (existing) {
            existing.latitudeTotal += position[0];
            existing.longitudeTotal += position[1];
            existing.positionCount++;
            if (
                trafficItem?.congestionLevel !== null &&
                trafficItem?.congestionLevel !== undefined &&
                (
                    existing.trafficItem?.congestionLevel === null ||
                    existing.trafficItem?.congestionLevel === undefined ||
                    trafficItem.congestionLevel >
                        existing.trafficItem.congestionLevel
                )
            ) {
                existing.trafficItem = trafficItem;
            }
            return;
        }

        groups.set(groupId, {
            id: groupId,
            name: roadName,
            latitudeTotal: position[0],
            longitudeTotal: position[1],
            positionCount: 1,
            properties,
            trafficItem,
        });
    });

    const namedRoadGrid = new Map<
        string,
        typeof namedRoadCandidates
    >();
    for (const candidate of namedRoadCandidates) {
        const gridKey = `${Math.floor(candidate.position[0] / ROAD_NAME_GRID_SIZE)}:${Math.floor(candidate.position[1] / ROAD_NAME_GRID_SIZE)}`;
        const cell = namedRoadGrid.get(gridKey) ?? [];
        cell.push(candidate);
        namedRoadGrid.set(gridKey, cell);
    }

    const getNearbyRoadName = (
        position: [number, number],
        roadType: string
    ): string | null => {
        if (!MAIN_ROAD_TYPES.has(roadType)) return null;

        const latitudeCell = Math.floor(position[0] / ROAD_NAME_GRID_SIZE);
        const longitudeCell = Math.floor(position[1] / ROAD_NAME_GRID_SIZE);
        let nearestName: string | null = null;
        let nearestDistance = ROAD_NAME_MATCH_LIMIT_METERS;

        for (let latitudeOffset = -1; latitudeOffset <= 1; latitudeOffset++) {
            for (let longitudeOffset = -1; longitudeOffset <= 1; longitudeOffset++) {
                const cell =
                    namedRoadGrid.get(
                        `${latitudeCell + latitudeOffset}:${longitudeCell + longitudeOffset}`
                    ) ?? [];
                for (const candidate of cell) {
                    if (candidate.roadType !== roadType) continue;

                    const distance = distanceMeters(position, candidate.position);
                    if (distance < nearestDistance) {
                        nearestDistance = distance;
                        nearestName = candidate.name;
                    }
                }
            }
        }

        return nearestName;
    };

    return Array.from(groups.values(), (group) => {
        const properties = group.properties;
        const position: [number, number] = [
            group.latitudeTotal / group.positionCount,
            group.longitudeTotal / group.positionCount,
        ];
        const nearbyRoadName = group.name.startsWith("Unnamed road")
            ? getNearbyRoadName(
                position,
                String(properties.highway ?? "").toLowerCase()
            )
            : null;
        const nearestTraffic =
            scenarioView === "traffic" && !group.trafficItem
                ? getNearestTrafficItem(position, traffic)
                : undefined;
        const trafficItem = group.trafficItem ?? nearestTraffic?.item;
        const severity = getSeverity(
            properties,
            scenarioView,
            weather,
            trafficItem
        );
        const metric = scenarioView === "traffic"
            ? {
                value: getTrafficRiskLevel(trafficItem, properties),
                unit: "level",
                valueSource: trafficItem
                    ? nearestTraffic
                        ? "Estimated from nearest traffic reading"
                        : getNumber(trafficItem, ["congestionLevel"], null) !== null
                            ? "Traffic congestion reading"
                            : "Estimated from average speed"
                    : "No recent traffic reading",
            }
            : scenarioView === "accident"
                ? {
                    value: getAccidentRisk(
                        [
                            group.latitudeTotal / group.positionCount,
                            group.longitudeTotal / group.positionCount,
                        ],
                        accidentIncidents,
                        incidentFeedAvailable
                    ).count,
                    unit: "nearby incidents",
                    valueSource: incidentFeedAvailable
                        ? "Reported accident locations"
                        : "No incident data",
                }
                : getMetricDetails(properties, scenarioView, weather);
        const accidentRisk = scenarioView === "accident"
            ? getAccidentRisk(
                [
                    group.latitudeTotal / group.positionCount,
                    group.longitudeTotal / group.positionCount,
                ],
                accidentIncidents,
                incidentFeedAvailable
            )
            : null;

        return {
            id: `${scenarioView}:${group.id}`,
            scenario: scenarioView,
            name: nearbyRoadName
                ? `Near ${nearbyRoadName} (approx.)`
                : group.name,
            nameIsEstimated: nearbyRoadName !== null,
            position,
            severity: accidentRisk?.severity ?? severity,
            ...metric,
            incidentCount: accidentRisk?.count ?? 0,
            trafficEstimateDistanceMeters:
                nearestTraffic?.distanceMeters ?? null,
        };
    });
    });
}, [
    accidentIncidents,
    incidentFeedAvailable,
    roads,
    traffic,
    view,
    weather,
    trafficByRoad,
]);

const roadMarkersInView = useMemo(
    () =>
        roadMarkers.filter(
            (marker) =>
                marker.position[0] <= mapBounds.north &&
                marker.position[0] >= mapBounds.south &&
                marker.position[1] <= mapBounds.east &&
                marker.position[1] >= mapBounds.west
        ),
    [mapBounds, roadMarkers]
);

const visibleRoadMarkers = useMemo(
    () => {
        const centerLatitude = (mapBounds.north + mapBounds.south) / 2;
        const centerLongitude = (mapBounds.east + mapBounds.west) / 2;

        const sortedMarkers = [...roadMarkersInView]
            .sort((first, second) => {
                const firstDistance =
                    (first.position[0] - centerLatitude) ** 2 +
                    (first.position[1] - centerLongitude) ** 2;
                const secondDistance =
                    (second.position[0] - centerLatitude) ** 2 +
                    (second.position[1] - centerLongitude) ** 2;

                return firstDistance - secondDistance;
            });

        return view === "all"
            ? SCENARIO_VIEWS.flatMap((scenario) =>
                sortedMarkers
                    .filter((marker) => marker.scenario === scenario)
                    .slice(0, ROAD_MARKER_LIMIT)
            )
            : sortedMarkers.slice(0, ROAD_MARKER_LIMIT);
    },
    [mapBounds, roadMarkersInView, view]
);

const handleMapBoundsChange = useCallback((bounds: MapBounds) => {
    setMapBounds(bounds);
}, []);

const alternativeRoutes = useMemo<FeatureCollection>(() => {
    if (view !== "all" && view !== "traffic" && view !== "accident") {
        return EMPTY_ROADS;
    }

    const highRiskMarkers = visibleRoadMarkers.filter(
        (marker) =>
            marker.severity === "high" &&
            (view === "all"
                ? marker.scenario === "traffic" || marker.scenario === "accident"
                : marker.scenario === view)
    );
    if (highRiskMarkers.length === 0) return EMPTY_ROADS;

    const markedAlternatives = roads.features.filter((feature) => {
        if (!isAlternativeRoad(feature.properties ?? {}) || !feature.geometry) {
            return false;
        }

        const midpoint = getRoadMidpoint(feature.geometry);
        return midpoint !== null &&
            midpoint[0] >= mapBounds.south &&
            midpoint[0] <= mapBounds.north &&
            midpoint[1] >= mapBounds.west &&
            midpoint[1] <= mapBounds.east;
    });
    const suggestedRoutes = buildAlternativeRoutes(
        roads,
        highRiskMarkers,
        mapBounds
    );

    return {
        type: "FeatureCollection",
        features: [
            ...markedAlternatives,
            ...suggestedRoutes.features,
        ],
    };
}, [mapBounds, roads, visibleRoadMarkers, view]);

const averageSpeed = useMemo(() => {
    const values = traffic
        .map((item) => Number(item.averageSpeed))
        .filter(
            (value) =>
                Number.isFinite(value) && value >= 0
        );

    return values.length
        ? values.reduce((a, b) => a + b, 0) / values.length
        : null;
}, [traffic]);

const averageCongestion = useMemo(() => {
    const values = traffic
        .map((item) => Number(item.congestionLevel))
        .filter(Number.isFinite);

    return values.length
        ? values.reduce((a, b) => a + b, 0) / values.length
        : null;
}, [traffic]);

const mapViews: {
    id: SelectedMapView;
    label: string;
    icon: React.ReactNode;
}[] = [
    {
        id: "all",
        label: "All",
        icon: <Activity size={16} />,
    },
    {
        id: "traffic",
        label: "Traffic",
        icon: <Car size={16} />,
    },
    {
        id: "temperature",
        label: "Temperature",
        icon: <Thermometer size={16} />,
    },
    {
        id: "humidity",
        label: "Humidity",
        icon: <Droplets size={16} />,
    },
    {
        id: "flooding",
        label: "Flooding",
        icon: <Cloud size={16} />,
    },
    {
        id: "accident",
        label: "Accident Risk",
        icon: <AlertTriangle size={16} />,
    },
];

return (
    <div
        style={{
            padding: 24,
            minHeight: "100%",
            background: "#edf5f7",
            color: "#173447",
        }}
    >
        <div
            style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 15,
                marginBottom: 20,
            }}
        >
            <div>
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 9,
                    }}
                >
                    <Activity size={24} />

                    <h1 style={{ fontSize: 30, margin: 0 }}>
                        Digital Twin
                    </h1>
                </div>

                <p>
                    Real-time urban intelligence and city monitoring
                    platform for Coimbatore.
                </p>

                <span
                    style={{
                        color: connectedServices > 0
                            ? "#15966a"
                            : "#dc2626",
                        fontWeight: 600,
                    }}
                >
                    {connectedServices}/4 services connected
                </span>
            </div>

            <button
                onClick={() => void loadData()}
                disabled={refreshing}
                style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    border: "none",
                    background: "#078f98",
                    color: "white",
                    padding: "11px 17px",
                    borderRadius: 9,
                    cursor: "pointer",
                }}
            >
                <RefreshCw size={16} />

                {refreshing ? "Refreshing..." : "Refresh"}
            </button>
        </div>

        {error && (
            <div
                style={{
                    background: "#fff1f2",
                    border: "1px solid #fecdd3",
                    color: "#be123c",
                    padding: 13,
                    borderRadius: 9,
                    marginBottom: 15,
                }}
            >
                <AlertTriangle
                    size={17}
                    style={{
                        display: "inline",
                        marginRight: 8,
                    }}
                />

                {error}
            </div>
        )}

        <div
            style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
                gap: 14,
                marginBottom: 20,
            }}
        >
            {[
                {
                    label: "Average Speed",
                    value: averageSpeed === null
                        ? "--"
                        : `${averageSpeed.toFixed(1)} km/h`,
                    icon: <Gauge />,
                },
                {
                    label: "Average Congestion",
                    value: averageCongestion === null
                        ? "--"
                        : averageCongestion.toFixed(1),
                    icon: <Car />,
                },
                {
                    label: "Monitored Roads",
                    value: roads.features.length.toLocaleString(),
                    icon: <MapPin />,
                },
                {
                    label: "Active Incidents",
                    value: activeIncidents.length,
                    icon: <AlertTriangle />,
                },
            ].map((item) => (
                <div
                    key={item.label}
                    style={{
                        background: "white",
                        padding: 18,
                        borderRadius: 12,
                        boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
                    }}
                >
                    <div style={{ color: "#078f98", marginBottom: 9 }}>
                        {item.icon}
                    </div>

                    <div style={{ fontSize: 14, color: "#607887" }}>
                        {item.label}
                    </div>

                    <strong
                        style={{
                            display: "block",
                            fontSize: 25,
                            marginTop: 5,
                        }}
                    >
                        {item.value}
                    </strong>
                </div>
            ))}
        </div>

        <div
            style={{
                background: "white",
                padding: 16,
                borderRadius: 12,
                marginBottom: 14,
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
            }}
        >
            <strong>Map View:</strong>

            {mapViews.map((item) => (
                <button
                    key={item.id}
                    onClick={() => setView(item.id)}
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 7,
                        padding: "10px 14px",
                        borderRadius: 8,
                        border: "1px solid #d7e5e9",
                        background: view === item.id
                            ? "#078f98"
                            : "white",
                        color: view === item.id
                            ? "white"
                            : "#365566",
                        cursor: "pointer",
                    }}
                >
                    {item.icon}
                    {item.label}
                </button>
            ))}
        </div>

        <div
            style={{
                background: "white",
                borderRadius: 14,
                overflow: "hidden",
                boxShadow: "0 3px 12px rgba(0,0,0,0.07)",
            }}
        >
            <div
                style={{
                    padding: 16,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                }}
            >
                <div>
                    <h2 style={{ margin: 0, fontSize: 19 }}>
                        Coimbatore Road Network
                    </h2>

                    <small style={{ color: "#718797" }}>
                        {view === "all"
                            ? "Markers for all scenarios; overlapping markers are separated"
                            : view === "traffic"
                            ? "Traffic conditions and alternative road routes"
                            : view === "accident"
                                ? "Road-level accident risk; high-risk roads show suggested detours"
                                : `Road-level ${view} risk markers`}
                    </small>
                </div>

                <strong style={{ color: "#078f98" }}>
                    {visibleRoadMarkers.length.toLocaleString()}{" "}
                    of {roadMarkersInView.length.toLocaleString()}{" "}
                    {view === "all" ? "scenario markers in view" : "unique roads in view"}
                </strong>
            </div>

            <div
                style={{
                    height: 620,
                    width: "100%",
                    position: "relative",
                }}
            >
                {loading && roads.features.length === 0 && (
                    <div
                        style={{
                            position: "absolute",
                            zIndex: 1000,
                            top: 15,
                            left: 15,
                            background: "white",
                            padding: 12,
                            borderRadius: 8,
                        }}
                    >
                        Loading Coimbatore road network...
                    </div>
                )}

                <MapContainer
                    center={CITY_CENTER}
                    zoom={12}
                    minZoom={9}
                    maxZoom={19}
                    preferCanvas
                    scrollWheelZoom
                    style={{
                        height: "100%",
                        width: "100%",
                    }}
                >
                    <MapResizer />
                    <MapBoundsReporter
                        onBoundsChange={handleMapBoundsChange}
                    />

                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />

                    {(view === "all" || view === "traffic" || view === "accident") &&
                        alternativeRoutes.features.length > 0 && (
                            <GeoJSON
                                key={`alternative-routes-${view}-${alternativeRoutes.features.length}-${mapBounds.north}-${mapBounds.south}-${mapBounds.east}-${mapBounds.west}`}
                                data={alternativeRoutes}
                                onEachFeature={bindAlternativeRoutePopup}
                                style={{
                                    color: "#8b5cf6",
                                    weight: 5,
                                    opacity: 0.95,
                                    dashArray: "9 7",
                                    lineCap: "round",
                                    lineJoin: "round",
                                }}
                            />
                        )}

                    <ScenarioMarkersLayer
                        markers={visibleRoadMarkers}
                        view={view}
                    />
                </MapContainer>

                <Legend view={view} />
            </div>
        </div>

        <div
            style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
                gap: 14,
                marginTop: 18,
            }}
        >
            {[
                {
                    label: "Temperature",
                    value: weather.temperature_c,
                    unit: "Â°C",
                    icon: <Thermometer />,
                },
                {
                    label: "Humidity",
                    value: weather.humidity_percent,
                    unit: "%",
                    icon: <Droplets />,
                },
                {
                    label: "Rainfall",
                    value: weather.rainfall_mm,
                    unit: "mm",
                    icon: <Cloud />,
                },
                {
                    label: "Wind Speed",
                    value: weather.wind_speed_mps,
                    unit: "m/s",
                    icon: <Wind />,
                },
            ].map((item) => (
                <div
                    key={item.label}
                    style={{
                        background: "white",
                        padding: 17,
                        borderRadius: 11,
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            gap: 9,
                            alignItems: "center",
                            color: "#078f98",
                        }}
                    >
                        {item.icon}
                        <strong>{item.label}</strong>
                    </div>

                    <div
                        style={{
                            fontSize: 24,
                            fontWeight: 700,
                            marginTop: 10,
                        }}
                    >
                        {item.value === null
                            ? "--"
                            : `${item.value} ${item.unit}`}
                    </div>
                </div>
            ))}
        </div>

        <p
            style={{
                color: "#718797",
                fontSize: 12,
                marginTop: 16,
            }}
        >
            Weather: {weather.weather_condition}
            {" | "}
            Last updated:{" "}
            {lastUpdated
                ? lastUpdated.toLocaleTimeString()
                : "Waiting for data"}
        </p>
    </div>
);


}
