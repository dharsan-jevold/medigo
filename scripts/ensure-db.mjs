import net from 'node:net';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function getDatabaseConfig() {
  let host = '127.0.0.1';
  let port = 5432;

  try {
    let dbUrl = process.env.DATABASE_URL;

    if (!dbUrl) {
      const envPath = path.join(rootDir, '.env');
      if (fs.existsSync(envPath)) {
        const content = fs.readFileSync(envPath, 'utf8');
        const lines = content.split('\n');
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith('DATABASE_URL=')) {
            dbUrl = trimmed.slice('DATABASE_URL='.length).trim().replace(/^['"]|['"]$/g, '');
            break;
          }
        }
      }
    }

    if (dbUrl) {
      const normalized = dbUrl.replace(/^postgres(?:ql)?:\/\//, 'http://');
      const url = new URL(normalized);
      if (url.hostname) host = url.hostname;
      if (url.port) port = parseInt(url.port, 10);
    }
  } catch {
    // Fallback to defaults
  }

  return { host, port };
}

function probePostgres(port, host, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    socket.setTimeout(timeoutMs);

    socket.once('connect', () => {
      // Send PostgreSQL SSLRequest packet (8 bytes: length 8, code 80877103 [0x04d2162f])
      const sslReq = Buffer.from([0x00, 0x00, 0x00, 0x08, 0x04, 0xd2, 0x16, 0x2f]);
      socket.write(sslReq);
    });

    socket.once('data', (data) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        // A live PostgreSQL server responds with 'S' (SSL supported) or 'N' (SSL not supported)
        const responseChar = data.length > 0 ? String.fromCharCode(data[0]) : '';
        resolve(responseChar === 'S' || responseChar === 'N');
      }
    });

    socket.once('timeout', () => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(false);
      }
    });

    socket.once('error', () => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(false);
      }
    });

    socket.connect(port, host);
  });
}

async function isPostgresReady(port, host) {
  if (host === 'localhost') {
    const [okIpv4, okIpv6] = await Promise.all([
      probePostgres(port, '127.0.0.1'),
      probePostgres(port, '::1'),
    ]);
    return okIpv4 || okIpv6;
  }
  return probePostgres(port, host);
}

async function waitForPostgres(port, host, maxRetries = 20, delayMs = 500) {
  for (let i = 0; i < maxRetries; i++) {
    const ok = await isPostgresReady(port, host);
    if (ok) return true;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return false;
}

function startLocalPostgres() {
  if (process.platform === 'win32') {
    const psScript = path.join(__dirname, 'start-db.ps1');
    if (fs.existsSync(psScript)) {
      console.log(`[medigo:db] Starting PostgreSQL using ${psScript}...`);
      spawnSync('powershell.exe', [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        psScript,
      ], {
        stdio: 'inherit',
        cwd: rootDir,
      });
    }
  } else {
    console.log('[medigo:db] Attempting to start PostgreSQL via pg_ctl start...');
    spawnSync('pg_ctl', ['start'], { stdio: 'inherit' });
  }
}

async function main() {
  const { host, port } = getDatabaseConfig();
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';

  if (!isLocal) {
    console.log(`[medigo:db] Remote database host detected (${host}:${port}). Skipping local PostgreSQL check.`);
    return;
  }

  const isRunning = await isPostgresReady(port, host);
  if (isRunning) {
    console.log(`[medigo:db] PostgreSQL is already running on ${host}:${port}.`);
    return;
  }

  console.log(`[medigo:db] PostgreSQL is not running or not responding on ${host}:${port}. Starting PostgreSQL...`);
  startLocalPostgres();

  const isReady = await waitForPostgres(port, host, 20, 500);
  if (isReady) {
    console.log(`[medigo:db] PostgreSQL is ready on ${host}:${port}.`);
  } else {
    console.warn(`[medigo:db] Warning: Could not verify PostgreSQL on ${host}:${port} after start command.`);
  }
}

main().catch((err) => {
  console.warn('[medigo:db] Warning during DB check:', err.message);
});
