const { withAppBuildGradle } = require('@expo/config-plugins');

module.exports = function withShortCmakePaths(config, { appName = 'delivery' } = {}) {
  return withAppBuildGradle(config, (result) => {
    // Hash object paths before Ninja reaches Windows' 260 character limit.
    if (!result.modResults.contents.includes('CMAKE_OBJECT_PATH_MAX')) {
      result.modResults.contents = result.modResults.contents.replace(
        /defaultConfig\s*\{/,
        'defaultConfig {\n        externalNativeBuild {\n            cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=240" }\n        }',
      );
      result.modResults.contents = result.modResults.contents.replace(
        /android\s*\{/,
        `android {\n    externalNativeBuild {\n        cmake { buildStagingDirectory file("../../../../../.cxx/${appName}") }\n    }`,
      );
    }
    return result;
  });
};
