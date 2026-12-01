/**
 * Builds one small APK per CPU architecture plus a universal APK, instead of only the universal one.
 *
 *   app-arm64-v8a-release.apk    -> almost every phone from the last ~8 years (recommended)
 *   app-armeabi-v7a-release.apk  -> older 32-bit phones
 *   app-x86 / x86_64-release.apk -> emulators and a few Intel tablets
 *   app-universal-release.apk    -> works everywhere, largest
 *
 * Play Store builds use an AAB instead, where Google does this split automatically.
 */
const { withAppBuildGradle } = require('@expo/config-plugins');

const MARKER = '// [withAbiSplits]';
const SPLITS_BLOCK = `
    ${MARKER}
    splits {
        abi {
            reset()
            enable true
            universalApk true
            include "armeabi-v7a", "arm64-v8a", "x86", "x86_64"
        }
    }
`;

module.exports = function withAbiSplits(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withAbiSplits: expected a Groovy build.gradle');
    }
    const contents = cfg.modResults.contents;
    if (!contents.includes(MARKER)) {
      // Insert right after the opening of the top-level `android {` block
      cfg.modResults.contents = contents.replace(/\nandroid\s*\{\n/, (m) => `${m}${SPLITS_BLOCK}`);
      if (!cfg.modResults.contents.includes(MARKER)) {
        throw new Error('withAbiSplits: could not find the android { } block in app/build.gradle');
      }
    }
    return cfg;
  });
};
