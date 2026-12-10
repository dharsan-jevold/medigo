import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';

export type PostalCodeLocation = {
  postalCode: string;
  locality: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
};

export type NearbyPostalCode = PostalCodeLocation & { distanceKm: number };

const radiusKm = 10;
const earthRadiusKm = 6371.0088;

function loadPostalCodeLocations(): PostalCodeLocation[] {
  const dataPath = join(__dirname, 'data', 'india-pincode-centroids.json');
  const parsed: unknown = JSON.parse(readFileSync(dataPath, 'utf8'));
  if (!Array.isArray(parsed)) throw new Error('Invalid GeoNames postal-code dataset');

  return parsed.map((entry: unknown): PostalCodeLocation => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      throw new Error('Invalid GeoNames postal-code dataset entry');
    }
    const record = entry as Record<string, unknown>;
    const { postalCode, locality, city, state, latitude, longitude } = record;
    if (
      typeof postalCode !== 'string'
      || !/^\d{6}$/.test(postalCode)
      || typeof locality !== 'string'
      || typeof city !== 'string'
      || typeof state !== 'string'
      || typeof latitude !== 'number'
      || typeof longitude !== 'number'
      || !Number.isFinite(latitude)
      || !Number.isFinite(longitude)
      || latitude < 6
      || latitude > 38
      || longitude < 68
      || longitude > 98
    ) {
      throw new Error('Invalid GeoNames postal-code dataset entry');
    }
    return { postalCode, locality, city, state, latitude, longitude };
  });
}

function distanceBetweenKm(origin: PostalCodeLocation, destination: PostalCodeLocation) {
  const toRadians = (degrees: number) => degrees * Math.PI / 180;
  const latitudeDelta = toRadians(destination.latitude - origin.latitude);
  const longitudeDelta = toRadians(destination.longitude - origin.longitude);
  const originLatitude = toRadians(origin.latitude);
  const destinationLatitude = toRadians(destination.latitude);
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(originLatitude) * Math.cos(destinationLatitude) * Math.sin(longitudeDelta / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(haversine));
}

@Injectable()
export class PostalCodeNearbyService {
  private readonly locations: Map<string, PostalCodeLocation>;

  constructor(locations: PostalCodeLocation[] = loadPostalCodeLocations()) {
    this.locations = new Map(locations.map((location) => [location.postalCode, location]));
  }

  findWithin10Km(postalCode: string): { origin: PostalCodeLocation; candidates: NearbyPostalCode[] } | null {
    const origin = this.locations.get(postalCode);
    if (!origin) return null;

    const candidates: NearbyPostalCode[] = [];
    for (const location of this.locations.values()) {
      if (location.postalCode === postalCode) continue;
      const distanceKm = distanceBetweenKm(origin, location);
      if (distanceKm <= radiusKm) candidates.push({ ...location, distanceKm: Number(distanceKm.toFixed(1)) });
    }
    candidates.sort((left, right) => left.distanceKm - right.distanceKm || left.postalCode.localeCompare(right.postalCode));
    return { origin, candidates };
  }
}
