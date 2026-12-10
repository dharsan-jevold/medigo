const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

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
  const developmentDomains = ['localhost', '127.0.0.1', '10.0.2.2', '10.85.52.184'];
  const isLocalDevelopmentHost = developmentDomains.includes(hostname) || /^10\./.test(hostname) || /^192\.168\./.test(hostname) || /^172\.(1[6-9]|2\d|3[01])\./.test(hostname);
  const isProductionBuild = process.env.EAS_BUILD_PROFILE === 'production' || process.env.APP_VARIANT === 'production';
  if (protocol === 'http:' && (isProductionBuild || !isLocalDevelopmentHost)) {
    throw new Error('The customer app requires HTTPS for production and non-local API endpoints.');
  }

  config = withAndroidManifest(config, (modConfig) => {
    const application = modConfig.modResults.manifest.application?.[0];
    if (!application) {
      throw new Error('Android manifest is missing the application element');
    }

    application.$['android:networkSecurityConfig'] = '@xml/network_security_config';
    application.$['android:usesCleartextTraffic'] = 'true';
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

      const domains = developmentDomains.map((domain) =>
        `    <domain includeSubdomains="true">${domain}</domain>`,
      );
      if (!developmentDomains.includes(hostname)) {
        domains.push(`    <domain includeSubdomains="false">${escapeXml(hostname)}</domain>`);
      }
      const domainConfig = protocol === 'http:'
        ? `\n  <domain-config cleartextTrafficPermitted="true">\n${domains.join('\n')}\n  </domain-config>`
        : '';
      const networkSecurityConfig = `<?xml version="1.0" encoding="utf-8"?>\n<network-security-config>\n  <base-config cleartextTrafficPermitted="true">\n    <trust-anchors>\n      <certificates src="system" />\n      <certificates src="user" />\n    </trust-anchors>\n  </base-config>${domainConfig}\n</network-security-config>\n`;

      await fs.writeFile(
        path.join(resourceDirectory, 'network_security_config.xml'),
        networkSecurityConfig,
      );
      return modConfig;
    },
  ]);
}

module.exports = withApiNetworkSecurity;
