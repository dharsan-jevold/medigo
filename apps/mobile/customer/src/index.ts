import { registerRootComponent } from 'expo';
import { LogBox } from 'react-native';
import App from './App';

LogBox.ignoreLogs(['SafeAreaView has been deprecated']);
LogBox.ignoreAllLogs(true);

registerRootComponent(App);
