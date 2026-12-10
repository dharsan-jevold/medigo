import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(projectRoot, '../../..');
const androidRoot = path.join(projectRoot, 'android');
const apkPath = path.join(androidRoot, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const appId = 'com.medigo.customer';
const mainActivity = `${appId}/.MainActivity`;

function loadEnvFiles() {
  const candidates = [
    path.join(repoRoot, '.env.production.local'),
    path.join(repoRoot, '.env.local'),
    path.join(repoRoot, '.env.production'),
    path.join(repoRoot, '.env'),
    path.join(projectRoot, '.env.production.local'),
    path.join(projectRoot, '.env.local'),
    path.join(projectRoot, '.env.production'),
    path.join(projectRoot, '.env'),
  ];
  for (const envPath of candidates) {
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath, override: false, quiet: true });
    }
  }
}

function getAdbPath() {
  const sdkRoot = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (sdkRoot) {
    const ext = process.platform === 'win32' ? '.exe' : '';
    const candidate = path.join(sdkRoot, 'platform-tools', `adb${ext}`);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return 'adb';
}

function parseAdbDevices(adb) {
  let output = '';
  try {
    output = execFileSync(adb, ['devices', '-l'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    return [];
  }
  const devices = [];
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('List of devices') || line.startsWith('*')) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 2) continue;
    const [serial, state, ...meta] = parts;
    const modelField = meta.find((f) => f.startsWith('model:'));
    const transportField = meta.find((f) => f.startsWith('transport_id:'));
    devices.push({
      serial,
      state,
      isEmulator: /^emulator-\d+$/.test(serial),
      model: modelField ? modelField.slice('model:'.length) : serial,
      transportId: transportField ? transportField.slice('transport_id:'.length) : '',
    });
  }
  return devices;
}

function selectTargetDevice(devices, requestedDevice) {
  const ready = devices.filter((d) => d.state === 'device');
  if (ready.length === 0) return null;
  if (requestedDevice) {
    return (
      ready.find((d) => d.serial === requestedDevice) ||
      ready.find((d) => d.model.toLowerCase() === requestedDevice.toLowerCase()) ||
      null
    );
  }
  // Prefer physical USB hardware device over emulator when both are attached
  return ready.find((d) => !d.isEmulator) || ready[0];
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function resolveTargetWithRetry(adb, requestedDevice, attempts = 6) {
  for (let i = 0; i < attempts; i++) {
    const devices = parseAdbDevices(adb);
    const chosen = selectTargetDevice(devices, requestedDevice);
    if (chosen) return chosen;
    if (i < attempts - 1) sleepSync(1000);
  }
  return null;
}

function getDeviceAbis(adb, serial) {
  try {
    const abi = execFileSync(adb, ['-s', serial, 'shell', 'getprop', 'ro.product.cpu.abi'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    return abi || null;
  } catch {
    return null;
  }
}

function runOrExit(cmd, args, cwd) {
  const isBatch = process.platform === 'win32' && /\.(bat|cmd)$/i.test(cmd);
  // cmd.exe parses its /c payload as a single command string. Passing the
  // executable and arguments as separate spawn arguments leaves paths with
  // spaces (for example, `A:\\Project 1\\...`) unquoted in that string.
  const quoteCmdArg = (value) => {
    const text = String(value);
    return `"${text.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/g, '$1$1')}"`;
  };
  const commandLine = isBatch
    ? `pushd ${quoteCmdArg(cwd)} && call ${[cmd, ...args].map(quoteCmdArg).join(' ')}`
    : '';
  const result = isBatch
    ? spawnSync(
        process.env.ComSpec || 'cmd.exe',
        ['/d', '/c', commandLine],
        {
          // cmd.exe cannot start with some mapped or UNC working directories.
          // Preserve the embedded quotes for cmd.exe instead of applying the
          // normal Windows argv escaping used for native executables.
          cwd: process.env.SystemRoot || 'C:\\Windows',
          env: process.env,
          stdio: 'inherit',
          windowsVerbatimArguments: true,
        },
      )
    : spawnSync(cmd, args, {
        cwd,
        env: process.env,
        stdio: 'inherit',
      });
  if (result.error) {
    throw result.error;
  }
  if (typeof result.status === 'number' && result.status !== 0) {
    process.exit(result.status);
  }
}

function parseCliArgs(argv) {
  let requestedDevice = process.env.EXPO_ANDROID_DEVICE || '';
  let noInstall = false;
  let allAbis = false;
  let customArch = '';
  let dryRun = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if ((arg === '-d' || arg === '--device') && argv[i + 1]) {
      requestedDevice = argv[++i];
    } else if (arg.startsWith('--device=')) {
      requestedDevice = arg.slice('--device='.length);
    } else if (arg === '--no-install') {
      noInstall = true;
    } else if (arg === '--all-abis') {
      allAbis = true;
    } else if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('-PreactNativeArchitectures=')) {
      customArch = arg.slice('-PreactNativeArchitectures='.length);
    }
  }
  return { requestedDevice, noInstall, allAbis, customArch, dryRun };
}

function main() {
  loadEnvFiles();
  const { requestedDevice, noInstall, allAbis, customArch, dryRun } = parseCliArgs(process.argv.slice(2));
  const adb = getAdbPath();

  if (dryRun) {
    const devices = parseAdbDevices(adb);
    const chosen = selectTargetDevice(devices, requestedDevice);
    console.log('› Dry-run environment loaded:', {
      EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL || '',
      requestedDevice,
      devices,
      chosen,
    });
    return;
  }

  if (!fs.existsSync(androidRoot)) {
    console.log('› Generating native android directory...');
    runOrExit(
      process.execPath,
      [path.join(repoRoot, 'node_modules/expo/bin/cli'), 'prebuild', '--platform', 'android', '--no-install'],
      projectRoot,
    );
  }

  let buildArchs = customArch;
  if (!buildArchs && !allAbis) {
    const preDevice = selectTargetDevice(parseAdbDevices(adb), requestedDevice);
    if (preDevice) {
      const abi = getDeviceAbis(adb, preDevice.serial);
      if (abi) {
        buildArchs = abi;
      }
    }
  }

  console.log('› Building Customer release APK...');
  const gradleCmd = process.platform === 'win32' ? path.join(androidRoot, 'gradlew.bat') : './gradlew';
  const gradleArgs = ['app:assembleRelease', '--console=plain'];
  if (buildArchs) {
    gradleArgs.push(`-PreactNativeArchitectures=${buildArchs}`);
    console.log(`› Target architecture(s): ${buildArchs}`);
  }
  runOrExit(gradleCmd, gradleArgs, androidRoot);

  if (!fs.existsSync(apkPath)) {
    console.error(`Release APK not found at: ${apkPath}`);
    process.exit(1);
  }

  if (noInstall) {
    console.log(`› Built release APK: ${apkPath}`);
    return;
  }

  // Re-query adb devices AFTER Gradle finishes so mid-build USB transport_id changes never fail installation.
  let target = resolveTargetWithRetry(adb, requestedDevice, 6);
  if (!target) {
    console.warn(`› Built APK (${apkPath}), but no ready Android device was found to install onto.`);
    process.exit(1);
  }

  console.log(`› Installing ${apkPath} on ${target.model} (${target.serial}, transport ${target.transportId || '?'})...`);
  let installed = false;
  for (let attempt = 1; attempt <= 3; attempt++) {
    spawnSync(adb, ['-s', target.serial, 'wait-for-device'], { stdio: 'ignore' });
    const installRes = spawnSync(adb, ['-s', target.serial, 'install', '-r', '-d', apkPath], {
      stdio: 'inherit',
      env: process.env,
    });
    if (installRes.status === 0) {
      installed = true;
      break;
    }
    if (attempt < 3) {
      console.warn(`› ADB install attempt ${attempt} interrupted; re-resolving device after USB re-enumeration...`);
      sleepSync(2000);
      const refreshed = resolveTargetWithRetry(adb, requestedDevice || target.serial, 5);
      if (refreshed) target = refreshed;
    }
  }

  if (!installed) {
    process.exit(1);
  }

  spawnSync(adb, ['-s', target.serial, 'reverse', 'tcp:3000', 'tcp:3000'], { stdio: 'ignore' });
  console.log(`› Launching ${mainActivity} on ${target.serial}...`);
  runOrExit(adb, ['-s', target.serial, 'shell', 'am', 'start', '-f', '0x20000000', '-n', mainActivity], projectRoot);
}

main();
