require('dotenv').config({ path: '../../../.env' });

const apiUrl = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3000/api';
const locationIntervalMs = Math.min(120000, Math.max(10000, Number(process.env.EXPO_PUBLIC_LOCATION_INTERVAL_MS) || 20000));
const locationDistanceMeters = Math.min(250, Math.max(25, Number(process.env.EXPO_PUBLIC_LOCATION_DISTANCE_METERS) || 75));
const deliveryWebUrl = process.env.EXPO_PUBLIC_DELIVERY_WEB_URL || 'http://10.0.2.2:5177/delivery/';

module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins || []),
    'expo-document-picker',
    'expo-sharing',
    ['expo-build-properties', { android: { usesCleartextTraffic: false } }],
    ['./plugins/withApiNetworkSecurity', { apiUrl }],
  ],
  extra: { ...config.extra, apiUrl, locationIntervalMs, locationDistanceMeters, deliveryWebUrl },
});
