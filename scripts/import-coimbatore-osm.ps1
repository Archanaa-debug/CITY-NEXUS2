param(
    [string]$OsmFile = "C:\Users\M.ARCHANAA\Downloads\southern-zone-260728.osm.pbf"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $OsmFile)) {
    throw "OSM file not found: $OsmFile"
}

$ogr2ogr = "C:\Program Files\PostgreSQL\18\bin\ogr2ogr.exe"
$loader = Join-Path $PSScriptRoot "load-coimbatore-geojson.mjs"
$tempRoot = Join-Path $PSScriptRoot ".osm-temp"
$areasFile = Join-Path $tempRoot "areas.geojson"
$roadsFile = Join-Path $tempRoot "roads.geojson"

if (-not (Test-Path $ogr2ogr)) {
    throw "ogr2ogr was not found at $ogr2ogr"
}

New-Item -ItemType Directory -Force -Path $tempRoot | Out-Null
foreach ($temporaryFile in @($areasFile, $roadsFile)) {
    if (Test-Path $temporaryFile) {
        Remove-Item -LiteralPath $temporaryFile -Force
    }
}

$spatialOptions = @(
    "-spat", "76.80", "10.85", "77.15", "11.20",
    "-t_srs", "EPSG:4326"
)

Write-Host "Extracting named Coimbatore localities from OSM..."
& $ogr2ogr -f GeoJSON $areasFile $OsmFile multipolygons `
    @spatialOptions `
    -where "name IS NOT NULL AND (place IS NOT NULL OR boundary IS NOT NULL)" `
    -nlt MULTIPOLYGON -overwrite

if ($LASTEXITCODE -ne 0) {
    throw "Locality extraction failed with exit code $LASTEXITCODE"
}

Write-Host "Extracting named Coimbatore roads from OSM..."
& $ogr2ogr -f GeoJSON $roadsFile $OsmFile lines `
    @spatialOptions `
    -where "name IS NOT NULL AND highway IS NOT NULL" `
    -nlt PROMOTE_TO_MULTI -overwrite

if ($LASTEXITCODE -ne 0) {
    throw "Road extraction failed with exit code $LASTEXITCODE"
}

Write-Host "Loading OSM geometries into PostGIS..."
& node (Join-Path $PSScriptRoot "load-coimbatore-geojson.mjs") $areasFile $roadsFile

if ($LASTEXITCODE -ne 0) {
    throw "Database import failed with exit code $LASTEXITCODE"
}

Remove-Item $tempRoot -Recurse -Force
Write-Host "Coimbatore OSM import completed successfully."
