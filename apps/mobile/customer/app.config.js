require('dotenv').config({ path: '../../../.env' });

const apiUrl = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3000/api';

module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins || []),
    ['expo-build-properties', { android: { usesCleartextTraffic: process.env.NODE_ENV !== 'production' } }],
    './plugins/withGradleWrapperTimeout',
    ['./plugins/withApiNetworkSecurity', { apiUrl }],
  ],
  extra: { ...config.extra, apiUrl },
});
