import { spawn, spawnSync } from 'node:child_process';

const npmCli = process.env.npm_execpath;
if (!npmCli) {
  console.error('Run this with "npm run dev:portals" from the repository root.');
  process.exit(1);
}

// Ensure PostgreSQL is running before starting dev servers
spawnSync(process.execPath, ['scripts/ensure-db.mjs'], { stdio: 'inherit' });

const services = [
  'dev',              // API (:3000)
  'dev:admin',        // Admin Web (:5173)
  'dev:pharmacy',     // Pharmacy Web (:5174)
  'dev:customer-web', // Customer Web (:5176)
  'dev:delivery-web', // Delivery Web (:5177)
];
const children = [];
let stopping = false;

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  process.exitCode = exitCode;
}

for (const service of services) {
  const child = spawn(process.execPath, [npmCli, 'run', service], {
    cwd: process.cwd(),
    env: process.env,
    stdio: 'inherit',
  });
  children.push(child);
  child.on('error', (error) => {
    console.error(`Could not start ${service}: ${error.message}`);
    stop(1);
  });
  child.on('exit', (code) => {
    if (!stopping) stop(code ?? 1);
  });
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

