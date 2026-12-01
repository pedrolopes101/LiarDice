// Extends app.json. CI sets ANDROID_VERSION_CODE so every published APK has a
// higher version code than the last, which Android needs to install it as an update.
module.exports = ({ config }) => {
  const versionCode = Number(process.env.ANDROID_VERSION_CODE);
  return {
    ...config,
    android: {
      ...config.android,
      ...(Number.isInteger(versionCode) && versionCode > 0 ? { versionCode } : {}),
    },
  };
};
