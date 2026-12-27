#!/bin/bash
# Packs the game into an Android app: android/build.sh <keystore> <file with its password> <out.apk>
# Needs Ubuntu's own packages only: apt-get install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23
# The keystore is the app's identity: every update must be signed with the same one. It never belongs in this public repository.
# Raise the first number in version.txt before each release, or the phone refuses the update.
set -euo pipefail
cd "$(dirname "$0")"; KEY=$(realpath "$1"); PASS=$(realpath "$2"); OUT=$(realpath -m "$3"); read -r CODE NAME < version.txt
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar; W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
node ../build.js; mkdir -p "$W"/{assets/src/painted,classes,dex}
cp ../index.html "$W/assets/"; cp -r ../art "$W/assets/"; cp ../src/painted/world_*.webp "$W/assets/src/painted/"; mkdir -p "$W/assets/src/painted/hd"; (cd ..; node build.js --files | grep "^src/painted/hd/" | xargs -I{} cp {} "$W/assets/src/painted/hd/")
javac -nowarn -source 8 -target 8 -bootclasspath "$JAR" -d "$W/classes" $(find java -name '*.java') 2>&1 | grep -v "^warning\|^Note\|^Picked\|^[0-9] warning" || true
dalvik-exchange --dex --min-sdk-version=26 --output="$W/dex/classes.dex" "$W/classes"
aapt package -f -M AndroidManifest.xml -S res -A "$W/assets" -I "$JAR" -0 webp -0 dex --version-code "$CODE" --version-name "$NAME" -F "$W/a.apk" "$W/dex" > /dev/null
zipalign -f -p 4 "$W/a.apk" "$W/b.apk"
apksigner sign --ks "$KEY" --ks-pass "file:$PASS" --out "$OUT" "$W/b.apk"; rm -f "$OUT.idsig"
apksigner verify "$OUT"; echo "$OUT: version $NAME ($CODE), $(($(stat -c %s "$OUT") >> 20)) MB"
