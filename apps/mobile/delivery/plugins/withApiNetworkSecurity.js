const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');
const { networkInterfaces } = require('node:os');

function escapeXml(value) {
  return value.replace(/[<>&'"]/g, (character) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&apos;',
    '"': '&quot;',
  })[character]);
}

function withApiNetworkSecurity(config, { apiUrl }) {
  const { hostname, protocol } = new URL(apiUrl);
  if (protocol !== 'http:' && protocol !== 'https:') {
    throw new Error(`Unsupported API URL protocol: ${protocol}`);
  }
  const isLocalDevelopmentHost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '10.0.2.2' || /^10\./.test(hostname) || /^192\.168\./.test(hostname) || /^172\.(1[6-9]|2\d|3[01])\./.test(hostname);
  if (protocol === 'http:' && !isLocalDevelopmentHost) {
    throw new Error('The delivery app requires HTTPS for production and non-local API endpoints.');
  }

  config = withAndroidManifest(config, (modConfig) => {
    const application = modConfig.modResults.manifest.application?.[0];
    if (!application) {
      throw new Error('Android manifest is missing the application element');
    }

    application.$['android:networkSecurityConfig'] = '@xml/network_security_config';
    application.$['android:usesCleartextTraffic'] = 'false';
    return modConfig;
  });

  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const resourceDirectory = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'res',
        'xml',
      );
      await fs.mkdir(resourceDirectory, { recursive: true });

      const domainConfig = protocol === 'http:'
        ? `\n  <domain-config cleartextTrafficPermitted="true">\n    <domain includeSubdomains="false">${escapeXml(hostname)}</domain>\n  </domain-config>`
        : '';
      const networkSecurityConfig = `<?xml version="1.0" encoding="utf-8"?>\n<network-security-config>\n  <base-config cleartextTrafficPermitted="false" />${domainConfig}\n</network-security-config>\n`;

      await fs.writeFile(
        path.join(resourceDirectory, 'network_security_config.xml'),
        networkSecurityConfig,
      );

      // Metro opens the development client using the computer's LAN address.
      // Android gives this XML precedence over usesCleartextTraffic in the manifest.
      const debugHosts = new Set(['localhost', '127.0.0.1', '10.0.2.2']);
      if (protocol === 'http:') debugHosts.add(hostname);
      for (const entry of Object.values(networkInterfaces()).flat()) {
        if (entry?.family === 'IPv4' && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(entry.address)) {
          debugHosts.add(entry.address);
        }
      }
      const debugDirectory = path.resolve(resourceDirectory, '../../../debug/res/xml');
      await fs.mkdir(debugDirectory, { recursive: true });
      const domains = [...debugHosts].map(host =>
        `    <domain includeSubdomains="false">${escapeXml(host)}</domain>`
      ).join('\n');
      await fs.writeFile(path.join(debugDirectory, 'network_security_config.xml'), `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
${domains}
  </domain-config>
</network-security-config>
`);
      return modConfig;
    },
  ]);
}

module.exports = withApiNetworkSecurity;
