/**
 * NativeWind 4 (react-native-css-interop) reads every React Native component at
 * startup, including the deprecated ImageBackground, whose getter warns.
 * metro.config.js gives that one file this copy of react-native, where
 * ImageBackground is a stand-in. The app doesn't use ImageBackground.
 * Remove this and the resolver in metro.config.js once NativeWind stops reading it.
 */
function UnusedImageBackground() {
  return null;
}

// Copies the lazy getters without calling them. They must be own properties:
// Fast Refresh skips own getters but would call inherited ones, setting off
// every other deprecation warning in react-native.
module.exports = Object.defineProperties(
  {},
  {
    ...Object.getOwnPropertyDescriptors(require("react-native")),
    ImageBackground: { value: UnusedImageBackground, enumerable: true },
  },
);
