const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// See lib/shims/react-native-for-css-interop.js: stops NativeWind's ImageBackground deprecation warning.
const cssInteropComponents = /[\\/]react-native-css-interop[\\/]dist[\\/]runtime[\\/]components\.js$/;
const reactNativeShim = path.join(__dirname, "lib/shims/react-native-for-css-interop.js");
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform !== "web" && moduleName === "react-native" && cssInteropComponents.test(context.originModulePath)) {
    return { type: "sourceFile", filePath: reactNativeShim };
  }
  return (defaultResolveRequest ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = withNativeWind(config, { input: "./global.css" });