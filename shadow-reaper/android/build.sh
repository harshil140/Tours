#!/bin/sh
# Builds build/ShadowReaper.apk from ../dist/index.html (run `npm run build` first).
# Needs a JDK and, on Ubuntu:
#   apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23
# Signing key: KEYSTORE and KEYSTORE_PASS. Keep the same key, or updates will not install over the old app.
# Raise versionCode in AndroidManifest.xml for every update.
set -e
cd "$(dirname "$0")"
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
DX=${DX:-$(command -v dalvik-exchange || echo /usr/lib/android-sdk/build-tools/debian/dx)}
: "${KEYSTORE:?set KEYSTORE to your signing key file}" "${KEYSTORE_PASS:?set KEYSTORE_PASS}"
rm -rf build && mkdir -p build/classes build/assets
cp ../dist/index.html build/assets/
javac -nowarn -Xlint:-options -source 8 -target 8 -classpath "$JAR" -d build/classes src/app/shadowreaper/*.java
"$DX" --dex --min-sdk-version=24 --output=build/classes.dex build/classes
aapt package -f -M AndroidManifest.xml -S res -A build/assets -I "$JAR" -F build/raw.apk
(cd build && aapt add raw.apk classes.dex >/dev/null)
zipalign -f 4 build/raw.apk build/aligned.apk
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASS --out build/ShadowReaper.apk build/aligned.apk
apksigner verify build/ShadowReaper.apk
echo build/ShadowReaper.apk
