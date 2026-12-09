/**
 * Open map building blocks (ADR 0007): MapLibre GL JS with OpenFreeMap vector
 * tiles (OpenStreetMap data, no API key) and links to openstreetmap.org.
 */

export interface LatLngPoint {
  lat: number;
  lng: number;
}

/** Geographic centre of Indonesia, used when there is no better starting point. */
export const INDONESIA_CENTER: LatLngPoint = { lat: -2.548926, lng: 118.014863 };

/** Zoom that shows the whole archipelago. */
export const NATIONAL_ZOOM = 4;

/** Zoom for a single building (house or mosque pin). */
export const BUILDING_ZOOM = 17;

/** OpenFreeMap "Liberty" style; carries its own OpenStreetMap / OpenMapTiles attribution. */
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

/** Origin of the tile, sprite and glyph requests made by MAP_STYLE_URL (CSP connect-src). */
export const MAP_TILE_ORIGIN = 'https://tiles.openfreemap.org';

/** Coordinates are stored with six decimals (about 10 cm). */
export function roundCoord(value: number): number {
  return Number(value.toFixed(6));
}

/** openstreetmap.org page with a marker on the point. */
export function osmPointUrl(point: LatLngPoint): string {
  const lat = roundCoord(point.lat);
  const lng = roundCoord(point.lng);
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`;
}

/** openstreetmap.org route planner with the point as destination. */
export function osmDirectionsUrl(point: LatLngPoint): string {
  return `https://www.openstreetmap.org/directions?to=${encodeURIComponent(`${roundCoord(point.lat)},${roundCoord(point.lng)}`)}`;
}
