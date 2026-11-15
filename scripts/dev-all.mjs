import http from 'node:http';
import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';

const npmCli = process.env.npm_execpath;
if (!npmCli) {
  console.error('Run this with "npm run dev:all" from the repository root.');
  process.exit(1);
}

const PROXY_PORT = Number(process.env.UNIFIED_PORT || 3000);
const API_PORT = Number(process.env.UNIFIED_API_PORT || 3001);

const SERVICES = [
  {
    id: 'api',
    label: 'Backend API',
    script: 'dev',
    port: API_PORT,
    prefix: '/api',
    healthPath: '/api/health',
    env: {
      PORT: String(API_PORT),
      CORS_ORIGINS: [
        process.env.CORS_ORIGINS,
        `http://localhost:${PROXY_PORT}`,
        `http://127.0.0.1:${PROXY_PORT}`,
        'http://localhost:5173',
        'http://localhost:5174',
        'http://localhost:5176',
        'http://localhost:5177',
      ]
        .filter(Boolean)
        .join(','),
    },
  },
  {
    id: 'admin',
    label: 'Admin Module',
    script: 'dev:admin',
    port: 5173,
    prefix: '/admin',
    healthPath: '/admin/',
    env: {
      VITE_API_URL: '/api',
    },
  },
  {
    id: 'pharmacy',
    label: 'Pharmacy Module',
    script: 'dev:pharmacy',
    port: 5174,
    prefix: '/pharmacy',
    healthPath: '/pharmacy/',
    env: {
      VITE_API_URL: '/api',
    },
  },
  {
    id: 'customer',
    label: 'Customer Module',
    script: 'dev:customer-web',
    port: 5176,
    prefix: '/customer',
    healthPath: '/customer/',
    env: {
      MEDIGO_BASE_PATH: '/customer/',
      VITE_API_URL: '/api',
    },
  },
  {
    id: 'delivery',
    label: 'Delivery Module',
    script: 'dev:delivery-web',
    port: 5177,
    prefix: '/delivery',
    healthPath: '/delivery/',
    env: {
      VITE_API_URL: '/api',
    },
  },
];

function checkPortAvailable(port) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', () => resolve(false));
    tester.once('listening', () => {
      tester.close(() => resolve(true));
    });
    tester.listen(port, '0.0.0.0');
  });
}

function matchRoute(urlPath) {
  const pathname = (urlPath || '/').split('?')[0];
  for (const svc of SERVICES) {
    if (pathname === svc.prefix || pathname.startsWith(`${svc.prefix}/`)) {
      return svc;
    }
  }
  return null;
}

function renderIndexPage() {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>MediGo Unified Dev Server</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; max-width: 680px; margin: 48px auto; padding: 0 20px; color: #0f172a; background: #f8fafc; }
      .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04); }
      h1 { margin-top: 0; font-size: 22px; }
      ul { list-style: none; padding: 0; margin: 16px 0 0; display: grid; gap: 10px; }
      a { display: flex; justify-content: space-between; align-items: center; padding: 12px 14px; border: 1px solid #e2e8f0; border-radius: 8px; text-decoration: none; color: #0f172a; font-weight: 600; }
      a:hover { background: #f1f5f9; border-color: #cbd5e1; }
      span { color: #64748b; font-weight: 400; font-size: 13px; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>MediGo Unified Development Server</h1>
      <p>Select a module to open on <code>http://localhost:${PROXY_PORT}</code>:</p>
      <ul>
        <li><a href="/admin/">Admin Portal <span>/admin</span></a></li>
        <li><a href="/pharmacy/">Pharmacy Portal <span>/pharmacy</span></a></li>
        <li><a href="/customer/">Customer Portal <span>/customer</span></a></li>
        <li><a href="/delivery/">Delivery Portal <span>/delivery</span></a></li>
        <li><a href="/api/docs">API Swagger Docs <span>/api/docs</span></a></li>
        <li><a href="/api/health">API Health Check <span>/api/health</span></a></li>
      </ul>
    </div>
  </body>
</html>`;
}

function createProxyServer() {
  const server = http.createServer((req, res) => {
    const rawUrl = req.url || '/';
    const [pathname, query] = rawUrl.split('?');

    if (pathname === '/') {
      const html = renderIndexPage();
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    const target = matchRoute(pathname);
    if (!target) {
      res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          error: 'Route not found on unified dev proxy',
          path: pathname,
          availableRoutes: SERVICES.map((s) => s.prefix),
        })
      );
      return;
    }

    // Redirect bare frontend base path (e.g. /admin -> /admin/) so Vite base URLs resolve consistently
    if (target.prefix !== '/api' && pathname === target.prefix) {
      const location = query ? `${target.prefix}/?${query}` : `${target.prefix}/`;
      res.writeHead(302, { location });
      res.end();
      return;
    }

    const headers = { ...req.headers };
    if (req.headers.host) {
      headers['x-forwarded-host'] = req.headers.host;
    }
    headers['x-forwarded-proto'] = 'http';

    const proxyReq = http.request(
      {
        hostname: '127.0.0.1',
        port: target.port,
        path: rawUrl,
        method: req.method,
        headers,
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
        proxyRes.pipe(res);
      }
    );

    proxyReq.on('error', (err) => {
      if (!res.headersSent) {
        res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            error: `Upstream ${target.label} is unavailable`,
            detail: err.message,
          })
        );
      } else {
        res.destroy(err);
      }
    });

    req.pipe(proxyReq);
  });

  // Forward WebSocket upgrades (used by Vite HMR)
  server.on('upgrade', (req, clientSocket, head) => {
    const target = matchRoute(req.url || '/');
    if (!target) {
      clientSocket.destroy();
      return;
    }

    const upstreamSocket = net.connect({ host: '127.0.0.1', port: target.port }, () => {
      let rawRequest = `${req.method} ${req.url} HTTP/${req.httpVersion}\r\n`;
      for (let i = 0; i < req.rawHeaders.length; i += 2) {
        rawRequest += `${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`;
      }
      rawRequest += '\r\n';
      upstreamSocket.write(rawRequest);
      if (head && head.length > 0) {
        upstreamSocket.write(head);
      }
      clientSocket.pipe(upstreamSocket);
      upstreamSocket.pipe(clientSocket);
    });

    const cleanup = () => {
      if (!clientSocket.destroyed) clientSocket.destroy();
      if (!upstreamSocket.destroyed) upstreamSocket.destroy();
    };

    upstreamSocket.on('error', cleanup);
    clientSocket.on('error', cleanup);
    upstreamSocket.on('close', cleanup);
    clientSocket.on('close', cleanup);
  });

  return server;
}

function probeService(service) {
  return new Promise((resolve) => {
    const req = http.get(
      {
        hostname: '127.0.0.1',
        port: service.port,
        path: service.healthPath,
        timeout: 1500,
      },
      (res) => {
        res.resume();
        resolve(res.statusCode !== undefined && res.statusCode >= 200 && res.statusCode < 400);
      }
    );
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForAllServices(timeoutMs = 90000) {
  const readySet = new Set();
  const startedAt = Date.now();

  while (readySet.size < SERVICES.length) {
    if (stopping) return false;
    if (Date.now() - startedAt > timeoutMs) {
      const pending = SERVICES.filter((s) => !readySet.has(s.id)).map((s) => s.label);
      throw new Error(`Timed out waiting for services: ${pending.join(', ')}`);
    }

    await Promise.all(
      SERVICES.map(async (svc) => {
        if (readySet.has(svc.id)) return;
        const ok = await probeService(svc);
        if (ok) readySet.add(svc.id);
      })
    );

    if (readySet.size < SERVICES.length) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  return true;
}

const children = [];
let proxyServer = null;
let stopping = false;

function killChildTree(child) {
  if (!child || child.killed || !child.pid) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try {
      child.kill('SIGTERM');
    } catch {
      // ignore
    }
  }
}

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  if (proxyServer) {
    try {
      proxyServer.close();
    } catch {
      // ignore
    }
  }
  for (const child of children) {
    killChildTree(child);
  }
  process.exitCode = exitCode;
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

async function main() {
  const portsToCheck = [PROXY_PORT, ...SERVICES.map((s) => s.port)];
  for (const port of portsToCheck) {
    const available = await checkPortAvailable(port);
    if (!available) {
      console.error(`Port ${port} is already in use. Stop the process using port ${port} and retry.`);
      process.exit(1);
    }
  }

  // Ensure PostgreSQL is running before starting dev servers
  const dbCheck = spawnSync(process.execPath, ['scripts/ensure-db.mjs'], { stdio: 'inherit' });
  if (dbCheck.status !== 0) {
    console.error('Database startup check failed.');
    process.exit(dbCheck.status ?? 1);
  }

  // Start reverse proxy
  proxyServer = createProxyServer();
  await new Promise((resolve, reject) => {
    proxyServer.once('error', reject);
    proxyServer.listen(PROXY_PORT, '0.0.0.0', resolve);
  });

  // Start backend + all 4 frontend modules
  for (const svc of SERVICES) {
    const child = spawn(process.execPath, [npmCli, 'run', svc.script], {
      cwd: process.cwd(),
      env: { ...process.env, ...svc.env },
      stdio: 'inherit',
    });
    children.push(child);
    child.on('error', (error) => {
      console.error(`Could not start ${svc.label}: ${error.message}`);
      stop(1);
    });
    child.on('exit', (code) => {
      if (!stopping) {
        console.error(`${svc.label} exited unexpectedly with code ${code ?? 1}.`);
        stop(code ?? 1);
      }
    });
  }

  const allReady = await waitForAllServices();
  if (!allReady || stopping) return;

  console.log('');
  console.log('========================================');
  console.log('       MEDIGO DEVELOPMENT SERVER');
  console.log('========================================');
  console.log('');
  for (const svc of SERVICES) {
    console.log(`[READY] ${svc.label}`);
  }
  console.log('');
  console.log('APPLICATION URLS:');
  console.log('');
  console.log(`Admin:     http://localhost:${PROXY_PORT}/admin`);
  console.log(`Pharmacy:  http://localhost:${PROXY_PORT}/pharmacy`);
  console.log(`Customer:  http://localhost:${PROXY_PORT}/customer`);
  console.log(`Delivery:  http://localhost:${PROXY_PORT}/delivery`);
  console.log(`API:       http://localhost:${PROXY_PORT}/api`);
  console.log(`API Docs:  http://localhost:${PROXY_PORT}/api/docs`);
  console.log('');
  console.log('========================================');
  console.log('All services are running!');
  console.log('========================================');
  console.log('');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  stop(1);
});
