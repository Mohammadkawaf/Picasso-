import { StoreSettings } from '../types';

export interface ParsedCoordinates {
  lat: number;
  lng: number;
}

const isValidCoordinatePair = (lat: number, lng: number): boolean => {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
};

const roundCoord = (value: number): number => Number(value.toFixed(6));

export function isShortGoogleMapsLink(input: string): boolean {
  const trimmed = input.trim().toLowerCase();
  return trimmed.includes('maps.app.goo.gl') || trimmed.includes('goo.gl/maps');
}

/**
 * Extracts exact latitude/longitude from:
 * - Plain coordinates: "36.202104, 37.134321" or "36.202104 37.134321"
 * - Full Google Maps place URLs (!3dLAT!4dLNG pin takes priority over @LAT,LNG viewport)
 * - Query/geo links (?q=LAT,LNG, ?ll=LAT,LNG, ?center=LAT,LNG, geo:LAT,LNG)
 */
export function parseGoogleMapsCoordinates(input: string): ParsedCoordinates | null {
  const raw = input.trim();
  if (!raw) return null;

  // 1. Google Maps exact pin data parameters (!3dLAT!4dLNG)
  const bangPinMatch = raw.match(/!3d(-?\d{1,3}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/);
  if (bangPinMatch) {
    const lat = Number(bangPinMatch[1]);
    const lng = Number(bangPinMatch[2]);
    if (isValidCoordinatePair(lat, lng)) {
      return { lat: roundCoord(lat), lng: roundCoord(lng) };
    }
  }

  // 2. Google Maps viewport/place @LAT,LNG
  const atMatch = raw.match(/@(-?\d{1,3}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (isValidCoordinatePair(lat, lng)) {
      return { lat: roundCoord(lat), lng: roundCoord(lng) };
    }
  }

  // 3. Query params ?q=LAT,LNG / &query=LAT,LNG / ?ll=LAT,LNG / ?center=LAT,LNG / geo:LAT,LNG
  const paramMatch = raw.match(
    /(?:[?&](?:q|query|ll|center)=|geo:)(-?\d{1,3}(?:\.\d+)?)(?:,|%2C|\s+)(-?\d{1,3}(?:\.\d+)?)/i
  );
  if (paramMatch) {
    const lat = Number(paramMatch[1]);
    const lng = Number(paramMatch[2]);
    if (isValidCoordinatePair(lat, lng)) {
      return { lat: roundCoord(lat), lng: roundCoord(lng) };
    }
  }

  // 4. Plain "lat, lng" (with English comma, Arabic comma '،', or whitespace)
  const plainMatch = raw.match(/^(-?\d{1,3}(?:\.\d+)?)\s*[,،\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (plainMatch) {
    const lat = Number(plainMatch[1]);
    const lng = Number(plainMatch[2]);
    if (isValidCoordinatePair(lat, lng)) {
      return { lat: roundCoord(lat), lng: roundCoord(lng) };
    }
  }

  return null;
}

export function hasStoreCoordinates(
  settings: Pick<StoreSettings, 'storeLatitude' | 'storeLongitude'>
): boolean {
  return (
    typeof settings.storeLatitude === 'number' &&
    Number.isFinite(settings.storeLatitude) &&
    typeof settings.storeLongitude === 'number' &&
    Number.isFinite(settings.storeLongitude) &&
    isValidCoordinatePair(settings.storeLatitude, settings.storeLongitude)
  );
}

/**
 * Direct link opening Google Maps app (mobile) or web (desktop) at the exact store pin.
 */
export function buildGoogleMapsDirectionsUrl(
  settings: Pick<StoreSettings, 'storeLatitude' | 'storeLongitude' | 'officialPickupAddress'>
): string {
  if (hasStoreCoordinates(settings)) {
    return `https://www.google.com/maps/search/?api=1&query=${settings.storeLatitude},${settings.storeLongitude}`;
  }
  const fallbackQuery = settings.officialPickupAddress?.trim() || 'حلب';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fallbackQuery)}`;
}

/**
 * Zero-API-key Google Maps iframe embed URL for Contact page and Manager preview.
 */
export function buildGoogleMapsEmbedUrl(
  settings: Pick<StoreSettings, 'storeLatitude' | 'storeLongitude' | 'officialPickupAddress'>
): string {
  if (hasStoreCoordinates(settings)) {
    return `https://maps.google.com/maps?q=${settings.storeLatitude},${settings.storeLongitude}&z=17&hl=ar&output=embed`;
  }
  const fallbackQuery = settings.officialPickupAddress?.trim() || 'حلب';
  return `https://maps.google.com/maps?q=${encodeURIComponent(fallbackQuery)}&z=15&hl=ar&output=embed`;
}
