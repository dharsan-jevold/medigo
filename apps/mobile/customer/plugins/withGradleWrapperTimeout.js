const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

function withGradleWrapperTimeout(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const wrapperPropertiesPath = path.join(
        config.modRequest.platformProjectRoot,
        'gradle',
        'wrapper',
        'gradle-wrapper.properties',
      );
      const properties = await fs.readFile(wrapperPropertiesPath, 'utf8');
      const lines = properties.split(/\r?\n/);
      const timeoutIndex = lines.findIndex((line) => line.startsWith('networkTimeout='));

      if (timeoutIndex === -1) {
        lines.push('networkTimeout=120000');
      } else {
        lines[timeoutIndex] = 'networkTimeout=120000';
      }

      await fs.writeFile(wrapperPropertiesPath, lines.join('\n'));
      return config;
    },
  ]);
}

module.exports = withGradleWrapperTimeout;
