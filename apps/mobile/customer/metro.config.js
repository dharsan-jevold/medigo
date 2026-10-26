const { getDefaultConfig } = require('@expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../../..');

const config = getDefaultConfig(projectRoot);

// 1. Watch only the monorepo root for shared dependencies
config.watchFolders = [workspaceRoot];

// 2. Let Metro know where to resolve packages
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// 3. Exclude non-customer apps from watch crawler to prevent Windows file-map heap OOM
config.resolver.blockList = [
  /.*[\\\/]apps[\\\/]api[\\\/].*/,
  /.*[\\\/]apps[\\\/]customer-web[\\\/].*/,
  /.*[\\\/]apps[\\\/]pharmacy-web[\\\/].*/,
  /.*[\\\/]apps[\\\/]delivery-web[\\\/].*/,
  /.*[\\\/]apps[\\\/]admin-web[\\\/].*/,
  /.*[\\\/]apps[\\\/]mobile[\\\/]delivery[\\\/].*/,
  /.*[\\\/]\.git[\\\/].*/,
  /.*[\\\/]\.expo[\\\/].*/,
];

// 4. Limit workers on Windows to prevent memory exhaustion
config.maxWorkers = 2;

module.exports = config;
