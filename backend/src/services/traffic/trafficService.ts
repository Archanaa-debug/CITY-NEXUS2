import axios from "axios";
import { createHash } from "node:crypto";

import { env } from "../../config/env.js";
import { pool } from "../../database/database.js";


/*
|--------------------------------------------------------------------------
| TRAFFIC STATUS
|--------------------------------------------------------------------------
*/

export interface TrafficStatus {

    id: string;

    roadId: string | null;

    regionName: string;

    sourceId: string | null;

    vehicleCount: number | null;

    averageSpeed: number | null;

    congestionLevel: number | null;

    travelTimeSeconds: number | null;

    latitude: number | null;

    longitude: number | null;

    geometry: unknown | null;

    metadata: unknown;

    observedAt: Date;

    createdAt: Date;

}


/*
|--------------------------------------------------------------------------
| NUMBER CONVERSION
|--------------------------------------------------------------------------
*/

function asNumber(
    value: unknown
): number | null {

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {

        return null;

    }


    const numberValue =
        Number(value);


    return Number.isFinite(
        numberValue
    )
        ? numberValue
        : null;

}


/*
|--------------------------------------------------------------------------
| INGEST EXTERNAL TRAFFIC
|--------------------------------------------------------------------------
*/

async function ingestExternalTraffic(): Promise<boolean> {

    if (!env.trafficApiUrl) {

        return false;

    }


    try {

        const isTomTomProvider =
            env.trafficApiUrl.includes(
                "tomtom.com"
            );


        let response:
            Awaited<
                ReturnType<
                    typeof axios.get<any>
                >
            > | undefined;


        let lastError:
            unknown;


        /*
        |--------------------------------------------------------------------------
        | TRY EXTERNAL API TWICE
        |--------------------------------------------------------------------------
        */

        for (
            let attempt = 0;
            attempt < 2;
            attempt += 1
        ) {

            try {

                response =
                    await axios.get<any>(
                        env.trafficApiUrl,
                        {

                            params:
                                isTomTomProvider

                                    ? {

                                        key:
                                            env.trafficApiKey,

                                        /*
                                        | Keep the original working
                                        | Coimbatore TomTom point.
                                        */

                                        point:
                                            "11.0168,76.9558",

                                    }

                                    : undefined,


                            headers:
                                isTomTomProvider ||
                                !env.trafficApiKey

                                    ? undefined

                                    : {

                                        Authorization:
                                            `Bearer ${env.trafficApiKey}`,

                                    },


                            timeout:
                                10_000,

                        }
                    );


                break;

            } catch (
                error
            ) {

                lastError =
                    error;


                if (
                    attempt === 0
                ) {

                    await new Promise(
                        (
                            resolve
                        ) =>
                            setTimeout(
                                resolve,
                                250
                            )
                    );

                }

            }

        }


        if (!response) {

            throw lastError;

        }


        /*
        |--------------------------------------------------------------------------
        | READ TOMTOM RESPONSE
        |--------------------------------------------------------------------------
        */

        const tomTomFlow =
            response.data?.flowSegmentData;


        /*
        |--------------------------------------------------------------------------
        | BUILD OBSERVATIONS
        |--------------------------------------------------------------------------
        */

        const payload =
            response.data?.data ??
            response.data;


        const observations =
            tomTomFlow

                ? [

                    {

                        latitude:
                            tomTomFlow
                                .coordinates
                                ?.coordinate?.[0]
                                ?.latitude,

                        longitude:
                            tomTomFlow
                                .coordinates
                                ?.coordinate?.[0]
                                ?.longitude,

                        averageSpeed:
                            tomTomFlow.currentSpeed,

                        congestionLevel:

                            asNumber(
                                tomTomFlow.currentSpeed
                            ) !== null &&

                            asNumber(
                                tomTomFlow.freeFlowSpeed
                            ) !== null

                                ? asNumber(
                                    tomTomFlow.currentSpeed
                                )! /

                                asNumber(
                                    tomTomFlow.freeFlowSpeed
                                )!

                                : null,

                        travelTimeSeconds:
                            tomTomFlow.currentTravelTime,

                        roadClosure:
                            tomTomFlow.roadClosure,

                    },

                ]


                : Array.isArray(
                    payload
                )

                    ? payload

                    : payload?.observations;


        if (
            !Array.isArray(
                observations
            )
        ) {

            throw new Error(
                "Traffic API must return an array or data.observations array."
            );

        }


        let insertedCount =
            0;


        /*
        |--------------------------------------------------------------------------
        | INSERT EXTERNAL OBSERVATIONS
        |--------------------------------------------------------------------------
        */

        for (
            const observation
            of observations
        ) {

            const latitude =
                asNumber(
                    observation.latitude ??
                    observation.lat
                );


            const longitude =
                asNumber(
                    observation.longitude ??
                    observation.lon ??
                    observation.lng
                );


            if (
                latitude === null ||
                longitude === null
            ) {

                continue;

            }


            const roadId =
                observation.roadId ??
                observation.road_id ??
                null;


            /*
            |--------------------------------------------------------------------------
            | ONLY ACCEPT VALID UUID ROAD IDS
            |--------------------------------------------------------------------------
            */

            const validRoadId =
                typeof roadId === "string" &&

                /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
                    .test(
                        roadId
                    )

                    ? roadId

                    : null;


            const speed =
                asNumber(
                    observation.averageSpeed ??
                    observation.average_speed ??
                    observation.speed
                );


            const congestionRatio =
                asNumber(
                    observation.congestionLevel ??
                    observation.congestion_level ??
                    observation.congestion
                );


            /*
            |--------------------------------------------------------------------------
            | CONGESTION LEVEL
            |--------------------------------------------------------------------------
            |
            | 3 = HIGH
            | 2 = MEDIUM
            | 1 = LOW
            |
            */

            const congestionLevel =
                congestionRatio === null

                    ? null

                    : congestionRatio >= 0.75

                        ? 3

                        : congestionRatio >= 0.5

                            ? 2

                            : 1;


            /*
            |--------------------------------------------------------------------------
            | UNIQUE OBSERVATION KEY
            |--------------------------------------------------------------------------
            */

            const observationKey =
                createHash(
                    "sha256"
                )
                    .update(
                        JSON.stringify({

                            provider:
                                env.trafficApiUrl,

                            observation,

                        })
                    )
                    .digest(
                        "hex"
                    );


            /*
            |--------------------------------------------------------------------------
            | INSERT OBSERVATION
            |--------------------------------------------------------------------------
            */

            const insertResult =
                await pool.query(

                    `

                    INSERT INTO urban.traffic_observations (

                        observation_key,

                        road_id,

                        vehicle_count,

                        average_speed,

                        congestion_level,

                        travel_time_seconds,

                        observed_at,

                        location,

                        metadata

                    )

                    VALUES (

                        $1,

                        $2,

                        $3,

                        $4,

                        $5,

                        $6,

                        NOW(),

                        ST_SetSRID(

                            ST_MakePoint(

                                $7,

                                $8

                            ),

                            4326

                        ),

                        $9

                    )

                    ON CONFLICT (

                        observation_key

                    )

                    DO NOTHING

                    `,

                    [

                        observationKey,


                        validRoadId,


                        asNumber(
                            observation.vehicleCount ??
                            observation.vehicle_count ??
                            observation.vehicles
                        ),


                        speed,


                        congestionLevel,


                        asNumber(
                            observation.travelTimeSeconds ??
                            observation.travel_time_seconds
                        ),


                        longitude,


                        latitude,


                        JSON.stringify({

                            source:
                                "external-traffic-api",

                            provider:
                                env.trafficApiUrl,

                            roadId:
                                validRoadId,

                            latitude,

                            longitude,

                        }),

                    ]

                );


            insertedCount +=
                insertResult.rowCount ??
                0;

        }


        console.log(
            `External traffic ingestion completed: ${insertedCount} new observation(s).`
        );


        return insertedCount > 0;


    } catch (
        error
    ) {

        console.error(
            "External traffic ingestion failed; using simulator fallback:",
            error
        );


        return false;

    }

}


/*
|--------------------------------------------------------------------------
| GET LATEST TRAFFIC DATA
|--------------------------------------------------------------------------
|
| IMPORTANT:
|
| We intentionally DO NOT use:
|
|     DISTINCT ON (road_id)
|
| because that was collapsing multiple observations.
|
| Every recent observation is returned.
|
|--------------------------------------------------------------------------
*/

export async function getLatestTrafficData():
    Promise<TrafficStatus[]> {

    try {

        const result =
            await pool.query(`

                /*
                |--------------------------------------------------------------------------
                | GET ALL RECENT TRAFFIC OBSERVATIONS
                |--------------------------------------------------------------------------
                */

                SELECT

                    traffic_observations.id
                        AS id,


                    /*
                    |--------------------------------------------------------------------------
                    | USE EXISTING ROAD ID WHEN AVAILABLE
                    |--------------------------------------------------------------------------
                    */

                    COALESCE(
                        traffic_observations.road_id,
                        nearest_road.id
                    ) AS road_id,


                    /*
                    |--------------------------------------------------------------------------
                    | ROAD NAME
                    |--------------------------------------------------------------------------
                    */

                    COALESCE(

                        mapped_road.name,

                        nearest_road.name,

                        traffic_observations.metadata
                            ->>'region',

                        traffic_observations.metadata
                            ->>'area',

                        'Outside mapped area'

                    ) AS region_name,


                    traffic_observations.source_id,


                    traffic_observations.vehicle_count,


                    traffic_observations.average_speed,


                    traffic_observations.congestion_level,


                    traffic_observations.travel_time_seconds,


                    /*
                    |--------------------------------------------------------------------------
                    | ACTUAL TRAFFIC OBSERVATION LOCATION
                    |--------------------------------------------------------------------------
                    */

                    ST_Y(
                        traffic_observations.location
                    ) AS latitude,


                    ST_X(
                        traffic_observations.location
                    ) AS longitude,


                    /*
                    |--------------------------------------------------------------------------
                    | OSM ROAD GEOMETRY
                    |--------------------------------------------------------------------------
                    |
                    | If the observation already has a road_id,
                    | use that road geometry.
                    |
                    | Otherwise use the nearest OSM road.
                    |
                    */

                    ST_AsGeoJSON(

                        COALESCE(

                            mapped_road.geometry,

                            nearest_road.geometry

                        )

                    )::json AS geometry,


                    traffic_observations.metadata,


                    traffic_observations.observed_at,


                    traffic_observations.created_at


                FROM urban.traffic_observations


                /*
                |--------------------------------------------------------------------------
                | EXISTING MAPPED ROAD
                |--------------------------------------------------------------------------
                */

                LEFT JOIN urban.roads mapped_road

                    ON mapped_road.id =
                       traffic_observations.road_id


                /*
                |--------------------------------------------------------------------------
                | FIND NEAREST OSM ROAD
                |--------------------------------------------------------------------------
                |
                | Used only when road_id is NULL.
                |
                */

                LEFT JOIN LATERAL (

                    SELECT

                        roads.id,

                        roads.name,

                        roads.geometry


                    FROM urban.roads


                    WHERE

                        roads.geometry IS NOT NULL


                    ORDER BY

                        roads.geometry::geography

                        <->

                        traffic_observations.location::geography


                    LIMIT 1

                ) nearest_road

                    ON traffic_observations.road_id IS NULL


                /*
                |--------------------------------------------------------------------------
                | ONLY RECENT OBSERVATIONS
                |--------------------------------------------------------------------------
                */

                WHERE

                    traffic_observations.observed_at >=

                        NOW() - INTERVAL '2 hours'


                /*
                |--------------------------------------------------------------------------
                | NEWEST OBSERVATIONS FIRST
                |--------------------------------------------------------------------------
                */

                ORDER BY

                    traffic_observations.observed_at DESC,

                    region_name ASC;

            `);


        /*
        |--------------------------------------------------------------------------
        | CONVERT DATABASE ROWS
        |--------------------------------------------------------------------------
        */

        return result.rows.map(
            (
                row
            ) => ({

                id:
                    row.id,


                roadId:
                    row.road_id,


                regionName:
                    row.region_name ??
                    "Outside mapped area",


                sourceId:
                    row.source_id,


                vehicleCount:
                    row.vehicle_count === null

                        ? null

                        : Number(
                            row.vehicle_count
                        ),


                averageSpeed:
                    row.average_speed === null

                        ? null

                        : Number(
                            row.average_speed
                        ),


                congestionLevel:
                    row.congestion_level === null

                        ? null

                        : Number(
                            row.congestion_level
                        ),


                travelTimeSeconds:
                    row.travel_time_seconds === null

                        ? null

                        : Number(
                            row.travel_time_seconds
                        ),


                latitude:
                    row.latitude === null

                        ? null

                        : Number(
                            row.latitude
                        ),


                longitude:
                    row.longitude === null

                        ? null

                        : Number(
                            row.longitude
                        ),


                geometry:
                    row.geometry ??
                    null,


                metadata:
                    row.metadata,


                observedAt:
                    row.observed_at,


                createdAt:
                    row.created_at,

            })
        );


    } catch (
        error
    ) {

        console.error(
            "Unable to retrieve traffic data:",
            error
        );


        throw error;

    }

}


/*
|--------------------------------------------------------------------------
| REFRESH TRAFFIC DATA
|--------------------------------------------------------------------------
*/

export async function refreshTrafficData():
    Promise<TrafficStatus> {

    try {

        /*
        |--------------------------------------------------------------------------
        | TRY EXTERNAL LIVE TRAFFIC FIRST
        |--------------------------------------------------------------------------
        */

        const externalTrafficIngested =
            await ingestExternalTraffic();


        if (
            externalTrafficIngested
        ) {

            const latestTraffic =
                await getLatestTrafficData();


            if (
                latestTraffic[0]
            ) {

                return latestTraffic[0];

            }

        }


        /*
        |--------------------------------------------------------------------------
        | SIMULATOR FALLBACK
        |--------------------------------------------------------------------------
        */

        if (
            !env.trafficSimulationEnabled
        ) {

            throw new Error(

                "Live traffic data is unavailable and simulated traffic is disabled."

            );

        }


        const vehicleCount =
            Math.floor(
                Math.random() * 150
            ) + 20;


        const averageSpeed =
            Number(

                (
                    Math.random() * 50 +
                    10

                ).toFixed(2)

            );


        let congestionLevel:
            number;


        if (
            averageSpeed < 20
        ) {

            congestionLevel =
                3;

        } else if (
            averageSpeed < 35
        ) {

            congestionLevel =
                2;

        } else {

            congestionLevel =
                1;

        }


        const travelTimeSeconds =
            Math.round(

                300 +

                (
                    60 -
                    averageSpeed
                ) * 10

            );


        /*
        |--------------------------------------------------------------------------
        | SIMULATED LOCATION
        |--------------------------------------------------------------------------
        */

        const latitude =
            11.0168 +

            (
                Math.random() -
                0.5
            ) * 0.12;


        const longitude =
            76.9558 +

            (
                Math.random() -
                0.5
            ) * 0.12;


        const result =
            await pool.query(

                `

                INSERT INTO urban.traffic_observations (

                    vehicle_count,

                    average_speed,

                    congestion_level,

                    travel_time_seconds,

                    observed_at,

                    location,

                    metadata

                )

                VALUES (

                    $1,

                    $2,

                    $3,

                    $4,

                    NOW(),

                    ST_SetSRID(

                        ST_MakePoint(

                            $5,

                            $6

                        ),

                        4326

                    ),

                    $7

                )

                RETURNING

                    id,

                    road_id,

                    source_id,

                    vehicle_count,

                    average_speed,

                    congestion_level,

                    travel_time_seconds,

                    ST_Y(location)
                        AS latitude,

                    ST_X(location)
                        AS longitude,

                    metadata,

                    observed_at,

                    created_at;

                `,

                [

                    vehicleCount,


                    averageSpeed,


                    congestionLevel,


                    travelTimeSeconds,


                    longitude,


                    latitude,


                    JSON.stringify({

                        source:
                            "city-nexus-simulator",

                        dataType:
                            "simulated-live-traffic",

                    }),

                ]

            );


        const row =
            result.rows[0];


        return {

            id:
                row.id,


            roadId:
                row.road_id,


            regionName:
                "Outside mapped area",


            sourceId:
                row.source_id,


            vehicleCount:
                Number(
                    row.vehicle_count
                ),


            averageSpeed:
                Number(
                    row.average_speed
                ),


            congestionLevel:
                Number(
                    row.congestion_level
                ),


            travelTimeSeconds:
                Number(
                    row.travel_time_seconds
                ),


            latitude:
                Number(
                    row.latitude
                ),


            longitude:
                Number(
                    row.longitude
                ),


            geometry:
                null,


            metadata:
                row.metadata,


            observedAt:
                row.observed_at,


            createdAt:
                row.created_at,

        };


    } catch (
        error
    ) {

        console.error(
            "Unable to refresh traffic data:",
            error
        );


        throw error;

    }

}