import { PostalCodeNearbyService, type PostalCodeLocation } from './postal-code-nearby.service';

describe('PostalCodeNearbyService', () => {
  const locations: PostalCodeLocation[] = [
    { postalCode: '600001', locality: 'North', city: 'Chennai', state: 'Tamil Nadu', latitude: 13, longitude: 80 },
    { postalCode: '600002', locality: 'Central', city: 'Chennai', state: 'Tamil Nadu', latitude: 13.05, longitude: 80 },
    { postalCode: '600003', locality: 'South', city: 'Chennai', state: 'Tamil Nadu', latitude: 13.08, longitude: 80 },
    { postalCode: '600004', locality: 'Far', city: 'Chennai', state: 'Tamil Nadu', latitude: 13.12, longitude: 80 },
  ];

  it('returns unique nearby PINs in distance order and excludes the origin', () => {
    const service = new PostalCodeNearbyService(locations);

    expect(service.findWithin10Km('600001')?.candidates.map(({ postalCode, distanceKm }) => ({ postalCode, distanceKm }))).toEqual([
      { postalCode: '600002', distanceKm: 5.6 },
      { postalCode: '600003', distanceKm: 8.9 },
    ]);
  });

  it('returns null when the origin PIN is absent from the bundled dataset', () => {
    expect(new PostalCodeNearbyService(locations).findWithin10Km('999999')).toBeNull();
  });

  it('includes the expected Dindigul candidates from the bundled dataset', () => {
    const result = new PostalCodeNearbyService().findWithin10Km('624002');

    expect(result?.candidates.some(({ postalCode }) => postalCode === '624001')).toBe(true);
    expect(result?.candidates.every(({ distanceKm }) => distanceKm <= 10)).toBe(true);
  });
});
