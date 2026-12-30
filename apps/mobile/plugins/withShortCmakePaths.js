const { withAppBuildGradle, withProjectBuildGradle } = require('@expo/config-plugins');

module.exports = function withShortCmakePaths(config, { appName = 'delivery' } = {}) {
  config = withProjectBuildGradle(config, (result) => {
    if (!result.modResults.contents.includes('// Short native module paths')) {
      result.modResults.contents += `
// Short native module paths for Windows Ninja. Libraries have separate CMake builds.
if (System.getProperty('os.name').startsWith('Windows')) {
    subprojects { module ->
        if (module.name in ['react-native-reanimated', 'react-native-worklets']) {
            module.plugins.withId('com.android.library') {
                module.android.externalNativeBuild.cmake.buildStagingDirectory =
                    rootProject.file("../../../../.cxx/${appName}-" + module.name)
                module.android.defaultConfig.externalNativeBuild.cmake.arguments '-DCMAKE_OBJECT_PATH_MAX=220'
            }
        }
    }
}
`;
    }
    return result;
  });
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
