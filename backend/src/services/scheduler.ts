import { fetchLiveWeather } from "./weather/weatherService.js";

import {
    refreshTrafficData,
} from "./traffic/trafficService.js";


/*
|--------------------------------------------------------------------------
| REFRESH INTERVALS
|--------------------------------------------------------------------------
*/

const WEATHER_INTERVAL_MS = 10 * 60 * 1000;

const TRAFFIC_INTERVAL_MS = 5 * 60 * 1000;


/*
|--------------------------------------------------------------------------
| TIMERS
|--------------------------------------------------------------------------
*/

let weatherTimer: NodeJS.Timeout | undefined;

let trafficTimer: NodeJS.Timeout | undefined;

let weatherRefreshInProgress = false;

let trafficRefreshInProgress = false;

async function refreshWeatherSafely(
    source: string
): Promise<void> {
    if (weatherRefreshInProgress) {
        console.warn(
            `${source} weather ingestion skipped because a refresh is already running.`
        );
        return;
    }

    weatherRefreshInProgress = true;

    try {
        await fetchLiveWeather();
        console.log(`${source} weather ingestion completed.`);
    } catch (error) {
        console.error(`${source} weather ingestion failed:`, error);
    } finally {
        weatherRefreshInProgress = false;
    }
}

async function refreshTrafficSafely(
    source: string
): Promise<void> {
    if (trafficRefreshInProgress) {
        console.warn(
            `${source} traffic ingestion skipped because a refresh is already running.`
        );
        return;
    }

    trafficRefreshInProgress = true;

    try {
        await refreshTrafficData();
        console.log(`${source} traffic ingestion completed.`);
    } catch (error) {
        console.error(`${source} traffic ingestion failed:`, error);
    } finally {
        trafficRefreshInProgress = false;
    }
}


/*
|--------------------------------------------------------------------------
| START DATA SCHEDULER
|--------------------------------------------------------------------------
*/

export async function startDataScheduler(): Promise<void> {
    console.log(
        "Starting City Nexus data scheduler..."
    );


    /*
    |--------------------------------------------------------------------------
    | INITIAL WEATHER INGESTION
    |--------------------------------------------------------------------------
    */

    await refreshWeatherSafely("Initial");


    /*
    |--------------------------------------------------------------------------
    | INITIAL TRAFFIC INGESTION
    |--------------------------------------------------------------------------
    */

    await refreshTrafficSafely("Initial");


    /*
    |--------------------------------------------------------------------------
    | WEATHER SCHEDULER
    |--------------------------------------------------------------------------
    */

    weatherTimer = setInterval(
        () => refreshWeatherSafely("Scheduled"),
        WEATHER_INTERVAL_MS
    );


    /*
    |--------------------------------------------------------------------------
    | TRAFFIC SCHEDULER
    |--------------------------------------------------------------------------
    */

    trafficTimer = setInterval(
        () => refreshTrafficSafely("Scheduled"),
        TRAFFIC_INTERVAL_MS
    );


    console.log(
        "Weather ingestion interval: every 10 minutes"
    );

    console.log(
        "Traffic ingestion interval: every 5 minutes"
    );
}


/*
|--------------------------------------------------------------------------
| STOP DATA SCHEDULER
|--------------------------------------------------------------------------
*/

export function stopDataScheduler(): void {

    if (weatherTimer) {
        clearInterval(weatherTimer);

        weatherTimer = undefined;
    }


    if (trafficTimer) {
        clearInterval(trafficTimer);

        trafficTimer = undefined;
    }


    console.log(
        "City Nexus data scheduler stopped."
    );
}