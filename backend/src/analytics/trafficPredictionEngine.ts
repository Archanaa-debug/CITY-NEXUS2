import { pool } from "../database/database.js";


/*
|--------------------------------------------------------------------------
| TRAFFIC PREDICTION TYPES
|--------------------------------------------------------------------------
*/

export interface TrafficPrediction {

    roadId: string | null;

    regionName: string;

    latitude: number | null;

    longitude: number | null;

    currentVehicleCount: number | null;

    currentAverageSpeed: number | null;

    currentCongestionLevel: number | null;

    predictedAverageSpeed: number | null;

    predictedCongestionLevel:
        "low" | "medium" | "high";

    predictedTravelTimeSeconds: number | null;

    riskLevel:
        "low" | "medium" | "high";

    confidence: number;

    factors: string[];

    predictionTime: string;

}


/*
|--------------------------------------------------------------------------
| TRAFFIC PREDICTION ENGINE
|--------------------------------------------------------------------------
|
| Uses recent historical traffic observations to estimate
| future traffic conditions.
|
| The prediction considers:
|
| - Current average speed
| - Recent average speed trend
| - Vehicle count
| - Current congestion level
| - Recent travel time
|
*/


export async function generateTrafficPrediction(): Promise<
    TrafficPrediction[]
> {

    try {

        /*
        |--------------------------------------------------------------------------
        | GET RECENT TRAFFIC OBSERVATIONS
        |--------------------------------------------------------------------------
        */

        const result = await pool.query(`

            SELECT
                traffic_observations.id,
                traffic_observations.road_id,
                COALESCE(
                    areas.name,
                    nearest_road.name,
                    roads.name,
                    roads.external_id,
                    traffic_observations.metadata->>'region',
                    traffic_observations.metadata->>'area'
                ) AS region_name,
                traffic_observations.vehicle_count,
                traffic_observations.average_speed,
                traffic_observations.congestion_level,
                traffic_observations.travel_time_seconds,
                ST_Y(traffic_observations.location) AS latitude,
                ST_X(traffic_observations.location) AS longitude,
                traffic_observations.observed_at
            FROM urban.traffic_observations
            LEFT JOIN urban.roads
                ON roads.id = traffic_observations.road_id
            LEFT JOIN LATERAL (
                SELECT
                    areas.name
                FROM urban.areas
                WHERE traffic_observations.location IS NOT NULL
                    AND areas.boundary IS NOT NULL
                    AND areas.area_type IN (
                        'suburb',
                        'village',
                        'locality',
                        'neighbourhood',
                        'town',
                        'city',
                        'quarter',
                        'hamlet'
                    )
                    AND ST_Intersects(
                        areas.boundary,
                        traffic_observations.location
                    )
                ORDER BY ST_Area(areas.boundary) ASC
                LIMIT 1
            ) areas ON TRUE
            LEFT JOIN LATERAL (
                SELECT
                    roads.name
                FROM urban.roads
                WHERE roads.name IS NOT NULL
                    AND roads.geometry IS NOT NULL
                ORDER BY ST_Distance(
                    roads.geometry,
                    traffic_observations.location
                ) ASC
                LIMIT 1
            ) nearest_road ON TRUE
            ORDER BY observed_at DESC
            LIMIT 50;

        `);


        if (result.rows.length === 0) {

            return [];

        }


        /*
        |--------------------------------------------------------------------------
        | GENERATE PREDICTION FOR EACH RECENT LOCATION
        |--------------------------------------------------------------------------
        */

        const predictions: TrafficPrediction[] =
            result.rows.map(
                (
                    row,
                    index
                ) => {

                    const currentVehicleCount =
                        row.vehicle_count === null
                            ? null
                            : Number(
                                row.vehicle_count
                            );


                    const currentAverageSpeed =
                        row.average_speed === null
                            ? null
                            : Number(
                                row.average_speed
                            );


                    const currentCongestionLevel =
                        row.congestion_level === null
                            ? null
                            : Number(
                                row.congestion_level
                            );


                    const currentTravelTime =
                        row.travel_time_seconds === null
                            ? null
                            : Number(
                                row.travel_time_seconds
                            );


                    /*
                    |--------------------------------------------------------------------------
                    | GET RECENT TREND
                    |--------------------------------------------------------------------------
                    */

                    const previousRows =
                        result.rows.slice(
                            index + 1,
                            index + 6
                        );


                    let historicalAverageSpeed =
                        currentAverageSpeed ?? 0;


                    if (
                        previousRows.length > 0
                    ) {

                        const speeds =
                            previousRows
                                .map(
                                    (
                                        previousRow
                                    ) => {

                                        if (
                                            previousRow.average_speed ===
                                            null
                                        ) {
                                            return null;
                                        }

                                        return Number(
                                            previousRow.average_speed
                                        );

                                    }
                                )
                                .filter(
                                    (
                                        speed
                                    ): speed is number =>
                                        speed !== null
                                );


                        if (
                            speeds.length > 0
                        ) {

                            historicalAverageSpeed =
                                speeds.reduce(
                                    (
                                        total,
                                        speed
                                    ) =>
                                        total + speed,
                                    0
                                ) /
                                speeds.length;

                        }

                    }


                    /*
                    |--------------------------------------------------------------------------
                    | SPEED TREND
                    |--------------------------------------------------------------------------
                    */

                    const speedDifference =
                        currentAverageSpeed !== null
                            ? currentAverageSpeed -
                              historicalAverageSpeed
                            : 0;


                    /*
                    |--------------------------------------------------------------------------
                    | PREDICT NEXT AVERAGE SPEED
                    |--------------------------------------------------------------------------
                    */

                    let predictedAverageSpeed =
                        currentAverageSpeed;


                    if (
                        predictedAverageSpeed !== null
                    ) {

                        /*
                        | Continue the observed trend,
                        | but with reduced impact.
                        */

                        predictedAverageSpeed =
                            predictedAverageSpeed +
                            speedDifference * 0.5;


                        /*
                        | Vehicle pressure adjustment
                        */

                        if (
                            currentVehicleCount !== null &&
                            currentVehicleCount > 120
                        ) {

                            predictedAverageSpeed -= 8;

                        } else if (
                            currentVehicleCount !== null &&
                            currentVehicleCount > 80
                        ) {

                            predictedAverageSpeed -= 4;

                        }


                        /*
                        | Keep prediction realistic
                        */

                        predictedAverageSpeed =
                            Math.max(
                                5,
                                Math.min(
                                    80,
                                    predictedAverageSpeed
                                )
                            );


                        predictedAverageSpeed =
                            Number(
                                predictedAverageSpeed.toFixed(
                                    2
                                )
                            );

                    }


                    /*
                    |--------------------------------------------------------------------------
                    | PREDICT CONGESTION LEVEL
                    |--------------------------------------------------------------------------
                    */

                    let predictedCongestionLevel:
                        "low" |
                        "medium" |
                        "high";


                    if (
                        predictedAverageSpeed === null
                    ) {

                        predictedCongestionLevel =
                            "medium";

                    } else if (
                        predictedAverageSpeed < 20
                    ) {

                        predictedCongestionLevel =
                            "high";

                    } else if (
                        predictedAverageSpeed < 35
                    ) {

                        predictedCongestionLevel =
                            "medium";

                    } else {

                        predictedCongestionLevel =
                            "low";

                    }


                    /*
                    |--------------------------------------------------------------------------
                    | PREDICT TRAVEL TIME
                    |--------------------------------------------------------------------------
                    */

                    let predictedTravelTimeSeconds:
                        number | null =
                        currentTravelTime;


                    if (
                        predictedAverageSpeed !== null
                    ) {

                        predictedTravelTimeSeconds =
                            Math.round(
                                300 +
                                (
                                    60 -
                                    predictedAverageSpeed
                                ) * 10
                            );

                    }


                    /*
                    |--------------------------------------------------------------------------
                    | DETERMINE RISK LEVEL
                    |--------------------------------------------------------------------------
                    */

                    let riskLevel:
                        "low" |
                        "medium" |
                        "high";


                    if (
                        predictedCongestionLevel ===
                        "high"
                    ) {

                        riskLevel =
                            "high";

                    } else if (
                        predictedCongestionLevel ===
                        "medium"
                    ) {

                        riskLevel =
                            "medium";

                    } else {

                        riskLevel =
                            "low";

                    }


                    /*
                    |--------------------------------------------------------------------------
                    | PREDICTION CONFIDENCE
                    |--------------------------------------------------------------------------
                    */

                    let confidence =
                        70;


                    if (
                        previousRows.length >= 3
                    ) {

                        confidence += 10;

                    }


                    if (
                        currentAverageSpeed !== null
                    ) {

                        confidence += 5;

                    }


                    if (
                        currentVehicleCount !== null
                    ) {

                        confidence += 5;

                    }


                    confidence =
                        Math.min(
                            confidence,
                            95
                        );


                    /*
                    |--------------------------------------------------------------------------
                    | EXPLAINABLE PREDICTION FACTORS
                    |--------------------------------------------------------------------------
                    */

                    const factors: string[] =
                        [];


                    if (
                        currentVehicleCount !== null &&
                        currentVehicleCount > 120
                    ) {

                        factors.push(
                            "High vehicle density is expected to increase congestion."
                        );

                    }


                    if (
                        currentAverageSpeed !== null &&
                        currentAverageSpeed < 20
                    ) {

                        factors.push(
                            "Current low traffic speed indicates heavy congestion."
                        );

                    } else if (
                        currentAverageSpeed !== null &&
                        currentAverageSpeed < 35
                    ) {

                        factors.push(
                            "Moderate traffic speed indicates increasing congestion pressure."
                        );

                    }


                    if (
                        speedDifference < -5
                    ) {

                        factors.push(
                            "Recent traffic speed is decreasing."
                        );

                    } else if (
                        speedDifference > 5
                    ) {

                        factors.push(
                            "Recent traffic speed is improving."
                        );

                    }


                    if (
                        factors.length === 0
                    ) {

                        factors.push(
                            "Current traffic conditions are stable based on recent observations."
                        );

                    }


                    /*
                    |--------------------------------------------------------------------------
                    | RETURN PREDICTION
                    |--------------------------------------------------------------------------
                    */

                    return {

                        roadId:
                            row.road_id ?? null,


                        regionName:
                            row.region_name ??
                            "Outside mapped area",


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


                        currentVehicleCount,


                        currentAverageSpeed,


                        currentCongestionLevel,


                        predictedAverageSpeed,


                        predictedCongestionLevel,


                        predictedTravelTimeSeconds,


                        riskLevel,


                        confidence,


                        factors,


                        predictionTime:
                            new Date(
                                Date.now() +
                                30 *
                                    60 *
                                    1000
                            ).toISOString(),

                    };

                }
            );


        return predictions;

    } catch (error) {

        console.error(
            "Unable to generate traffic prediction:",
            error
        );

        throw error;

    }

}