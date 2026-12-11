require('dotenv').config({ path: '../../../.env' });

const apiUrl = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3000/api';
const androidMapsApiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY || '';
const iosMapsApiKey = process.env.GOOGLE_MAPS_IOS_API_KEY || '';
const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';

module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    config: {
      ...config.android?.config,
      googleMaps: {
        ...config.android?.config?.googleMaps,
        apiKey: androidMapsApiKey,
      },
    },
  },
  ios: {
    ...config.ios,
    config: {
      ...config.ios?.config,
      googleMapsApiKey: iosMapsApiKey,
    },
  },
  plugins: [
    ...(config.plugins || []),
    ['expo-build-properties', {
      android: {
        usesCleartextTraffic: process.env.NODE_ENV !== 'production',
        // Room creates WorkManager's generated database by reflection at startup.
        extraProguardRules: '-keep class androidx.work.impl.WorkDatabase_Impl { public <init>(); }',
      },
    }],
    '@react-native-google-signin/google-signin',
    './plugins/withGradleWrapperTimeout',
    ['./plugins/withApiNetworkSecurity', { apiUrl }],
    ['../plugins/withShortCmakePaths', { appName: 'customer' }],
  ],
  extra: { ...config.extra, apiUrl, androidMapsApiKey, iosMapsApiKey, googleWebClientId },
});
